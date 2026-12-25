-- Certificate process: created (waiting for signature) -> issued (signed scan
-- uploaded), or cancelled. Members can only read.

alter table public.certificates rename column issued_on to created_on;
alter table public.certificates
  add column scan_path text unique,
  add column issued_at timestamptz,
  add column cancelled_at timestamptz,
  -- Issued means: there is a signed scan. Cancelling removes the scan.
  add check (
    case when cancelled_at is null
      then (scan_path is null) = (issued_at is null)
      else scan_path is null
    end
  );

-- Same view as before, but cancelled certificates no longer use up points.
create or replace view public.member_balances with (security_invoker = true) as
with per_semester as (
  -- Rule 2: only the best role of a semester counts.
  select member_id, semester_id, max(points) as points
  from public.contributions
  group by member_id, semester_id
),
used as (
  select member_id, sum(contribution_used) as contribution, sum(attendance_used) as attendance
  from public.certificates
  where cancelled_at is null
  group by member_id
),
totals as (
  select
    m.id as member_id,
    coalesce((select sum(points) from per_semester s where s.member_id = m.id), 0)::integer
      as contribution_earned,
    coalesce((select sum(points) from public.attendances a where a.member_id = m.id), 0)::integer
      as attendance_earned,
    coalesce(u.contribution, 0)::integer as contribution_used,
    coalesce(u.attendance, 0)::integer as attendance_used
  from public.members m
  left join used u on u.member_id = m.id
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

-- Messages for members. Shown in the app now; "emailed_at" is for the
-- function supabase/functions/send-emails, which is not switched on yet.
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  kind text not null check (kind in ('certificate_created', 'certificate_issued', 'certificate_cancelled')),
  certificate_number integer not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  emailed_at timestamptz
);
create index on public.notifications (member_id);

alter table public.notifications enable row level security;
revoke all on public.notifications from public, anon, authenticated;
grant select, update (read_at) on public.notifications to authenticated;
create policy "members read own" on public.notifications for select to authenticated
  using (member_id = (select private.current_member_id()));
create policy "members mark own as read" on public.notifications for update to authenticated
  using (member_id = (select private.current_member_id()))
  with check (member_id = (select private.current_member_id()));

-- Private storage for signed scans: <member id>/<certificate id>.<pdf|jpg|png>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('certificates', 'certificates', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png']);

create policy "admins manage certificate scans" on storage.objects for all to authenticated
  using (bucket_id = 'certificates' and (select private.is_admin()))
  with check (bucket_id = 'certificates' and (select private.is_admin()));
-- The scan becomes readable once it belongs to an issued certificate.
create policy "members read own certificate scans" on storage.objects for select to authenticated
  using (
    bucket_id = 'certificates'
    and exists (
      select from public.certificates c
      where c.scan_path = objects.name and c.member_id = (select private.current_member_id())
    )
  );

-- Replaces issue_certificate.
drop function public.issue_certificate(uuid);

-- Rule 5: use t = min(attendance, 50) and m = 100 - t; the rest stays.
create function public.create_certificate(p_member_id uuid)
returns public.certificates
language plpgsql security definer set search_path = ''
as $$
declare
  v_balance public.member_balances;
  v_number integer;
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

  update private.certificate_counter set last_number = last_number + 1
  returning last_number into v_number;

  insert into public.certificates (number, member_id, attendance_used, contribution_used)
  values (v_number, p_member_id, v_balance.attendance_countable, 100 - v_balance.attendance_countable)
  returning * into v_certificate;

  insert into public.notifications (member_id, kind, certificate_number)
  values (p_member_id, 'certificate_created', v_number);
  return v_certificate;
end;
$$;

-- Marks a certificate as issued after its signed scan was uploaded.
create function public.attach_certificate_scan(p_certificate_id uuid, p_path text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_certificate public.certificates;
begin
  if not private.is_admin() then
    raise exception 'Nur der Vorstand kann Scans hinterlegen.';
  end if;
  select * into v_certificate from public.certificates where id = p_certificate_id for update;
  if not found or v_certificate.cancelled_at is not null then
    raise exception 'Dieses Zertifikat gibt es nicht oder es ist storniert.';
  end if;
  if p_path is null or p_path not in (
    v_certificate.member_id || '/' || v_certificate.id || '.pdf',
    v_certificate.member_id || '/' || v_certificate.id || '.jpg',
    v_certificate.member_id || '/' || v_certificate.id || '.png'
  ) or not exists (select from storage.objects where bucket_id = 'certificates' and name = p_path) then
    raise exception 'Der Scan ist nicht angekommen. Lade ihn noch einmal hoch.';
  end if;

  update public.certificates
  set scan_path = p_path, issued_at = coalesce(issued_at, now())
  where id = p_certificate_id;

  -- Only once, not again when the scan is replaced.
  if v_certificate.issued_at is null then
    insert into public.notifications (member_id, kind, certificate_number)
    values (v_certificate.member_id, 'certificate_issued', v_certificate.number);
  end if;
end;
$$;

-- Cancelling gives the points back; the number stays used.
create function public.cancel_certificate(p_certificate_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_certificate public.certificates;
begin
  if not private.is_admin() then
    raise exception 'Nur der Vorstand kann Zertifikate stornieren.';
  end if;
  select * into v_certificate from public.certificates where id = p_certificate_id for update;
  if not found or v_certificate.cancelled_at is not null then
    raise exception 'Dieses Zertifikat gibt es nicht oder es ist schon storniert.';
  end if;
  -- Files can only be deleted through the storage service, so the app does that first.
  if exists (
    select from storage.objects
    where bucket_id = 'certificates'
      and name like v_certificate.member_id || '/' || v_certificate.id || '.%'
  ) then
    raise exception 'Der hochgeladene Scan muss zuerst gelöscht werden.';
  end if;

  update public.certificates set cancelled_at = now(), scan_path = null where id = p_certificate_id;
  insert into public.notifications (member_id, kind, certificate_number)
  values (v_certificate.member_id, 'certificate_cancelled', v_certificate.number);
end;
$$;

-- Deleting a member must not leave scans behind.
create function private.require_scans_deleted()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (
    select from storage.objects where bucket_id = 'certificates' and name like old.id || '/%'
  ) then
    raise exception 'Zuerst müssen die unterschriebenen Zertifikate dieses Mitglieds gelöscht werden.';
  end if;
  return old;
end;
$$;

create trigger require_scans_deleted
before delete on public.members
for each row execute function private.require_scans_deleted();

revoke all on function
  private.require_scans_deleted(), public.create_certificate(uuid),
  public.attach_certificate_scan(uuid, text), public.cancel_certificate(uuid)
  from public, anon, authenticated;
grant execute on function
  public.create_certificate(uuid), public.attach_certificate_scan(uuid, text), public.cancel_certificate(uuid)
  to authenticated;
