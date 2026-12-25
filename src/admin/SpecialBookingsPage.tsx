import { formatDate, today } from '../shared/format'
import { ActionButton, ActionForm, Field, SelectField } from '../shared/forms'
import { Pending } from '../shared/Pending'
import { supabase } from '../shared/supabase'
import { Fold, List, Page, Row } from '../shared/ui'
import { useLoad } from '../shared/useLoad'
import { BACK_TO_MENU, loadActiveMembers, loadPointValues, memberOptions, pointOptions, type Named } from './data'

type Booking = {
  id: string
  points: number
  booked_on: string
  note: string | null
  member: Named
  type: { label: string }
}

const LIMIT = 200

async function loadBookings() {
  const [bookings, members, types] = await Promise.all([
    supabase
      .from('attendances')
      .select('id, points, booked_on, note, member:members(id, name), type:point_values(label)')
      .is('event_id', null)
      .order('booked_on', { ascending: false })
      .limit(LIMIT)
      .overrideTypes<Booking[], { merge: false }>()
      .throwOnError(),
    loadActiveMembers(),
    loadPointValues('attendance'),
  ])
  return { bookings: bookings.data, members, types }
}

export function SpecialBookingsPage() {
  const { state, reload } = useLoad(loadBookings, '')
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />
  const { bookings, members, types } = state.data

  return (
    <Page
      title="Sonderbuchungen"
      lead="Für Teilnahmen ohne eigenes Event in der App, z. B. den Börsenführerschein"
      back={BACK_TO_MENU}
    >
      <Fold title="Sonderbuchung eintragen" add>
        <ActionForm
          submitLabel="Eintragen"
          success="Eingetragen."
          resetAfter
          onSubmit={async (value) => {
            await supabase
              .from('attendances')
              .insert({
                member_id: value('member'),
                point_key: value('type'),
                booked_on: value('date'),
                note: value('note'),
              })
              .throwOnError()
            reload()
          }}
        >
          <SelectField label="Mitglied" name="member" options={memberOptions(members)} />
          <SelectField label="Art (Punkte)" name="type" options={pointOptions(types)} />
          <Field label="Datum" name="date" type="date" defaultValue={today()} />
          <Field
            label="Grund oder Nachweis"
            name="note"
            autoComplete="off"
            hint="Das Mitglied sieht diesen Text in seinem Verlauf."
          />
        </ActionForm>
      </Fold>

      <h2>Eingetragen</h2>
      {bookings.length === LIMIT && <p className="hint">Angezeigt werden die neuesten {LIMIT} Buchungen.</p>}
      <List empty="Noch keine Sonderbuchung eingetragen.">
        {bookings.map((booking) => (
          <Row
            key={booking.id}
            title={<a href={`#mitglieder/${booking.member.id}`}>{booking.member.name}</a>}
            detail={[formatDate(booking.booked_on), booking.type.label, booking.note].filter(Boolean).join(' · ')}
            after={<span className="points">+{booking.points}</span>}
          >
            <ActionButton
              quiet
              confirm={`${booking.type.label} von ${booking.member.name} löschen?`}
              onClick={async () => {
                await supabase.from('attendances').delete().eq('id', booking.id).throwOnError()
                reload()
              }}
            >
              Löschen
            </ActionButton>
          </Row>
        ))}
      </List>
    </Page>
  )
}
