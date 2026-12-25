import type { ReactNode } from 'react'
import { NextEvent } from './EventParts'
import { hasRecap, loadEvents, phaseOf } from './events'
import { InstallHint } from './InstallHint'
import { Notifications } from './Notifications'
import { Pending } from './Pending'
import { RecapTeaser } from './Recap'
import { loadBalance, Score } from './Score'
import { Page, Panel } from './ui'
import { useLoad } from './useLoad'

async function loadStart(memberId: string) {
  const [events, balance] = await Promise.all([loadEvents(memberId), loadBalance(memberId)])
  return { ...events, balance }
}

type StartPageProps = {
  memberId: string
  name: string
  /** "important" while an event is running. */
  scanButton: (important: boolean) => ReactNode
}

export function StartPage({ memberId, name, scanButton }: StartPageProps) {
  const { state, reload } = useLoad(loadStart, memberId)
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />
  const { coming, past, attending, balance } = state.data
  const running = coming.filter((event) => phaseOf(event) === 'running')
  const next = coming.find((event) => phaseOf(event) === 'upcoming')
  const latest = past.find(hasRecap)

  return (
    <Page title={`Hallo ${name}!`}>
      <Score balance={balance} own>
        <p>
          <a href="#punkte">Punkte im Einzelnen</a>
        </p>
      </Score>
      <InstallHint />
      <Notifications memberId={memberId} />
      {running.map((event) => (
        <NextEvent key={event.id} event={event} attending={attending.has(event.id)} onChange={reload} />
      ))}
      {scanButton(running.length > 0)}
      {next && <NextEvent event={next} attending={attending.has(next.id)} onChange={reload} />}
      {coming.length === 0 && <Panel>Zurzeit ist kein Event geplant.</Panel>}
      {latest && <RecapTeaser event={latest} />}
    </Page>
  )
}
