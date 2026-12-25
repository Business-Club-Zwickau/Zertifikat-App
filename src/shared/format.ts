const ZONE = 'Europe/Berlin' // the club's time, whatever the phone is set to

export const formatDate = (isoDate: string) =>
  new Date(`${isoDate}T00:00`).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })

/** Time of day like "18:00". */
export const formatTime = (timestamp: string) =>
  new Date(timestamp).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: ZONE })

/** Day like "Do., 05.11.2026". */
export const formatDay = (timestamp: string) =>
  new Date(timestamp).toLocaleDateString('de-DE', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: ZONE,
  })

/** "Do., 05.11.2026, 18:00 bis 20:00 Uhr", with both days if it lasts longer. */
export function formatSpan(from: string, until: string) {
  const sameDay = formatDay(from) === formatDay(until)
  const end = sameDay ? formatTime(until) : `${formatDay(until)}, ${formatTime(until)}`
  return `${formatDay(from)}, ${formatTime(from)}${sameDay ? '' : ' Uhr'} bis ${end} Uhr`
}

/** "Do., 18:00 bis 20:00 Uhr" for places that show the date already. */
export function formatTimes(from: string, until: string) {
  if (formatDay(from) !== formatDay(until)) return formatSpan(from, until)
  const weekday = new Date(from).toLocaleDateString('de-DE', { weekday: 'short', timeZone: ZONE })
  return `${weekday.replace('.', '')}., ${formatTime(from)} bis ${formatTime(until)} Uhr`
}

export const formatDayNumber = (timestamp: string) =>
  new Date(timestamp).toLocaleDateString('de-DE', { day: 'numeric', timeZone: ZONE }).replace('.', '')

/** Short month like "Dez" */
export const formatMonth = (timestamp: string) =>
  new Date(timestamp).toLocaleDateString('de-DE', { month: 'short', timeZone: ZONE }).replace('.', '')

const formatYear = (timestamp: string) =>
  new Date(timestamp).toLocaleDateString('de-DE', { year: 'numeric', timeZone: ZONE })

/** One group per year, in the order of the events. */
export function groupByYear<T extends { starts_at: string }>(events: T[]) {
  const years = new Map<string, T[]>()
  for (const event of events) {
    const year = formatYear(event.starts_at)
    years.set(year, [...(years.get(year) ?? []), event])
  }
  return [...years].map(([year, list]) => ({ year, events: list }))
}

/** Today as needed by date inputs, e.g. "2026-12-24". */
export const today = () => new Date().toLocaleDateString('sv-SE')

/** A moment as needed by date and time inputs, e.g. "2026-12-24T18:00". */
export const toInputTime = (moment: string | number | Date) =>
  new Date(moment).toLocaleString('sv-SE', { timeZone: ZONE, dateStyle: 'short', timeStyle: 'short' }).replace(' ', 'T')

/** The reverse: what was typed is German time. */
export function fromInputTime(input: string) {
  const asUtc = Date.parse(`${input}Z`)
  const offsetAt = (moment: number) => Date.parse(`${toInputTime(moment)}Z`) - moment
  // The offset at the result counts; it differs only around the clock change.
  return new Date(asUtc - offsetAt(asUtc - offsetAt(asUtc))).toISOString()
}

export const formatPoints = (count: number) => `${count} ${count === 1 ? 'Punkt' : 'Punkte'}`
