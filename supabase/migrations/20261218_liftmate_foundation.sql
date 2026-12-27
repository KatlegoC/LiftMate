-- LiftMate WhatsApp foundation schema.
-- Server-only tables: RLS on, anon/authenticated revoked, service_role granted.
-- Existing pilot tables stay in place; these tables support later phases.

alter table public.lift_users
  add column if not exists status text not null default 'active',
  add column if not exists opted_out_at timestamptz,
  add column if not exists last_inbound_at timestamptz;

alter table public.wa_sessions
  add column if not exists expires_at timestamptz,
  add column if not exists last_inbound_at timestamptz;

create table if not exists public.consents (
  id uuid primary key default gen_random_uuid(),
  phone text not null references public.lift_users(phone) on delete cascade,
  type text not null,
  policy_version text not null,
  given_at timestamptz not null default now(),
  withdrawn_at timestamptz
);

create table if not exists public.emergency_contacts (
  id uuid primary key default gen_random_uuid(),
  phone text not null references public.lift_users(phone) on delete cascade,
  name text not null,
  phone_e164 text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.verifications (
  id uuid primary key default gen_random_uuid(),
  phone text not null references public.lift_users(phone) on delete cascade,
  type text not null check (type in ('id', 'selfie', 'licence')),
  provider text,
  provider_ref text,
  status text not null default 'pending',
  verified_name text,
  id_number_hash text,
  licence_code text,
  licence_expiry date,
  checked_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  driver_phone text not null references public.driver_profiles(phone) on delete cascade,
  make_model text,
  year integer,
  colour text,
  registration text,
  seats integer,
  boot_size text check (boot_size in ('small', 'medium', 'large')),
  disc_photo_key text,
  disc_expiry date,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create table if not exists public.payout_accounts (
  id uuid primary key default gen_random_uuid(),
  driver_phone text not null references public.driver_profiles(phone) on delete cascade,
  bank text,
  account_type text check (account_type in ('savings', 'cheque')),
  last4 text,
  provider_recipient_code text,
  verified boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  trip_code text not null unique,
  driver_phone text not null references public.driver_profiles(phone),
  vehicle_id uuid references public.vehicles(id),
  origin text not null,
  destination text not null,
  pickup_area text,
  pickup_lat double precision,
  pickup_lng double precision,
  pickup_address text,
  dropoff_area text,
  stops text[] not null default '{}',
  depart_at timestamptz not null,
  est_arrive_at timestamptz,
  seats_total integer not null,
  seats_available integer not null,
  price_per_seat_cents integer not null,
  women_only boolean not null default false,
  parcels_ok boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'live', 'full', 'in_progress', 'completed', 'cancelled')),
  created_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid references public.bookings(id) on delete cascade,
  provider text not null,
  reference text not null unique,
  amount_cents integer not null,
  status text not null default 'pending',
  raw_webhook jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments(id) on delete cascade,
  amount_cents integer not null,
  reason text,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create table if not exists public.payouts (
  id uuid primary key default gen_random_uuid(),
  driver_phone text not null references public.driver_profiles(phone),
  booking_id uuid references public.bookings(id),
  amount_cents integer not null,
  provider_transfer_code text,
  status text not null default 'pending',
  reason text check (reason in ('pickup', 'no_show', 'advance')),
  created_at timestamptz not null default now()
);

create table if not exists public.ratings (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references public.trips(id) on delete cascade,
  from_phone text not null references public.lift_users(phone),
  to_phone text not null references public.lift_users(phone),
  score integer not null check (score between 1 and 5),
  reason text,
  created_at timestamptz not null default now()
);

create table if not exists public.route_alerts (
  id uuid primary key default gen_random_uuid(),
  phone text not null references public.lift_users(phone) on delete cascade,
  origin text not null,
  destination text not null,
  date_from date,
  date_to date,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.incidents (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid references public.bookings(id),
  reporter_phone text references public.lift_users(phone),
  type text not null,
  severity text not null default 'p1',
  status text not null default 'open',
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  direction text not null check (direction in ('inbound', 'outbound')),
  wa_message_id text unique,
  phone text,
  type text,
  template_name text,
  payload jsonb,
  status text not null default 'received' check (status in ('received', 'sent', 'delivered', 'read', 'failed')),
  created_at timestamptz not null default now()
);

create table if not exists public.config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create index if not exists consents_phone_idx on public.consents (phone);
create index if not exists emergency_contacts_phone_idx on public.emergency_contacts (phone);
create index if not exists verifications_phone_idx on public.verifications (phone);
create index if not exists vehicles_driver_phone_idx on public.vehicles (driver_phone);
create index if not exists payout_accounts_driver_phone_idx on public.payout_accounts (driver_phone);
create index if not exists trips_driver_phone_idx on public.trips (driver_phone);
create index if not exists trips_vehicle_id_idx on public.trips (vehicle_id);
create index if not exists trips_status_depart_idx on public.trips (status, depart_at);
create index if not exists payments_booking_id_idx on public.payments (booking_id);
create index if not exists refunds_payment_id_idx on public.refunds (payment_id);
create index if not exists payouts_driver_phone_idx on public.payouts (driver_phone);
create index if not exists payouts_booking_id_idx on public.payouts (booking_id);
create index if not exists ratings_trip_id_idx on public.ratings (trip_id);
create index if not exists ratings_from_phone_idx on public.ratings (from_phone);
create index if not exists ratings_to_phone_idx on public.ratings (to_phone);
create index if not exists route_alerts_phone_idx on public.route_alerts (phone);
create index if not exists incidents_booking_id_idx on public.incidents (booking_id);
create index if not exists incidents_reporter_phone_idx on public.incidents (reporter_phone);
create index if not exists messages_phone_created_idx on public.messages (phone, created_at desc);

alter table public.consents enable row level security;
alter table public.emergency_contacts enable row level security;
alter table public.verifications enable row level security;
alter table public.vehicles enable row level security;
alter table public.payout_accounts enable row level security;
alter table public.trips enable row level security;
alter table public.payments enable row level security;
alter table public.refunds enable row level security;
alter table public.payouts enable row level security;
alter table public.ratings enable row level security;
alter table public.route_alerts enable row level security;
alter table public.incidents enable row level security;
alter table public.messages enable row level security;
alter table public.config enable row level security;

revoke all on table public.consents from anon, authenticated;
revoke all on table public.emergency_contacts from anon, authenticated;
revoke all on table public.verifications from anon, authenticated;
revoke all on table public.vehicles from anon, authenticated;
revoke all on table public.payout_accounts from anon, authenticated;
revoke all on table public.trips from anon, authenticated;
revoke all on table public.payments from anon, authenticated;
revoke all on table public.refunds from anon, authenticated;
revoke all on table public.payouts from anon, authenticated;
revoke all on table public.ratings from anon, authenticated;
revoke all on table public.route_alerts from anon, authenticated;
revoke all on table public.incidents from anon, authenticated;
revoke all on table public.messages from anon, authenticated;
revoke all on table public.config from anon, authenticated;

grant select, insert, update, delete on table public.consents to service_role;
grant select, insert, update, delete on table public.emergency_contacts to service_role;
grant select, insert, update, delete on table public.verifications to service_role;
grant select, insert, update, delete on table public.vehicles to service_role;
grant select, insert, update, delete on table public.payout_accounts to service_role;
grant select, insert, update, delete on table public.trips to service_role;
grant select, insert, update, delete on table public.payments to service_role;
grant select, insert, update, delete on table public.refunds to service_role;
grant select, insert, update, delete on table public.payouts to service_role;
grant select, insert, update, delete on table public.ratings to service_role;
grant select, insert, update, delete on table public.route_alerts to service_role;
grant select, insert, update, delete on table public.incidents to service_role;
grant select, insert, update, delete on table public.messages to service_role;
grant select, insert, update, delete on table public.config to service_role;

insert into public.config (key, value) values
  ('booking_fee_cents', '3000'::jsonb),
  ('seat_hold_minutes', '15'::jsonb),
  ('booking_close_hours', '2'::jsonb),
  ('max_seats_per_booking', '3'::jsonb),
  ('rider_cancel_full_refund_hours', '24'::jsonb),
  ('no_show_driver_amount_cents', '10000'::jsonb),
  ('driver_wait_minutes', '15'::jsonb),
  ('driver_strikes_suspend', '3'::jsonb),
  ('new_driver_trip_limit', '3'::jsonb),
  ('new_driver_max_seats', '3'::jsonb),
  ('fuel_cap_multiplier', '1.1'::jsonb),
  ('session_timeout_minutes', '30'::jsonb),
  ('policy_version', '"2026-12-18"'::jsonb)
on conflict (key) do nothing;
