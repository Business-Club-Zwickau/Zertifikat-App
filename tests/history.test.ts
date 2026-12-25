import { expect, it } from 'vitest'
import { buildHistory, type Attendance, type Contribution } from '../src/points/history'

const contribution = (id: string, points: number, semester: string, created: string): Contribution => ({
  id,
  points,
  created_at: `${created}T10:00:00+00:00`,
  type: { label: 'Rolle' },
  semester: { id: semester, label: semester },
  team: null,
})
const attendance = (id: string, booked_on: string, event: string | null, note: string | null = null): Attendance => ({
  id,
  points: 3,
  booked_on,
  note,
  type: { label: 'Vortrag' },
  event: event ? { title: event } : null,
})

it('je Semester zählt genau eine Rolle, die mit den meisten Punkten', () => {
  const history = buildHistory(
    [
      contribution('a', 25, 'S1', '2026-01-01'),
      contribution('b', 35, 'S1', '2026-01-02'),
      contribution('c', 25, 'S2', '2026-01-03'),
      contribution('d', 25, 'S2', '2026-01-04'),
    ],
    [],
  )
  expect(history.filter((entry) => entry.counts).map((entry) => entry.id)).toEqual(['c', 'b'])
})

it('neueste Buchung zuerst, mit und ohne Veranstaltung', () => {
  const history = buildHistory(
    [contribution('a', 25, 'S1', '2026-02-01')],
    [attendance('alt', '2026-01-01', null, 'Nachweis'), attendance('neu', '2026-03-01', 'Börsenabend')],
  )
  expect(history.map((entry) => entry.id)).toEqual(['neu', 'a', 'alt'])
  expect(history[0]).toMatchObject({ title: 'Börsenabend', detail: 'Teilnahme · Vortrag' })
  expect(history[2]).toMatchObject({ title: 'Vortrag', detail: 'Teilnahme · Nachweis' })
})
