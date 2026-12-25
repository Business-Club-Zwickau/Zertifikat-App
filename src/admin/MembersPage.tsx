import { useState } from 'react'
import { ROLE_LABELS, type Role } from '../account/roles'
import { formatDate, formatPoints } from '../shared/format'
import { ActionForm, Field } from '../shared/forms'
import { Pending } from '../shared/Pending'
import { supabase } from '../shared/supabase'
import { Badge, Fold, List, Page, Panel, Row } from '../shared/ui'
import { useLoad } from '../shared/useLoad'
import { BACK_TO_MENU, byName } from './data'

type Member = { id: string; name: string; email: string; role: Role; active: boolean; left_on: string | null }
type Balance = { member_id: string; points_missing: number; certificate_possible: boolean }

async function loadMembers() {
  const [members, balances] = await Promise.all([
    supabase
      .from('members')
      .select('id, name, email, role, active, left_on')
      .overrideTypes<Member[], { merge: false }>()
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
    <Page
      title="Mitglieder"
      lead={`${members.length} ${members.length === 1 ? 'Mitglied' : 'Mitglieder'}, bei ${ready.length} ist ein Zertifikat möglich`}
      back={BACK_TO_MENU}
    >
      <Fold title="Mitglied anlegen" add>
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
      </Fold>

      <Panel>
        <label htmlFor="search">Suchen</label>
        <input id="search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
        <label className="check">
          <input type="checkbox" checked={onlyReady} onChange={(event) => setOnlyReady(event.target.checked)} />
          Nur „Zertifikat möglich“
        </label>
      </Panel>

      <List empty="Niemand gefunden.">
        {visible.map((member) => (
          <Row
            key={member.id}
            href={`#mitglieder/${member.id}`}
            title={member.name}
            detail={
              member.balance?.certificate_possible
                ? member.email
                : `${member.email} · noch ${formatPoints(member.balance?.points_missing ?? 100)}`
            }
          >
            <div className="badges">
              {member.balance?.certificate_possible && <Badge strong>Zertifikat möglich</Badge>}
              {member.role !== 'member' && <Badge>{ROLE_LABELS[member.role]}</Badge>}
              {!member.active && <Badge>Deaktiviert</Badge>}
              {member.left_on && <Badge>Austritt {formatDate(member.left_on)}</Badge>}
            </div>
          </Row>
        ))}
      </List>
    </Page>
  )
}
