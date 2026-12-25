-- Supabase refuses every UPDATE and DELETE without WHERE that comes from the app
-- (extension "safeupdate"). Only change: "where only_row" for the running number.
create or replace function public.create_certificate(p_member_id uuid)
returns public.certificates
language plpgsql security definer set search_path = ''
as $$
declare
  v_balance public.member_balances;
  v_number integer;
  v_certificate public.certificates;
begin
  if not private.is_admin() then
    raise exception 'Nur der Vorstand kann Zertifikate erstellen.';
  end if;
  if p_member_id = private.current_member_id() then
    raise exception 'Dein eigenes Zertifikat muss ein anderer Admin erstellen.';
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
  where only_row
  returning last_number into v_number;

  insert into public.certificates (number, member_id, attendance_used, contribution_used)
  values (v_number, p_member_id, v_balance.attendance_countable, 100 - v_balance.attendance_countable)
  returning * into v_certificate;

  insert into public.notifications (member_id, kind, certificate_number)
  values (p_member_id, 'certificate_created', v_number);
  return v_certificate;
end;
$$;
