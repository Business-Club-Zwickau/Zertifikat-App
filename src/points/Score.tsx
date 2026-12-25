import type { ReactNode } from 'react'
import { supabase } from '../shared/supabase'

export type Balance = {
  contribution_available: number
  attendance_available: number
  points_missing: number
  certificate_possible: boolean
}

export async function loadBalance(memberId: string) {
  const { data } = await supabase
    .from('member_balances')
    .select('contribution_available, attendance_available, points_missing, certificate_possible')
    .eq('member_id', memberId)
    .single<Balance>()
    .throwOnError()
  return data
}

export const totalPoints = (balance: Balance) => balance.contribution_available + balance.attendance_available

type ScoreProps = { balance: Balance; children?: ReactNode }

export function Score({ balance, children }: ScoreProps) {
  const total = totalPoints(balance)
  return (
    <section className="panel score" aria-label="Punktestand">
      <p className="score-number">
        <strong>{total}</strong> {total === 1 ? 'Punkt' : 'Punkte'}
      </p>
      {children}
    </section>
  )
}
