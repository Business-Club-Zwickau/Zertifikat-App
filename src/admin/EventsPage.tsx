import { InputError } from '../errors'
import { ActionButton, ActionForm, Field, SelectField } from '../forms'
import { formatDate, formatTime } from '../format'
import { Pending } from '../Pending'
import { supabase } from '../supabase'
import { useLoad } from '../useLoad'
import { loadPointValues, pointOptions, type PointValue } from './data'

type ClubEvent = {
  id: string
  title: string
  point_key: string
  event_date: string
  checkin_from: string
  checkin_until: string
  type: { label: string }
  attendances: [{ count: number }]
}

const COLUMNS =
  'id, title, point_key, event_date, checkin_from, checkin_until, type:point_values(label), attendances(count)'

async function loadEvents() {
  const [events, types] = await Promise.all([
    supabase
      .from('events')
      .select(COLUMNS)
      .order('event_date', { ascending: false })
      .overrideTypes<ClubEvent[], { merge: false }>()
      .throwOnError(),
    loadPointValues('attendance'),
  ])
  return { events: events.data, types }
}

async function loadEvent(id: string) {
  const [event, types] = await Promise.all([
    supabase.from('events').select(COLUMNS).eq('id', id).maybeSingle<ClubEvent>().throwOnError(),
    loadPointValues('attendance'),
  ])
  return { event: event.data, types }
}

function EventFields({ event, types }: { event?: ClubEvent; types: PointValue[] }) {
  return (
    <>
      <Field label="Titel" name="title" defaultValue={event?.title} autoComplete="off" />
      <SelectField label="Art (Punkte)" name="type" options={pointOptions(types)} defaultValue={event?.point_key} />
      <Field label="Datum" name="date" type="date" defaultValue={event?.event_date} />
      <Field label="Check-in ab" name="from" type="time" defaultValue={event && formatTime(event.checkin_from)} />
      <Field
        label="Check-in bis"
        name="until"
        type="time"
        defaultValue={event && formatTime(event.checkin_until)}
        hint="Nur in dieser Zeit können Mitglieder einchecken."
      />
    </>
  )
}

function readEvent(value: (name: string) => string) {
  const from = new Date(`${value('date')}T${value('from')}`)
  const until = new Date(`${value('date')}T${value('until')}`)
  if (until <= from) throw new InputError('Das Ende des Check-ins muss nach dem Beginn liegen.')
  return {
    title: value('title'),
    point_key: value('type'),
    event_date: value('date'),
    checkin_from: from.toISOString(),
    checkin_until: until.toISOString(),
  }
}

const checkIns = (event: ClubEvent) => {
  const [{ count }] = event.attendances
  return `${count} ${count === 1 ? 'Check-in' : 'Check-ins'}`
}

export function EventsPage() {
  const { state, reload } = useLoad(loadEvents, '')
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />
  const { events, types } = state.data

  return (
    <>
      <h2>Veranstaltungen</h2>
      <details>
        <summary>Veranstaltung anlegen</summary>
        <ActionForm
          submitLabel="Anlegen"
          success="Angelegt."
          resetAfter
          onSubmit={async (value) => {
            await supabase.from('events').insert(readEvent(value)).throwOnError()
            reload()
          }}
        >
          <EventFields types={types} />
        </ActionForm>
      </details>

      {events.length === 0 && <p>Noch keine Veranstaltung angelegt.</p>}
      <ul className="entries">
        {events.map((event) => (
          <li key={event.id}>
            <div>
              <a href={`#veranstaltungen/${event.id}`}>{event.title}</a>
              <span className="hint">
                {formatDate(event.event_date)} · {event.type.label}
              </span>
            </div>
            <span className="points">{checkIns(event)}</span>
          </li>
        ))}
      </ul>
    </>
  )
}

export function EventPage({ eventId }: { eventId: string }) {
  const { state, reload } = useLoad(loadEvent, eventId)
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />

  const back = <a href="#veranstaltungen">Zurück zu allen Veranstaltungen</a>
  const { event, types } = state.data
  if (!event) return <p>Diese Veranstaltung gibt es nicht mehr. {back}</p>

  return (
    <>
      <p>{back}</p>
      <h2>{event.title}</h2>
      <p>
        {formatDate(event.event_date)} · {event.type.label}
        <br />
        Check-in von {formatTime(event.checkin_from)} bis {formatTime(event.checkin_until)} Uhr · {checkIns(event)}
      </p>

      <details>
        <summary>Angaben ändern</summary>
        <ActionForm
          submitLabel="Speichern"
          success="Gespeichert."
          onSubmit={async (value) => {
            await supabase.from('events').update(readEvent(value)).eq('id', event.id).throwOnError()
            reload()
          }}
        >
          <EventFields event={event} types={types} />
        </ActionForm>
      </details>

      <details>
        <summary>Löschen</summary>
        <p>Das geht nur, solange es keine Check-ins gibt.</p>
        <ActionButton
          confirm={`„${event.title}“ löschen?`}
          onClick={async () => {
            await supabase.from('events').delete().eq('id', event.id).throwOnError()
            window.location.hash = 'veranstaltungen'
          }}
        >
          Veranstaltung löschen
        </ActionButton>
      </details>
    </>
  )
}
