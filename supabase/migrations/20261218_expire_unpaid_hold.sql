create or replace function public.expire_unpaid_hold(p_booking_id uuid)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  booking_row public.bookings%rowtype;
begin
  select * into booking_row from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception 'booking_missing';
  end if;
  if booking_row.status <> 'held' then
    return booking_row;
  end if;

  update public.rides
  set seats_available = coalesce(seats_available, 0) + booking_row.seats, updated_at = now()
  where id = booking_row.ride_id;

  update public.bookings
  set status = 'expired', hold_expires_at = null
  where id = booking_row.id
  returning * into booking_row;

  return booking_row;
end;
$$;

revoke all on function public.expire_unpaid_hold(uuid) from public, anon, authenticated;
grant execute on function public.expire_unpaid_hold(uuid) to service_role;
