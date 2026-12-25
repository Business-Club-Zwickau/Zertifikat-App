import { useState } from 'react'
import { InputError } from '../shared/errors'
import { ActionForm, Field } from '../shared/forms'
import { supabase } from '../shared/supabase'
import { Page, Panel } from '../shared/ui'
import { staySignedIn } from './session'
import { StaySignedIn, wantsToStay } from './StaySignedIn'

const MIN_LENGTH = 10 // same as minimum_password_length in supabase/config.toml

export function SetPassword({ email, onDone }: { email: string; onDone: () => void }) {
  const [visible, setVisible] = useState(false)

  return (
    <Page title="Wähle dein Passwort" lead="Damit meldest du dich ab jetzt an. Der Vorstand kann es nicht sehen.">
      <Panel>
        <ActionForm
          submitLabel="Passwort speichern"
          success=""
          onSubmit={async (_value, raw) => {
            const password = raw('password')
            if (password.length < MIN_LENGTH) throw new InputError(`Nimm mindestens ${MIN_LENGTH} Zeichen.`)
            staySignedIn(wantsToStay(raw))
            const { error } = await supabase.auth.updateUser({ password })
            if (error) throw error
            // Whoever knew the old password is signed out on other devices.
            await supabase.auth.signOut({ scope: 'others' })
            onDone()
          }}
        >
          {/* Tells password managers which account the password belongs to. */}
          <Field label="E-Mail-Adresse" name="email" type="email" autoComplete="username" value={email} readOnly />
          <Field
            label="Neues Passwort"
            name="password"
            type={visible ? 'text' : 'password'}
            autoComplete="new-password"
            minLength={MIN_LENGTH}
            hint={`Mindestens ${MIN_LENGTH} Zeichen. Am einfachsten lässt du dein Handy eines vorschlagen.`}
          />
          <label className="check">
            <input type="checkbox" checked={visible} onChange={(event) => setVisible(event.target.checked)} />
            Passwort anzeigen
          </label>
          <StaySignedIn />
        </ActionForm>
      </Panel>
    </Page>
  )
}
