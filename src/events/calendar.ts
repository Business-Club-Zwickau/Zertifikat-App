import { APP_NAME, CLUB_NAME } from '../../supabase/functions/_shared/club'
import { toInputTime } from '../shared/format'

type Appointment = { id: string; title: string; starts_at: string; ends_at: string; summary: string; location: string }

const escapeText = (text: string) => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')
const localTime = (timestamp: string) => `${toInputTime(timestamp).replace(/[-:]/g, '')}00`
const utcTime = (date: Date) => date.toISOString().replace(/[-:]|\.\d+/g, '')

/** Lines may have at most 75 bytes; longer ones continue after a space. */
function fold(line: string) {
  const encoder = new TextEncoder()
  let result = ''
  let length = 0
  for (const char of line) {
    const size = encoder.encode(char).length
    if (length + size > 74) {
      result += '\r\n '
      length = 1
    }
    result += char
    length += size
  }
  return result
}

/** A calendar file (.ics) in German time. */
export function toCalendar(event: Appointment, address: string, now = new Date()) {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//${CLUB_NAME}//${APP_NAME}//DE`,
    'METHOD:PUBLISH',
    'BEGIN:VTIMEZONE',
    'TZID:Europe/Berlin',
    'BEGIN:DAYLIGHT',
    'TZOFFSETFROM:+0100',
    'TZOFFSETTO:+0200',
    'TZNAME:CEST',
    'DTSTART:19700329T020000',
    'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
    'END:DAYLIGHT',
    'BEGIN:STANDARD',
    'TZOFFSETFROM:+0200',
    'TZOFFSETTO:+0100',
    'TZNAME:CET',
    'DTSTART:19701025T030000',
    'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
    'END:STANDARD',
    'END:VTIMEZONE',
    'BEGIN:VEVENT',
    `UID:${event.id}`,
    `DTSTAMP:${utcTime(now)}`,
    `DTSTART;TZID=Europe/Berlin:${localTime(event.starts_at)}`,
    `DTEND;TZID=Europe/Berlin:${localTime(event.ends_at)}`,
    `SUMMARY:${escapeText(event.title)}`,
    ...(event.location ? [`LOCATION:${escapeText(event.location)}`] : []),
    `DESCRIPTION:${escapeText([event.summary, address].filter(Boolean).join('\n'))}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map(fold)
    .join('\r\n')
}
