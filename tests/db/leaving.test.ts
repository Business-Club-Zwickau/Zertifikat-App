import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import { createTestDb, type TestDb } from './helpers'

type Person = { id: string; auth: string }
let t: TestDb
let admin: Person, anna: Person
beforeAll(async () => {
  t = await createTestDb()
  admin = await t.addMember('admin')
})
afterAll(() => t.db.close())
beforeEach(async () => {
  anna = await t.addMember()
})

const setLeaving = (person: Person, days: number | null) =>
  t.runAs(admin.auth, 'update members set left_on = private.today() + $2::integer where id = $1', [person.id, days])
const sees = async (person: Person) => (await t.runAs(person.auth, 'select id from members')).length

it('der Zugang endet nach dem letzten Tag, ein Zertifikat geht noch', async () => {
  await t.addContribution(anna.id, await t.addSemester(), 'board')
  await t.addContribution(anna.id, await t.addSemester(), 'board')
  await setLeaving(anna, 0)
  expect(await sees(anna)).toBe(1)
  await setLeaving(anna, -1)
  for (const table of ['members', 'contributions', 'member_balances', 'point_values', 'club_settings']) {
    expect(await t.runAs(anna.auth, `select * from ${table}`), table).toEqual([])
  }
  expect(await t.runAs(admin.auth, 'select number from create_certificate($1)', [anna.id])).toHaveLength(1)
  await setLeaving(anna, null)
  expect(await sees(anna)).toBe(1)
})

it('ausgetretene Admins und Redaktion verlieren ihre Rechte, ein Admin bleibt immer', async () => {
  const second = await t.addMember('admin')
  const editor = await t.addMember('editor')
  await setLeaving(second, -1)
  await setLeaving(editor, -1)
  expect(await t.runAs(second.auth, `update members set role = 'admin' returning id`)).toEqual([])
  expect(await t.runAs(editor.auth, `update event_details set recap = 'x' returning event_id`)).toEqual([])
  for (const days of [-1, 300]) await expect(setLeaving(admin, days)).rejects.toThrow('letzte aktive Admin')
})

it('Austritt und Punktesammeln ändern nur Admins', async () => {
  for (const change of ['left_on = null', 'collects_points = false']) {
    expect(await t.runAs(anna.auth, `update members set ${change} returning id`)).toEqual([])
  }
})

it('ohne Punktesammeln entstehen keine Buchungen, alte bleiben', async () => {
  await t.addAttendances(anna.id, 'talk')
  await t.runAs(admin.auth, 'update members set collects_points = false where id = $1', [anna.id])
  await expect(t.addAttendances(anna.id, 'talk')).rejects.toThrow('abgeschaltet')
  await expect(t.addContribution(anna.id, await t.addSemester(), 'board')).rejects.toThrow('abgeschaltet')
  expect((await t.balance(anna.id)).attendance_earned).toBe(3)

  const [event] = await t.run(
    `insert into events (title, point_key, event_date, checkin_from, checkin_until, stand_checkin)
     values ('Heute', 'talk', private.today(), now() - interval '1 hour', now() + interval '1 hour', true) returning id`,
  )
  await t.publish(event.id)
  const [{ code }] = await t.runAs(admin.auth, 'select stand_code() as code')
  const [{ ticket }] = await t.runAs(null, 'select scan_checkin_code($1) as ticket', [code])
  await expect(t.runAs(anna.auth, 'select * from check_in($1)', [ticket])).rejects.toThrow(
    'Du brauchst nicht einzuchecken',
  )
  expect(await t.run('select * from attendances where event_id = $1', [event.id])).toEqual([])

  await t.runAs(admin.auth, 'update members set collects_points = true where id = $1', [anna.id])
  expect(await t.runAs(anna.auth, 'select points from check_in($1)', [ticket])).toEqual([{ points: 3 }])
})
