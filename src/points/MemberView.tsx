import { CERTIFICATE_COLUMNS, STATUS_LABELS, statusOf, type Certificate } from '../certificates/certificates'
import { downloadScan } from '../certificates/certificateScans'
import { formatDate } from '../shared/format'
import { ActionButton } from '../shared/forms'
import { Pending } from '../shared/Pending'
import { supabase } from '../shared/supabase'
import { List, Page, Panel, Row } from '../shared/ui'
import { useLoad } from '../shared/useLoad'
import { buildHistory, type Attendance, type Contribution } from './history'
import { loadBalance, Score, totalPoints } from './Score'

// Admins may read all rows, so every query asks for this member explicitly.
async function loadMemberData(memberId: string) {
  const [balance, member, contributions, attendances, certificates] = await Promise.all([
    loadBalance(memberId),
    supabase
      .from('members')
      .select('collects_points')
      .eq('id', memberId)
      .single<{ collects_points: boolean }>()
      .throwOnError(),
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
    collects: member.data.collects_points,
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
  const { balance, collects, history, certificates } = state.data

  return (
    <>
      <Score balance={balance} />
      {own && <p className="hint">Das Punkteprogramm ist freiwillig. Möchtest du nicht mitmachen, sag uns Bescheid.</p>}
      {own && !collects && <p role="status">Das Punktesammeln ist für dich abgeschaltet.</p>}

      <h2>So setzt sich das zusammen</h2>
      <Panel>
        <dl className="figures">
          <dt>Mitarbeit</dt>
          <dd>{balance.contribution_available}</dd>
          <dt>Teilnahme</dt>
          <dd>{balance.attendance_available}</dd>
          <dt>Punktestand</dt>
          <dd>{totalPoints(balance)}</dd>
          <dt>Fehlt bis zum Zertifikat</dt>
          <dd>{balance.points_missing}</dd>
        </dl>
      </Panel>
      {certificates.some((certificate) => statusOf(certificate) !== 'cancelled') && (
        <p className="hint">Punkte für erstellte Zertifikate sind schon abgezogen.</p>
      )}

      <h2>Zertifikate</h2>
      {own && (
        <Panel>
          <h3>Mitglied mit besonderem Engagement</h3>
          <ul className="bullets">
            <li>Du brauchst 100 Punkte, davon mindestens 50 aus Mitarbeit.</li>
            <li>
              Je Zertifikat kannst du dir 5 ECTS im Bereich „Persönliche und soziale Kompetenzen“ anrechnen lassen.
            </li>
          </ul>
        </Panel>
      )}
      {balance.certificate_possible && (
        <p role="status">
          {own ? 'Zertifikat erreicht, wird vom Vorstand ausgestellt.' : 'Die Punkte reichen für ein Zertifikat.'}
        </p>
      )}
      <List
        empty={
          balance.certificate_possible ? undefined : own ? 'Du hast noch kein Zertifikat.' : 'Noch kein Zertifikat.'
        }
      >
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
