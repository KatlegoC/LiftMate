-- WhatsApp conversation state and number-hiding relay threads.
-- Server-only tables: RLS enabled, public roles revoked.

create table if not exists public.wa_sessions (
  phone text primary key,
  display_name text,
  state text not null default 'menu',
  draft jsonb not null default '{}'::jsonb,
  active_thread_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ride_threads (
  id uuid primary key default gen_random_uuid(),
  ride_id uuid not null references public.rides(id) on delete cascade,
  seeker_phone text not null,
  poster_phone text not null,
  status text not null default 'pending' check (status in ('pending', 'active', 'declined', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ride_threads_ride_id_idx on public.ride_threads (ride_id);
create index if not exists ride_threads_seeker_phone_idx on public.ride_threads (seeker_phone);
create index if not exists ride_threads_poster_phone_idx on public.ride_threads (poster_phone);
create index if not exists ride_threads_status_idx on public.ride_threads (status);

alter table public.wa_sessions enable row level security;
alter table public.ride_threads enable row level security;

revoke all on table public.wa_sessions from anon, authenticated;
revoke all on table public.ride_threads from anon, authenticated;
grant select, insert, update, delete on table public.wa_sessions to service_role;
grant select, insert, update, delete on table public.ride_threads to service_role;
