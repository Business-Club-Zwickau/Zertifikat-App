-- Tables. Only name, e-mail, points, bookings and certificates are stored.

-- Helpers live here; this schema is not reachable through the Supabase API.
create schema if not exists private;

create table public.members (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users (id) on delete set null,
  name text not null check (trim(name) <> ''),
  email text not null unique check (email = lower(trim(email)) and email like '%_@_%'),
  role text not null default 'member' check (role in ('member', 'admin')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.point_values (
  key text primary key,
  category text not null check (category in ('contribution', 'attendance')),
  label text not null,
  points integer not null check (points > 0),
  sort_order integer not null
);

insert into public.point_values (key, category, label, points, sort_order) values
  ('board', 'contribution', 'Vorstandsamt', 50, 1),
  ('team_lead', 'contribution', 'Teamleitung', 35, 2),
  ('team_member', 'contribution', 'Teammitglied', 25, 3),
  ('stock_exchange_license', 'attendance', 'Börsenführerschein bestanden', 20, 4),
  ('excursion_multi_day', 'attendance', 'Exkursion, mehrtägig', 15, 5),
  ('excursion_one_day', 'attendance', 'Exkursion, eintägig', 10, 6),
  ('workshop', 'attendance', 'Workshop', 5, 7),
  ('general_meeting', 'attendance', 'Mitgliederversammlung', 5, 8),
  ('talk', 'attendance', 'Vortrag', 3, 9);

create table public.semesters (
  id uuid primary key default gen_random_uuid(),
  label text not null unique check (trim(label) <> ''),
  starts_on date not null unique
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semesters (id),
  name text not null check (trim(name) <> ''),
  unique (semester_id, name),
  unique (id, semester_id)
);

create table public.team_members (
  team_id uuid not null references public.teams (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  primary key (team_id, member_id)
);
create index on public.team_members (member_id);

-- Confirmed work for the club. "points" keeps the value valid at booking time.
create table public.contributions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  semester_id uuid not null references public.semesters (id),
  team_id uuid,
  point_key text not null references public.point_values (key),
  points integer not null check (points > 0),
  confirmation_note text not null check (trim(confirmation_note) <> ''),
  created_at timestamptz not null default now(),
  -- A team can only be used in its own semester.
  foreign key (team_id, semester_id) references public.teams (id, semester_id),
  unique nulls not distinct (member_id, semester_id, point_key, team_id)
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (trim(title) <> ''),
  point_key text not null references public.point_values (key),
  event_date date not null,
  checkin_from timestamptz not null,
  checkin_until timestamptz not null,
  created_at timestamptz not null default now(),
  check (checkin_until > checkin_from)
);

-- Check-ins (with event) and special bookings (without event).
create table public.attendances (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  event_id uuid references public.events (id),
  point_key text not null references public.point_values (key),
  points integer not null check (points > 0),
  booked_on date not null default current_date,
  note text,
  created_at timestamptz not null default now(),
  -- Rule 6: at most one check-in per member and event.
  unique (member_id, event_id)
);
create index on public.attendances (event_id);

create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  number integer not null unique,
  member_id uuid not null references public.members (id) on delete cascade,
  issued_on date not null default current_date,
  attendance_used integer not null check (attendance_used between 0 and 50),
  contribution_used integer not null,
  check (attendance_used + contribution_used = 100)
);
create index on public.certificates (member_id);

-- A counter instead of max(number): numbers are never reused after a deletion.
create table private.certificate_counter (
  only_row boolean primary key default true check (only_row),
  last_number integer not null
);
insert into private.certificate_counter (last_number) values (0);
