-- Point rules. Everything is calculated in the database, never in the browser.

-- Current value of a booking type; fails if the type does not fit the category.
create function private.points_for(p_key text, p_category text)
returns integer
language plpgsql stable set search_path = ''
as $$
declare
  v_points integer;
begin
  select points into v_points
  from public.point_values
  where key = p_key and category = p_category;
  if not found then
    raise exception 'Diese Art passt hier nicht: %', coalesce(p_key, '(leer)');
  end if;
  return v_points;
end;
$$;

create function private.fill_contribution()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.points := private.points_for(new.point_key, 'contribution');
  return new;
end;
$$;

create trigger fill_contribution
before insert on public.contributions
for each row execute function private.fill_contribution();

create function private.fill_attendance()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.event_id is not null then
    select point_key, event_date into new.point_key, new.booked_on
    from public.events
    where id = new.event_id;
  end if;
  new.points := private.points_for(new.point_key, 'attendance');
  return new;
end;
$$;

create trigger fill_attendance
before insert on public.attendances
for each row execute function private.fill_attendance();

create function private.check_event()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  perform private.points_for(new.point_key, 'attendance');
  if tg_op = 'UPDATE'
    and (new.point_key, new.event_date) is distinct from (old.point_key, old.event_date)
    and exists (select from public.attendances where event_id = new.id)
  then
    raise exception 'Art und Datum lassen sich nicht mehr ändern, weil es schon Check-ins gibt.';
  end if;
  return new;
end;
$$;

create trigger check_event
before insert or update on public.events
for each row execute function private.check_event();

-- Balance per member. security_invoker: the reader's own access rules apply.
create view public.member_balances with (security_invoker = true) as
with per_semester as (
  -- Rule 2: only the best role of a semester counts.
  select member_id, semester_id, max(points) as points
  from public.contributions
  group by member_id, semester_id
),
totals as (
  select
    m.id as member_id,
    coalesce((select sum(points) from per_semester s where s.member_id = m.id), 0)::integer
      as contribution_earned,
    coalesce((select sum(points) from public.attendances a where a.member_id = m.id), 0)::integer
      as attendance_earned,
    coalesce((select sum(contribution_used) from public.certificates c where c.member_id = m.id), 0)::integer
      as contribution_used,
    coalesce((select sum(attendance_used) from public.certificates c where c.member_id = m.id), 0)::integer
      as attendance_used
  from public.members m
),
available as (
  select
    *,
    contribution_earned - contribution_used as contribution_available,
    attendance_earned - attendance_used as attendance_available,
    -- Rule 4: at most 50 points per certificate come from attendance.
    least(attendance_earned - attendance_used, 50) as attendance_countable
  from totals
)
select
  *,
  greatest(100 - attendance_countable - contribution_available, 0) as points_missing,
  contribution_available >= 100 - attendance_countable as certificate_possible
from available;

-- Points already used for a certificate must stay covered by bookings.
create function private.guard_balance()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- The lock keeps this check and issue_certificate from overlapping.
  perform from public.members where id = old.member_id for update;
  if not found then
    return null; -- The member itself is being deleted.
  end if;
  if exists (
    select from public.member_balances
    where member_id = old.member_id
      and (contribution_available < 0 or attendance_available < 0)
  ) then
    raise exception 'Diese Buchung steckt schon in einem Zertifikat und kann nicht gelöscht werden.';
  end if;
  return null;
end;
$$;

create trigger guard_balance
after delete on public.contributions
for each row execute function private.guard_balance();

create trigger guard_balance
after delete on public.attendances
for each row execute function private.guard_balance();
