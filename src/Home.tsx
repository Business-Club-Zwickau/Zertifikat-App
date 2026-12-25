import type { User } from '@supabase/supabase-js'
import { useState } from 'react'
import { AdminArea } from './admin/AdminArea'
import { InstallHint } from './InstallHint'
import { MemberView } from './MemberView'
import { Pending } from './Pending'
import { QrScanner } from './QrScanner'
import { SetPassword } from './SetPassword'
import { supabase } from './supabase'
import { useLoad } from './useLoad'

type Member = { id: string; name: string; role: 'member' | 'admin' }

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

  function content() {
    if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />
    const { member, needsPassword } = state.data
    if (!member) return <p role="alert">Dein Zugang ist nicht aktiv. Wende dich bitte an den Vorstand.</p>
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
    return (
      <>
        <p>Hallo {member.name}!</p>
        <InstallHint />
        <button onClick={() => setScanning(true)}>QR-Code scannen</button>
        {member.role === 'admin' ? (
          <AdminArea key={checkIns} ownId={member.id} hash={hash} />
        ) : (
          <MemberView key={checkIns} memberId={member.id} own />
        )}
      </>
    )
  }

  return (
    <>
      {content()}
      <button className="secondary" onClick={() => supabase.auth.signOut({ scope: 'local' })}>
        Abmelden
      </button>
    </>
  )
}
