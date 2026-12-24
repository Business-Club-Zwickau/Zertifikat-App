import { ActionButton, ActionForm, Field, SelectField } from '../forms'
import { formatDate, today } from '../format'
import { Pending } from '../Pending'
import { supabase } from '../supabase'
import { useLoad } from '../useLoad'
import { loadActiveMembers, loadPointValues, memberOptions, pointOptions, type Named } from './data'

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
    <>
      <h2>Sonderbuchungen</h2>
      <p>Für Teilnahmen ohne eigene Veranstaltung in der App, z. B. den Börsenführerschein.</p>
      <details>
        <summary>Sonderbuchung eintragen</summary>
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
      </details>

      {bookings.length === 0 && <p>Noch keine Sonderbuchung eingetragen.</p>}
      {bookings.length === LIMIT && <p>Angezeigt werden die neuesten {LIMIT} Buchungen.</p>}
      <ul className="entries">
        {bookings.map((booking) => (
          <li key={booking.id}>
            <div>
              <a href={`#mitglieder/${booking.member.id}`}>{booking.member.name}</a>
              <span className="hint">
                {[formatDate(booking.booked_on), booking.type.label, booking.note].filter(Boolean).join(' · ')}
              </span>
              <ActionButton
                small
                confirm={`${booking.type.label} von ${booking.member.name} löschen?`}
                onClick={async () => {
                  await supabase.from('attendances').delete().eq('id', booking.id).throwOnError()
                  reload()
                }}
              >
                Löschen
              </ActionButton>
            </div>
            <span className="points">{booking.points}</span>
          </li>
        ))}
      </ul>
    </>
  )
}
