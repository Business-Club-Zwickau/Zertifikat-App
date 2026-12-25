import { useState } from 'react'
import { ActionForm, Field } from '../forms'
import { formatPoints } from '../format'
import { Pending } from '../Pending'
import { ROLE_LABELS, type Role } from '../roles'
import { supabase } from '../supabase'
import { useLoad } from '../useLoad'
import { byName } from './data'

type Row = { id: string; name: string; email: string; role: Role; active: boolean }
type Balance = { member_id: string; points_missing: number; certificate_possible: boolean }

async function loadMembers() {
  const [members, balances] = await Promise.all([
    supabase
      .from('members')
      .select('id, name, email, role, active')
      .overrideTypes<Row[], { merge: false }>()
      .throwOnError(),
    supabase
      .from('member_balances')
      .select('member_id, points_missing, certificate_possible')
      .overrideTypes<Balance[], { merge: false }>()
      .throwOnError(),
  ])
  const byMember = new Map(balances.data.map((balance) => [balance.member_id, balance]))
  return members.data.sort(byName).map((member) => ({ ...member, balance: byMember.get(member.id) }))
}

export function MembersPage() {
  const { state, reload } = useLoad(loadMembers, '')
  const [search, setSearch] = useState('')
  const [onlyReady, setOnlyReady] = useState(false)
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />

  const members = state.data
  const ready = members.filter((member) => member.balance?.certificate_possible)
  const term = search.trim().toLowerCase()
  const visible = (onlyReady ? ready : members).filter((member) =>
    `${member.name} ${member.email}`.toLowerCase().includes(term),
  )

  return (
    <>
      <h2>Mitglieder</h2>
      <p>
        {members.length} {members.length === 1 ? 'Mitglied' : 'Mitglieder'}, bei {ready.length} ist ein Zertifikat
        möglich.
      </p>

      <details>
        <summary>Mitglied anlegen</summary>
        <ActionForm
          submitLabel="Anlegen"
          success="Angelegt."
          onSubmit={async (value) => {
            const { data } = await supabase
              .from('members')
              .insert({ name: value('name'), email: value('email').toLowerCase() })
              .select('id')
              .single<{ id: string }>()
              .throwOnError()
            window.location.hash = `mitglieder/${data.id}`
          }}
        >
          <Field label="Vor- und Nachname" name="name" autoComplete="off" />
          <Field label="E-Mail-Adresse" name="email" type="email" autoComplete="off" />
        </ActionForm>
      </details>

      <label htmlFor="search">Suchen</label>
      <input id="search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
      <label className="check">
        <input type="checkbox" checked={onlyReady} onChange={(event) => setOnlyReady(event.target.checked)} />
        Nur „Zertifikat möglich“
      </label>

      {visible.length === 0 && <p>Niemand gefunden.</p>}
      <ul className="entries">
        {visible.map((member) => (
          <li key={member.id}>
            <div>
              <a href={`#mitglieder/${member.id}`}>{member.name}</a>
              <span className="hint">
                {[member.email, member.role !== 'member' && ROLE_LABELS[member.role], !member.active && 'deaktiviert']
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </div>
            <span className="points">
              {member.balance?.certificate_possible
                ? 'Zertifikat möglich'
                : `noch ${formatPoints(member.balance?.points_missing ?? 100)}`}
            </span>
          </li>
        ))}
      </ul>
    </>
  )
}
