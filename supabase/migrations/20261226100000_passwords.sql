-- Members choose their own password. Strangers cannot register an address,
-- because sign-ups are switched off (enable_signup in supabase/config.toml).
-- check_auth_user still refuses addresses that belong to no active member.

drop trigger drop_password on auth.users;
drop function private.drop_password();

-- True until the signed-in person has chosen a password.
create function public.needs_password()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(encrypted_password, '') = '' from auth.users where id = auth.uid()
$$;
revoke all on function public.needs_password() from public, anon, authenticated;
grant execute on function public.needs_password() to authenticated;
