/** One line in the list of a certificate, as the database stored it. */
export type CertificateItem = {
  category: 'contribution' | 'attendance'
  key: string
  /** Name of the booking type, e.g. "Vortrag". */
  label: string
  /** Like "2027-10-21". */
  day: string
  team?: string | null
  semester?: string
  /** Empty for special bookings, which have no event. */
  title?: string | null
}

export type CertificateRow = { title: string; when: string }

/** "SS 2027" and "WS 2027/28" in full, anything else as it is. */
const semesterName = (label: string) =>
  label.replace(/^(SS|SoSe)\s+/i, 'Sommersemester ').replace(/^(WS|WiSe)\s+/i, 'Wintersemester ')

const monthOf = (day: string) =>
  new Date(`${day}T00:00`).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })

/** Wording for special bookings, where the name of the type does not read well. */
const SPECIAL_TITLES: Record<string, string> = {
  stock_exchange_license: 'Börsenführerschein, Prüfung bestanden',
}

export const contributionRows = (items: CertificateItem[]): CertificateRow[] =>
  items
    .filter((item) => item.category === 'contribution')
    .map(({ team, label, semester = '' }) => ({
      title: team ? `${team}, ${label}` : label,
      when: semesterName(semester),
    }))

/** "summarized" types get one line together, e.g. "Vortrag, 9 Termine". */
export function attendanceRows(items: CertificateItem[], summarized: string[] = []): CertificateRow[] {
  const attendances = items.filter((item) => item.category === 'attendance')
  const rows: CertificateRow[] = []
  for (const item of attendances) {
    const same = attendances.filter(({ key }) => key === item.key)
    if (!summarized.includes(item.key) || same.length === 1) {
      rows.push({ title: item.title || SPECIAL_TITLES[item.key] || item.label, when: monthOf(item.day) })
    } else if (same[0] === item) {
      const [first, last] = [monthOf(item.day), monthOf(same[same.length - 1].day)]
      rows.push({
        title: `${item.label}, ${same.length} Termine`,
        when: first === last ? first : `${first} bis ${last}`,
      })
    }
  }
  return rows
}

/** Types in the order in which they are summarized: the most frequent one first. */
export function summaryOrder(items: CertificateItem[]) {
  const counts = new Map<string, number>()
  for (const { category, key } of items) {
    if (category === 'attendance') counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return [...counts]
    .filter(([, count]) => count > 1)
    .sort((a, b) => b[1] - a[1])
    .map(([key]) => key)
}
