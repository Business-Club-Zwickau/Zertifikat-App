import { downloadScan } from './certificateScans'
import { CERTIFICATE_COLUMNS, STATUS_LABELS, statusOf, type Certificate } from './certificates'
import { ActionButton } from './forms'
import { formatDate, formatPoints } from './format'
import { buildHistory, type Attendance, type Contribution } from './history'
import { Notifications } from './Notifications'
import { Pending } from './Pending'
import { supabase } from './supabase'
import { useLoad } from './useLoad'

type Balance = {
  contribution_available: number
  attendance_available: number
  attendance_countable: number
  points_missing: number
  certificate_possible: boolean
}

// Admins may read all rows, so every query asks for this member explicitly.
async function loadMemberData(memberId: string) {
  const [balance, contributions, attendances, certificates] = await Promise.all([
    supabase.from('member_balances').select('*').eq('member_id', memberId).single<Balance>().throwOnError(),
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
    balance: balance.data,
    history: buildHistory(contributions.data, attendances.data),
    certificates: certificates.data,
  }
}

/** "own": the member looks at their own points, otherwise an admin does. */
export function MemberView({ memberId, own }: { memberId: string; own: boolean }) {
  const { state, reload } = useLoad(loadMemberData, memberId)
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />

  const { balance, history, certificates } = state.data
  // At most 50 points come from attendance, so at least 50 must be contribution.
  const contributionNeeded = Math.max(50 - balance.contribution_available, 0)

  return (
    <>
      {own && <Notifications memberId={memberId} />}
      <section>
        <h2>{own ? 'Dein Punktestand' : 'Punktestand'}</h2>
        {balance.certificate_possible ? (
          <p className="headline">
            {own
              ? 'Zertifikat erreicht, wird vom Vorstand ausgestellt.'
              : 'Die Punkte reichen für ein Zertifikat.'}
          </p>
        ) : (
          <p className="headline">
            {own ? 'Dir' : 'Es'} {balance.points_missing === 1 ? 'fehlt' : 'fehlen'} noch{' '}
            <strong>{formatPoints(balance.points_missing)}</strong> bis zum Zertifikat
            {contributionNeeded > 0 && `, davon mindestens ${contributionNeeded} aus Mitarbeit`}.
          </p>
        )}
        <dl className="figures">
          <dt>Mitarbeit</dt>
          <dd>{balance.contribution_available}</dd>
          <dt>Teilnahme</dt>
          <dd>{balance.attendance_available}</dd>
          <dt className="sub">davon anrechenbar</dt>
          <dd>{balance.attendance_countable}</dd>
        </dl>
        <p className="hint">
          Ein Zertifikat braucht 100 Punkte, höchstens 50 davon aus Teilnahme.
          {certificates.some((certificate) => statusOf(certificate) !== 'cancelled') &&
            ' Punkte für erstellte Zertifikate sind schon abgezogen.'}
        </p>
      </section>

      <section>
        <h2>{own ? 'Deine Zertifikate' : 'Zertifikate'}</h2>
        {certificates.length === 0 && <p>{own ? 'Du hast noch kein Zertifikat.' : 'Noch kein Zertifikat.'}</p>}
        <ul className="entries">
          {certificates.map((certificate) => (
            <li key={certificate.id}>
              <div>
                <strong>Zertifikat Nr. {certificate.number}</strong>
                <span className="hint">
                  {STATUS_LABELS[statusOf(certificate)]} · erstellt am {formatDate(certificate.created_on)} ·{' '}
                  {certificate.contribution_used} Mitarbeit, {certificate.attendance_used} Teilnahme
                </span>
                {statusOf(certificate) === 'issued' && (
                  <ActionButton small onClick={() => downloadScan(certificate)}>
                    Herunterladen
                  </ActionButton>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Verlauf</h2>
        {history.length === 0 && <p>{own ? 'Hier erscheinen deine Punkte, sobald du welche gesammelt hast.' : 'Noch keine Buchungen.'}</p>}
        <ul className="entries">
          {history.map((entry) => (
            <li key={entry.id}>
              <div>
                <strong>{entry.title}</strong>
                <span className="hint">
                  {formatDate(entry.date)} · {entry.detail}
                </span>
                {!entry.counts && (
                  <span className="hint">Zählt nicht mit: Je Semester gilt nur die Rolle mit den meisten Punkten.</span>
                )}
              </div>
              <span className="points">{entry.counts ? `+${entry.points}` : '0'}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
