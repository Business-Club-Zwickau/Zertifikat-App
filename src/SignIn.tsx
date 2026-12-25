import { useState } from 'react'
import { ActionForm, Field } from './forms'
import { appAddress, linkFailed, supabase, type MailLink } from './supabase'

const LINK_FAILED = 'Der Link ist abgelaufen oder wurde schon benutzt. Fordere unten über „Passwort vergessen?“ einen neuen an.'

type SignInProps = {
  /** From a mail, not redeemed yet. */
  link?: MailLink
  onLeaveLink: () => void
  /** After a link or code from a mail the next step is choosing a password. */
  onPasswordDue: () => void
}

export function SignIn({ link, onLeaveLink, onPasswordDue }: SignInProps) {
  const [view, setView] = useState<'password' | 'forgot' | 'code'>('password')
  const [email, setEmail] = useState('')
  const [requested, setRequested] = useState(false)

  if (link) return <RedeemLink link={link} onRedeemed={onPasswordDue} onLeave={onLeaveLink} />

  if (view === 'forgot') {
    return (
      <>
        <ActionForm
          submitLabel="Mail anfordern"
          success=""
          onSubmit={async (value) => {
            const address = value('email').toLowerCase()
            const { error } = await supabase.auth.resetPasswordForEmail(address, { redirectTo: appAddress() })
            if (error) throw error
            setEmail(address)
            setRequested(true)
            setView('code')
          }}
        >
          <h2>Passwort vergessen</h2>
          <p>Wir schicken dir eine Mail, mit der du ein neues Passwort wählst.</p>
          <Field label="E-Mail-Adresse" name="email" type="email" autoComplete="username" defaultValue={email} />
        </ActionForm>
        <Back onClick={() => setView('password')} />
      </>
    )
  }

  if (view === 'code') {
    return (
      <>
        <ActionForm
          submitLabel="Weiter"
          success=""
          onSubmit={async (value) => {
            await redeemCode(value('email').toLowerCase(), value('code').replace(/\s/g, ''))
            onPasswordDue()
          }}
        >
          <h2>{requested ? 'Schau in dein Postfach' : 'Code eingeben'}</h2>
          {requested ? (
            <p>
              Wenn <strong>{email}</strong> bei uns hinterlegt ist, bekommst du gleich eine Mail. Öffne den Link darin.
              Steht in der Mail ein Code, kannst du ihn stattdessen hier eingeben.
            </p>
          ) : (
            <p>Der Code steht in deiner Einladung oder in der Mail für ein neues Passwort.</p>
          )}
          <Field label="E-Mail-Adresse" name="email" type="email" autoComplete="username" defaultValue={email} />
          <Field label="Code aus der Mail" name="code" inputMode="numeric" autoComplete="one-time-code" />
          {requested && <p>Keine Mail da? Schau im Spam-Ordner nach oder frag den Vorstand, welche Adresse hinterlegt ist.</p>}
        </ActionForm>
        <Back onClick={() => setView('password')} />
      </>
    )
  }

  return (
    <>
      {linkFailed && <p role="alert">{LINK_FAILED}</p>}
      <ActionForm
        submitLabel="Anmelden"
        success=""
        onSubmit={async (value, raw) => {
          const { error } = await supabase.auth.signInWithPassword({
            email: value('email').toLowerCase(),
            password: raw('password'),
          })
          if (error) throw error
        }}
      >
        <h2>Anmelden</h2>
        <Field label="E-Mail-Adresse" name="email" type="email" autoComplete="username" defaultValue={email} />
        <Field label="Passwort" name="password" type="password" autoComplete="current-password" />
      </ActionForm>
      <button type="button" className="secondary" onClick={() => setView('forgot')}>
        Passwort vergessen?
      </button>
      <button
        type="button"
        className="secondary"
        onClick={() => {
          setRequested(false)
          setView('code')
        }}
      >
        Code aus einer Mail eingeben
      </button>
      <p className="hint">Neu hier? Der Vorstand schickt dir eine Einladung.</p>
    </>
  )
}

/** The app cannot know which of the two mails a code comes from. */
async function redeemCode(email: string, token: string) {
  const first = await supabase.auth.verifyOtp({ email, token, type: 'recovery' })
  if (!first.error) return
  if (first.error.code !== 'otp_expired') throw first.error
  const second = await supabase.auth.verifyOtp({ email, token, type: 'invite' })
  if (second.error) throw second.error
}

/** Until then the link stays in the address, so that reloading the page is harmless. */
const forgetLink = () => {
  window.location.hash = ''
}

function RedeemLink({ link, onRedeemed, onLeave }: { link: MailLink; onRedeemed: () => void; onLeave: () => void }) {
  return (
    <>
      <ActionForm
        submitLabel="Weiter"
        success=""
        onSubmit={async () => {
          const { error } = await supabase.auth.verifyOtp(link)
          if (error) throw error
          forgetLink()
          onRedeemed()
        }}
      >
        <h2>{link.type === 'invite' ? 'Willkommen!' : 'Neues Passwort'}</h2>
        <p>Tippe auf „Weiter“ und wähle dann dein Passwort.</p>
      </ActionForm>
      <Back
        onClick={() => {
          forgetLink()
          onLeave()
        }}
      />
    </>
  )
}

const Back = ({ onClick }: { onClick: () => void }) => (
  <button type="button" className="secondary" onClick={onClick}>
    Zur Anmeldung
  </button>
)
