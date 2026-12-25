import { useState } from 'react'
import { ActionForm, Field } from '../shared/forms'
import { appAddress, linkFailed, supabase, type MailLink } from '../shared/supabase'
import { Page, Panel } from '../shared/ui'
import { staySignedIn } from './session'
import { StaySignedIn, wantsToStay } from './StaySignedIn'

const LINK_FAILED =
  'Der Link ist abgelaufen oder wurde schon benutzt. Fordere unten über „Passwort vergessen?“ einen neuen an.'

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
      <Page title="Passwort vergessen" lead="Wir schicken dir eine Mail, mit der du ein neues Passwort wählst.">
        <Panel>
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
            <Field label="E-Mail-Adresse" name="email" type="email" autoComplete="username" defaultValue={email} />
          </ActionForm>
        </Panel>
        <Back onClick={() => setView('password')} />
      </Page>
    )
  }

  if (view === 'code') {
    return (
      <Page title={requested ? 'Schau in dein Postfach' : 'Code eingeben'}>
        <Panel>
          <ActionForm
            submitLabel="Weiter"
            success=""
            onSubmit={async (value) => {
              await redeemCode(value('email').toLowerCase(), value('code').replace(/\s/g, ''))
              onPasswordDue()
            }}
          >
            {requested ? (
              <p>
                Wenn <strong>{email}</strong> bei uns hinterlegt ist, bekommst du gleich eine Mail. Öffne den Link
                darin. Steht in der Mail ein Code, kannst du ihn stattdessen hier eingeben.
              </p>
            ) : (
              <p>Der Code steht in deiner Einladung oder in der Mail für ein neues Passwort.</p>
            )}
            <Field label="E-Mail-Adresse" name="email" type="email" autoComplete="username" defaultValue={email} />
            <Field label="Code aus der Mail" name="code" inputMode="numeric" autoComplete="one-time-code" />
            {requested && (
              <p>Keine Mail da? Schau im Spam-Ordner nach oder frag den Vorstand, welche Adresse hinterlegt ist.</p>
            )}
          </ActionForm>
        </Panel>
        <Back onClick={() => setView('password')} />
      </Page>
    )
  }

  return (
    <Page title="Anmelden">
      {linkFailed && <p role="alert">{LINK_FAILED}</p>}
      <Panel>
        <ActionForm
          submitLabel="Anmelden"
          success=""
          onSubmit={async (value, raw) => {
            staySignedIn(wantsToStay(raw))
            const { error } = await supabase.auth.signInWithPassword({
              email: value('email').toLowerCase(),
              password: raw('password'),
            })
            if (error) throw error
          }}
        >
          <Field label="E-Mail-Adresse" name="email" type="email" autoComplete="username" defaultValue={email} />
          <Field label="Passwort" name="password" type="password" autoComplete="current-password" />
          <StaySignedIn />
        </ActionForm>
        <button type="button" className="quiet" onClick={() => setView('forgot')}>
          Passwort vergessen?
        </button>
      </Panel>
      <h2>Neu hier?</h2>
      <Panel>
        <p>Der Vorstand schickt dir eine Einladung per Mail. Öffne den Link darin oder gib den Code ein.</p>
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
      </Panel>
    </Page>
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
    <Page title={link.type === 'invite' ? 'Willkommen!' : 'Neues Passwort'}>
      <Panel>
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
          <p>Tippe auf „Weiter“ und wähle dann dein Passwort.</p>
        </ActionForm>
      </Panel>
      <Back
        onClick={() => {
          forgetLink()
          onLeave()
        }}
      />
    </Page>
  )
}

const Back = ({ onClick }: { onClick: () => void }) => (
  <button type="button" className="quiet" onClick={onClick}>
    Zur Anmeldung
  </button>
)
