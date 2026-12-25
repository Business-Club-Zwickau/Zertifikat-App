import { expect, it } from 'vitest'
import { toCalendar } from '../src/events/calendar'
import {
  formatDayNumber,
  formatMonth,
  formatSpan,
  formatTimes,
  fromInputTime,
  groupByYear,
  toInputTime,
} from '../src/shared/format'

it('Eingaben gelten in deutscher Zeit, im Sommer, im Winter und um die Zeitumstellung', () => {
  for (const [input, utc] of [
    ['2026-07-01T18:00', '2026-07-01T16:00:00.000Z'],
    ['2026-12-01T18:00', '2026-12-01T17:00:00.000Z'],
    ['2026-03-29T01:59', '2026-03-29T00:59:00.000Z'],
    ['2026-03-29T03:00', '2026-03-29T01:00:00.000Z'],
    ['2026-10-25T03:00', '2026-10-25T02:00:00.000Z'],
    ['2026-12-31T23:30', '2026-12-31T22:30:00.000Z'],
  ]) {
    expect(fromInputTime(input), input).toBe(utc)
    expect(toInputTime(utc), input).toBe(input)
  }
})

it('Termine werden mit einem oder zwei Tagen angezeigt', () => {
  expect(formatSpan('2026-11-05T17:00:00Z', '2026-11-05T19:00:00Z')).toBe('Do., 05.11.2026, 18:00 bis 20:00 Uhr')
  expect(formatSpan('2026-07-03T08:00:00Z', '2026-07-05T10:00:00Z')).toBe(
    'Fr., 03.07.2026, 10:00 Uhr bis So., 05.07.2026, 12:00 Uhr',
  )
})

it('neben dem Kalenderblatt genügen Wochentag und Uhrzeit', () => {
  expect(formatTimes('2026-11-05T17:00:00Z', '2026-11-05T19:00:00Z')).toBe('Do., 18:00 bis 20:00 Uhr')
  expect(formatTimes('2026-07-03T08:00:00Z', '2026-07-05T10:00:00Z')).toContain('05.07.2026')
  expect(formatDayNumber('2026-12-31T23:30:00Z')).toBe('1')
  expect(formatMonth('2026-12-31T23:30:00Z')).toBe('Jan')
})

it('vergangene Events sind nach deutschen Jahren gegliedert', () => {
  const at = (starts_at: string) => ({ starts_at })
  const groups = groupByYear([at('2026-12-31T23:30:00Z'), at('2026-12-31T20:00:00Z'), at('2026-02-01T20:00:00Z')])
  expect(groups.map(({ year, events }) => [year, events.length])).toEqual([
    ['2027', 1],
    ['2026', 2],
  ])
})

it('Kalenderdatei: deutsche Zeit, maskierte Zeichen, kurze Zeilen', () => {
  const file = toCalendar(
    {
      id: 'e1',
      title: 'Börse, Bier; Brezeln',
      starts_at: '2026-07-01T16:00:00Z',
      ends_at: '2026-07-01T18:00:00Z',
      summary:
        'Erste Zeile\nZweite Zeile mit einem sehr langen Text über Änderungen, Öffnungszeiten und Überraschungen',
      location: 'Aula, Zwickau',
    },
    'https://example.org/#events/e1',
    new Date('2026-06-01T10:00:00Z'),
  )
  expect(file).toContain('DTSTART;TZID=Europe/Berlin:20260701T180000\r\n')
  expect(file).toContain('DTEND;TZID=Europe/Berlin:20260701T200000\r\n')
  expect(file).toContain('DTSTAMP:20260601T100000Z\r\n')
  expect(file).toContain('SUMMARY:Börse\\, Bier\\; Brezeln\r\n')
  expect(file.split('\r\n').every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true)
  expect(file.replaceAll('\r\n ', '')).toContain('Erste Zeile\\nZweite Zeile')
})
