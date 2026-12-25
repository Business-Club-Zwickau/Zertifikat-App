import { formatDay, formatTimes, groupByYear } from '../shared/format'
import { Pending } from '../shared/Pending'
import { Badge, List, Page, Row } from '../shared/ui'
import { useLoad } from '../shared/useLoad'
import { countRsvps, DateSheet } from './EventParts'
import { hasRecap, loadEvents, phaseOf, type ClubEvent } from './events'

export function EventsPage({ memberId }: { memberId: string }) {
  const { state, reload } = useLoad(loadEvents, memberId)
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />
  const { coming, past, attending } = state.data

  const row = (event: ClubEvent) => {
    const phase = phaseOf(event)
    const when = phase === 'past' ? formatDay(event.starts_at) : formatTimes(event.starts_at, event.ends_at)
    return (
      <Row
        key={event.id}
        href={`#events/${event.id}`}
        before={<DateSheet date={event.starts_at} />}
        title={event.title}
        detail={
          <>
            {when}
            {event.details.location && (
              <>
                <br />
                {event.details.location}
              </>
            )}
          </>
        }
      >
        <div className="badges">
          {phase === 'running' && <Badge strong>Läuft gerade</Badge>}
          {phase !== 'past' && attending.has(event.id) && <Badge strong>Du bist dabei</Badge>}
          {phase !== 'past' && event.rsvp_count > 0 && <Badge>{countRsvps(event.rsvp_count)}</Badge>}
          {phase === 'past' && hasRecap(event) && <Badge>Recap</Badge>}
        </div>
      </Row>
    )
  }

  return (
    <Page title="Events">
      <h2>Kommende</h2>
      <List empty="Zurzeit ist nichts geplant. Schau bald wieder vorbei.">{coming.map(row)}</List>
      {groupByYear(past).map(({ year, events }) => (
        <section key={year}>
          <h2>Vergangene {year}</h2>
          <List>{events.map(row)}</List>
        </section>
      ))}
    </Page>
  )
}
