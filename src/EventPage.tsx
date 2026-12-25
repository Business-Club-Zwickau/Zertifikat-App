import { useCallback } from 'react'
import { toCalendar } from './calendar'
import { Rsvp } from './EventParts'
import { loadEvent, phaseOf } from './events'
import { saveFile } from './files'
import { ActionButton } from './forms'
import { formatPoints, formatSpan } from './format'
import { Pending } from './Pending'
import { useLoad } from './useLoad'

type EventPageProps = { eventId: string; memberId: string; canEdit: boolean }

export function EventPage({ eventId, memberId, canEdit }: EventPageProps) {
  const load = useCallback((id: string) => loadEvent(id, memberId), [memberId])
  const { state, reload } = useLoad(load, eventId)
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />

  const back = <a href="#events">Zu allen Events</a>
  const { event, checkIn, attending } = state.data
  if (!event) return <p>Dieses Event gibt es nicht oder es ist noch nicht veröffentlicht. {back}</p>
  const { details, type } = event
  const phase = phaseOf(event)

  return (
    <>
      <p>{back}</p>
      {!details.published && <p role="note">Entwurf: Mitglieder sehen diese Seite noch nicht.</p>}
      {checkIn && <p role="status">Du bist eingecheckt, +{formatPoints(checkIn.points)}.</p>}
      <h2>{event.title}</h2>
      {details.summary && <p className="headline">{details.summary}</p>}
      <dl className="facts">
        <dt>Wann</dt>
        <dd>
          {formatSpan(event.starts_at, event.ends_at)}
          {phase === 'running' && <strong> · Läuft gerade</strong>}
        </dd>
        {details.location && (
          <>
            <dt>Wo</dt>
            <dd>{details.location}</dd>
          </>
        )}
        <dt>Art</dt>
        <dd>
          {type.label}, {formatPoints(type.points)} beim Check-in
        </dd>
        {details.contact && (
          <>
            <dt>Fragen an</dt>
            <dd>{details.contact}</dd>
          </>
        )}
      </dl>
      {details.description && <p className="text">{details.description}</p>}

      {details.published && phase !== 'past' && (
        <>
          <Rsvp event={event} attending={attending.has(event.id)} onChange={reload} />
          <ActionButton
            onClick={async () =>
              saveFile(
                toCalendar({ ...event, ...details }, window.location.origin + window.location.pathname + `#events/${event.id}`),
                'text/calendar;charset=utf-8',
                'Termin.ics',
              )
            }
          >
            In Kalender speichern
          </ActionButton>
          <p className="hint">
            Bei der Veranstaltung wird fotografiert. Wenn du nicht aufs Bild möchtest, sag uns vor Ort Bescheid.
          </p>
        </>
      )}
      {canEdit && (
        <p>
          <a href={`#veranstaltungen/${event.id}`}>Bearbeiten</a>
        </p>
      )}
    </>
  )
}
