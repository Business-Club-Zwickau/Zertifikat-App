import { deleteScansOfMember } from '../certificateScans'
import { InputError } from '../errors'
import { ActionButton, ActionForm, Field, SelectField } from '../forms'
import { MemberView } from '../MemberView'
import { Pending } from '../Pending'
import { supabase } from '../supabase'
import { useLoad } from '../useLoad'

type Member = {
  id: string
  name: string
  email: string
  role: 'member' | 'admin'
  active: boolean
  auth_user_id: string | null
}

async function loadMember(id: string) {
  const { data } = await supabase
    .from('members')
    .select('id, name, email, role, active, auth_user_id')
    .eq('id', id)
    .maybeSingle<Member>()
    .throwOnError()
  return data
}

async function deleteMember(id: string) {
  // The scans have to go first. So check beforehand what the database would refuse.
  const { count } = await supabase
    .from('members')
    .select('id', { count: 'exact', head: true })
    .eq('role', 'admin')
    .eq('active', true)
    .neq('id', id)
    .throwOnError()
  if (!count) throw new InputError('Das ist der letzte aktive Admin. Ernenne zuerst jemand anderen zum Admin.')
  await deleteScansOfMember(id)
  await supabase.from('members').delete().eq('id', id).throwOnError()
}

const signOut = () => supabase.auth.signOut({ scope: 'local' })

export function MemberPage({ memberId, ownId }: { memberId: string; ownId: string }) {
  const { state, reload } = useLoad(loadMember, memberId)
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />

  const back = <a href="#mitglieder">Zurück zu allen Mitgliedern</a>
  const member = state.data
  if (!member) return <p>Dieses Mitglied gibt es nicht mehr. {back}</p>
  const isSelf = member.id === ownId

  return (
    <>
      <p>{back}</p>
      <h2>{member.name}</h2>
      <p>
        {!member.active
          ? 'Deaktiviert: kann sich nicht anmelden, die Punkte bleiben gespeichert.'
          : member.auth_user_id
            ? 'Aktiv, war schon angemeldet oder eingeladen.'
            : 'Aktiv, noch nicht eingeladen.'}
      </p>
      {member.active && !isSelf && (
        <ActionButton
          success={`Der Anmeldelink ist unterwegs an ${member.email}.`}
          onClick={async () => {
            const { error } = await supabase.auth.signInWithOtp({
              email: member.email,
              options: { emailRedirectTo: window.location.origin + window.location.pathname },
            })
            if (error) throw error
            reload()
          }}
        >
          Anmeldelink schicken
        </ActionButton>
      )}

      <MemberView memberId={member.id} own={false} />

      <details>
        <summary>Angaben ändern</summary>
        <ActionForm
          submitLabel="Speichern"
          success="Gespeichert."
          onSubmit={async (value) => {
            const email = value('email').toLowerCase()
            const emailChanged = email !== member.email
            if (
              emailChanged &&
              !window.confirm(
                `Stimmt die neue Adresse ${email}? ` +
                  (isSelf ? 'Du wirst abgemeldet und kommst' : `${member.name} kommt`) +
                  ' danach nur noch mit der neuen Adresse hinein.',
              )
            ) {
              throw new InputError('Nicht gespeichert.')
            }
            await supabase
              .from('members')
              .update({ name: value('name'), role: value('role'), ...(emailChanged && { email }) })
              .eq('id', member.id)
              .throwOnError()
            if (isSelf && emailChanged) await signOut()
            else if (isSelf && value('role') !== member.role) window.location.reload()
            else reload()
          }}
        >
          <Field label="Vor- und Nachname" name="name" defaultValue={member.name} autoComplete="off" />
          <Field label="E-Mail-Adresse" name="email" type="email" defaultValue={member.email} autoComplete="off" />
          <SelectField
            label="Rolle in der App"
            name="role"
            defaultValue={member.role}
            options={[
              { value: 'member', label: 'Mitglied' },
              { value: 'admin', label: 'Admin (Vorstand)' },
            ]}
          />
        </ActionForm>
      </details>

      <details>
        <summary>Deaktivieren oder löschen</summary>
        <p>Deaktivieren sperrt nur den Zugang. Löschen entfernt alle Daten und lässt sich nicht rückgängig machen.</p>
        <ActionButton
          confirm={
            member.active
              ? `${member.name} deaktivieren?${isSelf ? ' Das bist du selbst: Du verlierst sofort den Zugang.' : ''}`
              : undefined
          }
          onClick={async () => {
            await supabase.from('members').update({ active: !member.active }).eq('id', member.id).throwOnError()
            if (isSelf) await signOut()
            else reload()
          }}
        >
          {member.active ? 'Deaktivieren' : 'Wieder aktivieren'}
        </ActionButton>
        <ActionButton
          confirm={
            `${member.name} endgültig löschen? Alle Punkte, Buchungen, Zertifikate und Scans gehen verloren.` +
            (isSelf ? ' Das bist du selbst: Du verlierst sofort den Zugang.' : '')
          }
          onClick={async () => {
            await deleteMember(member.id)
            if (isSelf) await signOut()
            window.location.hash = 'mitglieder'
          }}
        >
          Endgültig löschen
        </ActionButton>
      </details>
    </>
  )
}
