import type { ReactNode } from 'react'
import { NextEvent } from './EventParts'
import { hasRecap, loadEvents, phaseOf } from './events'
import { formatDay, formatPoints } from './format'
import { Notifications } from './Notifications'
import { Pending } from './Pending'
import { supabase } from './supabase'
import { useLoad } from './useLoad'

type Balance = { points_missing: number; certificate_possible: boolean }

async function loadStart(memberId: string) {
  const [events, balance] = await Promise.all([
    loadEvents(memberId),
    supabase
      .from('member_balances')
      .select('points_missing, certificate_possible')
      .eq('member_id', memberId)
      .single<Balance>()
      .throwOnError(),
  ])
  return { ...events, balance: balance.data }
}

type StartPageProps = { memberId: string; name: string; scanButton: ReactNode }

export function StartPage({ memberId, name, scanButton }: StartPageProps) {
  const { state, reload } = useLoad(loadStart, memberId)
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />
  const { coming, past, attending, balance } = state.data
  const running = coming.filter((event) => phaseOf(event) === 'running')
  const next = coming.find((event) => phaseOf(event) === 'upcoming')
  const latest = past.find(hasRecap)

  return (
    <>
      <p>Hallo {name}!</p>
      <Notifications memberId={memberId} />
      {running.map((event) => (
        <NextEvent key={event.id} event={event} attending={attending.has(event.id)} onChange={reload} />
      ))}
      {scanButton}
      {next && <NextEvent event={next} attending={attending.has(next.id)} onChange={reload} />}
      {coming.length === 0 && <p>Zurzeit ist kein Event geplant.</p>}
      <section className="card">
        <h2>Dein Punktestand</h2>
        <p>
          {balance.certificate_possible ? (
            'Zertifikat erreicht, wird vom Vorstand ausgestellt.'
          ) : (
            <>
              Noch <strong>{formatPoints(balance.points_missing)}</strong> bis zum Zertifikat.
            </>
          )}{' '}
          <a href="#punkte">Meine Punkte</a>
        </p>
      </section>
      {latest && (
        <section className="card">
          <h2>Letzter Recap</h2>
          <h3>
            <a href={`#events/${latest.id}`}>{latest.title}</a>
          </h3>
          <p className="hint">{formatDay(latest.starts_at)}</p>
          {latest.details.recap && <p className="preview">{latest.details.recap}</p>}
        </section>
      )}
    </>
  )
}
