-- E-Cycle Distribution Desk · Phase 1 · tables
-- Mirrors prototype v4.9 (core.js S, ops.js). Money is whole paise (bigint). Dates are IST calendar days.
-- Writes happen only through the functions in 20261213000003_actions.sql; tables have no insert/update policies.

create schema if not exists app;          -- helpers; not exposed through the API
revoke all on schema app from public;
grant usage on schema app to authenticated, service_role;

-- today in India (the app's day boundary)
create or replace function app.today() returns date language sql stable as $$
  select (now() at time zone 'Asia/Kolkata')::date $$;

-- ---------- people ----------
create table public.app_users (
  id          uuid primary key default gen_random_uuid(),
  auth_id     uuid unique,                                  -- Supabase auth user, linked at first sign-in
  email       text not null unique check (email = lower(email)),
  name        text not null check (length(name) >= 3),
  role        text not null check (role in ('admin','saleshead','sales','assembly','logistics','finance','viewer')),
  active      boolean not null default true,
  signed_in_at timestamptz,
  created_at  timestamptz not null default now(),
  version     int not null default 1
);

-- WhatsApp recipients: team members (user_id set) and any extra people Admin adds
create table public.wa_recipients (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid unique references public.app_users(id),
  name        text not null,
  wa          text not null,
  wa_last10   text generated always as (right(regexp_replace(wa, '\D', '', 'g'), 10)) stored,
  opt_in      boolean not null default false,
  opt_in_at   timestamptz,                                  -- DPDP Act: when consent was given
  active      boolean not null default true
);
create unique index wa_recipients_active_number on public.wa_recipients (wa_last10) where active;

-- ---------- catalog ----------
create table public.models (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (name ~ '^[A-Za-z0-9 -]{2,20}$'),
  code        text not null unique check (code ~ '^[A-Z]{3}$'),  -- serial prefix
  price_paise bigint not null check (price_paise between 500000 and 30000000),
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);
create unique index models_name_ci on public.models (lower(name));

create table public.model_colours (
  model_id    uuid not null references public.models(id) on delete cascade,
  name        text not null check (name ~ '^[A-Z][A-Za-z ]{1,24}$'),
  hex         text not null check (hex ~* '^#[0-9a-f]{6}$'),
  active      boolean not null default true,
  primary key (model_id, name)
);
create unique index model_colours_name_ci on public.model_colours (model_id, lower(name));

create table public.model_specs (
  model_id    uuid not null references public.models(id) on delete cascade,
  gear        text not null check (gear in ('With Gear','Without Gear')),
  speed       text not null check (speed in ('7-Speed','21-Speed','N/A')),
  motor       text not null check (motor in ('Single-Speed','Multi-Speed')),
  primary key (model_id, gear, speed, motor),
  check ((gear = 'Without Gear') = (speed = 'N/A'))
);

create table public.price_history (
  id          bigint generated always as identity primary key,
  model_id    uuid not null references public.models(id) on delete cascade,
  day         date not null default app.today(),
  price_paise bigint not null,
  reason      text not null,
  by_name     text not null,
  approved_by_name text not null
);
create index on public.price_history (model_id);

-- ---------- retailers ----------
create table public.retailers (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(name) >= 3),
  city        text not null check (length(city) >= 1),
  owner       text not null default '',
  wa          text not null check (wa ~ '^\+?[0-9 ]{10,16}$'),
  gstin       text not null unique check (gstin ~ '^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  sales_id    uuid not null references public.app_users(id),
  terms       int  not null check (terms between 0 and 120),
  hold_days   int  not null check (hold_days between 7 and 180),
  limit_paise bigint not null check (limit_paise between 0 and 500000000),
  opt_in      boolean not null default false,
  opt_in_at   timestamptz,
  active      boolean not null default true,
  onboarded   date not null default app.today(),
  version     int not null default 1
);
create unique index retailers_name_ci on public.retailers (lower(name));
create index on public.retailers (sales_id);

-- history of approved changes to terms / holding period / credit limit
create table public.retailer_history (
  id          bigint generated always as identity primary key,
  retailer_id uuid not null references public.retailers(id) on delete cascade,
  kind        text not null check (kind in ('terms','hold','limit')),
  from_value  bigint not null,
  to_value    bigint not null,
  reason      text not null,
  by_name     text not null,
  approved_by_name text not null,
  day         date not null default app.today()
);
create index on public.retailer_history (retailer_id);

-- ---------- maker-checker ----------
create sequence public.change_no start 1;
create table public.change_requests (
  id          uuid primary key default gen_random_uuid(),
  no          text not null unique default 'CH-' || nextval('public.change_no'),
  kind        text not null check (kind in ('price','terms','hold','limit')),
  model_id    uuid references public.models(id),
  retailer_id uuid references public.retailers(id),
  value       bigint not null,                              -- paise for price / limit, days for terms / hold
  reason      text not null check (length(reason) >= 5),
  by_id       uuid not null references public.app_users(id),
  by_name     text not null,
  status      text not null default 'Pending' check (status in ('Pending','Approved','Rejected')),
  decided_by_id uuid references public.app_users(id),
  decided_by_name text,
  why         text not null default '',
  day         date not null default app.today(),
  decided_at  timestamptz,
  check ((kind = 'price') = (model_id is not null) and (kind = 'price') = (retailer_id is null))
);
create index on public.change_requests (model_id);
create index on public.change_requests (retailer_id);
create index on public.change_requests (by_id);
create index on public.change_requests (decided_by_id);
create index on public.change_requests (status) where status = 'Pending';
-- one pending price change per model, one pending credit-limit change per retailer (as in the prototype)
create unique index change_one_pending_price on public.change_requests (model_id) where status = 'Pending' and kind = 'price';
create unique index change_one_pending_limit on public.change_requests (retailer_id) where status = 'Pending' and kind = 'limit';

-- ---------- audit and notices ----------
create table public.activity (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  day         date not null default app.today(),
  text        text not null,
  by_id       uuid references public.app_users(id),
  by_name     text not null
);
create index on public.activity (at desc);
create index on public.activity (by_id);

create table public.inbox (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  to_id       uuid not null references public.app_users(id),
  text        text not null,
  kind        text not null default 'info' check (kind in ('info','good','warn','bad')),
  read        boolean not null default false
);
create index on public.inbox (to_id, read);

-- ---------- settings, heartbeat ----------
create table public.settings (
  id          int primary key default 1 check (id = 1),
  data        jsonb not null
);
insert into public.settings (data) values (jsonb_build_object(
  'aging', jsonb_build_object('amber', 15), 'defaultHold', 45, 'defaultTerms', 3, 'cashCap', 200000, 'staleDays', 7,
  'auto', jsonb_build_object('on', true, 'maxLate', 15),
  'cls', jsonb_build_object('high', 12, 'low', 6, 'goodLate', 3, 'poorLate', 15),
  'alerts', jsonb_build_object('holdMarks', jsonb_build_array(15, 30, 45), 'moveFrom', 30, 'payEvery', 1, 'ownerPayEvery', 3, 'owners', true, 'at', '09:30'),
  'wa', jsonb_build_object('countdown', jsonb_build_array('09:30', '18:00'), 'eveningOnlyIfChanged', true, 'agingAt', '09:30', 'weekly', 'Mon', 'quietFrom', 21, 'quietTo', 8, 'emailFallback', true)));

-- written daily by the Cloudflare Worker so the free project never pauses; also used by the morning checks
create table public.heartbeat (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  source      text not null
);
