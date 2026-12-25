import { deleteScansOfMember } from '../certificateScans'
import { useState } from 'react'
import { InputError } from '../errors'
import { ActionButton, ActionForm, Field, SelectField } from '../forms'
import { MemberView } from '../MemberView'
import { Pending } from '../Pending'
import { ROLE_LABELS, type Role } from '../roles'
import { appAddress, supabase } from '../supabase'
import { Badge, Fold, Page, Panel } from '../ui'
import { useLoad } from '../useLoad'

type Member = {
  id: string
  name: string
  email: string
  role: Role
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

type InviteAnswer = { sent?: 'invitation' | 'reset'; error?: string }

/** Sends an invitation, or a link for a new password to members who have an account. */
async function invite(memberId: string) {
  const { data, error } = await supabase.functions.invoke<InviteAnswer>('invite-member', {
    body: { member_id: memberId, redirect_to: appAddress() },
  })
  if (!error) return data?.sent
  // Refusals come with a German explanation in the answer.
  const answer: InviteAnswer | undefined = await (error.context as Response | undefined)
    ?.json?.()
    .catch(() => undefined)
  throw answer?.error ? new InputError(answer.error) : error
}

const BACK = { href: '#mitglieder', label: 'Mitglieder' }

const signOut = () => supabase.auth.signOut({ scope: 'local' })

export function MemberPage({ memberId, ownId }: { memberId: string; ownId: string }) {
  const { state, reload } = useLoad(loadMember, memberId)
  const [sent, setSent] = useState('')
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />

  const member = state.data
  if (!member) {
    return (
      <Page title="Mitglied nicht gefunden" back={BACK}>
        <Panel>Dieses Mitglied gibt es nicht mehr.</Panel>
      </Page>
    )
  }
  const isSelf = member.id === ownId

  return (
    <Page title={member.name} lead={member.email} back={BACK}>
      <Panel>
        <p className="badges">
          <Badge strong={member.active}>{member.active ? 'Aktiv' : 'Deaktiviert'}</Badge>
          <Badge>{ROLE_LABELS[member.role]}</Badge>
          {member.active && <Badge>{member.auth_user_id ? 'Eingeladen' : 'Noch nicht eingeladen'}</Badge>}
        </p>
        {!member.active && <p>Kann sich nicht anmelden, die Punkte bleiben gespeichert.</p>}
        {member.active && !isSelf && (
          <>
            <ActionButton
              primary={!member.auth_user_id}
              onClick={async () => {
                setSent('')
                const kind = await invite(member.id)
                setSent(
                  kind === 'reset'
                    ? `Ein Link für ein neues Passwort ist unterwegs an ${member.email}.`
                    : `Die Einladung ist unterwegs an ${member.email}.`,
                )
                reload()
              }}
            >
              {member.auth_user_id ? 'Neuen Link schicken' : 'Einladen'}
            </ActionButton>
            {sent && <p role="status">{sent}</p>}
          </>
        )}
      </Panel>

      <MemberView memberId={member.id} />

      <h2>Mitglied bearbeiten</h2>
      <Fold title="Angaben ändern">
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
              { value: 'editor', label: 'Redaktion (pflegt Event-Texte, Bilder und Dokumente)' },
              { value: 'admin', label: 'Admin (Vorstand)' },
            ]}
          />
        </ActionForm>
      </Fold>

      <Fold title="Deaktivieren oder löschen">
        <p>
          Deaktivieren sperrt nur den Zugang. Löschen entfernt alle Daten und lässt sich nicht rückgängig machen. Nur
          Nummer, Name und Datum ausgestellter Zertifikate bleiben, damit ihr sie bestätigen könnt.
        </p>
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
            `${member.name} endgültig löschen? Alle Punkte, Buchungen und Scans gehen verloren, von ausgestellten Zertifikaten bleiben Nummer, Name und Datum.` +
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
      </Fold>
    </Page>
  )
}
