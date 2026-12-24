-- Sign-in: only people the board has added, only by e-mail, never by password.
-- Triggers on auth.users instead of dashboard settings, so that everything is
-- in place after applying the migrations to a new project.

create function private.check_auth_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.email is not distinct from old.email then
    return new;
  end if;
  if not exists (select from public.members where email = lower(new.email) and active) then
    raise exception 'Diese E-Mail-Adresse gehört zu keinem aktiven Mitglied.';
  end if;
  return new;
end;
$$;

create trigger check_auth_user
before insert or update of email on auth.users
for each row execute function private.check_auth_user();

-- Otherwise a stranger could register a member's address with a password of
-- their own and wait until the member confirms it.
create function private.drop_password()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.encrypted_password := '';
  return new;
end;
$$;

create trigger drop_password
before insert or update of encrypted_password on auth.users
for each row execute function private.drop_password();

-- The first sign-in connects the login with the member.
create function private.link_auth_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.members set auth_user_id = new.id where email = lower(new.email);
  return null;
end;
$$;

create trigger link_auth_user
after insert on auth.users
for each row execute function private.link_auth_user();

-- A new address needs a new login; the old one must not keep access.
create function private.link_member()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.auth_user_id := (select id from auth.users where lower(email) = new.email);
  return new;
end;
$$;

create trigger link_member
before insert or update of email on public.members
for each row execute function private.link_member();

create function private.remove_old_login()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'DELETE' or new.auth_user_id is distinct from old.auth_user_id then
    delete from auth.users where id = old.auth_user_id;
  end if;
  return null;
end;
$$;

create trigger remove_old_login
after delete or update of email on public.members
for each row execute function private.remove_old_login();

revoke all on all functions in schema private from public, anon;
