-- Erfundene Daten, um die App vorzuführen oder in einem Testprojekt zu entwickeln.
-- Einspielen: npx supabase db query --remote --file supabase/vorfuehrdaten.sql
-- (oder den Inhalt in Supabase unter "SQL Editor" einfügen und ausführen).
--
-- Mia hat danach 95 Punkte: Ein Check-in bei einem Workshop macht das Zertifikat voll.
-- Noch einmal ausführen setzt alles auf den Anfang zurück und rückt die Termine nach.
-- Andere Mitglieder und Events bleiben unberührt. Wieder entfernen: testdaten_loeschen.sql.
begin;

create temporary table demo_member (email text primary key, name text, role text) on commit drop;
insert into demo_member values
  ('mia@example.org', 'Mia Muster', 'member'),
  ('rita@example.org', 'Rita Redaktion', 'editor'),
  ('ben@example.org', 'Ben Beispiel', 'member'),
  ('lea@example.org', 'Lea Probe', 'member'),
  ('tom@example.org', 'Tom Test', 'member');

-- Donnerstags, "week" zählt ab dieser Woche.
create temporary table demo_event (
  id uuid primary key, week integer, from_time time, hours integer, point_key text, title text, published boolean,
  location text, summary text, description text, recap text
) on commit drop;
insert into demo_event values
  ('00000000-0000-4000-8000-000000000001', -10, '17:00', 2, 'workshop', 'Workshop: Bewerben mit Köpfchen', true,
   'Hochschule, Seminarraum 1', '', '',
   'Zwei Stunden Lebenslauf-Check in kleinen Gruppen. Am Ende hatte jeder eine überarbeitete Fassung in der Hand.'),
  ('00000000-0000-4000-8000-000000000002', -8, '09:00', 8, 'excursion_one_day', 'Exkursion: Ein Tag in der Bank', true,
   'Treffpunkt Hauptbahnhof', '', '',
   'Vom Handelsraum bis zum Tresor: Wir durften überall hineinschauen und haben viele Fragen gestellt.'),
  ('00000000-0000-4000-8000-000000000003', -2, '18:00', 2, 'talk', 'Vortrag: Geld anlegen für Einsteiger', true,
   'Hochschule, Hörsaal 2', '', '',
   'Was ist ein ETF, was kostet er, und wann lohnt es sich anzufangen? Über 40 Gäste waren da, die Diskussion ging bis nach 21 Uhr.'),
  ('00000000-0000-4000-8000-000000000004', -1, '18:00', 2, 'talk', 'Vortrag: Gründen neben dem Studium', true,
   'Hochschule, Hörsaal 2', 'Eine Gründerin erzählt, was sie heute anders machen würde.', '', ''),
  ('00000000-0000-4000-8000-000000000005', 6, '18:00', 3, 'workshop', 'Planspiel: Ein Abend an der Börse', true,
   'Hochschule, Seminarraum 1', 'Handeln ohne Risiko: Wer hat am Ende das beste Depot?',
   E'Ihr startet in Teams mit Spielgeld und reagiert auf Nachrichten, die wir einspielen.\n\nVorkenntnisse braucht ihr nicht. Bringt einen Laptop pro Team mit.', ''),
  ('00000000-0000-4000-8000-000000000006', 10, '08:00', 34, 'excursion_multi_day', 'Exkursion nach Frankfurt', false,
   'Treffpunkt Hauptbahnhof', '', '', '');

do $$
begin
  if exists (
    select from public.certificates c join public.members m on m.id = c.member_id
    where m.email in (select email from demo_member) and c.cancelled_at is null
  ) then
    raise exception 'Storniere zuerst das Zertifikat aus der letzten Vorführung: Verwalten, Zertifikate.';
  end if;
  if exists (select from public.event_files where event_id = '00000000-0000-4000-8000-000000000004') then
    raise exception 'Lösche zuerst Bilder und Dokumente beim Event „Gründen neben dem Studium“.';
  end if;
end;
$$;

-- Spuren der letzten Vorführung
delete from public.certificates where member_id in (select m.id from public.members m join demo_member d using (email));
delete from public.notifications where member_id in (select m.id from public.members m join demo_member d using (email));
delete from public.attendances
where member_id in (select m.id from public.members m join demo_member d using (email))
  or event_id in (select id from demo_event)
  or event_id in (select id from public.events where title like '%(Vorführung)');
delete from public.contributions where member_id in (select m.id from public.members m join demo_member d using (email));
delete from public.rsvps
where member_id in (select m.id from public.members m join demo_member d using (email))
  or event_id in (select id from demo_event);
delete from public.events where title like '%(Vorführung)';

-- Mitglieder: vorhandene behalten ihr Konto zum Anmelden.
insert into public.members (name, email, role) select name, email, role from demo_member
on conflict (email) do update
set name = excluded.name, role = excluded.role, active = true, left_on = null, collects_points = true;

-- Events
insert into public.events (id, title, point_key, starts_at, ends_at, checkin_from, checkin_until, stand_checkin)
select id, title, point_key, starts, starts + hours * interval '1 hour',
  starts - interval '30 minutes', starts + interval '2 hours', point_key <> 'excursion_multi_day'
from (
  select *, (date_trunc('week', now() at time zone 'Europe/Berlin') + week * interval '1 week' + interval '3 days'
    + from_time) at time zone 'Europe/Berlin' as starts
  from demo_event
) e
on conflict (id) do update set
  title = excluded.title, point_key = excluded.point_key, starts_at = excluded.starts_at, ends_at = excluded.ends_at,
  checkin_from = excluded.checkin_from, checkin_until = excluded.checkin_until, stand_checkin = excluded.stand_checkin;
update public.event_details d
set published = e.published, location = e.location, summary = e.summary, description = e.description,
  recap = e.recap, recap_links = '', contact = 'Rita Redaktion, Marketing-Team'
from demo_event e where e.id = d.event_id;
-- Bilder zeigt die App nur, wenn sie vorher im Speicher unter events/<Nummer des Events>/ liegen.
insert into public.event_files (event_id, kind, title, path)
select e.id, 'image', '', o.name
from demo_event e join storage.objects o on o.bucket_id = 'content' and o.name like 'events/' || e.id || '/%.jpg'
where not exists (select from public.event_files f where f.path = o.name)
order by o.name;

-- Mitarbeit: Mia hat 25 + 35 = 60 Punkte.
insert into public.semesters (label, starts_on)
select * from (values ('WS 2025/26', date '2025-10-01'), ('SS 2026', '2026-04-01'), ('WS 2026/27', '2026-10-01')) s (label, day)
where not exists (select from public.semesters x where x.label = s.label);
insert into public.teams (semester_id, name)
select s.id, t.name from public.semesters s, (values ('Team Events'), ('Team Marketing')) t (name)
where s.label in ('WS 2025/26', 'SS 2026', 'WS 2026/27')
  and not exists (select from public.teams x where x.semester_id = s.id and x.name = t.name);
create temporary table demo_work (email text, semester text, team text, point_key text) on commit drop;
insert into demo_work values
  ('mia@example.org', 'WS 2025/26', 'Team Events', 'team_member'),
  ('mia@example.org', 'SS 2026', 'Team Events', 'team_lead'),
  ('mia@example.org', 'WS 2026/27', 'Team Events', null),
  ('rita@example.org', 'SS 2026', 'Team Marketing', 'team_member'),
  ('rita@example.org', 'WS 2026/27', 'Team Marketing', null),
  ('tom@example.org', 'WS 2026/27', 'Team Events', null),
  ('ben@example.org', 'SS 2026', null, 'board');
insert into public.team_members (team_id, member_id)
select t.id, m.id
from demo_work w
join public.members m using (email)
join public.semesters s on s.label = w.semester
join public.teams t on t.semester_id = s.id and t.name = w.team
on conflict do nothing;
-- Bestätigt wird am Ende des Semesters.
insert into public.contributions (member_id, semester_id, team_id, point_key, confirmation_note, created_at)
select m.id, s.id, t.id, w.point_key, 'Protokoll der Vorstandssitzung (erfunden)', s.starts_on + interval '5 months'
from demo_work w
join public.members m using (email)
join public.semesters s on s.label = w.semester
left join public.teams t on t.semester_id = s.id and t.name = w.team
where w.point_key is not null;

-- Teilnahme: Mia hat 20 + 10 + 5 = 35 Punkte.
insert into public.attendances (member_id, point_key, booked_on, note)
select id, 'stock_exchange_license', date '2026-06-15', 'Prüfung bestanden, Nachweis liegt vor'
from public.members where email = 'mia@example.org';
insert into public.attendances (member_id, event_id)
select m.id, e.id::uuid
from (values
  ('mia@example.org', '00000000-0000-4000-8000-000000000001'), ('lea@example.org', '00000000-0000-4000-8000-000000000001'),
  ('mia@example.org', '00000000-0000-4000-8000-000000000002'), ('tom@example.org', '00000000-0000-4000-8000-000000000002'),
  ('ben@example.org', '00000000-0000-4000-8000-000000000003'), ('lea@example.org', '00000000-0000-4000-8000-000000000003'),
  ('tom@example.org', '00000000-0000-4000-8000-000000000003'),
  ('ben@example.org', '00000000-0000-4000-8000-000000000004'), ('rita@example.org', '00000000-0000-4000-8000-000000000004')
) e (email, id) join public.members m using (email);

insert into public.rsvps (event_id, member_id)
select '00000000-0000-4000-8000-000000000005', id from public.members
where email in ('ben@example.org', 'lea@example.org', 'tom@example.org');

commit;
