import { useState } from 'react'
import { countRsvps } from '../EventParts'
import { deleteFilesOfEvent, type EventFile } from '../content'
import { CONTENT_COLUMNS, hasRecap, phaseOf, sortEvents, type EventDetails } from '../events'
import { InputError } from '../errors'
import { ActionButton, ActionForm, Field, Fold, SelectField, TextField } from '../forms'
import { formatDay, formatSpan, fromInputTime, toInputTime } from '../format'
import { Pending } from '../Pending'
import { supabase } from '../supabase'
import { useLoad } from '../useLoad'
import { byName, loadActiveMembers, loadPointValues, memberOptions, pointOptions, type Named, type PointValue } from './data'
import { RecapEditor } from './RecapEditor'

type AdminEvent = {
  id: string
  title: string
  point_key: string
  starts_at: string
  ends_at: string
  checkin_from: string
  checkin_until: string
  type: { label: string }
  details: EventDetails
  files: EventFile[]
}

const COLUMNS =
  `id, title, point_key, starts_at, ends_at, checkin_from, checkin_until, type:point_values(label), ${CONTENT_COLUMNS}` as const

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
  return { title: value('title'), point_key: value('type'), starts_at, ends_at, checkin_from, checkin_until }
}

export function EventsAdminPage({ isAdmin }: { isAdmin: boolean }) {
  const { state, reload } = useLoad(loadEvents, '')
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />
  const { coming, past, types } = state.data

  const list = (events: AdminEvent[]) => (
    <ul className="entries">
      {events.map((event) => (
        <li key={event.id}>
          <div>
            <a href={`#veranstaltungen/${event.id}`}>{event.title}</a>
            <span className="hint">
              {formatDay(event.starts_at)} · {event.type.label}
            </span>
          </div>
          {!event.details.published && <strong>Entwurf</strong>}
        </li>
      ))}
    </ul>
  )

  return (
    <>
      <h2>Events verwalten</h2>
      {isAdmin ? (
        <details>
          <summary>Event anlegen</summary>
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
        </details>
      ) : (
        <p>Neue Events legt der Vorstand an. Du ergänzt die Texte und veröffentlichst sie.</p>
      )}

      <h3>Kommende</h3>
      {coming.length === 0 && <p>Zurzeit ist nichts geplant.</p>}
      {list(coming)}
      {past.length > 0 && <h3>Vergangene</h3>}
      {list(past)}
    </>
  )
}

async function loadEvent(id: string) {
  const { data } = await supabase.from('events').select(COLUMNS).eq('id', id).order('created_at', { referencedTable: 'files' }).maybeSingle<AdminEvent>().throwOnError()
  return data
}

export function EventAdminPage({ eventId, isAdmin }: { eventId: string; isAdmin: boolean }) {
  const { state, reload } = useLoad(loadEvent, eventId)
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />

  const back = <a href="#veranstaltungen">Zurück zu allen Events</a>
  const event = state.data
  if (!event) return <p>Dieses Event gibt es nicht mehr. {back}</p>
  const { details } = event
  const save = async (changes: Partial<EventDetails>) => {
    await supabase.from('event_details').update(changes).eq('event_id', event.id).throwOnError()
    reload()
  }

  return (
    <>
      <p>{back}</p>
      <h2>{event.title}</h2>
      <p>
        {formatSpan(event.starts_at, event.ends_at)} · {event.type.label}
      </p>
      <p role="note">
        {details.published ? 'Veröffentlicht: Alle Mitglieder sehen dieses Event.' : 'Entwurf: Nur Vorstand und Redaktion sehen dieses Event.'}{' '}
        <a href={`#events/${event.id}`}>Event-Seite ansehen</a>
      </p>
      <ActionButton
        key={String(details.published)}
        primary={!details.published}
        onClick={() => save({ published: !details.published })}
      >
        {details.published ? 'Zurück in den Entwurf' : 'Veröffentlichen'}
      </ActionButton>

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
    </>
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
    people: [...people.values()].sort((a, b) => byName(a.member, b.member)),
    rsvps: rsvps.data.length,
    checkIns: checkIns.data.length,
  }
}

/** What decides about points, and who comes: not for editors. */
function AdminOnly({ event, reload: reloadEvent }: { event: AdminEvent; reload: () => void }) {
  const { state, reload } = useLoad(loadPeople, event.id)
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />
  const { members, types, people, rsvps, checkIns } = state.data
  const present = new Set(people.filter((person) => person.checkInId).map((person) => person.member.id))

  return (
    <>
      <h2>Zusagen und Check-ins</h2>
      <dl className="figures">
        <dt>{countRsvps(rsvps).split(' ')[1]}</dt>
        <dd>{rsvps}</dd>
        <dt>{checkIns === 1 ? 'Check-in' : 'Check-ins'}</dt>
        <dd>{checkIns}</dd>
      </dl>
      {event.details.published ? (
        <>
          {Date.parse(event.checkin_until) > Date.now() && (
            <a className="button" href={`#veranstaltungen/${event.id}/qr`}>
              QR-Code anzeigen
            </a>
          )}
          <details>
            <summary>Check-in nachtragen</summary>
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
          </details>
        </>
      ) : (
        <p>QR-Code und Check-ins gibt es, sobald das Event veröffentlicht ist.</p>
      )}
      <ul className="entries">
        {people.map(({ member, saidYes, checkInId }) => (
          <li key={member.id}>
            <div>
              <a href={`#mitglieder/${member.id}`}>{member.name}</a>
              <span className="hint">
                {[saidYes ? 'zugesagt' : 'ohne Zusage', checkInId ? 'eingecheckt' : 'nicht eingecheckt'].join(' · ')}
              </span>
            </div>
            {checkInId && (
              <ActionButton
                small
                confirm={`Check-in von ${member.name} löschen?`}
                onClick={async () => {
                  await supabase.from('attendances').delete().eq('id', checkInId).throwOnError()
                  reload()
                }}
              >
                Check-in löschen
              </ActionButton>
            )}
          </li>
        ))}
      </ul>

      <details>
        <summary>Titel, Art und Termin ändern</summary>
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
      </details>

      <details>
        <summary>Event löschen</summary>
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
      </details>
    </>
  )
}
