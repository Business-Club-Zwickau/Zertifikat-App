import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { Home } from './Home'
import { Privacy } from './Privacy'
import { SignIn } from './SignIn'
import { supabase } from './supabase'

const PRIVACY = '#datenschutz'

export function App() {
  // undefined: not known yet, null: signed out
  const [session, setSession] = useState<Session | null>()
  const [hash, setHash] = useState(window.location.hash)

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    const update = () => {
      setHash(window.location.hash)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])

  return (
    <main>
      <p className="club">Business Club Zwickau</p>
      <h1>Punkte-App</h1>
      {hash === PRIVACY ? (
        <Privacy />
      ) : (
        <>
          {session === undefined && <p>Einen Moment …</p>}
          {session === null && <SignIn />}
          {session && <Home key={session.user.id} userId={session.user.id} />}
          <footer>
            <a href={PRIVACY}>Datenschutz</a>
          </footer>
        </>
      )}
    </main>
  )
}
