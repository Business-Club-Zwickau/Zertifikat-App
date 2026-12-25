export type Contribution = {
  id: string
  points: number
  created_at: string
  type: { label: string }
  semester: { id: string; label: string }
  team: { name: string } | null
}

export type Attendance = {
  id: string
  points: number
  booked_on: string
  note: string | null
  type: { label: string }
  event: { title: string } | null
}

export type HistoryEntry = {
  id: string
  date: string
  title: string
  detail: string
  points: number
  /** False if a better role in the same semester counts instead (rule 2). */
  counts: boolean
}

const join = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(' · ')

type CountingEntry = { id: string; points: number; semester: { id: string } }

/** Ids of one member's contributions that count: the best role of each semester (rule 2). */
export function countingIds(contributions: CountingEntry[]): Set<string> {
  const best = new Map<string, CountingEntry>()
  for (const entry of contributions) {
    const previous = best.get(entry.semester.id)
    if (!previous || entry.points > previous.points) best.set(entry.semester.id, entry)
  }
  return new Set([...best.values()].map((entry) => entry.id))
}

/** All bookings of a member, newest first. */
export function buildHistory(contributions: Contribution[], attendances: Attendance[]): HistoryEntry[] {
  const counting = countingIds(contributions)

  return [
    ...contributions.map((entry) => ({
      id: entry.id,
      date: entry.created_at.slice(0, 10),
      title: join(entry.type.label, entry.team?.name),
      detail: `Mitarbeit · ${entry.semester.label}`,
      points: entry.points,
      counts: counting.has(entry.id),
    })),
    ...attendances.map((entry) => ({
      id: entry.id,
      date: entry.booked_on,
      title: entry.event?.title ?? entry.type.label,
      detail: join('Teilnahme', entry.event && entry.type.label, entry.note),
      points: entry.points,
      counts: true,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date))
}
