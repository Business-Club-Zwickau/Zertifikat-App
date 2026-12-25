import { ActionButton } from './forms'
import { phaseOf, type ClubEvent } from './events'
import { formatSpan } from './format'
import { supabase } from './supabase'

export const countRsvps = (count: number) => `${count} ${count === 1 ? 'Zusage' : 'Zusagen'}`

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
        {attending && <strong>Du bist dabei. </strong>}
        {countRsvps(event.rsvp_count)}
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
    <section className="card">
      <h2>{phaseOf(event) === 'running' ? 'Läuft gerade' : 'Nächstes Event'}</h2>
      <h3>
        <a href={`#events/${event.id}`}>{event.title}</a>
      </h3>
      <p>
        {formatSpan(event.starts_at, event.ends_at)}
        {event.details.location && (
          <>
            <br />
            {event.details.location}
          </>
        )}
      </p>
      {event.details.summary && <p>{event.details.summary}</p>}
      <Rsvp event={event} attending={attending} onChange={onChange} />
    </section>
  )
}
