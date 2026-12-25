import type { Session } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'
import { APP_SUBTITLE, CLUB_NAME } from '../supabase/functions/_shared/club'
import { InstallButton } from './account/InstallButton'
import { concernsThisTab } from './account/session'
import { SignIn } from './account/SignIn'
import { CheckIn, useScan } from './checkin/CheckIn'
import { Home } from './Home'
import { Imprint } from './legal/Imprint'
import { Privacy } from './legal/Privacy'
import logo from './logo.svg'
import { cameForPassword, mailLink, supabase } from './shared/supabase'
import { useHash } from './shared/useHash'

export function App() {
  // undefined: not known yet, null: signed out
  const [session, setSession] = useState<Session | null>()
  const [passwordDue, setPasswordDue] = useState(cameForPassword)
  const [link, setLink] = useState(mailLink)
  const [checkIns, setCheckIns] = useState(0)
  const hash = useHash()
  const { scan, startScan } = useScan()

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'INITIAL_SESSION' || concernsThisTab(next)) setSession(next)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  const openEvent = useCallback((eventId: string) => {
    setCheckIns((count) => count + 1)
    window.location.hash = `events/${eventId}`
  }, [])

  // A mail link is redeemed first, even if someone is still signed in here.
  const signedOut = session === null || (session !== undefined && link !== undefined)
  // Readable without signing in
  const legalPage = hash === 'datenschutz' ? <Privacy /> : hash === 'impressum' ? <Imprint /> : undefined

  return (
    <>
      <header className="bar">
        <a className="brand" href="#">
          <img src={logo} alt="" />
          <span>
            <strong>{CLUB_NAME}</strong>
            <small>{APP_SUBTITLE}</small>
          </span>
        </a>
        <InstallButton />
      </header>
      <main className={signedOut && !legalPage ? 'narrow' : undefined}>
        {legalPage ?? (
          <>
            {(session === undefined || !scan) && <p className="loading">Einen Moment …</p>}
            {signedOut && scan && (
              <>
                {scan.error && <p role="alert">{scan.error}</p>}
                {scan.ticket && (
                  <p role="status">
                    Scan erkannt. Melde dich innerhalb von 15 Minuten an, dann wird dein Check-in eingetragen.
                  </p>
                )}
                <SignIn
                  link={link}
                  onLeaveLink={() => setLink(undefined)}
                  onPasswordDue={() => {
                    setPasswordDue(true)
                    setLink(undefined)
                  }}
                />
              </>
            )}
            {session && !signedOut && (
              <>
                {scan && (
                  <CheckIn
                    key={`${session.user.id} ${scan.ticket ?? scan.error}`}
                    scan={scan}
                    onCheckedIn={openEvent}
                  />
                )}
                <Home
                  key={session.user.id}
                  user={session.user}
                  hash={hash}
                  passwordDue={passwordDue}
                  onPasswordSet={() => setPasswordDue(false)}
                  checkIns={checkIns}
                  onScan={startScan}
                />
              </>
            )}
            <footer className="site-footer">
              <a href="#impressum">Impressum</a>
              <a href="#datenschutz">Datenschutz</a>
              {session && (
                <button className="quiet" onClick={() => supabase.auth.signOut({ scope: 'local' })}>
                  Abmelden
                </button>
              )}
            </footer>
          </>
        )}
      </main>
    </>
  )
}
