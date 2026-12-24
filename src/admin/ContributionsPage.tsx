import { InputError } from '../errors'
import { ActionButton, ActionForm, Field, SelectField } from '../forms'
import { Pending } from '../Pending'
import { supabase } from '../supabase'
import { useLoad } from '../useLoad'
import { byName, loadActiveMembers, loadPointValues, memberOptions, pointOptions, type Named, type PointValue } from './data'

type Semester = { id: string; label: string }
type Team = Named & { team_members: { member: Named }[] }
type Contribution = {
  id: string
  points: number
  confirmation_note: string
  member: Named
  type: { label: string }
  team: { name: string } | null
}

async function loadOverview() {
  const [semesters, members, types] = await Promise.all([
    supabase
      .from('semesters')
      .select('id, label')
      .order('starts_on', { ascending: false })
      .overrideTypes<Semester[], { merge: false }>()
      .throwOnError(),
    loadActiveMembers(),
    loadPointValues('contribution'),
  ])
  return { semesters: semesters.data, members, types }
}

async function loadSemester(id: string) {
  const [teams, contributions] = await Promise.all([
    supabase
      .from('teams')
      .select('id, name, team_members(member:members(id, name))')
      .eq('semester_id', id)
      .order('name')
      .overrideTypes<Team[], { merge: false }>()
      .throwOnError(),
    supabase
      .from('contributions')
      .select('id, points, confirmation_note, member:members(id, name), type:point_values(label), team:teams(name)')
      .eq('semester_id', id)
      .overrideTypes<Contribution[], { merge: false }>()
      .throwOnError(),
  ])
  const byMember = (a: { member: Named }, b: { member: Named }) => byName(a.member, b.member)
  for (const team of teams.data) team.team_members.sort(byMember)
  return { teams: teams.data, contributions: contributions.data.sort(byMember) }
}

/** Without an id in the address the latest semester is shown. */
export function ContributionsPage({ semesterId }: { semesterId?: string }) {
  const { state, reload } = useLoad(loadOverview, '')
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />

  const { semesters, members, types } = state.data
  const semester = semesters.find(({ id }) => id === semesterId) ?? semesters[0]

  return (
    <>
      <h2>Mitarbeit</h2>
      {semester && (
        <>
          <label htmlFor="semester">Semester</label>
          <select
            id="semester"
            value={semester.id}
            onChange={(event) => (window.location.hash = `mitarbeit/${event.target.value}`)}
          >
            {semesters.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </>
      )}
      <details>
        <summary>Semester anlegen</summary>
        <ActionForm
          submitLabel="Anlegen"
          success="Angelegt."
          resetAfter
          onSubmit={async (value) => {
            const { data } = await supabase
              .from('semesters')
              .insert({ label: value('label'), starts_on: value('starts_on') })
              .select('id')
              .single<{ id: string }>()
              .throwOnError()
            reload()
            window.location.hash = `mitarbeit/${data.id}`
          }}
        >
          <Field label="Name" name="label" placeholder="z. B. WS 2026/27" autoComplete="off" />
          <Field label="Beginn" name="starts_on" type="date" hint="Danach richtet sich nur die Reihenfolge." />
        </ActionForm>
      </details>

      {semester ? (
        <SemesterSection
          key={semester.id}
          semester={semester}
          members={members}
          types={types}
          onDeleted={() => {
            window.location.hash = 'mitarbeit'
            reload()
          }}
        />
      ) : (
        <p>Lege zuerst ein Semester an.</p>
      )}
    </>
  )
}

type SectionProps = { semester: Semester; members: Named[]; types: PointValue[]; onDeleted: () => void }

function SemesterSection({ semester, members, types, onDeleted }: SectionProps) {
  const { state, reload } = useLoad(loadSemester, semester.id)
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />
  const { teams, contributions } = state.data

  return (
    <>
      <h2>Teams im {semester.label}</h2>
      {teams.length === 0 && <p>Noch kein Team angelegt.</p>}
      {teams.map((team) => (
        <TeamDetails key={team.id} team={team} members={members} reload={reload} />
      ))}
      <details>
        <summary>Team anlegen</summary>
        <ActionForm
          submitLabel="Anlegen"
          success="Angelegt."
          resetAfter
          onSubmit={async (value) => {
            await supabase.from('teams').insert({ semester_id: semester.id, name: value('name') }).throwOnError()
            reload()
          }}
        >
          <Field label="Name des Teams" name="name" autoComplete="off" />
        </ActionForm>
      </details>

      <h2>Bestätigte Mitarbeit</h2>
      <p className="hint">Hat jemand mehrere Rollen im Semester, zählt nur die mit den meisten Punkten.</p>
      <details>
        <summary>Mitarbeit eintragen</summary>
        <ActionForm
          submitLabel="Eintragen"
          success="Eingetragen."
          resetAfter
          onSubmit={async (value) => {
            // Only the board office is held without a team.
            const isBoard = value('type') === 'board'
            const team = isBoard ? undefined : teams.find(({ id }) => id === value('team'))
            if (!isBoard && !team) throw new InputError('Wähle das Team aus.')
            if (team && !team.team_members.some(({ member }) => member.id === value('member'))) {
              throw new InputError(`Diese Person steht nicht im Team „${team.name}“. Füge sie oben zuerst hinzu.`)
            }
            await supabase
              .from('contributions')
              .insert({
                member_id: value('member'),
                semester_id: semester.id,
                team_id: team?.id ?? null,
                point_key: value('type'),
                confirmation_note: value('note'),
              })
              .throwOnError()
            reload()
          }}
        >
          <SelectField label="Mitglied" name="member" options={memberOptions(members)} />
          <SelectField label="Rolle (Punkte)" name="type" options={pointOptions(types)} />
          <SelectField
            label="Team"
            name="team"
            optional
            placeholder="Kein Team (nur bei Vorstandsamt)"
            options={memberOptions(teams)}
          />
          <Field
            label="Bestätigt durch"
            name="note"
            placeholder="z. B. Protokoll vom 12.02.2027"
            autoComplete="off"
            hint="Punkte gibt es nur, wenn der übrige Vorstand oder das übrige Team zugestimmt hat."
          />
        </ActionForm>
      </details>

      {contributions.length === 0 && <p>Noch keine Mitarbeit eingetragen.</p>}
      <ul className="entries">
        {contributions.map((entry) => (
          <li key={entry.id}>
            <div>
              <a href={`#mitglieder/${entry.member.id}`}>{entry.member.name}</a>
              <span className="hint">
                {[entry.type.label, entry.team?.name, `bestätigt: ${entry.confirmation_note}`].filter(Boolean).join(' · ')}
              </span>
              <ActionButton
                small
                confirm={`${entry.type.label} von ${entry.member.name} löschen?`}
                onClick={async () => {
                  await supabase.from('contributions').delete().eq('id', entry.id).throwOnError()
                  reload()
                }}
              >
                Löschen
              </ActionButton>
            </div>
            <span className="points">{entry.points}</span>
          </li>
        ))}
      </ul>

      <details>
        <summary>Semester löschen</summary>
        <p>Das geht nur, solange weder Teams noch Mitarbeit eingetragen sind.</p>
        <ActionButton
          confirm={`${semester.label} löschen?`}
          onClick={async () => {
            await supabase.from('semesters').delete().eq('id', semester.id).throwOnError()
            onDeleted()
          }}
        >
          {semester.label} löschen
        </ActionButton>
      </details>
    </>
  )
}

function TeamDetails({ team, members, reload }: { team: Team; members: Named[]; reload: () => void }) {
  const inTeam = new Set(team.team_members.map(({ member }) => member.id))

  return (
    <details>
      <summary>
        {team.name} ({inTeam.size})
      </summary>
      <ul className="entries">
        {team.team_members.map(({ member }) => (
          <li key={member.id}>
            <div>{member.name}</div>
            <ActionButton
              small
              confirm={`${member.name} aus „${team.name}“ entfernen?`}
              onClick={async () => {
                await supabase
                  .from('team_members')
                  .delete()
                  .eq('team_id', team.id)
                  .eq('member_id', member.id)
                  .throwOnError()
                reload()
              }}
            >
              Entfernen
            </ActionButton>
          </li>
        ))}
      </ul>
      <ActionForm
        submitLabel="Zum Team hinzufügen"
        success="Hinzugefügt."
        resetAfter
        onSubmit={async (value) => {
          await supabase.from('team_members').insert({ team_id: team.id, member_id: value('member') }).throwOnError()
          reload()
        }}
      >
        <SelectField
          label="Mitglied"
          name="member"
          options={memberOptions(members.filter(({ id }) => !inTeam.has(id)))}
        />
      </ActionForm>
      <ActionButton
        confirm={`Team „${team.name}“ löschen?`}
        onClick={async () => {
          await supabase.from('teams').delete().eq('id', team.id).throwOnError()
          reload()
        }}
      >
        Team löschen
      </ActionButton>
    </details>
  )
}
