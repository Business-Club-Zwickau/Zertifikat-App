import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

type Row = Record<string, any>
type Run = (sql: string, params?: unknown[]) => Promise<Row[]>

/** Fresh Postgres inside the test process, built from the real migrations. */
export async function createTestDb() {
  const db = await PGlite.create()
  await db.exec(readFileSync('tests/db/supabase-stub.sql', 'utf8'))
  for (const file of readdirSync('supabase/migrations').sort()) {
    await db.exec(readFileSync(`supabase/migrations/${file}`, 'utf8'))
  }

  /** Runs as database owner, without access rules. */
  const run: Run = async (sql, params) => (await db.query<Row>(sql, params)).rows

  /** Runs like a request from the browser: signed in, or anonymous with null. */
  const runAs = (authUserId: string | null, sql: string, params?: unknown[]): Promise<Row[]> =>
    db.transaction(async (tx) => {
      await tx.exec(`set local role ${authUserId ? 'authenticated' : 'anon'}`)
      const claims = authUserId ? JSON.stringify({ sub: authUserId }) : ''
      await tx.query(`select set_config('request.jwt.claims', $1, true)`, [claims])
      return (await tx.query<Row>(sql, params)).rows
    })

  let counter = 0
  async function addMember(role: 'member' | 'editor' | 'admin' = 'member') {
    counter += 1
    const email = `person${counter}@example.org`
    const [member] = await run('insert into members (name, email, role) values ($1, $2, $3) returning id', [
      `Person ${counter}`,
      email,
      role,
    ])
    // Like the first sign-in; a trigger connects both rows.
    const [user] = await run('insert into auth.users (email) values ($1) returning id', [email])
    return { id: member.id as string, auth: user.id as string }
  }

  async function addSemester() {
    counter += 1
    const [row] = await run(
      `insert into semesters (label, starts_on) values ($1, date '2026-01-01' + $2::integer) returning id`,
      [`Semester ${counter}`, counter],
    )
    return row.id as string
  }

  const publish = (eventId: string) => run('update event_details set published = true where event_id = $1', [eventId])

  /** A published event in the past. */
  async function addEvent(pointKey = 'talk') {
    const [row] = await run(
      `insert into events (title, point_key, event_date, checkin_from, checkin_until)
       values ('Termin', $1, '2026-11-05', '2026-11-05 18:00+01', '2026-11-05 20:00+01') returning id`,
      [pointKey],
    )
    await publish(row.id)
    return row.id as string
  }

  async function addContribution(memberId: string, semesterId: string, pointKey: string) {
    const [row] = await run(
      `insert into contributions (member_id, semester_id, point_key, confirmation_note)
       values ($1, $2, $3, 'Protokoll') returning id, points`,
      [memberId, semesterId, pointKey],
    )
    return row
  }

  /** Books the given types as attendance without an event, one second apart: the oldest come first on a certificate. */
  async function addAttendances(memberId: string, ...pointKeys: string[]) {
    for (const [index, key] of pointKeys.entries()) {
      await run(
        `insert into attendances (member_id, point_key, created_at) values ($1, $2, now() + $3 * interval '1 second')`,
        [memberId, key, index],
      )
    }
  }

  async function balance(memberId: string) {
    const [row] = await run('select * from member_balances where member_id = $1', [memberId])
    return row
  }

  /** "2026-007" becomes "2026-008". */
  const nextNumber = (number: string) => `${number.slice(0, 5)}${String(Number(number.slice(5)) + 1).padStart(3, '0')}`

  return {
    db,
    run,
    runAs,
    nextNumber,
    addMember,
    addSemester,
    addEvent,
    publish,
    addContribution,
    addAttendances,
    balance,
  }
}

export type TestDb = Awaited<ReturnType<typeof createTestDb>>
