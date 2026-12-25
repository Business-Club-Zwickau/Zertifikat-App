import { useCallback } from 'react'
import { saveFile } from '../shared/files'
import { formatDay, formatPoints, formatSpan } from '../shared/format'
import { ActionButton } from '../shared/forms'
import { LinkedText } from '../shared/LinkedText'
import { Pending } from '../shared/Pending'
import { Badge, Page, Panel } from '../shared/ui'
import { useLoad } from '../shared/useLoad'
import { toCalendar } from './calendar'
import { NextEvent, Rsvp } from './EventParts'
import { hasRecap, loadEvent, phaseOf } from './events'
import { Recap } from './Recap'

type EventPageProps = { eventId: string; memberId: string; canEdit: boolean }

const BACK = { href: '#events', label: 'Events' }

export function EventPage({ eventId, memberId, canEdit }: EventPageProps) {
  const load = useCallback((id: string) => loadEvent(id, memberId), [memberId])
  const { state, reload } = useLoad(load, eventId)
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />

  const { event, checkIn, attending, coming } = state.data
  if (!event) {
    return (
      <Page title="Event nicht gefunden" back={BACK}>
        <Panel>Dieses Event gibt es nicht oder es ist noch nicht veröffentlicht.</Panel>
      </Page>
    )
  }
  const { details, type } = event
  const phase = phaseOf(event)
  const showsRecap = phase === 'past' && hasRecap(event)
  const next = phase === 'past' && coming.find((other) => phaseOf(other) === 'upcoming')

  const facts = (
    <dl className="facts">
      <dt>Wann</dt>
      <dd>{formatSpan(event.starts_at, event.ends_at)}</dd>
      {details.location && (
        <>
          <dt>Wo</dt>
          <dd>{details.location}</dd>
        </>
      )}
      <dt>Punkte</dt>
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
  )

  return (
    <Page
      title={event.title}
      back={BACK}
      lead={showsRecap ? `Rückblick · ${formatDay(event.starts_at)}` : details.summary}
    >
      {!details.published && <p role="note">Entwurf: Mitglieder sehen diese Seite noch nicht.</p>}
      {checkIn && <p role="status">Du bist eingecheckt, +{formatPoints(checkIn.points)}.</p>}
      {phase === 'running' && (
        <p className="badges">
          <Badge strong>Läuft gerade</Badge>
        </p>
      )}

      {showsRecap ? (
        <Recap event={event} />
      ) : (
        <>
          <Panel>{facts}</Panel>
          {details.description && (
            <>
              <h2>Worum es geht</h2>
              <Panel>
                <LinkedText>{details.description}</LinkedText>
              </Panel>
            </>
          )}
        </>
      )}

      {details.published && phase !== 'past' && (
        <>
          <h2>Bist du dabei?</h2>
          <Panel>
            <Rsvp event={event} attending={attending.has(event.id)} onChange={reload} />
            <ActionButton
              onClick={async () =>
                saveFile(
                  toCalendar(
                    { ...event, ...details },
                    window.location.origin + window.location.pathname + `#events/${event.id}`,
                  ),
                  'text/calendar;charset=utf-8',
                  'Termin.ics',
                )
              }
            >
              In Kalender speichern
            </ActionButton>
          </Panel>
          <p className="hint">
            Bei der Veranstaltung wird fotografiert. Wenn du nicht aufs Bild möchtest, sag uns vor Ort Bescheid.
          </p>
        </>
      )}
      {next && <NextEvent event={next} attending={attending.has(next.id)} onChange={reload} />}
      {canEdit && (
        <a className="button secondary" href={`#veranstaltungen/${event.id}`}>
          Event bearbeiten
        </a>
      )}
    </Page>
  )
}
