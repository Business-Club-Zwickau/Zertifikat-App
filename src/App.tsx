import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { CheckIn, useScan } from './CheckIn'
import { Home } from './Home'
import { Privacy } from './Privacy'
import { SignIn } from './SignIn'
import { supabase } from './supabase'
import { useHash } from './useHash'

export function App() {
  // undefined: not known yet, null: signed out
  const [session, setSession] = useState<Session | null>()
  const hash = useHash()
  const { scan, finishScan } = useScan()

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => data.subscription.unsubscribe()
  }, [])

  return (
    <main>
      <p className="club">Business Club Zwickau</p>
      <h1>Punkte-App</h1>
      {hash === 'datenschutz' ? (
        <Privacy />
      ) : (
        <>
          {(session === undefined || !scan) && <p>Einen Moment …</p>}
          {session === null && scan && (
            <>
              {scan.error && <p role="alert">{scan.error}</p>}
              {scan.ticket && (
                <p role="status">
                  Scan erkannt. Melde dich innerhalb von 15 Minuten an, dann wird dein Check-in eingetragen.
                </p>
              )}
              <SignIn />
            </>
          )}
          {session && scan && (
            <CheckIn key={session.user.id} scan={scan} onFinished={finishScan}>
              <Home userId={session.user.id} hash={hash} />
            </CheckIn>
          )}
          <footer>
            <a href="#datenschutz">Datenschutz</a>
          </footer>
        </>
      )}
    </main>
  )
}
