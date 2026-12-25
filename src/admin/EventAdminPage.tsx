import { hasRecap, phaseOf, type EventDetails } from '../events/events'
import { formatSpan } from '../shared/format'
import { ActionButton, ActionForm, Field, TextField } from '../shared/forms'
import { Pending } from '../shared/Pending'
import { supabase } from '../shared/supabase'
import { Badge, Fold, Page, Panel } from '../shared/ui'
import { useLoad } from '../shared/useLoad'
import { EventAdminOnly } from './EventAdminOnly'
import { ADMIN_EVENT_COLUMNS, type AdminEvent } from './EventFields'
import { RecapEditor } from './RecapEditor'

async function loadEvent(id: string) {
  const { data } = await supabase
    .from('events')
    .select(ADMIN_EVENT_COLUMNS)
    .eq('id', id)
    .order('created_at', { referencedTable: 'files' })
    .maybeSingle<AdminEvent>()
    .throwOnError()
  return data
}

const BACK = { href: '#veranstaltungen', label: 'Events verwalten' }

/** One event: publishing and texts for editors, everything else for admins. */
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

      {isAdmin && <EventAdminOnly event={event} reload={reload} />}
    </Page>
  )
}
