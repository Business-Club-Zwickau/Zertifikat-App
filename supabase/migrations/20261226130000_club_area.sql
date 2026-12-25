-- The area "Verein": contacts, WhatsApp link and documents. Admins maintain
-- it, members read it. The repository is public, so all of this lives here.

alter table public.club_settings
  add column whatsapp_url text not null default ''
  check (whatsapp_url = '' or whatsapp_url like 'https://%');
grant update (whatsapp_url) on public.club_settings to authenticated;

create table public.club_contacts (
  id uuid primary key default gen_random_uuid(),
  name text not null check (trim(name) <> ''),
  task text not null check (trim(task) <> ''),
  email text not null default '',
  created_at timestamptz not null default now()
);

create table public.club_documents (
  id uuid primary key default gen_random_uuid(),
  title text not null check (trim(title) <> ''),
  path text not null unique check (path like 'club/%.pdf'),
  updated_at timestamptz not null default now()
);

create function private.check_club_document()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select from storage.objects where bucket_id = 'content' and name = new.path) then
    raise exception 'Die Datei ist nicht angekommen. Lade sie noch einmal hoch.';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger check_club_document
before insert or update of path on public.club_documents
for each row execute function private.check_club_document();
create trigger require_content_deleted
before delete on public.club_documents
for each row execute function private.require_content_deleted();

-- Rights
revoke all on public.club_contacts, public.club_documents from public, anon, authenticated;
grant select, insert (name, task, email), update (name, task, email), delete on public.club_contacts to authenticated;
grant select, insert (title, path), update (title, path), delete on public.club_documents to authenticated;
alter table public.club_contacts enable row level security;
alter table public.club_documents enable row level security;

create policy "members read" on public.club_contacts for select to authenticated
  using ((select private.current_member_id()) is not null);
create policy "admins manage" on public.club_contacts for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "members read" on public.club_documents for select to authenticated
  using ((select private.current_member_id()) is not null);
create policy "admins manage" on public.club_documents for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "admins manage club files" on storage.objects for all to authenticated
  using (bucket_id = 'content' and name like 'club/%' and (select private.is_admin()))
  with check (bucket_id = 'content' and name like 'club/%' and (select private.is_admin()));
create policy "members read club files" on storage.objects for select to authenticated
  using (bucket_id = 'content' and exists (select from public.club_documents d where d.path = objects.name));

revoke all on function private.check_club_document() from public, anon, authenticated;
