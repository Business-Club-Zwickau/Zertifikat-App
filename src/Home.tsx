import { useEffect, useState } from 'react'
import { supabase } from './supabase'

type Member = { name: string; role: 'member' | 'admin' }

export function Home({ userId }: { userId: string }) {
  // undefined: loading, null: no active member
  const [member, setMember] = useState<Member | null>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true
    supabase
      .from('members')
      .select('name, role')
      .eq('auth_user_id', userId)
      .maybeSingle<Member>()
      .then(({ data, error }) => {
        if (!current) return
        setFailed(error !== null)
        if (!error) setMember(data)
      })
    return () => {
      current = false
    }
  }, [userId, attempt])

  return (
    <>
      {failed ? (
        <>
          <p role="alert">Deine Daten konnten nicht geladen werden. Prüfe deine Internetverbindung.</p>
          <button onClick={() => setAttempt(attempt + 1)}>Noch einmal versuchen</button>
        </>
      ) : member === undefined ? (
        <p>Einen Moment …</p>
      ) : member === null ? (
        <p role="alert">Dein Zugang ist nicht aktiv. Wende dich bitte an den Vorstand.</p>
      ) : (
        <>
          <h2>Hallo {member.name}</h2>
          <p>
            Du bist als {member.role === 'admin' ? 'Vorstand (Admin)' : 'Mitglied'} angemeldet. Dein Punktestand
            folgt im nächsten Schritt.
          </p>
        </>
      )}
      <button className="secondary" onClick={() => supabase.auth.signOut({ scope: 'local' })}>
        Abmelden
      </button>
    </>
  )
}
