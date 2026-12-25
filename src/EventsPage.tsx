import { countRsvps } from './EventParts'
import { hasRecap, loadEvents, phaseOf, type ClubEvent } from './events'
import { formatSpan } from './format'
import { Pending } from './Pending'
import { useLoad } from './useLoad'

export function EventsPage({ memberId }: { memberId: string }) {
  const { state, reload } = useLoad(loadEvents, memberId)
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />
  const { coming, past, attending } = state.data

  const list = (events: ClubEvent[]) => (
    <ul className="entries">
      {events.map((event) => {
        const phase = phaseOf(event)
        return (
          <li key={event.id}>
            <div>
              <a href={`#events/${event.id}`}>{event.title}</a>
              <span className="hint">
                {[formatSpan(event.starts_at, event.ends_at), event.details.location].filter(Boolean).join(' · ')}
              </span>
              {phase === 'past' && hasRecap(event) && <span className="hint">Mit Recap</span>}
              {phase !== 'past' && (
                <span className="hint">
                  {phase === 'running' && <strong>Läuft gerade · </strong>}
                  {attending.has(event.id) && <strong>Du bist dabei · </strong>}
                  {countRsvps(event.rsvp_count)}
                </span>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )

  return (
    <>
      <h2>Kommende Events</h2>
      {coming.length === 0 && <p>Zurzeit ist nichts geplant. Schau bald wieder vorbei.</p>}
      {list(coming)}
      {past.length > 0 && (
        <>
          <h2>Vergangene Events</h2>
          {list(past)}
        </>
      )}
    </>
  )
}
