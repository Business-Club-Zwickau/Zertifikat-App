-- Administration: admins may delete members, but one active admin must remain.

grant delete on public.members to authenticated;

create function private.keep_one_admin()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- The lock covers two admins removing each other at the same moment.
  perform from public.members where role = 'admin' and active for update;
  if not found then
    raise exception 'Das ist der letzte aktive Admin. Ernenne zuerst jemand anderen zum Admin.';
  end if;
  return null;
end;
$$;

create trigger keep_one_admin_on_delete
after delete on public.members
for each row when (old.role = 'admin' and old.active)
execute function private.keep_one_admin();

create trigger keep_one_admin_on_update
after update of role, active on public.members
for each row when (old.role = 'admin' and old.active)
execute function private.keep_one_admin();

revoke all on all functions in schema private from public, anon;
