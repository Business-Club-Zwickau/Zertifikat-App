-- Access rules: members read their own data, admins manage everything.

-- Both helpers bypass row level security on purpose, otherwise the policy on
-- "members" would call itself. Deactivated members count as unknown.
create function private.current_member_id()
returns uuid
language sql stable security definer set search_path = ''
as $$
  select id from public.members where auth_user_id = auth.uid() and active
$$;

create function private.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select from public.members
    where auth_user_id = auth.uid() and active and role = 'admin'
  )
$$;

-- Rule 5: use t = min(attendance, 50) and m = 100 - t; the rest stays.
create function public.issue_certificate(p_member_id uuid)
returns public.certificates
language plpgsql security definer set search_path = ''
as $$
declare
  v_balance public.member_balances;
  v_number integer;
  v_certificate public.certificates;
begin
  if not private.is_admin() then
    raise exception 'Nur der Vorstand kann Zertifikate ausstellen.';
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
  return v_certificate;
end;
$$;

-- Start from zero, whatever defaults the Supabase project has.
revoke all on all tables in schema public from public, anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all tables in schema private from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;

grant usage on schema private to authenticated;
grant execute on function
  private.current_member_id(), private.is_admin(), private.points_for(text, text)
  to authenticated;
grant execute on function public.issue_certificate(uuid) to authenticated;

grant select on all tables in schema public to authenticated;
grant insert (name, email, role), update (name, email, role, active) on public.members to authenticated;
grant update (label, points) on public.point_values to authenticated;
grant insert, update, delete on public.semesters, public.teams, public.events to authenticated;
grant insert, delete on public.team_members to authenticated;
-- "points" is missing on purpose: the database sets it.
grant insert (member_id, semester_id, team_id, point_key, confirmation_note), update (confirmation_note), delete
  on public.contributions to authenticated;
grant insert (member_id, event_id, point_key, booked_on, note), update (note), delete
  on public.attendances to authenticated;
-- Certificates are only created by issue_certificate.

alter table public.members enable row level security;
alter table public.point_values enable row level security;
alter table public.semesters enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.contributions enable row level security;
alter table public.events enable row level security;
alter table public.attendances enable row level security;
alter table public.certificates enable row level security;
alter table private.certificate_counter enable row level security;

create policy "admins manage" on public.members for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admins manage" on public.point_values for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admins manage" on public.semesters for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admins manage" on public.teams for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admins manage" on public.team_members for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admins manage" on public.contributions for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admins manage" on public.events for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admins manage" on public.attendances for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admins manage" on public.certificates for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- Personal data: own rows only.
create policy "members read own" on public.members for select to authenticated
  using (id = (select private.current_member_id()));
create policy "members read own" on public.team_members for select to authenticated
  using (member_id = (select private.current_member_id()));
create policy "members read own" on public.contributions for select to authenticated
  using (member_id = (select private.current_member_id()));
create policy "members read own" on public.attendances for select to authenticated
  using (member_id = (select private.current_member_id()));
create policy "members read own" on public.certificates for select to authenticated
  using (member_id = (select private.current_member_id()));

-- Nothing personal: readable for every active member.
create policy "members read" on public.point_values for select to authenticated
  using ((select private.current_member_id()) is not null);
create policy "members read" on public.semesters for select to authenticated
  using ((select private.current_member_id()) is not null);
create policy "members read" on public.teams for select to authenticated
  using ((select private.current_member_id()) is not null);
create policy "members read" on public.events for select to authenticated
  using ((select private.current_member_id()) is not null);
