import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createTestDb, type TestDb } from './helpers'

const PERSONAL = ['team_members', 'contributions', 'attendances', 'certificates', 'member_balances']
const SHARED = ['point_values', 'semesters', 'teams', 'events']

let t: TestDb
type Person = { id: string; auth: string }
let admin: Person, anna: Person, ben: Person, inactive: Person, stranger: string
let semester: string, event: string

beforeAll(async () => {
  t = await createTestDb()
  admin = await t.addMember('admin')
  anna = await t.addMember()
  ben = await t.addMember()
  inactive = await t.addMember('admin')
  await t.run('update members set active = false where id = $1', [inactive.id])
  stranger = (await t.run(`insert into auth.users (email) values ('fremd@example.org') returning id`))[0].id

  semester = await t.addSemester()
  const second = await t.addSemester()
  event = await t.addEvent()
  const [team] = await t.run(`insert into teams (semester_id, name) values ($1, 'Events') returning id`, [semester])
  for (const person of [anna, ben, inactive]) {
    await t.run('insert into team_members values ($1, $2)', [team.id, person.id])
    await t.addContribution(person.id, semester, 'board')
    await t.addContribution(person.id, second, 'board')
    await t.addAttendances(person.id, 'talk')
    await t.runAs(admin.auth, 'select issue_certificate($1)', [person.id])
  }
})
afterAll(() => t.db.close())

describe('Lesen', () => {
  it('auf allen Tabellen ist Row Level Security aktiv', async () => {
    const open = await t.run(
      `select relname from pg_class where relkind = 'r' and not relrowsecurity
       and relnamespace in ('public'::regnamespace, 'private'::regnamespace)`,
    )
    expect(open).toEqual([])
  })

  it('Mitglied sieht nur eigene Daten', async () => {
    expect(await t.runAs(anna.auth, 'select id from members')).toEqual([{ id: anna.id }])
    for (const table of PERSONAL) {
      const rows = await t.runAs(anna.auth, `select member_id from ${table}`)
      expect(rows.length, table).toBeGreaterThan(0)
      expect(rows.every((row) => row.member_id === anna.id), table).toBe(true)
    }
    for (const table of SHARED) {
      expect((await t.runAs(anna.auth, `select * from ${table}`)).length, table).toBeGreaterThan(0)
    }
  })

  it('Admin sieht alle Mitglieder', async () => {
    expect(await t.runAs(admin.auth, 'select * from member_balances')).toHaveLength(4)
  })

  it('Deaktivierte und Unbekannte sehen nichts', async () => {
    for (const user of [inactive.auth, stranger]) {
      for (const table of ['members', ...PERSONAL, ...SHARED]) {
        expect(await t.runAs(user, `select * from ${table}`), table).toEqual([])
      }
    }
  })

  it('ohne Anmeldung ist alles gesperrt', async () => {
    for (const table of ['members', ...PERSONAL, ...SHARED]) {
      await expect(t.runAs(null, `select * from ${table}`), table).rejects.toThrow('permission denied')
    }
    await expect(t.runAs(null, 'select issue_certificate($1)', [anna.id])).rejects.toThrow('permission denied')
  })
})

describe('Schreiben', () => {
  it('Mitglieder können sich keine Punkte oder Rechte geben', async () => {
    const attempts: [string, unknown[]][] = [
      [`insert into attendances (member_id, point_key) values ($1, 'talk')`, [anna.id]],
      [`insert into attendances (member_id, event_id) values ($1, $2)`, [anna.id, event]],
      [
        `insert into contributions (member_id, semester_id, point_key, confirmation_note) values ($1, $2, 'team_lead', 'x')`,
        [anna.id, semester],
      ],
      [`insert into members (name, email, role) values ('X', 'x@example.org', 'admin')`, []],
      [`insert into semesters (label, starts_on) values ('X', '2030-01-01')`, []],
    ]
    for (const [sql, params] of attempts) {
      await expect(t.runAs(anna.auth, sql, params), sql).rejects.toThrow('row-level security')
    }
    await expect(t.runAs(anna.auth, 'select issue_certificate($1)', [anna.id])).rejects.toThrow('Nur der Vorstand')
  })

  it('Ändern und Löschen durch Mitglieder bleibt ohne Wirkung', async () => {
    for (const sql of [
      `update members set role = 'admin' returning 1`,
      `update point_values set points = 99 returning 1`,
      `update events set title = 'X' returning 1`,
      `delete from attendances returning 1`,
      `delete from contributions returning 1`,
    ]) {
      expect(await t.runAs(anna.auth, sql), sql).toEqual([])
    }
  })

  it('Admin kann buchen, aber weder Punktzahl noch Zertifikat frei eintragen', async () => {
    const [row] = await t.runAs(
      admin.auth,
      `insert into attendances (member_id, point_key, note) values ($1, 'stock_exchange_license', 'Prüfung') returning points`,
      [ben.id],
    )
    expect(row.points).toBe(20)
    await t.runAs(
      admin.auth,
      `insert into contributions (member_id, semester_id, point_key, confirmation_note) values ($1, $2, 'team_lead', 'Protokoll')`,
      [ben.id, semester],
    )
    for (const sql of [
      `insert into attendances (member_id, point_key, points) values ('${ben.id}', 'talk', 99)`,
      `update attendances set points = 99`,
      `insert into certificates (number, member_id, attendance_used, contribution_used) values (99, '${ben.id}', 50, 50)`,
      `delete from certificates`,
    ]) {
      await expect(t.runAs(admin.auth, sql), sql).rejects.toThrow('permission denied')
    }
  })
})
