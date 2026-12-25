-- QR check-in. The database decides on time window, code and duplicates.
--
-- 1. The admin screen shows a code that changes every 30 seconds.
-- 2. Scanning it (even before signing in) turns the code into a ticket.
-- 3. The signed-in member redeems the ticket within 15 minutes.

-- Kept apart from "events", because members may read that table.
create table private.event_secrets (
  event_id uuid primary key references public.events (id) on delete cascade,
  secret text not null default gen_random_uuid()::text || gen_random_uuid()::text
);
alter table private.event_secrets enable row level security;

insert into private.event_secrets (event_id) select id from public.events;

create function private.create_event_secret()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into private.event_secrets (event_id) values (new.id);
  return null;
end;
$$;

create trigger create_event_secret
after insert on public.events
for each row execute function private.create_event_secret();

create table private.checkin_tickets (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  -- Set on first use, so that a ticket cannot be passed on afterwards.
  member_id uuid references public.members (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '15 minutes'
);
alter table private.checkin_tickets enable row level security;

-- Number of the current 30-second period.
create function private.checkin_period()
returns bigint
language sql stable set search_path = ''
as $$
  select floor(extract(epoch from now()) / 30)::bigint
$$;

create function private.checkin_code(p_event_id uuid, p_period bigint)
returns text
language sql stable set search_path = ''
as $$
  select left(encode(sha256(convert_to(secret || ':' || p_period, 'UTF8')), 'hex'), 20)
  from private.event_secrets
  where event_id = p_event_id
$$;

-- For the admin screen: current code (null outside the window) and number of check-ins.
create function public.checkin_display(p_event_id uuid)
returns table (code text, checkins integer)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Nur der Vorstand kann den QR-Code anzeigen.';
  end if;
  return query
    select
      case when now() between e.checkin_from and e.checkin_until
        then private.checkin_code(e.id, private.checkin_period())
      end,
      (select count(*)::integer from public.attendances a where a.event_id = e.id)
    from public.events e
    where e.id = p_event_id;
end;
$$;

-- Turns a scanned code into a ticket. Works without signing in.
create function public.scan_checkin_code(p_code text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_event_id uuid;
  v_ticket_id uuid;
begin
  delete from private.checkin_tickets where expires_at < now();

  -- The previous code stays valid, for scans just before the change.
  select id into v_event_id
  from public.events
  where now() between checkin_from and checkin_until
    and p_code in (
      private.checkin_code(id, private.checkin_period()),
      private.checkin_code(id, private.checkin_period() - 1)
    );
  if not found then
    raise exception 'Dieser QR-Code ist nicht mehr gültig. Scanne den aktuellen Code noch einmal.';
  end if;

  insert into private.checkin_tickets (event_id) values (v_event_id)
  returning id into v_ticket_id;
  return v_ticket_id;
end;
$$;

create function public.check_in(p_ticket uuid)
returns table (title text, points integer, already_checked_in boolean)
language plpgsql security definer set search_path = ''
as $$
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
    select e.title, a.points, not v_new
    from public.attendances a
    join public.events e on e.id = a.event_id
    where a.member_id = v_member_id and a.event_id = v_ticket.event_id;
end;
$$;

revoke all on private.event_secrets, private.checkin_tickets from public, anon, authenticated;
revoke all on function
  private.create_event_secret(), private.checkin_period(), private.checkin_code(uuid, bigint),
  public.checkin_display(uuid), public.scan_checkin_code(text), public.check_in(uuid)
  from public, anon, authenticated;
grant execute on function public.scan_checkin_code(text) to anon, authenticated;
grant execute on function public.checkin_display(uuid), public.check_in(uuid) to authenticated;
