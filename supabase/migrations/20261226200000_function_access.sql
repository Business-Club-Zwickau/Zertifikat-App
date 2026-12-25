-- The functions in supabase/functions sign in as service_role. Supabase no longer
-- opens tables for it by default, so they get exactly the columns they use.
grant select (id, auth_user_id, name, email, role, active, left_on) on public.members to service_role;
grant select (id, member_id, kind, certificate_number, created_at, emailed_at), update (emailed_at)
  on public.notifications to service_role;
