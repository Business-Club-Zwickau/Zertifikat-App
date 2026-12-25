import { callFunction } from '../shared/callFunction'
import { formatDay, formatTime } from '../shared/format'
import { ActionButton } from '../shared/forms'
import { Pending } from '../shared/Pending'
import { Badge, List, Page, Panel, Row } from '../shared/ui'
import { useLoad } from '../shared/useLoad'
import { BACK_TO_MENU } from './data'
import { cleanupProblem, formatPeriod, loadCleanupRuns, loadPeriods, type CleanupRun } from './retention'

async function loadPage() {
  const [periods, runs] = await Promise.all([loadPeriods(), loadCleanupRuns(14)])
  return { periods, runs }
}

const RULES: [key: string, title: string, since: string][] = [
  ['rsvps', 'Zusagen', 'nach dem Event'],
  ['event_images', 'Event-Bilder', 'nach dem Event'],
  ['former_members', 'Konto, Punkte, Zertifikate und Scans', 'nach dem Austritt'],
  ['certificate_records', 'Echtheitsnachweis eines Zertifikats', 'ab Ausstellung'],
]

const describe = ({ rsvps, event_images, members, certificate_records }: CleanupRun) =>
  [
    rsvps && `Zusagen: ${rsvps}`,
    event_images && `Bilder: ${event_images}`,
    members && `Mitglieder: ${members}`,
    certificate_records && `Nachweise: ${certificate_records}`,
  ]
    .filter(Boolean)
    .join(' · ') || 'Nichts zu löschen'

export function CleanupPage() {
  const { state, reload } = useLoad(loadPage, '')
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />
  const { periods, runs } = state.data
  const problem = cleanupProblem(runs[0])

  return (
    <Page title="Löschfristen" lead="Die App löscht jede Nacht von selbst, was abgelaufen ist." back={BACK_TO_MENU}>
      {problem && (
        <p role="alert" className="text">
          {problem}
        </p>
      )}
      <Panel>
        <dl className="figures">
          <dt>Zuletzt gelöscht</dt>
          <dd>{runs[0] ? `${formatDay(runs[0].started_at)}, ${formatTime(runs[0].started_at)} Uhr` : 'Noch nie'}</dd>
        </dl>
        <ActionButton
          onClick={async () => {
            try {
              await callFunction('cleanup')
            } finally {
              reload()
            }
          }}
        >
          Jetzt ausführen
        </ActionButton>
      </Panel>

      <h2>Fristen</h2>
      <List>
        {RULES.map(([key, title, since]) => {
          const period = periods.get(key)
          return <Row key={key} title={title} detail={period && `${formatPeriod(period)} ${since}`} />
        })}
      </List>
      <p className="hint">
        Dieselben Fristen stehen im Datenschutztext. Gelöscht wird meist drei Tage vorher, damit eine ausgefallene Nacht
        nicht stört.
      </p>

      <h2>Letzte Läufe</h2>
      <List empty="Noch keine.">
        {runs.map((run) => (
          <Row
            key={run.id}
            title={`${formatDay(run.started_at)}, ${formatTime(run.started_at)} Uhr`}
            detail={describe(run)}
            after={(run.errors || !run.finished_at) && <Badge strong>{run.errors ? 'Fehler' : 'Nicht beendet'}</Badge>}
          />
        ))}
      </List>
    </Page>
  )
}
