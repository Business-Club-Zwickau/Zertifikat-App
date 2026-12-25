import { DateSheet } from '../events/EventParts'
import { hasRecap, phaseOf, sortEvents } from '../events/events'
import { formatDay, groupByYear } from '../shared/format'
import { ActionForm } from '../shared/forms'
import { Pending } from '../shared/Pending'
import { supabase } from '../shared/supabase'
import { Badge, Fold, List, Page, Row } from '../shared/ui'
import { useLoad } from '../shared/useLoad'
import { BACK_TO_MENU, loadPointValues } from './data'
import { ADMIN_EVENT_COLUMNS, EventFields, readEvent, type AdminEvent } from './EventFields'

async function loadEvents() {
  const [events, types] = await Promise.all([
    supabase
      .from('events')
      .select(ADMIN_EVENT_COLUMNS)
      .order('starts_at', { ascending: false })
      .overrideTypes<AdminEvent[], { merge: false }>()
      .throwOnError(),
    loadPointValues('attendance'),
  ])
  return { ...sortEvents(events.data), types }
}

/** All events, and a form for new ones. */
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
