-- E-Cycle Distribution Desk · Phase 1 · who may do what (CLAUDE.md §6)
-- Permissions mirror PERMS in prototype core.js. Row-level security: everyone signed in and active may read
-- what their screens show; nobody writes tables directly; every change goes through an app function.

create table app.perms (action text not null, role text not null, primary key (action, role));
insert into app.perms (action, role)
select a, unnest(r) from (values
  ('addUnits', array['admin','assembly']), ('correctUnit', array['admin','assembly']), ('holdUnit', array['admin','assembly']),
  ('writeOff', array['admin']), ('inspect', array['admin','assembly','logistics']),
  ('order', array['admin','saleshead','sales']), ('approveOrder', array['admin','saleshead']), ('approveAlt', array['admin','saleshead','sales']),
  ('cancelOrder', array['admin','saleshead','sales']), ('shortClose', array['admin','saleshead']), ('editOrder', array['admin','saleshead','sales']),
  ('reopen', array['admin']), ('reprioritise', array['admin']),
  ('deliver', array['admin','logistics']), ('handover', array['admin','logistics']), ('voidDelivery', array['admin']), ('swapSerial', array['admin']),
  ('ret', array['admin','logistics']), ('approveReturn', array['admin','saleshead']),
  ('pay', array['admin','finance']), ('reverse', array['admin','finance']), ('writeoffMoney', array['admin','finance']),
  ('exportMoney', array['admin','finance','saleshead','viewer']),
  ('catalog', array['admin']), ('requestChange', array['admin']), ('approveChange', array['admin','finance']),
  ('retailers', array['admin','saleshead']), ('sale', array['admin','saleshead','sales']), ('undoSale', array['admin','saleshead']),
  ('visit', array['admin','saleshead','sales']),
  ('alerts', array['admin']), ('users', array['admin']), ('importData', array['admin']), ('settings', array['admin'])
) as p(a, r);

create or replace function app.role_label(r text) returns text language sql immutable as $$
  select case r when 'admin' then 'Admin' when 'saleshead' then 'Sales Head' when 'sales' then 'Sales'
    when 'assembly' then 'Assembly' when 'logistics' then 'Logistics' when 'finance' then 'Finance'
    when 'viewer' then 'Management (view only)' end $$;

-- the signed-in, active team member (null if not linked or turned off)
create or replace function app.me() returns public.app_users language sql stable security definer set search_path = '' as $$
  select u.* from public.app_users u where u.auth_id = auth.uid() and u.active $$;

create or replace function app.me_id() returns uuid language sql stable security definer set search_path = '' as $$
  select u.id from public.app_users u where u.auth_id = auth.uid() and u.active $$;

create or replace function app.can(p text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from app.perms x where x.action = p and x.role = (app.me()).role) $$;

-- the prototype's guard(): stops the action and names who can do it
create or replace function app.guard(p text) returns public.app_users language plpgsql stable security definer set search_path = '' as $$
declare m public.app_users := app.me(); who text;
begin
  if m.id is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if exists (select 1 from app.perms x where x.action = p and x.role = m.role) then return m; end if;
  select string_agg(app.role_label(role), ' or ' order by array_position(array['saleshead','sales','assembly','logistics','finance','viewer'], role))
    into who from app.perms where action = p and role <> 'admin';
  raise exception '% (%) can''t do this. Ask %.', m.name, app.role_label(m.role),
    concat_ws(' or ', who, 'Admin') using errcode = '42501';
end $$;

-- a plain business refusal: the message is shown to the person as it is
create or replace function app.fail(msg text) returns void language plpgsql as $$
begin raise exception '%', msg using errcode = 'P0001'; end $$;

create or replace function app.log(t text) returns void language sql security definer set search_path = '' as $$
  insert into public.activity (text, by_id, by_name)
  values (t, app.me_id(), coalesce((app.me()).name, 'System')) $$;

-- "Name (Role)", as who() in the prototype
create or replace function app.who() returns text language sql stable security definer set search_path = '' as $$
  select (app.me()).name || ' (' || app.role_label((app.me()).role) || ')' $$;

-- to: a user id, or a role key (one notice for each active person in that role)
create or replace function app.notify(to_user uuid, to_role text, t text, k text default 'info') returns void
language sql security definer set search_path = '' as $$
  insert into public.inbox (to_id, text, kind)
  select u.id, t, k from public.app_users u
  where u.active and (u.id = to_user or (to_role is not null and u.role = to_role)) $$;

-- ---------- row-level security ----------
alter table public.app_users        enable row level security;
alter table public.wa_recipients    enable row level security;
alter table public.models           enable row level security;
alter table public.model_colours    enable row level security;
alter table public.model_specs      enable row level security;
alter table public.price_history    enable row level security;
alter table public.retailers        enable row level security;
alter table public.retailer_history enable row level security;
alter table public.change_requests  enable row level security;
alter table public.activity         enable row level security;
alter table public.inbox            enable row level security;
alter table public.settings         enable row level security;
alter table public.heartbeat        enable row level security;

-- people: Admin sees everyone (with Gmail); others see themselves. Names for everyone come from public.team.
create policy users_read on public.app_users for select to authenticated
  using (app.can('users') or auth_id = auth.uid());
create view public.team with (security_invoker = false) as
  select id, name, role, active from public.app_users;
revoke all on public.team from anon;
grant select on public.team to authenticated;

create policy wa_read on public.wa_recipients for select to authenticated
  using (app.can('alerts') or user_id = app.me_id());

-- catalog, retailers and their histories: any active team member (Sales sees all retailers, view only for others')
create policy models_read   on public.models          for select to authenticated using (app.me_id() is not null);
create policy colours_read  on public.model_colours   for select to authenticated using (app.me_id() is not null);
create policy specs_read    on public.model_specs     for select to authenticated using (app.me_id() is not null);
create policy price_read    on public.price_history   for select to authenticated using (app.me_id() is not null);
create policy ret_read      on public.retailers       for select to authenticated using (app.me_id() is not null);
create policy rhist_read    on public.retailer_history for select to authenticated using (app.me_id() is not null);
create policy changes_read  on public.change_requests for select to authenticated using (app.me_id() is not null);
create policy activity_read on public.activity        for select to authenticated using (app.me_id() is not null);
create policy settings_read on public.settings        for select to authenticated using (app.me_id() is not null);
create policy inbox_read    on public.inbox           for select to authenticated using (to_id = app.me_id());
-- heartbeat: no policy; only the service role (the Worker) touches it

-- the API roles may read through the policies above and never write
grant select on all tables in schema public to authenticated;
revoke insert, update, delete, truncate on all tables in schema public from authenticated, anon;
revoke all on all tables in schema public from anon;
grant select, insert on public.heartbeat to service_role;
-- policies call these three as the signed-in person; everything else in app runs only inside app functions
revoke execute on all functions in schema app from public, anon, authenticated;
grant execute on function app.me(), app.me_id(), app.can(text) to authenticated;
grant execute on all functions in schema app to service_role;
