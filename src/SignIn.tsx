import type { AuthError } from '@supabase/supabase-js'
import { useState, type FormEvent } from 'react'
import { linkFailed, supabase } from './supabase'

const LINK_FAILED = 'Der Link ist abgelaufen oder wurde schon benutzt. Fordere einfach einen neuen an.'

function describe(error: AuthError): string {
  switch (error.code) {
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Es wurden gerade zu viele Mails angefordert. Versuch es später noch einmal.'
    case 'email_address_not_authorized':
      return 'An diese Adresse können noch keine Mails verschickt werden, weil der Mailversand des Vereins noch nicht eingerichtet ist.'
    case 'email_address_invalid':
      return 'Diese E-Mail-Adresse ist ungültig. Prüfe die Schreibweise.'
    case 'otp_expired':
      return 'Der Code ist falsch oder abgelaufen.'
    default:
      return 'Das hat nicht geklappt. Prüfe deine Internetverbindung und versuch es noch einmal.'
  }
}

export function SignIn() {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(linkFailed ? LINK_FAILED : '')

  async function requestMail(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      // Come back to the same address, including a scanned check-in code.
      options: { emailRedirectTo: window.location.origin + window.location.pathname + window.location.search },
    })
    setBusy(false)
    // This is how Supabase reports that our database refused an unknown address
    // (there is no error code for it). Say the same as for members, so that
    // nobody can look up who is in the club.
    const unknownAddress = error?.message.startsWith('Database error')
    if (error && !unknownAddress) setMessage(describe(error))
    else setSent(true)
  }

  async function verifyCode(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: code.replace(/\s/g, ''),
      type: 'email',
    })
    setBusy(false)
    if (error) setMessage(describe(error))
  }

  if (!sent) {
    return (
      <form onSubmit={requestMail}>
        <h2>Anmelden</h2>
        <p>Du brauchst kein Passwort. Wir schicken dir eine Mail, mit der du dich anmeldest.</p>
        <label htmlFor="email">E-Mail-Adresse</label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        {message && <p role="alert">{message}</p>}
        <button disabled={busy}>{busy ? 'Wird gesendet …' : 'Mail anfordern'}</button>
      </form>
    )
  }

  return (
    <form onSubmit={verifyCode}>
      <h2>Schau in dein Postfach</h2>
      <p>
        Wenn <strong>{email.trim()}</strong> beim Business Club hinterlegt ist, bekommst du gleich eine Mail. Öffne
        den Link darin. Steht in der Mail auch ein Code, kannst du ihn stattdessen hier eingeben.
      </p>
      <label htmlFor="code">Code aus der Mail</label>
      <input
        id="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        required
        value={code}
        onChange={(event) => setCode(event.target.value)}
      />
      {message && <p role="alert">{message}</p>}
      <button disabled={busy}>{busy ? 'Wird geprüft …' : 'Mit Code anmelden'}</button>
      <p>Keine Mail da? Schau im Spam-Ordner nach oder frag den Vorstand, welche Adresse hinterlegt ist.</p>
      <button
        type="button"
        className="secondary"
        onClick={() => {
          setSent(false)
          setCode('')
          setMessage('')
        }}
      >
        Zurück
      </button>
    </form>
  )
}
