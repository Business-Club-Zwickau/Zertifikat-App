import { ROLE_LABELS, type Role } from '../account/roles'
import { STATUS_LABELS, statusOf, type Certificate } from '../certificates/certificates'
import { countingIds } from '../points/history'
import { formatDate } from '../shared/format'
import type { Cell } from './csv'

export type ExportMember = { id: string; name: string; email: string; role: Role; active: boolean }
export type ExportBalance = {
  member_id: string
  contribution_available: number
  attendance_available: number
  attendance_countable: number
  points_missing: number
  certificate_possible: boolean
}
export type ExportContribution = {
  id: string
  member_id: string
  points: number
  created_at: string
  confirmation_note: string
  type: { label: string }
  semester: { id: string; label: string }
  team: { name: string } | null
}
export type ExportAttendance = {
  id: string
  member_id: string
  points: number
  booked_on: string
  note: string | null
  type: { label: string }
  event: { title: string } | null
}
export type ExportData = {
  members: ExportMember[]
  balances: ExportBalance[]
  contributions: ExportContribution[]
  attendances: ExportAttendance[]
  certificates: Certificate[]
}

const yesNo = (value: boolean) => (value ? 'ja' : 'nein')

export function memberRows({ members, balances, certificates }: ExportData): Cell[][] {
  const balanceOf = new Map(balances.map((balance) => [balance.member_id, balance]))
  return [
    [
      'Name',
      'E-Mail',
      'Rolle',
      'Aktiv',
      'Mitarbeit verfügbar',
      'Teilnahme verfügbar',
      'davon anrechenbar',
      'fehlt bis zum Zertifikat',
      'Zertifikat möglich',
      'Zertifikate ausgestellt',
    ],
    ...members.map((member) => {
      const balance = balanceOf.get(member.id)
      return [
        member.name,
        member.email,
        ROLE_LABELS[member.role],
        yesNo(member.active),
        balance?.contribution_available,
        balance?.attendance_available,
        balance?.attendance_countable,
        balance?.points_missing,
        yesNo(balance?.certificate_possible ?? false),
        certificates.filter((entry) => entry.member_id === member.id && statusOf(entry) === 'issued').length,
      ]
    }),
  ]
}

/** All bookings per member; certificates appear as used points. */
export function bookingRows({ members, contributions, attendances, certificates }: ExportData): Cell[][] {
  const rows = members.flatMap((member) => {
    const own = <T extends { member_id: string }>(entries: T[]) =>
      entries.filter((entry) => entry.member_id === member.id)
    const counting = countingIds(own(contributions))
    const bookings: { date: string; cells: Cell[] }[] = [
      ...own(contributions).map((entry) => ({
        date: entry.created_at.slice(0, 10),
        cells: [
          'Mitarbeit',
          entry.type.label,
          [entry.semester.label, entry.team?.name].filter(Boolean).join(', '),
          entry.points,
          yesNo(counting.has(entry.id)),
          entry.confirmation_note,
        ],
      })),
      ...own(attendances).map((entry) => ({
        date: entry.booked_on,
        cells: ['Teilnahme', entry.type.label, entry.event?.title ?? 'Sonderbuchung', entry.points, 'ja', entry.note],
      })),
      ...own(certificates).flatMap((entry) => {
        const status = statusOf(entry)
        const line = (category: string, points: number) => ({
          date: entry.created_on,
          cells: [
            category,
            'Zertifikat',
            `Nr. ${entry.number}`,
            -points,
            yesNo(status !== 'cancelled'),
            STATUS_LABELS[status],
          ] as Cell[],
        })
        return [line('Mitarbeit', entry.contribution_used), line('Teilnahme', entry.attendance_used)]
      }),
    ]
    return bookings
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(({ date, cells }) => [member.name, member.email, formatDate(date), ...cells])
  })
  return [
    ['Name', 'E-Mail', 'Datum', 'Bereich', 'Art', 'Semester oder Veranstaltung', 'Punkte', 'zählt', 'Vermerk'],
    ...rows,
  ]
}
