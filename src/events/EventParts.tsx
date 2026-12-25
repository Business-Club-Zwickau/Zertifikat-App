import { formatDayNumber, formatMonth, formatTimes } from '../shared/format'
import { ActionButton } from '../shared/forms'
import { supabase } from '../shared/supabase'
import { Badge } from '../shared/ui'
import { phaseOf, type ClubEvent } from './events'

export const countRsvps = (count: number) => `${count} ${count === 1 ? 'Zusage' : 'Zusagen'}`

/** Day and month as a small calendar sheet. */
export const DateSheet = ({ date }: { date: string }) => (
  <span className="date">
    <strong>{formatDayNumber(date)}</strong>
    {formatMonth(date)}
  </span>
)

type RsvpProps = { event: ClubEvent; attending: boolean; onChange: () => void }

/** Saying yes or no, until the event starts. */
export function Rsvp({ event, attending, onChange }: RsvpProps) {
  const open = phaseOf(event) === 'upcoming'
  const answer = (yes: boolean) => async () => {
    await supabase.rpc('set_rsvp', { p_event_id: event.id, p_attending: yes }).throwOnError()
    onChange()
  }

  return (
    <div className="rsvp">
      <p>
        {attending && <Badge strong>Du bist dabei</Badge>}
        <span className="hint">{countRsvps(event.rsvp_count)}</span>
      </p>
      {open && (
        // A key each, so that a message does not move on to the other button.
        <ActionButton key={String(attending)} primary={!attending} onClick={answer(!attending)}>
          {attending ? 'Doch nicht dabei' : 'Ich bin dabei'}
        </ActionButton>
      )}
    </div>
  )
}

/** The next event with everything needed to say yes, for the start page and below recaps. */
export function NextEvent({ event, attending, onChange }: RsvpProps) {
  return (
    <section className="panel">
      <h2 className="eyebrow">{phaseOf(event) === 'running' ? 'Läuft gerade' : 'Nächstes Event'}</h2>
      <a className="event-head" href={`#events/${event.id}`}>
        <DateSheet date={event.starts_at} />
        <div>
          <h3>{event.title}</h3>
          <p className="hint">
            {formatTimes(event.starts_at, event.ends_at)}
            {event.details.location && (
              <>
                <br />
                {event.details.location}
              </>
            )}
          </p>
        </div>
      </a>
      {event.details.summary && <p>{event.details.summary}</p>}
      <Rsvp event={event} attending={attending} onChange={onChange} />
    </section>
  )
}
