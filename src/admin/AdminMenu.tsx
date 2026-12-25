import { Pending } from '../Pending'
import { Badge, List, Page, Row } from '../ui'
import { useLoad } from '../useLoad'
import { countOpen, loadCertificates } from './CertificatesPage'

const loadOpen = async () => countOpen(await loadCertificates())

/** Overview of everything admins maintain. */
export function AdminMenu() {
  const { state, reload } = useLoad(loadOpen, '')
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />
  const open = state.data

  const row = (target: string, title: string, detail: string, count = 0) => (
    <Row
      key={target}
      href={`#${target}`}
      title={title}
      detail={detail}
      after={count > 0 && <Badge strong>{count} offen</Badge>}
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
          row('zertifikate', 'Zertifikate', 'Erstellen, Scan hochladen, stornieren', open),
        ]}
      </List>

      <h2>Verein</h2>
      <List>
        {[
          row('vereinsdaten', 'Bereich „Verein“', 'Ansprechpartner, WhatsApp-Link, Dokumente'),
          row('export', 'Export', 'Mitglieder und Buchungen für Excel'),
        ]}
      </List>
    </Page>
  )
}
