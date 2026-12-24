import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { Home } from './Home'
import { Privacy } from './Privacy'
import { SignIn } from './SignIn'
import { supabase } from './supabase'
import { useHash } from './useHash'

export function App() {
  // undefined: not known yet, null: signed out
  const [session, setSession] = useState<Session | null>()
  const hash = useHash()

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
          {session === undefined && <p>Einen Moment …</p>}
          {session === null && <SignIn />}
          {session && <Home key={session.user.id} userId={session.user.id} hash={hash} />}
          <footer>
            <a href="#datenschutz">Datenschutz</a>
          </footer>
        </>
      )}
    </main>
  )
}
