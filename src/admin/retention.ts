import { supabase } from '../shared/supabase'

/** How long something is kept. The values live in the table "retention_periods". */
export type Period = { key: string; amount: number; unit: 'weeks' | 'months' | 'years' }

export async function loadPeriods() {
  const { data } = await supabase
    .from('retention_periods')
    .select('key, amount, unit')
    .overrideTypes<Period[], { merge: false }>()
    .throwOnError()
  return new Map(data.map((period) => [period.key, period]))
}

const UNITS = { weeks: ['Woche', 'Wochen'], months: ['Monat', 'Monate'], years: ['Jahr', 'Jahre'] }

/** "12 Monate" */
export const formatPeriod = ({ amount, unit }: Period) => `${amount} ${UNITS[unit][amount === 1 ? 0 : 1]}`

/** The day a period ends, e.g. "2026-12-24" and 12 months: "2027-12-24". */
export function endOfPeriod(day: string, { amount, unit }: Period) {
  const [year, month, date] = day.split('-').map(Number)
  if (unit === 'weeks') return new Date(Date.UTC(year, month - 1, date + amount * 7)).toISOString().slice(0, 10)
  const months = month - 1 + (unit === 'years' ? amount * 12 : amount)
  const lastOfMonth = new Date(Date.UTC(year, months + 1, 0)).getUTCDate()
  return new Date(Date.UTC(year, months, Math.min(date, lastOfMonth))).toISOString().slice(0, 10)
}

export type CleanupRun = {
  id: string
  started_at: string
  finished_at: string | null
  rsvps: number
  event_images: number
  members: number
  certificate_records: number
  errors: string
}

export async function loadCleanupRuns(limit: number) {
  const { data } = await supabase
    .from('cleanup_runs')
    .select('id, started_at, finished_at, rsvps, event_images, members, certificate_records, errors')
    .order('started_at', { ascending: false })
    .limit(limit)
    .overrideTypes<CleanupRun[], { merge: false }>()
    .throwOnError()
  return data
}

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

/** What is wrong with the latest run, if anything. */
export function cleanupProblem(latest: CleanupRun | undefined, now = Date.now()) {
  if (!latest) return 'Das automatische Löschen ist noch nicht eingeschaltet. Tippe einmal auf „Jetzt ausführen“.'
  const age = now - Date.parse(latest.started_at)
  if (latest.errors) return `Beim letzten Lauf gab es Fehler:\n${latest.errors}`
  if (!latest.finished_at && age > 5 * MINUTE) return 'Der letzte Lauf wurde nicht beendet.'
  if (age > 2 * DAY) return 'Seit mehr als zwei Tagen wurde nicht mehr gelöscht.'
  return undefined
}
