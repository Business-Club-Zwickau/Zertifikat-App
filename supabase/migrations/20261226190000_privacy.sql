-- Data protection: deadlines for deleting, date of leaving, consent for phone
-- numbers and portraits, proof of certificates, voluntary points.

create function private.today()
returns date
language sql stable set search_path = ''
as $$
  select (now() at time zone 'Europe/Berlin')::date
$$;

-- ---------- Deadlines, all in one place ----------
-- The privacy page names the same periods. "lead_days": deleted this much
-- earlier, so that a failed night does not break the promise.
create table public.retention_periods (
  key text primary key check (key in ('rsvps', 'event_images', 'former_members', 'certificate_records')),
  amount integer not null check (amount > 0),
  unit text not null check (unit in ('weeks', 'months', 'years')),
  lead_days integer not null default 0 check (lead_days between 0 and 14)
);
insert into public.retention_periods (key, amount, unit, lead_days) values
  ('rsvps', 4, 'weeks', 3),
  ('event_images', 3, 'years', 3),
  ('former_members', 12, 'months', 3),
  ('certificate_records', 5, 'years', 0);

create function private.is_expired(p_key text, p_since date)
returns boolean
language sql stable set search_path = ''
as $$
  select coalesce(
    (select (p_since + (amount || ' ' || unit)::interval)::date - lead_days <= private.today()
     from public.retention_periods where key = p_key),
    false
  )
$$;

-- ---------- Leaving the club ----------
-- The last day as a member. Afterwards there is no access any more; the data
-- stays until the deadline, so that a certificate can still be issued.
alter table public.members
  add column left_on date,
  add column collects_points boolean not null default true;
grant update (left_on, collects_points) on public.members to authenticated;

create or replace function private.current_member_id()
returns uuid
language sql stable security definer set search_path = ''
as $$
  select id from public.members
  where auth_user_id = auth.uid() and active and (left_on is null or left_on >= private.today())
$$;

create or replace function private.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select from public.members where id = private.current_member_id() and role = 'admin'
  )
$$;

create or replace function private.is_editor()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select from public.members where id = private.current_member_id() and role in ('editor', 'admin')
  )
$$;

-- An admin with a date of leaving does not count as the one who stays.
create or replace function private.keep_one_admin()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- The lock covers two admins removing each other at the same moment.
  perform from public.members where role = 'admin' and active and left_on is null for update;
  if not found then
    raise exception 'Das ist der letzte aktive Admin. Ernenne zuerst jemand anderen zum Admin.';
  end if;
  return null;
end;
$$;
drop trigger keep_one_admin_on_update on public.members;
create trigger keep_one_admin_on_update
after update of role, active, left_on on public.members
for each row when (old.role = 'admin' and old.active)
execute function private.keep_one_admin();

-- ---------- Points are voluntary ----------
create function private.check_collects_points()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select from public.members where id = new.member_id and not collects_points) then
    if new.member_id = private.current_member_id() then
      raise exception 'Das Punktesammeln ist für dich abgeschaltet. Du brauchst nicht einzuchecken.';
    end if;
    raise exception 'Für dieses Mitglied ist das Punktesammeln abgeschaltet.';
  end if;
  return new;
end;
$$;
create trigger check_collects_points
before insert on public.attendances
for each row execute function private.check_collects_points();
create trigger check_collects_points
before insert on public.contributions
for each row execute function private.check_collects_points();

-- ---------- Proof of certificates ----------
-- So far this list began when a member was deleted. Now every issued
-- certificate gets its entry at once, and keeps it for the period above.
drop trigger keep_issued_certificates on public.members;
drop function private.keep_issued_certificates();
alter table public.former_certificates rename to certificate_records;
alter table public.certificate_records rename column created_on to issued_on;

create function private.record_certificate()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.cancelled_at is not null then
    delete from public.certificate_records where number = new.number;
  elsif old.issued_at is null and new.issued_at is not null then
    -- The date that is printed on the certificate.
    insert into public.certificate_records (number, name, issued_on)
    select new.number, name, new.created_on from public.members where id = new.member_id;
  end if;
  return null;
end;
$$;
create trigger record_certificate
after update of issued_at, cancelled_at on public.certificates
for each row execute function private.record_certificate();

insert into public.certificate_records (number, name, issued_on)
select c.number, m.name, c.created_on
from public.certificates c
join public.members m on m.id = c.member_id
where c.issued_at is not null and c.cancelled_at is null
on conflict do nothing;

-- ---------- Contacts: phone and portrait only with consent ----------
create table public.club_contact_details (
  contact_id uuid primary key references public.club_contacts (id) on delete cascade,
  consent_on date,
  phone text not null default '' check (phone ~ '^(\+[1-9][0-9]{6,14})?$'),
  photo_path text unique check (photo_path like 'club/%.jpg')
);
insert into public.club_contact_details (contact_id, phone, photo_path)
select id, phone, photo_path from public.club_contacts where phone <> '' or photo_path is not null;
-- What was there before has no date yet: it is kept, but only admins see it.
-- Everything written from now on needs the date.
alter table public.club_contact_details
  add constraint consent_first check (consent_on is not null) not valid;

drop policy "members read contact photos" on storage.objects;
drop trigger check_contact_photo on public.club_contacts;
drop trigger require_content_deleted on public.club_contacts;
alter table public.club_contacts drop column phone, drop column photo_path;

create trigger check_contact_photo
before insert or update of photo_path on public.club_contact_details
for each row execute function private.check_contact_photo();

create or replace function private.require_content_deleted()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (
    select from storage.objects
    where bucket_id = 'content'
      and case tg_table_name
        when 'events' then name like 'events/' || (to_jsonb(old) ->> 'id') || '/%'
        when 'club_contact_details' then name = to_jsonb(old) ->> 'photo_path'
        else name = to_jsonb(old) ->> 'path'
      end
  ) then
    raise exception 'Zuerst müssen die Bilder und Dokumente aus dem Speicher gelöscht werden.';
  end if;
  return old;
end;
$$;
create trigger require_content_deleted
before delete on public.club_contact_details
for each row execute function private.require_content_deleted();

revoke all on public.club_contact_details, public.retention_periods from public, anon, authenticated;
grant select, insert, update, delete on public.club_contact_details to authenticated;
grant select on public.retention_periods to authenticated;
alter table public.club_contact_details enable row level security;
alter table public.retention_periods enable row level security;
create policy "members read with consent" on public.club_contact_details for select to authenticated
  using ((select private.current_member_id()) is not null and consent_on <= (select private.today()));
create policy "admins manage" on public.club_contact_details for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admins read" on public.retention_periods for select to authenticated
  using ((select private.is_admin()));
-- The rules of "club_contact_details" apply here as well.
create policy "members read contact photos" on storage.objects for select to authenticated
  using (
    bucket_id = 'content'
    and exists (select from public.club_contact_details d where d.photo_path = objects.name)
  );

-- ---------- Deleting every night ----------
-- Files can only be deleted through the storage service. So the function
-- supabase/functions/cleanup does the work, with the functions below.

create table public.cleanup_runs (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  rsvps integer not null default 0,
  event_images integer not null default 0,
  members integer not null default 0,
  certificate_records integer not null default 0,
  -- No names in here.
  errors text not null default ''
);
revoke all on public.cleanup_runs from public, anon, authenticated;
grant select on public.cleanup_runs to authenticated;
alter table public.cleanup_runs enable row level security;
create policy "admins read" on public.cleanup_runs for select to authenticated
  using ((select private.is_admin()));

-- The key lets the database call the function. The function enters its own
-- address when an admin starts it for the first time.
create table private.cleanup_access (
  only_row boolean primary key default true check (only_row),
  key text not null default encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')), 'hex'),
  function_url text
);
revoke all on private.cleanup_access from public, anon, authenticated;
alter table private.cleanup_access enable row level security;
insert into private.cleanup_access default values;

create function public.cleanup_key_valid(p_key text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select from private.cleanup_access where key = p_key)
$$;

-- Continues the run that the database began, or begins one.
create function public.cleanup_begin(p_run uuid, p_function_url text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_run uuid;
begin
  update private.cleanup_access set function_url = p_function_url where only_row;
  delete from public.cleanup_runs where started_at < now() - interval '90 days';
  select id into v_run from public.cleanup_runs where id = p_run and finished_at is null;
  if not found then
    insert into public.cleanup_runs default values returning id into v_run;
  end if;
  return v_run;
end;
$$;

create function private.expired_images()
returns setof public.event_files
language sql stable security definer set search_path = ''
as $$
  select f.*
  from public.event_files f
  join public.events e on e.id = f.event_id
  where f.kind = 'image' and private.is_expired('event_images', (e.ends_at at time zone 'Europe/Berlin')::date)
$$;

-- What has files and therefore goes one by one.
create function public.cleanup_due()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'images', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'path', path)), '[]') from private.expired_images()),
    'members', (
      select coalesce(jsonb_agg(id), '[]') from public.members where private.is_expired('former_members', left_on)
    )
  )
$$;

-- Checks the deadline again: a mistake in the function cannot delete too much.
create function public.cleanup_image(p_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.event_files where id in (select id from private.expired_images() where id = p_id);
  return found;
end;
$$;

create function public.cleanup_member(p_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.members where id = p_id and private.is_expired('former_members', left_on);
  return found;
end;
$$;

-- What has no files.
create function public.cleanup_rows()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_rsvps integer;
  v_records integer;
begin
  delete from public.rsvps r using public.events e
  where e.id = r.event_id and private.is_expired('rsvps', (e.ends_at at time zone 'Europe/Berlin')::date);
  get diagnostics v_rsvps = row_count;
  delete from public.certificate_records where private.is_expired('certificate_records', issued_on);
  get diagnostics v_records = row_count;
  delete from private.checkin_tickets where expires_at < now();
  return jsonb_build_object('rsvps', v_rsvps, 'certificate_records', v_records);
end;
$$;

create function public.cleanup_finish(p_run uuid, p_counts jsonb, p_errors text)
returns void
language sql security definer set search_path = ''
as $$
  update public.cleanup_runs set
    finished_at = now(),
    rsvps = coalesce((p_counts ->> 'rsvps')::integer, 0),
    event_images = coalesce((p_counts ->> 'event_images')::integer, 0),
    members = coalesce((p_counts ->> 'members')::integer, 0),
    certificate_records = coalesce((p_counts ->> 'certificate_records')::integer, 0),
    errors = p_errors
  where id = p_run
$$;

-- Called every night, see the next migration.
create function private.start_cleanup()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_run uuid;
  v_access private.cleanup_access;
begin
  insert into public.cleanup_runs default values returning id into v_run;
  select * into v_access from private.cleanup_access;
  if v_access.function_url is null then
    raise exception 'Die Löschfunktion ist noch nicht eingerichtet. Tippe einmal auf „Jetzt ausführen“.';
  end if;
  perform net.http_post(
    url := v_access.function_url,
    headers := jsonb_build_object('content-type', 'application/json', 'x-cleanup-key', v_access.key),
    body := jsonb_build_object('run', v_run),
    timeout_milliseconds := 60000
  );
exception when others then
  insert into public.cleanup_runs (finished_at, errors) values (now(), sqlerrm);
end;
$$;

revoke all on function
  private.check_collects_points(), private.record_certificate(), private.is_expired(text, date),
  private.expired_images(), private.start_cleanup(),
  public.cleanup_key_valid(text), public.cleanup_begin(uuid, text), public.cleanup_due(), public.cleanup_image(uuid),
  public.cleanup_member(uuid), public.cleanup_rows(), public.cleanup_finish(uuid, jsonb, text)
  from public, anon, authenticated;
revoke all on function private.today() from public, anon;
grant execute on function private.today() to authenticated;
grant execute on function
  public.cleanup_key_valid(text), public.cleanup_begin(uuid, text), public.cleanup_due(), public.cleanup_image(uuid),
  public.cleanup_member(uuid), public.cleanup_rows(), public.cleanup_finish(uuid, jsonb, text)
  to service_role;
