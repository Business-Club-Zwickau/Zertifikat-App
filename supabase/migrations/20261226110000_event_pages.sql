-- Event pages: editorial texts apart from what decides about points, the role
-- "editor", drafts, and members saying that they will come.

alter table public.members drop constraint members_role_check;
alter table public.members add constraint members_role_check check (role in ('member', 'editor', 'admin'));

-- Admins may do everything editors may.
create function private.is_editor()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select from public.members
    where auth_user_id = auth.uid() and active and role in ('editor', 'admin')
  )
$$;

-- "events" keeps what only admins decide: title, type, dates, check-in window.
alter table public.events add column starts_at timestamptz, add column ends_at timestamptz;
update public.events set starts_at = checkin_from, ends_at = checkin_until where starts_at is null;
alter table public.events
  alter column starts_at set not null,
  alter column ends_at set not null,
  add check (ends_at > starts_at);

-- "event_date" (the date of the points) now follows from the start.
create or replace function private.check_event()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  perform private.points_for(new.point_key, 'attendance');
  new.starts_at := coalesce(new.starts_at, new.checkin_from);
  new.ends_at := coalesce(new.ends_at, new.checkin_until);
  new.event_date := (new.starts_at at time zone 'Europe/Berlin')::date;
  if tg_op = 'UPDATE'
    and (new.point_key, new.event_date) is distinct from (old.point_key, old.event_date)
    and exists (select from public.attendances where event_id = new.id)
  then
    raise exception 'Art und Datum lassen sich nicht mehr ändern, weil es schon Check-ins gibt.';
  end if;
  return new;
end;
$$;

-- What editors maintain. Row level security protects rows, not columns,
-- therefore a table of its own.
create table public.event_details (
  event_id uuid primary key references public.events (id) on delete cascade,
  published boolean not null default false,
  summary text not null default '',
  description text not null default '',
  location text not null default '',
  contact text not null default ''
);
-- Members could see all existing events so far.
insert into public.event_details (event_id, published) select id, true from public.events;

create function private.create_event_details()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.event_details (event_id) values (new.id);
  return null;
end;
$$;
create trigger create_event_details
after insert on public.events
for each row execute function private.create_event_details();

create function private.event_is_published(p_event_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select from public.event_details where event_id = p_event_id and published)
$$;

create table public.rsvps (
  event_id uuid not null references public.events (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, member_id)
);
create index on public.rsvps (member_id);

-- Nobody loses sight of an event that they are part of already.
create function private.keep_published()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select from public.rsvps where event_id = new.event_id)
    or exists (select from public.attendances where event_id = new.event_id)
  then
    raise exception 'Zurückziehen geht nicht mehr, es gibt schon Zusagen oder Check-ins.';
  end if;
  return new;
end;
$$;
create trigger keep_published
before update of published on public.event_details
for each row when (old.published and not new.published)
execute function private.keep_published();

create function private.require_published()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.event_id is not null and not private.event_is_published(new.event_id) then
    raise exception 'Diese Veranstaltung ist noch ein Entwurf. Veröffentliche sie zuerst.';
  end if;
  return new;
end;
$$;
create trigger require_published
before insert on public.attendances
for each row execute function private.require_published();

-- "I will come", possible until the event starts.
create function public.set_rsvp(p_event_id uuid, p_attending boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_member_id uuid := private.current_member_id();
begin
  if v_member_id is null then
    raise exception 'Dein Zugang ist nicht aktiv. Wende dich bitte an den Vorstand.';
  end if;
  if not private.event_is_published(p_event_id) then
    raise exception 'Diese Veranstaltung gibt es nicht.';
  end if;
  if exists (select from public.events where id = p_event_id and starts_at <= now()) then
    raise exception 'Die Veranstaltung hat schon begonnen. Zusagen und Absagen geht nicht mehr.';
  end if;
  if p_attending then
    insert into public.rsvps (event_id, member_id) values (p_event_id, v_member_id) on conflict do nothing;
  else
    delete from public.rsvps where event_id = p_event_id and member_id = v_member_id;
  end if;
end;
$$;

-- The number is for everybody, the names are not. The API offers this as a
-- column "rsvp_count" of events.
create function public.rsvp_count(p_event public.events)
returns integer
language sql stable security definer set search_path = ''
as $$
  select count(*)::integer
  from public.rsvps r
  join public.members m on m.id = r.member_id and m.active
  where r.event_id = p_event.id and private.current_member_id() is not null
$$;

-- Now also with the number of members who said they would come.
drop function public.checkin_display(uuid);
create function public.checkin_display(p_event_id uuid)
returns table (code text, checkins integer, rsvps integer)
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Nur der Vorstand kann den QR-Code anzeigen.';
  end if;
  return query
    select
      case when now() between e.checkin_from and e.checkin_until and private.event_is_published(e.id)
        then private.checkin_code(e.id, private.checkin_period())
      end,
      (select count(*)::integer from public.attendances a where a.event_id = e.id),
      public.rsvp_count(e)
    from public.events e
    where e.id = p_event_id;
end;
$$;

-- Now also says which event it was, so that the app can open its page.
drop function public.check_in(uuid);
create function public.check_in(p_ticket uuid)
returns table (event_id uuid, title text, points integer, already_checked_in boolean)
language plpgsql security definer set search_path = ''
as $$
#variable_conflict use_column
declare
  v_member_id uuid := private.current_member_id();
  v_ticket private.checkin_tickets;
  v_new boolean;
begin
  if v_member_id is null then
    raise exception 'Dein Zugang ist nicht aktiv. Wende dich bitte an den Vorstand.';
  end if;

  select * into v_ticket
  from private.checkin_tickets
  where id = p_ticket and expires_at >= now()
  for update;
  if not found then
    raise exception 'Dein Scan ist abgelaufen. Scanne den QR-Code noch einmal.';
  end if;
  if v_ticket.member_id <> v_member_id then
    raise exception 'Dieser Scan wurde schon benutzt. Scanne den QR-Code selbst.';
  end if;
  update private.checkin_tickets set member_id = v_member_id where id = p_ticket;

  insert into public.attendances (member_id, event_id)
  values (v_member_id, v_ticket.event_id)
  on conflict (member_id, event_id) do nothing;
  v_new := found;

  return query
    select e.id, e.title, a.points, not v_new
    from public.attendances a
    join public.events e on e.id = a.event_id
    where a.member_id = v_member_id and a.event_id = v_ticket.event_id;
end;
$$;

-- Rights
revoke all on public.event_details, public.rsvps from public, anon, authenticated;
grant select on public.event_details, public.rsvps to authenticated;
grant update (published, summary, description, location, contact) on public.event_details to authenticated;

alter table public.event_details enable row level security;
alter table public.rsvps enable row level security;

drop policy "members read" on public.events;
create policy "members read published" on public.events for select to authenticated
  using ((select private.current_member_id()) is not null and private.event_is_published(id));
create policy "editors read" on public.events for select to authenticated
  using ((select private.is_editor()));

create policy "members read published" on public.event_details for select to authenticated
  using (published and (select private.current_member_id()) is not null);
create policy "editors read" on public.event_details for select to authenticated
  using ((select private.is_editor()));
create policy "editors write" on public.event_details for update to authenticated
  using ((select private.is_editor())) with check ((select private.is_editor()));

create policy "members read own" on public.rsvps for select to authenticated
  using (member_id = (select private.current_member_id()));
create policy "admins read" on public.rsvps for select to authenticated
  using ((select private.is_admin()));

revoke all on function
  private.is_editor(), private.create_event_details(), private.event_is_published(uuid),
  private.keep_published(), private.require_published(),
  public.set_rsvp(uuid, boolean), public.rsvp_count(public.events),
  public.checkin_display(uuid), public.check_in(uuid)
  from public, anon, authenticated;
grant execute on function
  private.is_editor(), private.event_is_published(uuid),
  public.set_rsvp(uuid, boolean), public.rsvp_count(public.events),
  public.checkin_display(uuid), public.check_in(uuid)
  to authenticated;
