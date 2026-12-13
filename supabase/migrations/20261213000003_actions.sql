-- E-Cycle Distribution Desk · Phase 1 · actions (the prototype's OPS, made real)
-- Each function = one transaction. It checks the role itself (app.guard), validates everything itself and
-- refuses with the prototype's exact sentence (errcode P0001; 42501 for "not allowed").
-- The app calls them with supabase.rpc('<name>', {...}); error.message is shown as it is.

-- ---------- formatting (same output as rs() and lakh() in core.js) ----------
create or replace function app.rs(paise bigint) returns text language plpgsql immutable as $$
declare neg boolean := paise < 0; p bigint := abs(paise); r text := (p / 100)::text; head text; out text; f int := p % 100;
begin
  if length(r) > 3 then
    head := left(r, length(r) - 3); out := right(r, 3);
    while length(head) > 2 loop out := right(head, 2) || ',' || out; head := left(head, length(head) - 2); end loop;
    out := head || ',' || out;
  else out := r; end if;
  if f > 0 then out := out || '.' || lpad(f::text, 2, '0'); end if;
  return case when neg then '-' else '' end || '₹' || out;
end $$;

create or replace function app.lakh(paise bigint) returns text language sql immutable as $$
  select case when abs(paise) >= 10000000 then '₹' || to_char(paise / 10000000.0, 'FM999999990.00') || ' L' else app.rs(paise) end $$;

-- the prototype's title-casing: first letter of each word upper, the rest as typed
create or replace function app.title_words(t text) returns text language sql immutable as $$
  select string_agg(upper(left(w, 1)) || substr(w, 2), ' ' order by n)
  from unnest(string_to_array(t, ' ')) with ordinality as x(w, n) $$;

-- Phase 2 replaces these two once units and orders exist
create or replace function app.colour_in_use(m uuid, colour text) returns boolean language sql stable as $$ select false $$;
create or replace function app.has_live_orders(r uuid) returns boolean language sql stable as $$ select false $$;

-- ---------- sign-in (REQ-ACC-01..04) ----------
-- Called by the app right after Google sign-in. Links the Google account to the team list by Gmail.
create or replace function public.link_me() returns jsonb language plpgsql security definer set search_path = '' as $$
declare e text := lower(trim(coalesce(auth.jwt() ->> 'email', ''))); u public.app_users;
begin
  if auth.uid() is null then perform app.fail('Sign in first.'); end if;
  if e !~ '^[a-z0-9]([a-z0-9.+_-]{0,62}[a-z0-9])?@gmail\.com$' then perform app.fail('Sign in with a Gmail account.'); end if;
  select * into u from public.app_users where email = e;
  if u.id is null then perform app.fail(e || ' isn''t on the team list. Ask your Admin to add this Gmail address.'); end if;
  if not u.active then perform app.fail('Access for ' || e || ' has been turned off. Ask your Admin if this is a mistake.'); end if;
  update public.app_users set auth_id = null where auth_id = auth.uid() and id <> u.id;
  update public.app_users set auth_id = auth.uid(), signed_in_at = now() where id = u.id;
  perform app.log(u.name || ' signed in');
  return jsonb_build_object('id', u.id, 'name', u.name, 'role', u.role, 'email', u.email);
end $$;

-- Sign-out itself is Supabase's (auth.signOut, scope 'global' for all devices); this only writes the log line.
create or replace function public.log_sign_out(all_devices boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if app.me_id() is null then return; end if;
  perform app.log((app.me()).name || ' signed out' || case when all_devices then ' on all devices' else '' end);
end $$;

-- first Admin only: run once in the Supabase SQL editor (not callable from the app)
create or replace function public.bootstrap_admin(p_email text, p_name text) returns uuid language plpgsql security definer set search_path = '' as $$
declare e text := lower(trim(p_email)); new_id uuid;
begin
  if exists (select 1 from public.app_users where role = 'admin' and active) then perform app.fail('An active Admin already exists. Add people from the Admin screen.'); end if;
  if e !~ '^[a-z0-9]([a-z0-9.+_-]{0,62}[a-z0-9])?@gmail\.com$' then perform app.fail('Gmail address: enter the person''s Gmail, e.g. name@gmail.com.'); end if;
  insert into public.app_users (email, name, role) values (e, trim(p_name), 'admin') returning id into new_id;
  insert into public.activity (text, by_name) values ('First Admin ' || trim(p_name) || ' added', 'System');
  return new_id;
end $$;

-- ---------- people ----------
create or replace function public.save_user(p_id uuid, p_name text, p_role text, p_email text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.app_users := app.guard('users'); e text := lower(trim(coalesce(p_email, ''))); n text := trim(coalesce(p_name, '')); x public.app_users; new_id uuid;
begin
  if e !~ '^[a-z0-9]([a-z0-9.+_-]{0,62}[a-z0-9])?@gmail\.com$' then perform app.fail('Gmail address: enter the person''s Gmail, e.g. name@gmail.com.'); end if;
  if exists (select 1 from public.app_users where email = e and id is distinct from p_id) then perform app.fail('That Gmail address is already on the team list.'); end if;
  if length(n) < 3 then perform app.fail('Name: 3+ characters.'); end if;
  if app.role_label(p_role) is null then perform app.fail('Choose a role.'); end if;
  if p_id is not null then
    select * into x from public.app_users where id = p_id for update;
    if x.id is null then perform app.fail('That person is no longer on the list.'); end if;
    if x.id = m.id and p_role <> 'admin' and (select count(*) from public.app_users where role = 'admin' and active) < 2 then
      perform app.fail('You are the only Admin; you can''t remove your own Admin role.'); end if;
    update public.app_users set name = n, role = p_role, email = e,
      auth_id = case when email = e then auth_id else null end,   -- a new Gmail stops the old one
      version = version + 1 where id = p_id;
    update public.wa_recipients set name = n where user_id = p_id;
    new_id := p_id;
  else
    insert into public.app_users (email, name, role) values (e, n, p_role) returning id into new_id;
  end if;
  perform app.log(app.who() || ' saved user ' || n || ' (' || app.role_label(p_role) || ')');
  return jsonb_build_object('id', new_id);
end $$;

create or replace function public.toggle_user(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare m public.app_users := app.guard('users'); u public.app_users; owned text; n int;
begin
  select * into u from public.app_users where id = p_id for update;
  if u.id is null then perform app.fail('That person is no longer on the list.'); end if;
  if p_id = m.id then perform app.fail('You can''t deactivate yourself.'); end if;
  select count(*), string_agg(name, ', ' order by name) into n, owned from public.retailers where active and sales_id = p_id;
  if u.active and n > 0 then
    perform app.fail(u.name || ' still owns ' || n || ' retailers (' || owned || '). Reassign them in Retailers → Edit first.'); end if;
  if u.active then update public.wa_recipients set active = false where user_id = p_id; end if;
  update public.app_users set active = not active, version = version + 1 where id = p_id;
  perform app.log(app.who() || ' ' || case when u.active then 'deactivated' else 're-activated' end || ' ' || u.name);
end $$;

-- each person keeps their own WhatsApp number and opt-in (profile page)
create or replace function public.save_my_whatsapp(p_wa text, p_opt_in boolean) returns void language plpgsql security definer set search_path = '' as $$
declare m public.app_users := app.me(); w text := trim(coalesce(p_wa, '')); norm text; mine public.wa_recipients;
begin
  if m.id is null then perform app.fail('Sign in first.'); end if;
  select * into mine from public.wa_recipients where user_id = m.id for update;
  if w = '' then
    if mine.id is not null then update public.wa_recipients set active = false where id = mine.id; perform app.log(app.who() || ' removed their WhatsApp number'); end if;
    return;
  end if;
  if w !~ '^\+?[0-9 ]{10,16}$' then perform app.fail('Enter a valid number, e.g. +91 98450 12345.'); end if;
  norm := right(regexp_replace(w, '\D', '', 'g'), 10);
  if norm !~ '^[6-9]' then perform app.fail('An Indian mobile number starts with 6, 7, 8 or 9.'); end if;
  if exists (select 1 from public.wa_recipients where active and wa_last10 = norm and id is distinct from mine.id) then
    perform app.fail('That number belongs to someone else on the list.'); end if;
  if mine.id is not null then
    update public.wa_recipients set wa = w, active = true, opt_in = coalesce(p_opt_in, false),
      opt_in_at = case when coalesce(p_opt_in, false) and not opt_in then now() when coalesce(p_opt_in, false) then opt_in_at end
    where id = mine.id;
  else
    insert into public.wa_recipients (user_id, name, wa, opt_in, opt_in_at)
    values (m.id, m.name, w, coalesce(p_opt_in, false), case when p_opt_in then now() end);
  end if;
  perform app.log(app.who() || ' updated their WhatsApp (' || case when p_opt_in then 'opted in' else 'not opted in' end || ')');
end $$;

create or replace function public.mark_inbox_read() returns void language sql security definer set search_path = '' as $$
  update public.inbox set read = true where to_id = app.me_id() and not read $$;

-- ---------- maker-checker ----------
create or replace function public.request_change(p_kind text, p_target uuid, p_value bigint, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.app_users := app.guard(case when p_kind = 'price' then 'requestChange' else 'retailers' end);
  md public.models; r public.retailers; c public.change_requests; what text;
begin
  if p_kind not in ('price','terms','hold','limit') then perform app.fail('Unknown change.'); end if;
  if length(trim(coalesce(p_reason, ''))) < 5 then perform app.fail('Give a reason (5+ characters).'); end if;
  if p_kind = 'price' then
    select * into md from public.models where id = p_target;
    if md.id is null then perform app.fail('That model no longer exists.'); end if;
    if p_value is null then perform app.fail('Price: digits only.'); end if;
    if p_value < 500000 or p_value > 30000000 then perform app.fail('Unit price must be between ₹5,000 and ₹3,00,000.'); end if;
    if p_value = md.price_paise then perform app.fail('That''s the current price.'); end if;
    if abs(p_value - md.price_paise)::numeric / md.price_paise > 0.3 then
      perform app.fail('That''s more than a 30% change. Check the number; large changes need a new model entry.'); end if;
    if exists (select 1 from public.change_requests where status = 'Pending' and kind = 'price' and model_id = p_target) then
      perform app.fail('A price change for this model is already waiting for approval.'); end if;
    what := md.name || ' → ' || app.rs(p_value);
  else
    select * into r from public.retailers where id = p_target;
    if r.id is null then perform app.fail('That retailer no longer exists.'); end if;
    if p_kind = 'terms' then
      if p_value is null or p_value < 0 or p_value > 120 then perform app.fail('Payment terms: whole days from 0 to 120.'); end if;
      if p_value = r.terms then perform app.fail('Those are the current terms.'); end if;
    elsif p_kind = 'hold' then
      if p_value is null or p_value < 7 or p_value > 180 then perform app.fail('Holding period: 7 to 180 days.'); end if;
      if p_value = r.hold_days then perform app.fail('That''s the current holding period.'); end if;
    else
      if p_value is null or p_value < 0 or p_value > 500000000 then perform app.fail('Credit limit: ₹0 to ₹50,00,000.'); end if;
      if exists (select 1 from public.change_requests where status = 'Pending' and kind = 'limit' and retailer_id = p_target) then
        perform app.fail('A credit limit change for this retailer is already waiting.'); end if;
    end if;
    what := r.name || ' → ' || case when p_kind = 'limit' then app.lakh(p_value) else p_value || ' days' end;
  end if;
  insert into public.change_requests (kind, model_id, retailer_id, value, reason, by_id, by_name)
  values (p_kind, case when p_kind = 'price' then p_target end, case when p_kind <> 'price' then p_target end,
          p_value, trim(p_reason), m.id, m.name) returning * into c;
  perform app.notify(null, 'finance', case p_kind when 'price' then 'Price' when 'terms' then 'Payment terms' when 'limit' then 'Credit limit' else 'Holding period' end
    || ' change waiting for approval: ' || what || ' (by ' || m.name || ').', 'warn');
  perform app.log(app.who() || ' requested ' || p_kind || ' change ' || c.no || ': ' || trim(p_reason));
  return jsonb_build_object('id', c.id, 'no', c.no);
end $$;

create or replace function public.decide_change(p_id uuid, p_ok boolean, p_why text) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.app_users := app.guard('approveChange'); c public.change_requests; w text := trim(coalesce(p_why, '')); old bigint;
begin
  select * into c from public.change_requests where id = p_id for update;
  if c.id is null then perform app.fail('That change no longer exists.'); end if;
  if c.status <> 'Pending' then perform app.fail('Already decided.'); end if;
  if c.by_id = m.id then perform app.fail('You requested this change. Someone else must approve it.'); end if;
  if not p_ok and length(w) < 5 then perform app.fail('Give a reason for rejecting.'); end if;
  update public.change_requests set status = case when p_ok then 'Approved' else 'Rejected' end,
    decided_by_id = m.id, decided_by_name = m.name, why = w, decided_at = now() where id = p_id;
  if p_ok and c.kind = 'price' then
    update public.models set price_paise = c.value where id = c.model_id;
    insert into public.price_history (model_id, price_paise, reason, by_name, approved_by_name) values (c.model_id, c.value, c.reason, c.by_name, m.name);
  elsif p_ok then
    select case c.kind when 'terms' then terms when 'hold' then hold_days else limit_paise end into old from public.retailers where id = c.retailer_id for update;
    insert into public.retailer_history (retailer_id, kind, from_value, to_value, reason, by_name, approved_by_name)
    values (c.retailer_id, c.kind, old, c.value, c.reason, c.by_name, m.name);
    update public.retailers set terms = case when c.kind = 'terms' then c.value else terms end,
      hold_days = case when c.kind = 'hold' then c.value else hold_days end,
      limit_paise = case when c.kind = 'limit' then c.value else limit_paise end, version = version + 1
    where id = c.retailer_id;
  end if;
  perform app.notify(c.by_id, null, c.no || ' ' || case when p_ok then 'approved' else 'rejected' end || ' by ' || m.name
    || case when w <> '' then ': ' || w else '' end || '.', case when p_ok then 'good' else 'bad' end);
  perform app.log(app.who() || ' ' || case when p_ok then 'approved' else 'rejected' end || ' ' || c.no);
end $$;

-- ---------- catalog ----------
create or replace function public.add_colour(p_model uuid, p_name text, p_hex text) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.app_users := app.guard('catalog'); md public.models; n text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g');
begin
  select * into md from public.models where id = p_model;
  if md.id is null then perform app.fail('That model no longer exists.'); end if;
  if n !~ '^[A-Za-z][A-Za-z ]{1,24}$' then perform app.fail('Colour name: letters and spaces only (2-25 characters).'); end if;
  n := app.title_words(n);
  if exists (select 1 from public.model_colours where model_id = p_model and lower(name) = lower(n)) then perform app.fail(md.name || ' already has ' || n || '.'); end if;
  if coalesce(p_hex, '') !~* '^#[0-9a-f]{6}$' then perform app.fail('Pick a swatch colour.'); end if;
  insert into public.model_colours (model_id, name, hex) values (p_model, n, p_hex);
  perform app.log(app.who() || ' added colour ' || n || ' to ' || md.name);
end $$;

-- an unused colour is deleted; a used one is retired or re-activated. Returns 'removed' or null.
create or replace function public.toggle_colour(p_model uuid, p_name text) returns text
language plpgsql security definer set search_path = '' as $$
declare m public.app_users := app.guard('catalog'); md public.models; c public.model_colours;
begin
  select * into md from public.models where id = p_model;
  select * into c from public.model_colours where model_id = p_model and name = p_name for update;
  if c.name is null then perform app.fail('That colour no longer exists.'); end if;
  if c.active and not app.colour_in_use(p_model, p_name) then
    delete from public.model_colours where model_id = p_model and name = p_name;
    perform app.log(app.who() || ' removed unused colour ' || p_name || ' from ' || md.name);
    return 'removed';
  end if;
  update public.model_colours set active = not active where model_id = p_model and name = p_name;
  perform app.log(app.who() || ' ' || case when c.active then 'retired' else 're-activated' end || ' colour ' || p_name || ' on ' || md.name);
  return null;
end $$;

-- p_specs: [["With Gear","7-Speed","Single-Speed"], ...]
create or replace function public.save_specs(p_model uuid, p_specs jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.app_users := app.guard('catalog'); md public.models;
begin
  select * into md from public.models where id = p_model for update;
  if md.id is null then perform app.fail('That model no longer exists.'); end if;
  if jsonb_typeof(p_specs) <> 'array' or jsonb_array_length(p_specs) = 0 then perform app.fail('A model needs at least one allowed spec.'); end if;
  delete from public.model_specs where model_id = p_model;
  insert into public.model_specs (model_id, gear, speed, motor)
  select distinct p_model, s ->> 0, s ->> 1, s ->> 2 from jsonb_array_elements(p_specs) s;
  perform app.log(app.who() || ' updated allowed specs for ' || md.name);
end $$;

create or replace function public.add_model(p_name text, p_code text, p_price bigint, p_colour text, p_hex text, p_specs jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.app_users := app.guard('catalog'); n text := trim(coalesce(p_name, '')); cd text := upper(trim(coalesce(p_code, ''))); new_id uuid;
begin
  if n !~ '^[A-Za-z0-9 -]{2,20}$' then perform app.fail('Model name: 2-20 letters, digits, spaces or hyphens.'); end if;
  if exists (select 1 from public.models where lower(name) = lower(n)) then perform app.fail('That model already exists.'); end if;
  if cd !~ '^[A-Z]{3}$' then perform app.fail('Serial prefix: exactly 3 capital letters.'); end if;
  if exists (select 1 from public.models where code = cd) then perform app.fail('That prefix is used by another model.'); end if;
  if p_price is null or p_price < 500000 or p_price > 30000000 then perform app.fail('Unit price: ₹5,000 to ₹3,00,000.'); end if;
  if jsonb_typeof(p_specs) <> 'array' or jsonb_array_length(p_specs) = 0 then perform app.fail('Tick at least one allowed spec.'); end if;
  insert into public.models (name, code, price_paise) values (n, cd, p_price) returning id into new_id;
  insert into public.price_history (model_id, price_paise, reason, by_name, approved_by_name) values (new_id, p_price, 'New model', m.name, '-');
  insert into public.model_specs (model_id, gear, speed, motor) select distinct new_id, s ->> 0, s ->> 1, s ->> 2 from jsonb_array_elements(p_specs) s;
  perform public.add_colour(new_id, p_colour, p_hex);   -- a bad colour undoes the whole model
  perform app.log(app.who() || ' added model ' || n);
  return jsonb_build_object('id', new_id);
end $$;

create or replace function public.toggle_model(p_model uuid) returns void language plpgsql security definer set search_path = '' as $$
declare m public.app_users := app.guard('catalog'); md public.models;
begin
  update public.models set active = not active where id = p_model returning * into md;
  if md.id is null then perform app.fail('That model no longer exists.'); end if;
  perform app.log(app.who() || ' ' || case when md.active then 're-activated' else 'retired' end || ' model ' || md.name);
end $$;

-- ---------- retailers ----------
-- p: {id?, name, city, owner, wa, gstin, sales_id, terms, hold_days?, limit_paise, opt_in}
-- Terms, holding period and credit limit of an existing retailer change only through Finance approval.
create or replace function public.save_retailer(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare m public.app_users := app.guard('retailers'); s jsonb := (select data from public.settings);
  rid uuid := nullif(p ->> 'id', '')::uuid; n text := regexp_replace(trim(coalesce(p ->> 'name', '')), '\s+', ' ', 'g');
  g text := upper(trim(coalesce(p ->> 'gstin', ''))); v_city text := trim(coalesce(p ->> 'city', '')); w text := trim(coalesce(p ->> 'wa', ''));
  sales uuid := nullif(p ->> 'sales_id', '')::uuid; v_terms int; hold int; lim bigint; opt boolean := coalesce((p ->> 'opt_in')::boolean, false);
  x public.retailers; other text; pending boolean := false; start_limit constant bigint := 30000000; new_id uuid;
begin
  begin v_terms := (p ->> 'terms')::int; hold := (p ->> 'hold_days')::int; lim := (p ->> 'limit_paise')::bigint;
  exception when others then perform app.fail('Payment terms, holding period and credit limit: whole numbers only.'); end;
  if length(n) < 3 then perform app.fail('Retailer name: 3+ characters.'); end if;
  if exists (select 1 from public.retailers where lower(name) = lower(n) and id is distinct from rid) then perform app.fail('A retailer with that name exists.'); end if;
  select name into other from public.retailers where gstin = g and id is distinct from rid;
  if other is not null then perform app.fail('GSTIN ' || g || ' belongs to ' || other || '.'); end if;
  if g !~ '^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$' then perform app.fail('GSTIN must be 15 characters, e.g. 29ABCPK1234D1Z5.'); end if;
  if w !~ '^\+?[0-9 ]{10,16}$' then perform app.fail('WhatsApp number: 10-16 digits, e.g. +91 98450 12345.'); end if;
  if v_city = '' then perform app.fail('City is required.'); end if;
  if not exists (select 1 from public.app_users where id = sales and role in ('sales','saleshead')) then perform app.fail('Choose the sales owner.'); end if;
  if lim is null or lim < 0 then perform app.fail('Credit limit: digits only.'); end if;

  if rid is not null then
    select * into x from public.retailers where id = rid for update;
    if x.id is null then perform app.fail('That retailer no longer exists.'); end if;
    if hold is not null and hold <> x.hold_days then perform public.request_change('hold', rid, hold, 'Changed in retailer edit'); pending := true; end if;
    if v_terms is not null and v_terms <> x.terms then perform public.request_change('terms', rid, v_terms, 'Changed in retailer edit'); pending := true; end if;
    if lim <> x.limit_paise then perform public.request_change('limit', rid, lim, 'Changed in retailer edit'); pending := true; end if;
    update public.retailers set name = n, city = v_city, owner = trim(coalesce(p ->> 'owner', '')), wa = w, gstin = g, sales_id = sales,
      opt_in = opt, opt_in_at = case when opt and not x.opt_in then now() when opt then x.opt_in_at end, version = version + 1
    where id = rid;
    perform app.log(app.who() || ' updated retailer ' || n);
    return jsonb_build_object('id', rid, 'termsPending', pending);
  end if;

  if v_terms is null then v_terms := coalesce((s ->> 'defaultTerms')::int, 3); end if;
  if v_terms < 0 or v_terms > 120 then perform app.fail('Payment terms: whole days from 0 to 120.'); end if;
  if hold is null then hold := coalesce((s ->> 'defaultHold')::int, 45); end if;
  if hold < 7 or hold > 180 then perform app.fail('Holding period: 7 to 180 days.'); end if;
  insert into public.retailers (name, city, owner, wa, gstin, sales_id, terms, hold_days, limit_paise, opt_in, opt_in_at)
  values (n, v_city, trim(coalesce(p ->> 'owner', '')), w, g, sales, v_terms, hold, least(lim, start_limit), opt, case when opt then now() end)
  returning id into new_id;
  perform app.log(app.who() || ' added retailer ' || n);
  if lim > start_limit then perform public.request_change('limit', new_id, lim, 'Requested at onboarding'); pending := true; end if;
  return jsonb_build_object('id', new_id, 'termsPending', pending);
end $$;

create or replace function public.toggle_retailer(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare m public.app_users := app.guard('retailers'); r public.retailers;
begin
  select * into r from public.retailers where id = p_id for update;
  if r.id is null then perform app.fail('That retailer no longer exists.'); end if;
  if r.active and app.has_live_orders(p_id) then perform app.fail('This retailer has open orders. Close or cancel them first.'); end if;
  update public.retailers set active = not active, version = version + 1 where id = p_id;
  perform app.log(app.who() || ' ' || case when r.active then 'deactivated' else 're-activated' end || ' ' || r.name);
end $$;

-- ---------- heartbeat (Cloudflare Worker, service role only) ----------
create or replace function public.heartbeat_ping(p_source text) returns jsonb language sql security definer set search_path = '' as $$
  insert into public.heartbeat (source) values (coalesce(nullif(trim(p_source), ''), 'worker'));
  select jsonb_build_object('ok', true, 'at', now()) $$;

-- ---------- who may call what ----------
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.link_me(), public.log_sign_out(boolean), public.save_user(uuid, text, text, text),
  public.toggle_user(uuid), public.save_my_whatsapp(text, boolean), public.mark_inbox_read(),
  public.request_change(text, uuid, bigint, text), public.decide_change(uuid, boolean, text),
  public.add_colour(uuid, text, text), public.toggle_colour(uuid, text), public.save_specs(uuid, jsonb),
  public.add_model(text, text, bigint, text, text, jsonb), public.toggle_model(uuid),
  public.save_retailer(jsonb), public.toggle_retailer(uuid) to authenticated;
grant execute on function public.heartbeat_ping(text) to service_role;
revoke execute on all functions in schema app from public, anon, authenticated;
grant execute on function app.me(), app.me_id(), app.can(text) to authenticated;
grant execute on all functions in schema app to service_role;
