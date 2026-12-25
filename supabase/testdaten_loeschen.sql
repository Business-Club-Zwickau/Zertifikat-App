-- Einmal vor dem Start im SQL-Editor von Supabase ausführen (siehe UMZUG_DOMAIN.md).
-- Löscht alle Events, Punkte, Zertifikate, Semester und Teams sowie alle
-- Mitglieder außer den aktiven Admins. Das lässt sich nicht rückgängig machen.
-- Der Bereich „Verein“ und die Punktwerte bleiben. Die Nummern der Zertifikate beginnen wieder bei 001.
--
-- Vorher unter Storage die Ordner in "certificates" und den Ordner "events" in
-- "content" löschen. Fehlt das, bricht dieses Skript ab und ändert nichts.
begin;

do $$
begin
  if exists (
    select from storage.objects
    where bucket_id = 'certificates' or (bucket_id = 'content' and name like 'events/%')
  ) then
    raise exception 'Lösche zuerst die Dateien unter Storage: alles in "certificates" und "events" in "content".';
  end if;
end;
$$;

delete from public.certificates where true;
delete from public.attendances where true;
delete from public.events where true;
delete from public.notifications where true;
delete from public.contributions where true;
delete from public.teams where true;
delete from public.semesters where true;
delete from public.members where not (role = 'admin' and active);
delete from public.certificate_records where true;
delete from public.cleanup_runs where true;
delete from private.certificate_counter where true;

commit;
