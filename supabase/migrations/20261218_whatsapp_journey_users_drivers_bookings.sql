create table if not exists public.lift_users (
  phone text primary key,
  role text check (role in ('rider', 'driver')),
  first_name text,
  surname text,
  gender text check (gender in ('female', 'male', 'prefer_not_to_say')),
  emergency_name text,
  emergency_phone text,
  id_number text,
  id_verified boolean not null default false,
  consent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.driver_profiles (
  phone text primary key references public.lift_users(phone) on delete cascade,
  make_model text,
  year integer,
  colour text,
  registration text,
  seats integer,
  boot_space text check (boot_space in ('small', 'medium', 'large')),
  licence_noted boolean not null default false,
  selfie_noted boolean not null default false,
  bank_name text,
  account_type text check (account_type in ('savings', 'cheque')),
  account_number text,
  status text not null default 'draft' check (status in ('draft', 'pending', 'approved', 'rejected')),
  rating numeric(2,1) not null default 4.8,
  trips_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  ride_id uuid not null references public.rides(id) on delete cascade,
  rider_phone text not null references public.lift_users(phone),
  seats integer not null default 1,
  fare_share numeric(10,2),
  booking_fee numeric(10,2) not null default 10,
  total numeric(10,2),
  status text not null default 'confirmed' check (status in ('pending', 'confirmed', 'cancelled')),
  created_at timestamptz not null default now()
);

create index if not exists bookings_ride_id_idx on public.bookings (ride_id);
create index if not exists bookings_rider_phone_idx on public.bookings (rider_phone);
create index if not exists driver_profiles_status_idx on public.driver_profiles (status);

alter table public.lift_users enable row level security;
alter table public.driver_profiles enable row level security;
alter table public.bookings enable row level security;

revoke all on table public.lift_users from anon, authenticated;
revoke all on table public.driver_profiles from anon, authenticated;
revoke all on table public.bookings from anon, authenticated;
grant select, insert, update, delete on table public.lift_users to service_role;
grant select, insert, update, delete on table public.driver_profiles to service_role;
grant select, insert, update, delete on table public.bookings to service_role;
