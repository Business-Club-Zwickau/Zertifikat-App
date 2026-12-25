import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { createTestDb, type TestDb } from './helpers'

// Rules for everything in the database, so that a table or function added
// later cannot be forgotten.

let t: TestDb
beforeAll(async () => {
  t = await createTestDb()
})
afterAll(() => t.db.close())

const names = async (sql: string) => (await t.run(sql)).map((row) => row.name)
const RELATIONS = `select relname as name from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'v', 'm')`

it('ohne Anmeldung ist keine Tabelle erreichbar, auch nicht zum Schreiben', async () => {
  expect((await names(RELATIONS)).length).toBeGreaterThan(15)
  for (const right of ['select', 'insert', 'update', 'delete', 'truncate']) {
    expect(await names(`${RELATIONS} and has_table_privilege('anon', oid, '${right}')`), right).toEqual([])
  }
  expect(await names(`${RELATIONS} and has_any_column_privilege('anon', oid, 'select, insert, update')`)).toEqual([])
})

it('ohne Anmeldung lässt sich nur der QR-Code prüfen', async () => {
  const callable = (schema: string) =>
    names(
      `select proname as name from pg_proc where pronamespace = '${schema}'::regnamespace and has_function_privilege('anon', oid, 'execute')`,
    )
  expect(await callable('public')).toEqual(['scan_checkin_code'])
  expect(await callable('private')).toEqual([])
})

it('niemand leert Tabellen, private Tabellen bleiben privat', async () => {
  expect(await names(`${RELATIONS} and has_table_privilege('authenticated', oid, 'truncate')`)).toEqual([])
  const hidden = `select relname as name from pg_class where relnamespace = 'private'::regnamespace and relkind = 'r'`
  expect((await names(hidden)).length).toBeGreaterThan(0)
  expect(
    await names(`${hidden} and has_table_privilege('authenticated', oid, 'select, insert, update, delete')`),
  ).toEqual([])
})

it('alle Speicher sind privat', async () => {
  expect(await names(`select id as name from storage.buckets where public`)).toEqual([])
  expect(await names(`select id as name from storage.buckets order by id`)).toEqual(['certificates', 'content'])
})

it('vor dem Start: Testdaten löschen lässt nur Admins und den Bereich Verein übrig', async () => {
  const script = readFileSync('supabase/testdaten_loeschen.sql', 'utf8')
  const clear = () => t.db.exec(script)
  const admin = await t.addMember('admin')
  const other = await t.addMember('admin')
  const editor = await t.addMember('editor')
  const anna = await t.addMember()
  const semester = await t.addSemester()
  await t.addContribution(anna.id, semester, 'board')
  await t.addAttendances(anna.id, 'stock_exchange_license', 'stock_exchange_license', 'stock_exchange_license')
  const event = await t.addEvent()
  await t.run('insert into attendances (member_id, event_id) values ($1, $2)', [anna.id, event])
  await t.run(`insert into rsvps (event_id, member_id) values ($1, $2)`, [event, editor.id])
  await t.run(`insert into club_contacts (name, task) values ('Erika Muster', 'Vorsitz')`)
  await t.runAs(admin.auth, 'select create_certificate($1)', [anna.id])
  await t.run(`insert into certificate_records values ('2025-001', 'Erika Muster', '2025-01-01')`)

  await t.run(`insert into storage.objects (bucket_id, name) values ('content', $1)`, [`events/${event}/a.jpg`])
  await expect(clear()).rejects.toThrow('Lösche zuerst die Dateien')
  await t.db.exec('rollback')
  expect(await t.run('select id from members')).toHaveLength(4)

  await t.run('delete from storage.objects where true')
  await clear()
  for (const table of [
    'events',
    'event_details',
    'rsvps',
    'attendances',
    'contributions',
    'certificates',
    'notifications',
    'semesters',
    'certificate_records',
  ]) {
    expect(await t.run(`select * from ${table}`), table).toEqual([])
  }
  expect((await t.run('select id from members')).map((row) => row.id).sort()).toEqual([admin.id, other.id].sort())
  expect(await t.run('select id from auth.users')).toHaveLength(2)
  expect(await t.run('select * from club_contacts')).toHaveLength(1)

  await t.addContribution(other.id, await t.addSemester(), 'board')
  await t.addAttendances(other.id, 'stock_exchange_license', 'stock_exchange_license', 'stock_exchange_license')
  const [created] = await t.runAs(admin.auth, 'select number from create_certificate($1)', [other.id])
  expect(created.number).toMatch(/^\d{4}-001$/)
})
