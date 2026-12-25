import { deleteScansOfMember } from '../certificateScans'
import { useState } from 'react'
import { InputError } from '../errors'
import { ActionButton, ActionForm, Field, SelectField } from '../forms'
import { formatDate, today } from '../format'
import { MemberView } from '../MemberView'
import { Pending } from '../Pending'
import { endOfPeriod, formatPeriod, loadPeriods } from '../retention'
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
  /** The last day as a member. */
  left_on: string | null
  collects_points: boolean
}

async function loadMember(id: string) {
  const [{ data: member }, periods] = await Promise.all([
    supabase
      .from('members')
      .select('id, name, email, role, active, auth_user_id, left_on, collects_points')
      .eq('id', id)
      .maybeSingle<Member>()
      .throwOnError(),
    loadPeriods(),
  ])
  return { member, keptFor: periods.get('former_members')!, proofFor: periods.get('certificate_records')! }
}

async function deleteMember(id: string) {
  // The scans have to go first. So check beforehand what the database would refuse.
  const { count } = await supabase
    .from('members')
    .select('id', { count: 'exact', head: true })
    .eq('role', 'admin')
    .eq('active', true)
    .is('left_on', null)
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

  const { member, keptFor, proofFor } = state.data
  if (!member) {
    return (
      <Page title="Mitglied nicht gefunden" back={BACK}>
        <Panel>Dieses Mitglied gibt es nicht mehr.</Panel>
      </Page>
    )
  }
  const isSelf = member.id === ownId
  const hasLeft = member.left_on !== null && member.left_on < today()

  return (
    <Page title={member.name} lead={member.email} back={BACK}>
      <Panel>
        <p className="badges">
          {!(member.active && hasLeft) && (
            <Badge strong={member.active}>{member.active ? 'Aktiv' : 'Deaktiviert'}</Badge>
          )}
          <Badge>{ROLE_LABELS[member.role]}</Badge>
          {member.left_on && (
            <Badge strong={hasLeft}>
              {hasLeft ? 'Ausgetreten' : 'Austritt'} am {formatDate(member.left_on)}
            </Badge>
          )}
          {!member.collects_points && <Badge>Sammelt keine Punkte</Badge>}
          {member.active && !hasLeft && <Badge>{member.auth_user_id ? 'Eingeladen' : 'Noch nicht eingeladen'}</Badge>}
        </p>
        {member.left_on && (
          <p>
            {hasLeft ? 'Hat keinen Zugang mehr.' : 'Der Zugang endet nach diesem Tag.'} Alle Daten werden spätestens am{' '}
            {formatDate(endOfPeriod(member.left_on, keptFor))} automatisch gelöscht. Ein verdientes Zertifikat kannst du
            bis dahin noch ausstellen und per Mail schicken.
          </p>
        )}
        {!member.active && <p>Kann sich nicht anmelden, die Punkte bleiben gespeichert.</p>}
        {member.active && !hasLeft && !isSelf && (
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

      <Fold title="Punktesammeln">
        <p>
          Das Punkteprogramm ist freiwillig. Ist es abgeschaltet, entstehen keine neuen Punkte und die App speichert
          keinen Check-in. Schon gesammelte Punkte bleiben.
        </p>
        <ActionButton
          onClick={async () => {
            await supabase
              .from('members')
              .update({ collects_points: !member.collects_points })
              .eq('id', member.id)
              .throwOnError()
            reload()
          }}
        >
          {member.collects_points ? 'Abschalten' : 'Wieder einschalten'}
        </ActionButton>
      </Fold>

      <Fold title="Austritt">
        <ActionForm
          submitLabel="Speichern"
          success=""
          onSubmit={async (value) => {
            const day = value('left_on')
            if (
              day &&
              !window.confirm(
                `${member.name} tritt am ${formatDate(day)} aus? Danach endet der Zugang, und spätestens am ` +
                  `${formatDate(endOfPeriod(day, keptFor))} löscht die App alle Daten endgültig.` +
                  (endOfPeriod(day, keptFor) <= today() ? ' Das passiert schon in der nächsten Nacht.' : ''),
              )
            ) {
              throw new InputError('Nicht gespeichert.')
            }
            await supabase
              .from('members')
              .update({ left_on: day || null })
              .eq('id', member.id)
              .throwOnError()
            reload()
          }}
        >
          <Field
            label="Letzter Tag als Mitglied"
            name="left_on"
            type="date"
            required={false}
            defaultValue={member.left_on ?? ''}
            hint={`Danach endet der Zugang. ${formatPeriod(keptFor)} später löscht die App alles von selbst. Leer lassen, wenn der Austritt nicht stimmt.`}
          />
        </ActionForm>
      </Fold>

      <Fold title="Deaktivieren oder löschen">
        <p>
          Deaktivieren sperrt nur den Zugang. Löschen entfernt alle Daten und lässt sich nicht rückgängig machen. Nur
          Nummer, Name und Datum ausgestellter Zertifikate bleiben{' '}
          {formatPeriod(proofFor).replace('Jahre', 'Jahre lang')}, damit ihr die Echtheit bestätigen könnt.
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
