-- Seat holds and Paystack checkout fields.
-- Functions are security definer, locked to service_role, and keep ride locks short.

alter table public.bookings
  add column if not exists hold_expires_at timestamptz,
  add column if not exists payment_reference text;

create unique index if not exists bookings_payment_reference_uidx
  on public.bookings (payment_reference)
  where payment_reference is not null;

create index if not exists bookings_pending_hold_idx
  on public.bookings (status, hold_expires_at)
  where status = 'pending';

alter table public.payments
  add column if not exists checkout_url text,
  add column if not exists paid_at timestamptz;

create or replace function public.hold_ride_seats(
  p_code text,
  p_ride_id uuid,
  p_rider_phone text,
  p_seats integer,
  p_fare_share numeric,
  p_booking_fee numeric,
  p_total numeric,
  p_reference text,
  p_hold_minutes integer
) returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  ride_row public.rides%rowtype;
  booking_row public.bookings%rowtype;
begin
  if p_seats is null or p_seats < 1 then
    raise exception 'invalid_seats';
  end if;

  select * into ride_row
  from public.rides
  where id = p_ride_id
  for update;

  if not found then
    raise exception 'ride_missing';
  end if;

  if coalesce(ride_row.seats_available, 0) < p_seats then
    raise exception 'not_enough_seats';
  end if;

  update public.rides
  set seats_available = seats_available - p_seats,
      updated_at = now()
  where id = p_ride_id;

  insert into public.bookings (
    code,
    ride_id,
    rider_phone,
    seats,
    fare_share,
    booking_fee,
    total,
    status,
    hold_expires_at,
    payment_reference
  ) values (
    p_code,
    p_ride_id,
    p_rider_phone,
    p_seats,
    p_fare_share,
    p_booking_fee,
    p_total,
    'pending',
    now() + make_interval(mins => greatest(p_hold_minutes, 1)),
    p_reference
  )
  returning * into booking_row;

  return booking_row;
end;
$$;

create or replace function public.release_booking_hold(p_booking_id uuid)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  booking_row public.bookings%rowtype;
begin
  select * into booking_row
  from public.bookings
  where id = p_booking_id
  for update;

  if not found then
    raise exception 'booking_missing';
  end if;

  if booking_row.status <> 'pending' then
    return booking_row;
  end if;

  update public.rides
  set seats_available = coalesce(seats_available, 0) + booking_row.seats,
      updated_at = now()
  where id = booking_row.ride_id;

  update public.bookings
  set status = 'cancelled',
      hold_expires_at = null
  where id = booking_row.id
  returning * into booking_row;

  return booking_row;
end;
$$;

create or replace function public.confirm_booking_payment(
  p_reference text,
  p_amount_cents integer
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  payment_row public.payments%rowtype;
  booking_row public.bookings%rowtype;
begin
  select * into payment_row
  from public.payments
  where reference = p_reference
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'payment_missing');
  end if;

  if payment_row.amount_cents <> p_amount_cents then
    return jsonb_build_object('ok', false, 'reason', 'amount_mismatch');
  end if;

  select * into booking_row
  from public.bookings
  where id = payment_row.booking_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'booking_missing');
  end if;

  if payment_row.status = 'success' and booking_row.status = 'confirmed' then
    return jsonb_build_object('ok', true, 'already', true, 'booking', to_jsonb(booking_row));
  end if;

  if booking_row.status <> 'pending' or booking_row.hold_expires_at is null or booking_row.hold_expires_at < now() then
    update public.payments
    set status = 'success',
        paid_at = coalesce(paid_at, now())
    where id = payment_row.id;

    return jsonb_build_object(
      'ok', false,
      'reason', 'hold_expired',
      'booking', to_jsonb(booking_row),
      'payment_id', payment_row.id
    );
  end if;

  update public.payments
  set status = 'success',
      paid_at = now()
  where id = payment_row.id;

  update public.bookings
  set status = 'confirmed',
      hold_expires_at = null
  where id = booking_row.id
  returning * into booking_row;

  return jsonb_build_object('ok', true, 'already', false, 'booking', to_jsonb(booking_row));
end;
$$;

create or replace function public.release_expired_holds()
returns setof public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  booking_row public.bookings%rowtype;
begin
  for booking_row in
    select *
    from public.bookings
    where status = 'pending'
      and hold_expires_at is not null
      and hold_expires_at < now()
    order by hold_expires_at
    for update skip locked
  loop
    update public.rides
    set seats_available = coalesce(seats_available, 0) + booking_row.seats,
        updated_at = now()
    where id = booking_row.ride_id;

    update public.bookings
    set status = 'cancelled',
        hold_expires_at = null
    where id = booking_row.id
    returning * into booking_row;

    return next booking_row;
  end loop;
end;
$$;

revoke all on function public.hold_ride_seats(text, uuid, text, integer, numeric, numeric, numeric, text, integer) from public, anon, authenticated;
revoke all on function public.release_booking_hold(uuid) from public, anon, authenticated;
revoke all on function public.confirm_booking_payment(text, integer) from public, anon, authenticated;
revoke all on function public.release_expired_holds() from public, anon, authenticated;

grant execute on function public.hold_ride_seats(text, uuid, text, integer, numeric, numeric, numeric, text, integer) to service_role;
grant execute on function public.release_booking_hold(uuid) to service_role;
grant execute on function public.confirm_booking_payment(text, integer) to service_role;
grant execute on function public.release_expired_holds() to service_role;
