-- Issued certificates can still be confirmed after their member was deleted:
-- only number, name and date stay, visible to admins.
create table public.former_certificates (
  number text primary key,
  name text not null,
  created_on date not null
);

alter table public.former_certificates enable row level security;
revoke all on public.former_certificates from public, anon, authenticated;
grant select, delete on public.former_certificates to authenticated;
create policy "admins read" on public.former_certificates for select to authenticated
  using ((select private.is_admin()));
-- Someone may demand that their entry is erased as well.
create policy "admins delete" on public.former_certificates for delete to authenticated
  using ((select private.is_admin()));

create function private.keep_issued_certificates()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.former_certificates (number, name, created_on)
  select number, old.name, created_on
  from public.certificates
  where member_id = old.id and issued_at is not null and cancelled_at is null;
  return old;
end;
$$;

create trigger keep_issued_certificates
before delete on public.members
for each row execute function private.keep_issued_certificates();

revoke all on function private.keep_issued_certificates() from public, anon, authenticated;
