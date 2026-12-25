-- A portrait for each contact in the area "Verein". Same private storage and
-- the same rules as for the documents there.

alter table public.club_contacts
  add column photo_path text unique check (photo_path like 'club/%.jpg');
grant insert (photo_path), update (photo_path) on public.club_contacts to authenticated;

create function private.check_contact_photo()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.photo_path is not null
    and not exists (select from storage.objects where bucket_id = 'content' and name = new.photo_path)
  then
    raise exception 'Das Bild ist nicht angekommen. Lade es noch einmal hoch.';
  end if;
  return new;
end;
$$;
create trigger check_contact_photo
before insert or update of photo_path on public.club_contacts
for each row execute function private.check_contact_photo();

-- Now also for contacts, whose column has another name.
create or replace function private.require_content_deleted()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (
    select from storage.objects
    where bucket_id = 'content'
      and case tg_table_name
        when 'events' then name like 'events/' || old.id || '/%'
        when 'club_contacts' then name = to_jsonb(old) ->> 'photo_path'
        else name = to_jsonb(old) ->> 'path'
      end
  ) then
    raise exception 'Zuerst müssen die Bilder und Dokumente aus dem Speicher gelöscht werden.';
  end if;
  return old;
end;
$$;
create trigger require_content_deleted
before delete on public.club_contacts
for each row execute function private.require_content_deleted();

create policy "members read contact photos" on storage.objects for select to authenticated
  using (bucket_id = 'content' and exists (select from public.club_contacts c where c.photo_path = objects.name));

revoke all on function private.check_contact_photo() from public, anon, authenticated;
