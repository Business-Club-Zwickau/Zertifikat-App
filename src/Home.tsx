import type { User } from '@supabase/supabase-js'
import { useState } from 'react'
import { AdminArea, managedPages } from './admin/AdminArea'
import { ClubPage } from './ClubPage'
import { EventPage } from './EventPage'
import { EventsPage } from './EventsPage'
import { PointsPage } from './MemberView'
import { Pending } from './Pending'
import { QrScanner } from './QrScanner'
import type { Role } from './roles'
import { SetPassword } from './SetPassword'
import { StartPage } from './StartPage'
import { supabase } from './supabase'
import { TabBar } from './TabBar'
import { Icon, Page, Panel } from './ui'
import { useLoad } from './useLoad'

type Member = { id: string; name: string; role: Role }

async function loadAccount(userId: string) {
  const [member, needsPassword] = await Promise.all([
    supabase.from('members').select('id, name, role').eq('auth_user_id', userId).maybeSingle<Member>().throwOnError(),
    supabase.rpc('needs_password').throwOnError(),
  ])
  return { member: member.data, needsPassword: needsPassword.data === true }
}

type HomeProps = {
  user: User
  hash: string
  /** Came through a mail link or code, so a new password is due. */
  passwordDue: boolean
  onPasswordSet: () => void
  /** Rises with every check-in, so that the points are loaded again. */
  checkIns: number
  onScan: (code: string) => void
}

export function Home({ user, hash, passwordDue, onPasswordSet, checkIns, onScan }: HomeProps) {
  const { state, reload } = useLoad(loadAccount, user.id)
  const [scanning, setScanning] = useState(false)

  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />
  const { member, needsPassword } = state.data
  if (!member) {
    return (
      <Page title="Kein Zugang">
        <Panel>Dein Zugang ist nicht aktiv. Wende dich bitte an den Vorstand.</Panel>
      </Page>
    )
  }
  if (needsPassword || passwordDue) {
    return (
      <SetPassword
        email={user.email ?? ''}
        onDone={() => {
          onPasswordSet()
          reload()
        }}
      />
    )
  }
  if (scanning) {
    return (
      <QrScanner
        onClose={() => setScanning(false)}
        onCode={(code) => {
          setScanning(false)
          onScan(code)
        }}
      />
    )
  }

  const { id, name, role } = member
  const [page, detail] = hash.split('/')
  const pages = managedPages(role)
  const managing = pages.includes(page)
  const scanButton = (important: boolean) => (
    <button className={important ? undefined : 'secondary'} onClick={() => setScanning(true)}>
      <Icon name="scan" />
      QR-Code scannen
    </button>
  )

  function content() {
    if (managing) return <AdminArea ownId={id} role={role} hash={hash} />
    switch (page) {
      case 'events':
        if (!detail) return <EventsPage memberId={id} />
        return <EventPage key={`${detail} ${checkIns}`} eventId={detail} memberId={id} canEdit={pages.length > 0} />
      case 'punkte':
        return <PointsPage memberId={id} />
      case 'verein':
        return <ClubPage canEdit={role === 'admin'} />
      default:
        return <StartPage memberId={id} name={name} scanButton={scanButton} />
    }
  }

  return (
    <>
      {content()}
      <TabBar page={page} manage={pages[0]} managing={managing} />
    </>
  )
}
