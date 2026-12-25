import { useEffect } from 'react'
import { deleteFilesOfEvent } from '../shared/content'
import { InputError } from '../shared/errors'
import { formatSpan } from '../shared/format'
import { ActionButton, ActionForm, SelectField } from '../shared/forms'
import { Pending } from '../shared/Pending'
import { supabase } from '../shared/supabase'
import { Badge, Fold, List, Panel, Row } from '../shared/ui'
import { useLoad } from '../shared/useLoad'
import { byName, loadActiveMembers, loadPointValues, memberOptions, type Named } from './data'
import { EventFields, readEvent, type AdminEvent } from './EventFields'

const MINUTE = 60_000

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
    people: [...people.values()].sort(
      (a, b) => Number(!a.checkInId) - Number(!b.checkInId) || byName(a.member, b.member),
    ),
    rsvps: rsvps.data.length,
    checkIns: checkIns.data.length,
  }
}

const REFRESH_MS = 5000

/** While the check-in is open, new check-ins appear by themselves. */
function useLiveCheckIns(event: AdminEvent, shown: number | undefined, reload: () => void) {
  const { id, checkin_from, checkin_until } = event
  useEffect(() => {
    const timer = window.setInterval(async () => {
      const now = Date.now()
      if (document.hidden || now < Date.parse(checkin_from) || now > Date.parse(checkin_until) + MINUTE) return
      const { count, error } = await supabase
        .from('attendances')
        .select('id', { count: 'exact', head: true })
        .eq('event_id', id)
      if (!error && shown !== undefined && count !== shown) reload()
    }, REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [id, checkin_from, checkin_until, shown, reload])
}

/** What decides about points, and who comes: not for editors. */
export function EventAdminOnly({ event, reload: reloadEvent }: { event: AdminEvent; reload: () => void }) {
  const { state, reload } = useLoad(loadPeople, event.id)
  useLiveCheckIns(event, state.status === 'ready' ? state.data.checkIns : undefined, reload)
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />
  const { members, types, people, rsvps, checkIns } = state.data
  // Replies are deleted four weeks after the event, see "retention_periods".
  const repliesGone = rsvps === 0 && Date.parse(event.ends_at) < Date.now() - 24 * 60 * MINUTE * 24
  const present = new Set(people.filter((person) => person.checkInId).map((person) => person.member.id))

  return (
    <>
      <h2>Zusagen und Check-ins</h2>
      <Panel>
        <dl className="figures">
          <dt>Zusagen</dt>
          <dd>{repliesGone ? 'Schon gelöscht' : rsvps}</dd>
          <dt>Check-ins</dt>
          <dd>{checkIns}</dd>
        </dl>
        {!event.details.published && (
          <p className="hint">QR-Code und Check-ins gibt es, sobald das Event veröffentlicht ist.</p>
        )}
        {event.details.published && Date.parse(event.checkin_until) > Date.now() && (
          <>
            <p>
              Check-in {event.stand_checkin ? 'mit dem Aufsteller' : 'mit dem wechselnden QR-Code'}:{' '}
              {formatSpan(event.checkin_from, event.checkin_until)}. Vergleiche die Zahl mit den Leuten im Raum, neue
              Check-ins erscheinen von selbst.
            </p>
            {event.stand_checkin && <p className="hint">Aufsteller vergessen? Dann zeig stattdessen diesen QR-Code:</p>}
            <a className={event.stand_checkin ? 'button secondary' : 'button'} href={`#veranstaltungen/${event.id}/qr`}>
              QR-Code anzeigen
            </a>
          </>
        )}
      </Panel>
      {event.details.published && (
        <Fold title="Check-in nachtragen" add>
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
        </Fold>
      )}
      <List>
        {people.map(({ member, saidYes, checkInId }) => (
          <Row
            key={member.id}
            title={<a href={`#mitglieder/${member.id}`}>{member.name}</a>}
            detail={saidYes ? 'Zugesagt' : !repliesGone && 'Ohne Zusage'}
            after={checkInId && <Badge strong>Eingecheckt</Badge>}
          >
            {checkInId && (
              <ActionButton
                quiet
                confirm={`Check-in von ${member.name} löschen?`}
                onClick={async () => {
                  await supabase.from('attendances').delete().eq('id', checkInId).throwOnError()
                  reload()
                }}
              >
                Check-in löschen
              </ActionButton>
            )}
          </Row>
        ))}
      </List>

      <h2>Einstellungen</h2>
      <Fold title="Titel, Art und Termin ändern">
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
      </Fold>

      <Fold title="Event löschen">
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
      </Fold>
    </>
  )
}
