-- Recap of an event: text, up to 3 images, documents. The files are private.

alter table public.event_details
  add column recap text not null default '',
  add column recap_links text not null default '';
grant update (recap, recap_links) on public.event_details to authenticated;

create table public.event_files (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  kind text not null check (kind in ('image', 'document')),
  title text not null default '',
  path text not null unique,
  created_at timestamptz not null default now(),
  check (path like 'events/' || event_id || '/%'),
  check (
    case kind when 'image' then path like '%.jpg' else path like '%.pdf' and trim(title) <> '' end
  )
);
create index on public.event_files (event_id);

-- Settings of the club, a single row. The address for objections to photos.
create table public.club_settings (
  only_row boolean primary key default true check (only_row),
  contact_email text not null default ''
);
insert into public.club_settings default values;

-- Files lie under events/<event id>/. Limits as in the app.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('content', 'content', false, 10485760, array['application/pdf', 'image/jpeg']);

create function private.check_event_file()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select from storage.objects where bucket_id = 'content' and name = new.path) then
    raise exception 'Die Datei ist nicht angekommen. Lade sie noch einmal hoch.';
  end if;
  if new.kind = 'image' then
    -- One upload at a time per event, so that the limit holds.
    perform from public.event_details where event_id = new.event_id for update;
    if (select count(*) from public.event_files where event_id = new.event_id and kind = 'image') >= 3 then
      raise exception 'Mehr als 3 Bilder je Event gehen nicht. Lösche zuerst eines.';
    end if;
  end if;
  return new;
end;
$$;
create trigger check_event_file
before insert on public.event_files
for each row execute function private.check_event_file();

-- Files can only be deleted through the storage service, so the app does that
-- first. These triggers make sure that nothing is left behind.
create function private.require_content_deleted()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (
    select from storage.objects
    where bucket_id = 'content'
      and case tg_table_name when 'events' then name like 'events/' || old.id || '/%' else name = to_jsonb(old) ->> 'path' end
  ) then
    raise exception 'Zuerst müssen die Bilder und Dokumente aus dem Speicher gelöscht werden.';
  end if;
  return old;
end;
$$;
create trigger require_content_deleted
before delete on public.event_files
for each row execute function private.require_content_deleted();
create trigger require_content_deleted
before delete on public.events
for each row execute function private.require_content_deleted();

-- Rights
revoke all on public.event_files, public.club_settings from public, anon, authenticated;
grant select, insert (event_id, kind, title, path), delete on public.event_files to authenticated;
grant select, update (contact_email) on public.club_settings to authenticated;
alter table public.event_files enable row level security;
alter table public.club_settings enable row level security;

create policy "editors manage" on public.event_files for all to authenticated
  using ((select private.is_editor())) with check ((select private.is_editor()));
create policy "members read published" on public.event_files for select to authenticated
  using ((select private.current_member_id()) is not null and private.event_is_published(event_id));

create policy "members read" on public.club_settings for select to authenticated
  using ((select private.current_member_id()) is not null);
create policy "admins change" on public.club_settings for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "editors manage event files" on storage.objects for all to authenticated
  using (bucket_id = 'content' and name like 'events/%' and (select private.is_editor()))
  with check (bucket_id = 'content' and name like 'events/%' and (select private.is_editor()));
-- The rules of "event_files" apply here as well.
create policy "members read event files" on storage.objects for select to authenticated
  using (bucket_id = 'content' and exists (select from public.event_files f where f.path = objects.name));

revoke all on function private.check_event_file(), private.require_content_deleted()
  from public, anon, authenticated;
