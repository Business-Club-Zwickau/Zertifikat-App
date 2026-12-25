import type { ReactNode } from 'react'
import { formatPoints } from './format'
import { supabase } from './supabase'

export type Balance = {
  contribution_available: number
  attendance_available: number
  attendance_countable: number
  points_missing: number
  certificate_possible: boolean
}

export async function loadBalance(memberId: string) {
  const { data } = await supabase
    .from('member_balances')
    .select('contribution_available, attendance_available, attendance_countable, points_missing, certificate_possible')
    .eq('member_id', memberId)
    .single<Balance>()
    .throwOnError()
  return data
}

export const totalPoints = (balance: Balance) => balance.contribution_available + balance.attendance_available

type ScoreProps = { balance: Balance; own?: boolean; children?: ReactNode }

/** The number of points, and what is missing for a certificate. */
export function Score({ balance, own, children }: ScoreProps) {
  const total = totalPoints(balance)
  // At most 50 points come from attendance, so at least 50 must be contribution.
  const contributionNeeded = Math.max(50 - balance.contribution_available, 0)

  return (
    <section className="panel score" aria-label="Punktestand">
      <p className="score-number">
        <strong>{total}</strong> {total === 1 ? 'Punkt' : 'Punkte'}
      </p>
      <p>
        {balance.certificate_possible
          ? own
            ? 'Zertifikat erreicht, wird vom Vorstand ausgestellt.'
            : 'Die Punkte reichen für ein Zertifikat.'
          : `Noch ${formatPoints(balance.points_missing)} bis zum Zertifikat` +
            (contributionNeeded > 0 ? `, davon mindestens ${contributionNeeded} aus Mitarbeit.` : '.')}
      </p>
      {children}
    </section>
  )
}
