import { useEffect, useState } from 'react'
import { DateSheet } from '../EventParts'
import { deleteFilesOfEvent, type EventFile } from '../content'
import { CONTENT_COLUMNS, hasRecap, phaseOf, sortEvents, type EventDetails } from '../events'
import { InputError } from '../errors'
import { ActionButton, ActionForm, Field, SelectField, TextField } from '../forms'
import { formatDay, formatSpan, fromInputTime, groupByYear, toInputTime } from '../format'
import { Pending } from '../Pending'
import { supabase } from '../supabase'
import { Badge, Fold, List, Page, Panel, Row } from '../ui'
import { useLoad } from '../useLoad'
import {
  BACK_TO_MENU,
  byName,
  loadActiveMembers,
  loadPointValues,
  memberOptions,
  pointOptions,
  type Named,
  type PointValue,
} from './data'
import { RecapEditor } from './RecapEditor'

type AdminEvent = {
  id: string
  title: string
  point_key: string
  starts_at: string
  ends_at: string
  checkin_from: string
  checkin_until: string
  /** The printed code counts too, not only the changing one. */
  stand_checkin: boolean
  type: { label: string }
  details: EventDetails
  files: EventFile[]
}

const COLUMNS =
  `id, title, point_key, starts_at, ends_at, checkin_from, checkin_until, stand_checkin, type:point_values(label), ${CONTENT_COLUMNS}` as const

async function loadEvents() {
  const [events, types] = await Promise.all([
    supabase
      .from('events')
      .select(COLUMNS)
      .order('starts_at', { ascending: false })
      .overrideTypes<AdminEvent[], { merge: false }>()
      .throwOnError(),
    loadPointValues('attendance'),
  ])
  return { ...sortEvents(events.data), types }
}

const MINUTE = 60_000

const CHECK_IN_WAYS = [
  { value: 'stand', label: 'Aufsteller' },
  { value: 'changing', label: 'Wechselnder QR-Code auf dem Bildschirm' },
]

/** For new events the first date fills in the other times as a suggestion. */
function EventFields({ event, types }: { event?: AdminEvent; types: PointValue[] }) {
  const [times, setTimes] = useState({
    starts: event ? toInputTime(event.starts_at) : '',
    ends: event ? toInputTime(event.ends_at) : '',
    from: event ? toInputTime(event.checkin_from) : '',
    until: event ? toInputTime(event.checkin_until) : '',
  })
  const change = (name: keyof typeof times) => (input: React.ChangeEvent<HTMLInputElement>) => {
    const value = input.target.value
    if (name !== 'starts' || !value || event) return setTimes({ ...times, [name]: value })
    const start = Date.parse(fromInputTime(value))
    const later = (minutes: number) => toInputTime(start + minutes * MINUTE)
    setTimes({ starts: value, ends: later(120), from: later(-30), until: later(120) })
  }
  const time = (label: string, name: keyof typeof times, hint?: string) => (
    <Field label={label} name={name} type="datetime-local" value={times[name]} onChange={change(name)} hint={hint} />
  )

  return (
    <>
      <Field label="Titel" name="title" defaultValue={event?.title} autoComplete="off" />
      <SelectField label="Art (Punkte)" name="type" options={pointOptions(types)} defaultValue={event?.point_key} />
      {time('Beginn', 'starts')}
      {time('Ende', 'ends')}
      <SelectField
        label="Check-in mit"
        name="way"
        options={CHECK_IN_WAYS}
        defaultValue={event && !event.stand_checkin ? 'changing' : 'stand'}
      />
      <p className="hint">Der wechselnde QR-Code ist sicherer. Nimm ihn bei Events mit vielen Punkten.</p>
      {time('Check-in ab', 'from')}
      {time('Check-in bis', 'until', 'Nur in dieser Zeit können Mitglieder einchecken.')}
    </>
  )
}

function readEvent(value: (name: string) => string) {
  const [starts_at, ends_at, checkin_from, checkin_until] = ['starts', 'ends', 'from', 'until'].map((name) =>
    fromInputTime(value(name)),
  )
  if (ends_at <= starts_at) throw new InputError('Das Ende muss nach dem Beginn liegen.')
  if (checkin_until <= checkin_from) throw new InputError('Das Ende des Check-ins muss nach dem Beginn liegen.')
  return {
    title: value('title'),
    point_key: value('type'),
    starts_at,
    ends_at,
    checkin_from,
    checkin_until,
    stand_checkin: value('way') === 'stand',
  }
}

export function EventsAdminPage({ isAdmin }: { isAdmin: boolean }) {
  const { state, reload } = useLoad(loadEvents, '')
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />
  const { coming, past, types } = state.data

  const row = (event: AdminEvent) => {
    const phase = phaseOf(event)
    return (
      <Row
        key={event.id}
        href={`#veranstaltungen/${event.id}`}
        before={<DateSheet date={event.starts_at} />}
        title={event.title}
        detail={`${formatDay(event.starts_at)} · ${event.type.label}`}
      >
        <div className="badges">
          {phase === 'running' && <Badge strong>Läuft gerade</Badge>}
          {!event.details.published && <Badge>Entwurf</Badge>}
          {phase === 'past' && event.details.published && !hasRecap(event) && <Badge>Recap fehlt</Badge>}
        </div>
      </Row>
    )
  }

  return (
    <Page
      title="Events verwalten"
      lead={isAdmin ? undefined : 'Neue Events legt der Vorstand an. Du ergänzt die Texte und veröffentlichst sie.'}
      back={isAdmin ? BACK_TO_MENU : undefined}
    >
      {isAdmin && (
        <Fold title="Event anlegen" add>
          <ActionForm
            submitLabel="Anlegen"
            success=""
            onSubmit={async (value) => {
              const { data } = await supabase
                .from('events')
                .insert(readEvent(value))
                .select('id')
                .single<{ id: string }>()
                .throwOnError()
              window.location.hash = `veranstaltungen/${data.id}`
            }}
          >
            <EventFields types={types} />
          </ActionForm>
        </Fold>
      )}

      <h2>Kommende</h2>
      <List empty="Zurzeit ist nichts geplant.">{coming.map(row)}</List>
      {groupByYear(past).map(({ year, events }) => (
        <section key={year}>
          <h2>Vergangene {year}</h2>
          <List>{events.map(row)}</List>
        </section>
      ))}
    </Page>
  )
}

async function loadEvent(id: string) {
  const { data } = await supabase
    .from('events')
    .select(COLUMNS)
    .eq('id', id)
    .order('created_at', { referencedTable: 'files' })
    .maybeSingle<AdminEvent>()
    .throwOnError()
  return data
}

const BACK = { href: '#veranstaltungen', label: 'Events verwalten' }

export function EventAdminPage({ eventId, isAdmin }: { eventId: string; isAdmin: boolean }) {
  const { state, reload } = useLoad(loadEvent, eventId)
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />

  const event = state.data
  if (!event) {
    return (
      <Page title="Event nicht gefunden" back={BACK}>
        <Panel>Dieses Event gibt es nicht mehr.</Panel>
      </Page>
    )
  }
  const { details } = event
  const save = async (changes: Partial<EventDetails>) => {
    await supabase.from('event_details').update(changes).eq('event_id', event.id).throwOnError()
    reload()
  }

  return (
    <Page title={event.title} lead={`${formatSpan(event.starts_at, event.ends_at)} · ${event.type.label}`} back={BACK}>
      <Panel>
        <p className="badges">
          <Badge strong={details.published}>{details.published ? 'Veröffentlicht' : 'Entwurf'}</Badge>
        </p>
        <p>
          {details.published ? 'Alle Mitglieder sehen dieses Event.' : 'Nur Vorstand und Redaktion sehen dieses Event.'}{' '}
          <a href={`#events/${event.id}`}>Event-Seite ansehen</a>
        </p>
        <ActionButton
          key={String(details.published)}
          primary={!details.published}
          onClick={() => save({ published: !details.published })}
        >
          {details.published ? 'Zurück in den Entwurf' : 'Veröffentlichen'}
        </ActionButton>
      </Panel>

      <h2>Inhalte</h2>
      <Fold title="Infos zum Event" startOpen={!details.summary}>
        <ActionForm
          submitLabel="Speichern"
          success="Gespeichert."
          onSubmit={(value) =>
            save({
              summary: value('summary'),
              description: value('description'),
              location: value('location'),
              contact: value('contact'),
            })
          }
        >
          <Field
            label="Kurzinfo"
            name="summary"
            required={false}
            maxLength={200}
            defaultValue={details.summary}
            autoComplete="off"
            hint="Ein Satz, der auf der Startseite steht."
          />
          <TextField label="Beschreibung" name="description" defaultValue={details.description} />
          <Field label="Ort" name="location" required={false} defaultValue={details.location} autoComplete="off" />
          <Field
            label="Ansprechpartner"
            name="contact"
            required={false}
            defaultValue={details.contact}
            autoComplete="off"
            hint="Name und Vereinsadresse, keine privaten Kontaktdaten."
          />
        </ActionForm>
      </Fold>

      <Fold title="Recap, Bilder und Dokumente" startOpen={phaseOf(event) === 'past' && !hasRecap(event)}>
        <RecapEditor event={event} save={save} reload={reload} />
      </Fold>

      {isAdmin && <AdminOnly event={event} reload={reload} />}
    </Page>
  )
}

type Person = { member: Named; saidYes: boolean; checkInId?: string }

async function loadPeople(eventId: string) {
  const [members, types, rsvps, checkIns] = await Promise.all([
    loadActiveMembers(),
    loadPointValues('attendance'),
    supabase
      .from('rsvps')
      .select('member:members(id, name)')
      .eq('event_id', eventId)
      .overrideTypes<{ member: Named }[], { merge: false }>()
      .throwOnError(),
    supabase
      .from('attendances')
      .select('id, member:members(id, name)')
      .eq('event_id', eventId)
      .overrideTypes<{ id: string; member: Named }[], { merge: false }>()
      .throwOnError(),
  ])
  const people = new Map<string, Person>()
  for (const { member } of rsvps.data) people.set(member.id, { member, saidYes: true })
  for (const { id, member } of checkIns.data) {
    people.set(member.id, { member, saidYes: people.has(member.id), checkInId: id })
  }
  return {
    members,
    types,
    people: [...people.values()].sort(
      (a, b) => Number(!a.checkInId) - Number(!b.checkInId) || byName(a.member, b.member),
    ),
    rsvps: rsvps.data.length,
    checkIns: checkIns.data.length,
  }
}

const REFRESH_MS = 5000

/** While the check-in is open, new check-ins appear by themselves. */
function useLiveCheckIns(event: AdminEvent, shown: number | undefined, reload: () => void) {
  const { id, checkin_from, checkin_until } = event
  useEffect(() => {
    const timer = window.setInterval(async () => {
      const now = Date.now()
      if (document.hidden || now < Date.parse(checkin_from) || now > Date.parse(checkin_until) + MINUTE) return
      const { count, error } = await supabase
        .from('attendances')
        .select('id', { count: 'exact', head: true })
        .eq('event_id', id)
      if (!error && shown !== undefined && count !== shown) reload()
    }, REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [id, checkin_from, checkin_until, shown, reload])
}

/** What decides about points, and who comes: not for editors. */
function AdminOnly({ event, reload: reloadEvent }: { event: AdminEvent; reload: () => void }) {
  const { state, reload } = useLoad(loadPeople, event.id)
  useLiveCheckIns(event, state.status === 'ready' ? state.data.checkIns : undefined, reload)
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />
  const { members, types, people, rsvps, checkIns } = state.data
  // Replies are deleted four weeks after the event, see "retention_periods".
  const repliesGone = rsvps === 0 && Date.parse(event.ends_at) < Date.now() - 24 * 60 * MINUTE * 24
  const present = new Set(people.filter((person) => person.checkInId).map((person) => person.member.id))

  return (
    <>
      <h2>Zusagen und Check-ins</h2>
      <Panel>
        <dl className="figures">
          <dt>Zusagen</dt>
          <dd>{repliesGone ? 'Schon gelöscht' : rsvps}</dd>
          <dt>Check-ins</dt>
          <dd>{checkIns}</dd>
        </dl>
        {!event.details.published && (
          <p className="hint">QR-Code und Check-ins gibt es, sobald das Event veröffentlicht ist.</p>
        )}
        {event.details.published && Date.parse(event.checkin_until) > Date.now() && (
          <>
            <p>
              Check-in {event.stand_checkin ? 'mit dem Aufsteller' : 'mit dem wechselnden QR-Code'}:{' '}
              {formatSpan(event.checkin_from, event.checkin_until)}. Vergleiche die Zahl mit den Leuten im Raum, neue
              Check-ins erscheinen von selbst.
            </p>
            {event.stand_checkin && <p className="hint">Aufsteller vergessen? Dann zeig stattdessen diesen QR-Code:</p>}
            <a className={event.stand_checkin ? 'button secondary' : 'button'} href={`#veranstaltungen/${event.id}/qr`}>
              QR-Code anzeigen
            </a>
          </>
        )}
      </Panel>
      {event.details.published && (
        <Fold title="Check-in nachtragen" add>
          <ActionForm
            submitLabel="Nachtragen"
            success="Nachgetragen."
            resetAfter
            onSubmit={async (value) => {
              await supabase
                .from('attendances')
                .insert({ member_id: value('member'), event_id: event.id })
                .throwOnError()
              reload()
            }}
          >
            <SelectField
              label="Mitglied"
              name="member"
              options={memberOptions(members.filter(({ id }) => !present.has(id)))}
            />
          </ActionForm>
        </Fold>
      )}
      <List>
        {people.map(({ member, saidYes, checkInId }) => (
          <Row
            key={member.id}
            title={<a href={`#mitglieder/${member.id}`}>{member.name}</a>}
            detail={saidYes ? 'Zugesagt' : !repliesGone && 'Ohne Zusage'}
            after={checkInId && <Badge strong>Eingecheckt</Badge>}
          >
            {checkInId && (
              <ActionButton
                quiet
                confirm={`Check-in von ${member.name} löschen?`}
                onClick={async () => {
                  await supabase.from('attendances').delete().eq('id', checkInId).throwOnError()
                  reload()
                }}
              >
                Check-in löschen
              </ActionButton>
            )}
          </Row>
        ))}
      </List>

      <h2>Einstellungen</h2>
      <Fold title="Titel, Art und Termin ändern">
        <ActionForm
          submitLabel="Speichern"
          success="Gespeichert."
          onSubmit={async (value) => {
            await supabase.from('events').update(readEvent(value)).eq('id', event.id).throwOnError()
            reloadEvent()
          }}
        >
          <EventFields event={event} types={types} />
        </ActionForm>
      </Fold>

      <Fold title="Event löschen">
        <p>Das geht nur, solange es keine Check-ins gibt. Texte, Bilder, Dokumente und Zusagen gehen dabei verloren.</p>
        <ActionButton
          confirm={`„${event.title}“ mit allen Texten, Bildern, Dokumenten und Zusagen löschen?`}
          onClick={async () => {
            // Asked anew, because the files are gone before the database can refuse.
            const { count } = await supabase
              .from('attendances')
              .select('id', { count: 'exact', head: true })
              .eq('event_id', event.id)
              .throwOnError()
            if (count) throw new InputError('Es gibt schon Check-ins. Lösche zuerst diese.')
            await deleteFilesOfEvent(event.id)
            await supabase.from('events').delete().eq('id', event.id).throwOnError()
            window.location.hash = 'veranstaltungen'
          }}
        >
          Event löschen
        </ActionButton>
      </Fold>
    </>
  )
}
