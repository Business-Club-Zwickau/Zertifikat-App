import { CERTIFICATE_COLUMNS, type Certificate } from '../certificates/certificates'
import { saveFile } from '../shared/files'
import { today } from '../shared/format'
import { ActionButton } from '../shared/forms'
import { supabase } from '../shared/supabase'
import { Page, Panel } from '../shared/ui'
import { toCsv, type Cell } from './csv'
import { BACK_TO_MENU, byName } from './data'
import {
  bookingRows,
  memberRows,
  type ExportAttendance,
  type ExportBalance,
  type ExportContribution,
  type ExportData,
  type ExportMember,
} from './exportData'

const PAGE_SIZE = 1000 // Supabase never returns more rows at once

async function loadAll<T>(table: string, columns: string, key = 'id') {
  const rows: T[] = []
  while (true) {
    const { data } = await supabase
      .from(table)
      .select(columns)
      .order(key)
      .range(rows.length, rows.length + PAGE_SIZE - 1)
      .overrideTypes<T[], { merge: false }>()
      .throwOnError()
    rows.push(...(data as T[]))
    if (data.length < PAGE_SIZE) return rows
  }
}

async function loadExport(): Promise<ExportData> {
  const [members, balances, contributions, attendances, certificates] = await Promise.all([
    loadAll<ExportMember>('members', 'id, name, email, role, active'),
    loadAll<ExportBalance>(
      'member_balances',
      'member_id, contribution_available, attendance_available, attendance_countable, points_missing, certificate_possible',
      'member_id',
    ),
    loadAll<ExportContribution>(
      'contributions',
      'id, member_id, points, created_at, confirmation_note, type:point_values(label), semester:semesters(id, label), team:teams(name)',
    ),
    loadAll<ExportAttendance>(
      'attendances',
      'id, member_id, points, booked_on, note, type:point_values(label), event:events(title)',
    ),
    loadAll<Certificate>('certificates', CERTIFICATE_COLUMNS),
  ])
  return { members: members.sort(byName), balances, contributions, attendances, certificates }
}

const exportAs = (name: string, toRows: (data: ExportData) => Cell[][]) => async () =>
  saveFile(toCsv(toRows(await loadExport())), 'text/csv;charset=utf-8', `${name}-${today()}.csv`)

export function ExportPage() {
  return (
    <Page title="Export" lead="Dateien, die sich direkt in Excel öffnen lassen" back={BACK_TO_MENU}>
      <Panel>
        <p>Die Dateien enthalten persönliche Daten, gib sie nicht weiter.</p>
        <ActionButton onClick={exportAs('Mitglieder', memberRows)}>Mitglieder mit Punkten</ActionButton>
        <ActionButton onClick={exportAs('Buchungen', bookingRows)}>Alle Buchungen</ActionButton>
      </Panel>
    </Page>
  )
}
