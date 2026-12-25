import { downloadScan } from './certificateScans'
import { CERTIFICATE_COLUMNS, STATUS_LABELS, statusOf, type Certificate } from './certificates'
import { ActionButton } from './forms'
import { formatDate } from './format'
import { buildHistory, type Attendance, type Contribution } from './history'
import { Pending } from './Pending'
import { loadBalance, Score, totalPoints } from './Score'
import { supabase } from './supabase'
import { List, Page, Panel, Row } from './ui'
import { useLoad } from './useLoad'

// Admins may read all rows, so every query asks for this member explicitly.
async function loadMemberData(memberId: string) {
  const [balance, contributions, attendances, certificates] = await Promise.all([
    loadBalance(memberId),
    supabase
      .from('contributions')
      .select('id, points, created_at, type:point_values(label), semester:semesters(id, label), team:teams(name)')
      .eq('member_id', memberId)
      .overrideTypes<Contribution[], { merge: false }>()
      .throwOnError(),
    supabase
      .from('attendances')
      .select('id, points, booked_on, note, type:point_values(label), event:events(title)')
      .eq('member_id', memberId)
      .overrideTypes<Attendance[], { merge: false }>()
      .throwOnError(),
    supabase
      .from('certificates')
      .select(CERTIFICATE_COLUMNS)
      .eq('member_id', memberId)
      .order('number', { ascending: false })
      .overrideTypes<Certificate[], { merge: false }>()
      .throwOnError(),
  ])
  return {
    balance,
    history: buildHistory(contributions.data, attendances.data),
    certificates: certificates.data,
  }
}

export const PointsPage = ({ memberId }: { memberId: string }) => (
  <Page title="Meine Punkte">
    <MemberView memberId={memberId} own />
  </Page>
)

/** "own": the member looks at their own points, otherwise an admin does. */
export function MemberView({ memberId, own }: { memberId: string; own?: boolean }) {
  const { state, reload } = useLoad(loadMemberData, memberId)
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />
  const { balance, history, certificates } = state.data

  return (
    <>
      <Score balance={balance} own={own} />

      <h2>So setzt sich das zusammen</h2>
      <Panel>
        <dl className="figures">
          <dt>Mitarbeit</dt>
          <dd>{balance.contribution_available}</dd>
          <dt>Teilnahme</dt>
          <dd>{balance.attendance_available}</dd>
          <dt className="sub">davon anrechenbar</dt>
          <dd>{balance.attendance_countable}</dd>
          <dt>Punktestand</dt>
          <dd>{totalPoints(balance)}</dd>
          <dt>Fehlt bis zum Zertifikat</dt>
          <dd>{balance.points_missing}</dd>
        </dl>
      </Panel>
      <p className="hint">
        Ein Zertifikat braucht 100 Punkte, höchstens 50 davon aus Teilnahme.
        {certificates.some((certificate) => statusOf(certificate) !== 'cancelled') &&
          ' Punkte für erstellte Zertifikate sind schon abgezogen.'}
      </p>

      <h2>Zertifikate</h2>
      <List empty={own ? 'Du hast noch kein Zertifikat.' : 'Noch kein Zertifikat.'}>
        {certificates.map((certificate) => (
          <Row
            key={certificate.id}
            title={`Zertifikat Nr. ${certificate.number}`}
            detail={
              `${STATUS_LABELS[statusOf(certificate)]} · erstellt am ${formatDate(certificate.created_on)} · ` +
              `${certificate.contribution_used} Mitarbeit, ${certificate.attendance_used} Teilnahme`
            }
          >
            {statusOf(certificate) === 'issued' && (
              <ActionButton small onClick={() => downloadScan(certificate)}>
                Herunterladen
              </ActionButton>
            )}
          </Row>
        ))}
      </List>

      <h2>Verlauf</h2>
      <List empty={own ? 'Hier erscheinen deine Punkte, sobald du welche gesammelt hast.' : 'Noch keine Buchungen.'}>
        {history.map((entry) => (
          <Row
            key={entry.id}
            title={entry.title}
            detail={
              <>
                {formatDate(entry.date)} · {entry.detail}
                {!entry.counts && (
                  <>
                    <br />
                    Zählt nicht mit: Je Semester gilt nur die Rolle mit den meisten Punkten.
                  </>
                )}
              </>
            }
            after={<span className="points">{entry.counts ? `+${entry.points}` : '0'}</span>}
          />
        ))}
      </List>
    </>
  )
}
