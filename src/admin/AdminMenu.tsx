import { Pending } from '../shared/Pending'
import { Badge, List, Page, Row } from '../shared/ui'
import { useLoad } from '../shared/useLoad'
import { countOpen, loadCertificates } from './CertificatesPage'
import { cleanupProblem, loadCleanupRuns } from './retention'

async function loadOpen() {
  const [certificates, runs] = await Promise.all([loadCertificates(), loadCleanupRuns(1)])
  return { certificates: countOpen(certificates), cleanup: cleanupProblem(runs[0]) !== undefined }
}

/** Overview of everything admins maintain. */
export function AdminMenu() {
  const { state, reload } = useLoad(loadOpen, '')
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />
  const open = state.data

  const row = (target: string, title: string, detail: string, badge?: string) => (
    <Row
      key={target}
      href={`#${target}`}
      title={title}
      detail={detail}
      after={badge && <Badge strong>{badge}</Badge>}
    />
  )

  return (
    <Page title="Verwalten">
      <h2>Events</h2>
      <List>
        {[
          row('veranstaltungen', 'Events', 'Anlegen, veröffentlichen, Check-ins, Recap'),
          row('aufsteller', 'Aufsteller', 'Fester QR-Code zum Ausdrucken'),
        ]}
      </List>

      <h2>Mitglieder und Punkte</h2>
      <List>
        {[
          row('mitglieder', 'Mitglieder', 'Anlegen, einladen, Rollen vergeben'),
          row('mitarbeit', 'Mitarbeit', 'Teams und bestätigte Mitarbeit je Semester'),
          row('sonderbuchungen', 'Sonderbuchungen', 'Zum Beispiel der Börsenführerschein'),
          row(
            'zertifikate',
            'Zertifikate',
            'Erstellen, Scan hochladen, stornieren, Echtheit prüfen',
            open.certificates > 0 ? `${open.certificates} offen` : undefined,
          ),
        ]}
      </List>

      <h2>Verein</h2>
      <List>
        {[
          row('vereinsdaten', 'Bereich „Verein“', 'Ansprechpartner, WhatsApp-Link, Dokumente'),
          row('export', 'Export', 'Mitglieder und Buchungen für Excel'),
          row(
            'loeschfristen',
            'Löschfristen',
            'Was die App automatisch löscht, letzter Lauf',
            open.cleanup ? 'Prüfen' : undefined,
          ),
        ]}
      </List>
    </Page>
  )
}
