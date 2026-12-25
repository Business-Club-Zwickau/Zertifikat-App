-- Certificates list each contribution and each event, and have numbers like
-- "2028-001" that start again every year.

-- Numbers. Existing certificates keep theirs, with the year in front.
create function private.certificate_number(p_year integer, p_number integer)
returns text
language sql immutable set search_path = ''
as $$
  select p_year || '-' || lpad(p_number::text, greatest(length(p_number::text), 3), '0')
$$;

alter table private.certificate_counter rename to old_certificate_counter;
create table private.certificate_counter (
  year integer primary key,
  last_number integer not null
);
alter table private.certificate_counter enable row level security;
insert into private.certificate_counter (year, last_number)
select extract(year from created_on)::integer, max(number) from public.certificates group by 1;
-- Numbers of deleted certificates stay used as well.
insert into private.certificate_counter (year, last_number)
select extract(year from now() at time zone 'Europe/Berlin')::integer, last_number
from private.old_certificate_counter where last_number > 0
on conflict (year) do update set last_number = greatest(excluded.last_number, certificate_counter.last_number);
drop table private.old_certificate_counter;

alter table public.notifications alter column certificate_number type text using certificate_number::text;
update public.notifications n
set certificate_number = coalesce(
  (select private.certificate_number(extract(year from c.created_on)::integer, c.number)
   from public.certificates c where c.number::text = n.certificate_number),
  private.certificate_number(extract(year from n.created_at)::integer, n.certificate_number::integer)
)
where true;
alter table public.certificates alter column number type text
  using private.certificate_number(extract(year from created_on)::integer, number);

-- What is printed on the certificate. Fixed when it is created, so that later
-- changes, e.g. to the title of an event, do not alter it.
alter table public.certificates add column items jsonb not null default '[]' check (jsonb_typeof(items) = 'array');

-- The oldest entries that are on no other valid certificate, until the points
-- used are covered. An entry that is only needed in part appears here as a
-- whole; its remaining points count towards the next certificate.
create function private.certificate_items(p_member_id uuid, p_contribution integer, p_attendance integer)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  with valid as (
    select * from public.certificates
    where member_id = p_member_id and cancelled_at is null and items <> '[]'
  ),
  listed as (
    select item ->> 'ref' as ref from valid, jsonb_array_elements(items) item
  ),
  entries as (
    -- Rule 2: one role per semester, therefore the semester is the reference.
    select * from (
      select distinct on (c.semester_id)
        'contribution' as category, c.semester_id::text as ref, s.starts_on as day, c.created_at, c.points,
        jsonb_build_object('key', c.point_key, 'label', v.label, 'team', t.name, 'semester', s.label) as details
      from public.contributions c
      join public.semesters s on s.id = c.semester_id
      join public.point_values v on v.key = c.point_key
      left join public.teams t on t.id = c.team_id
      where c.member_id = p_member_id
      order by c.semester_id, c.points desc, c.created_at, c.id
    ) contributions
    union all
    select
      'attendance', a.id::text, a.booked_on, a.created_at, a.points,
      jsonb_build_object('key', a.point_key, 'label', v.label, 'title', e.title)
    from public.attendances a
    join public.point_values v on v.key = a.point_key
    left join public.events e on e.id = a.event_id
    where a.member_id = p_member_id
  ),
  needed as (
    select
      category,
      points_used
        + (select coalesce(sum(case category when 'contribution' then contribution_used else attendance_used end), 0) from valid)
        - (select coalesce(sum(points), 0) from entries e join listed using (ref) where e.category = u.category) as points
    from (values ('contribution', p_contribution), ('attendance', p_attendance)) u (category, points_used)
  ),
  open_entries as (
    select e.*,
      coalesce(sum(points) over (
        partition by category order by day, created_at, ref rows between unbounded preceding and 1 preceding
      ), 0) as before
    from entries e
    where not exists (select from listed l where l.ref = e.ref)
  )
  select coalesce(
    jsonb_agg(
      o.details || jsonb_build_object('category', o.category, 'ref', o.ref, 'day', o.day, 'points', o.points)
      order by o.category desc, o.day, o.created_at, o.ref
    ),
    '[]'
  )
  from open_entries o
  join needed n using (category)
  where o.before < n.points
$$;

-- Existing certificates get their list too, oldest first.
do $$
declare
  v_certificate public.certificates;
begin
  for v_certificate in
    select * from public.certificates where cancelled_at is null order by created_on, number
  loop
    update public.certificates
    set items = private.certificate_items(
      v_certificate.member_id, v_certificate.contribution_used, v_certificate.attendance_used
    )
    where id = v_certificate.id;
  end loop;
end;
$$;

create or replace function public.create_certificate(p_member_id uuid)
returns public.certificates
language plpgsql security definer set search_path = ''
as $$
declare
  v_balance public.member_balances;
  v_today date := (now() at time zone 'Europe/Berlin')::date;
  v_year integer := extract(year from v_today);
  v_number integer;
  v_contribution integer;
  v_certificate public.certificates;
begin
  if not private.is_admin() then
    raise exception 'Nur der Vorstand kann Zertifikate erstellen.';
  end if;
  if p_member_id = private.current_member_id() then
    raise exception 'Dein eigenes Zertifikat muss ein anderer Admin erstellen.';
  end if;

  -- One at a time per member, so points cannot be used twice.
  perform from public.members where id = p_member_id for update;
  if not found then
    raise exception 'Dieses Mitglied gibt es nicht.';
  end if;

  select * into v_balance from public.member_balances where member_id = p_member_id;
  if not v_balance.certificate_possible then
    raise exception 'Für ein Zertifikat fehlen noch % Punkte.', v_balance.points_missing;
  end if;

  insert into private.certificate_counter as counter (year, last_number) values (v_year, 1)
  on conflict (year) do update set last_number = counter.last_number + 1
  returning last_number into v_number;

  v_contribution := 100 - v_balance.attendance_countable;
  insert into public.certificates (number, member_id, created_on, attendance_used, contribution_used, items)
  values (
    private.certificate_number(v_year, v_number), p_member_id, v_today, v_balance.attendance_countable, v_contribution,
    private.certificate_items(p_member_id, v_contribution, v_balance.attendance_countable)
  )
  returning * into v_certificate;

  insert into public.notifications (member_id, kind, certificate_number)
  values (p_member_id, 'certificate_created', v_certificate.number);
  return v_certificate;
end;
$$;

revoke all on private.certificate_counter from public, anon, authenticated;
revoke all on function
  private.certificate_number(integer, integer), private.certificate_items(uuid, integer, integer)
  from public, anon, authenticated;

-- Same check as before, plus: what is printed on a valid certificate stays.
create or replace function private.guard_balance()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_old jsonb := to_jsonb(old);
begin
  -- The lock keeps this check and create_certificate from overlapping.
  perform from public.members where id = old.member_id for update;
  if not found then
    return null; -- The member itself is being deleted.
  end if;
  if exists (
    select from public.member_balances
    where member_id = old.member_id
      and (contribution_available < 0 or attendance_available < 0)
  ) or exists (
    select from public.certificates c, jsonb_array_elements(c.items) item
    where c.member_id = old.member_id
      and c.cancelled_at is null
      and item ->> 'key' = old.point_key
      and item ->> 'ref' = coalesce(v_old ->> 'semester_id', v_old ->> 'id')
  ) then
    raise exception 'Diese Buchung steckt schon in einem Zertifikat und kann nicht gelöscht werden.';
  end if;
  return null;
end;
$$;
