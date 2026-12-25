import { useState } from 'react'
import { CONTENT_COLUMNS, type EventDetails } from '../events/events'
import type { EventFile } from '../shared/content'
import { InputError } from '../shared/errors'
import { fromInputTime, toInputTime } from '../shared/format'
import { Field, SelectField } from '../shared/forms'
import { pointOptions, type PointValue } from './data'

/** An event with everything admins decide about. */
export type AdminEvent = {
  id: string
  title: string
  point_key: string
  starts_at: string
  ends_at: string
  checkin_from: string
  checkin_until: string
  /** The printed code counts too, not only the changing one. */
  stand_checkin: boolean
  type: { label: string }
  details: EventDetails
  files: EventFile[]
}

export const ADMIN_EVENT_COLUMNS =
  `id, title, point_key, starts_at, ends_at, checkin_from, checkin_until, stand_checkin, type:point_values(label), ${CONTENT_COLUMNS}` as const

const MINUTE = 60_000

const CHECK_IN_WAYS = [
  { value: 'stand', label: 'Aufsteller' },
  { value: 'changing', label: 'Wechselnder QR-Code auf dem Bildschirm' },
]

/** For new events the first date fills in the other times as a suggestion. */
export function EventFields({ event, types }: { event?: AdminEvent; types: PointValue[] }) {
  const [times, setTimes] = useState({
    starts: event ? toInputTime(event.starts_at) : '',
    ends: event ? toInputTime(event.ends_at) : '',
    from: event ? toInputTime(event.checkin_from) : '',
    until: event ? toInputTime(event.checkin_until) : '',
  })
  const change = (name: keyof typeof times) => (input: React.ChangeEvent<HTMLInputElement>) => {
    const value = input.target.value
    if (name !== 'starts' || !value || event) return setTimes({ ...times, [name]: value })
    const start = Date.parse(fromInputTime(value))
    const later = (minutes: number) => toInputTime(start + minutes * MINUTE)
    setTimes({ starts: value, ends: later(120), from: later(-30), until: later(120) })
  }
  const time = (label: string, name: keyof typeof times, hint?: string) => (
    <Field label={label} name={name} type="datetime-local" value={times[name]} onChange={change(name)} hint={hint} />
  )

  return (
    <>
      <Field label="Titel" name="title" defaultValue={event?.title} autoComplete="off" />
      <SelectField label="Art (Punkte)" name="type" options={pointOptions(types)} defaultValue={event?.point_key} />
      {time('Beginn', 'starts')}
      {time('Ende', 'ends')}
      <SelectField
        label="Check-in mit"
        name="way"
        options={CHECK_IN_WAYS}
        defaultValue={event && !event.stand_checkin ? 'changing' : 'stand'}
      />
      <p className="hint">Der wechselnde QR-Code ist sicherer. Nimm ihn bei Events mit vielen Punkten.</p>
      {time('Check-in ab', 'from')}
      {time('Check-in bis', 'until', 'Nur in dieser Zeit können Mitglieder einchecken.')}
    </>
  )
}

/** What was typed into "EventFields", ready for the table "events". */
export function readEvent(value: (name: string) => string) {
  const [starts_at, ends_at, checkin_from, checkin_until] = ['starts', 'ends', 'from', 'until'].map((name) =>
    fromInputTime(value(name)),
  )
  if (ends_at <= starts_at) throw new InputError('Das Ende muss nach dem Beginn liegen.')
  if (checkin_until <= checkin_from) throw new InputError('Das Ende des Check-ins muss nach dem Beginn liegen.')
  return {
    title: value('title'),
    point_key: value('type'),
    starts_at,
    ends_at,
    checkin_from,
    checkin_until,
    stand_checkin: value('way') === 'stand',
  }
}
