-- One printed QR code for the stand that goes along to every event. It counts
-- for the event whose check-in is open, if that event allows it. The code that
-- changes every 30 seconds still works for every event.

-- Existing events keep the changing code. The app suggests the stand for new ones.
alter table public.events add column stand_checkin boolean not null default false;

create table private.stand_code (
  only_row boolean primary key default true check (only_row),
  code text not null default left(encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')), 'hex'), 20)
);
alter table private.stand_code enable row level security;
insert into private.stand_code default values;

-- Two open events at the same time: nobody could tell which one is meant.
create function private.check_stand_checkin()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_title text;
begin
  if tg_op = 'UPDATE'
    and (new.stand_checkin, new.checkin_from, new.checkin_until)
      is not distinct from (old.stand_checkin, old.checkin_from, old.checkin_until)
  then
    return new;
  end if;
  select title into v_title
  from public.events
  where stand_checkin and id <> new.id
    and checkin_from < new.checkin_until and new.checkin_from < checkin_until
  order by checkin_from
  limit 1;
  if found then
    raise exception 'In dieser Zeit ist der Aufsteller schon für „%“ vergeben. Ändere die Check-in-Zeit oder wähle den wechselnden QR-Code.', v_title;
  end if;
  return new;
end;
$$;
create trigger check_stand_checkin
before insert or update on public.events
for each row when (new.stand_checkin)
execute function private.check_stand_checkin();

create function public.stand_code()
returns text
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Nur der Vorstand kann den Aufsteller drucken.';
  end if;
  return (select code from private.stand_code);
end;
$$;

-- If a photo of the code makes the rounds: the printed one stops working.
create function public.renew_stand_code()
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_code text;
begin
  if not private.is_admin() then
    raise exception 'Nur der Vorstand kann den Code austauschen.';
  end if;
  update private.stand_code set code = default where only_row returning code into v_code;
  return v_code;
end;
$$;

-- Now also accepts the code of the stand.
create or replace function public.scan_checkin_code(p_code text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_event_id uuid;
  v_ticket_id uuid;
begin
  delete from private.checkin_tickets where expires_at < now();

  if exists (select from private.stand_code where code = p_code) then
    select id into v_event_id
    from public.events
    where stand_checkin and now() between checkin_from and checkin_until and private.event_is_published(id)
    order by checkin_from desc
    limit 1;
    if not found then
      if exists (
        select from public.events
        where now() between checkin_from and checkin_until and private.event_is_published(id)
      ) then
        raise exception 'Bei diesem Event gilt der Aufsteller nicht. Scanne den QR-Code auf dem Bildschirm.';
      end if;
      raise exception 'Gerade ist kein Check-in geöffnet. Der Aufsteller gilt nur während eines Events.';
    end if;
  else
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
  end if;

  insert into private.checkin_tickets (event_id) values (v_event_id)
  returning id into v_ticket_id;
  return v_ticket_id;
end;
$$;

-- Rights
revoke all on private.stand_code from public, anon, authenticated;
revoke all on function private.check_stand_checkin(), public.stand_code(), public.renew_stand_code()
  from public, anon, authenticated;
grant execute on function public.stand_code(), public.renew_stand_code() to authenticated;
