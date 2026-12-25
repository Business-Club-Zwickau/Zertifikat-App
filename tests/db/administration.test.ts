import { afterAll, beforeAll, expect, it } from 'vitest'
import { createTestDb, type TestDb } from './helpers'

let t: TestDb
beforeAll(async () => {
  t = await createTestDb()
})
afterAll(() => t.db.close())

it('der letzte aktive Admin lässt sich nicht entfernen', async () => {
  const first = await t.addMember('admin')
  const second = await t.addMember('admin')
  await t.runAs(first.auth, 'update members set active = false where id = $1', [second.id])
  for (const sql of [
    'delete from members where id = $1',
    'update members set active = false where id = $1',
    `update members set role = 'member' where id = $1`,
  ]) {
    await expect(t.runAs(first.auth, sql, [first.id]), sql).rejects.toThrow('letzte aktive Admin')
  }
  await t.runAs(first.auth, 'update members set active = true where id = $1', [second.id])
  await t.runAs(second.auth, 'delete from members where id = $1', [first.id])
  expect(await t.run(`select id from members where role = 'admin'`)).toEqual([{ id: second.id }])
})

it('Admin löscht ein Mitglied mit Zertifikat und Anmeldung, Mitglieder können das nicht', async () => {
  const admin = await t.addMember('admin')
  const anna = await t.addMember()
  await t.addContribution(anna.id, await t.addSemester(), 'board')
  await t.addContribution(anna.id, await t.addSemester(), 'board')
  await t.runAs(admin.auth, 'select create_certificate($1)', [anna.id])

  expect(await t.runAs(anna.auth, 'delete from members returning id')).toEqual([])
  expect(await t.runAs(admin.auth, 'delete from members where id = $1 returning id', [anna.id])).toHaveLength(1)
  expect(await t.run('select * from certificates where member_id = $1', [anna.id])).toEqual([])
  expect(await t.run('select * from auth.users where id = $1', [anna.auth])).toEqual([])
})

it('Teams mit Mitarbeit und Veranstaltungen mit Check-ins sind vor dem Löschen geschützt', async () => {
  const admin = await t.addMember('admin')
  const semester = await t.addSemester()
  const [team] = await t.runAs(admin.auth, `insert into teams (semester_id, name) values ($1, 'IT') returning id`, [
    semester,
  ])
  await t.runAs(
    admin.auth,
    `insert into contributions (member_id, semester_id, team_id, point_key, confirmation_note)
     values ($1, $2, $3, 'team_lead', 'Protokoll')`,
    [admin.id, semester, team.id],
  )
  const event = await t.addEvent()
  await t.runAs(admin.auth, 'insert into attendances (member_id, event_id) values ($1, $2)', [admin.id, event])
  await expect(t.runAs(admin.auth, 'delete from teams where id = $1', [team.id])).rejects.toThrow('foreign key')
  await expect(t.runAs(admin.auth, 'delete from semesters where id = $1', [semester])).rejects.toThrow('foreign key')
  await expect(t.runAs(admin.auth, 'delete from events where id = $1', [event])).rejects.toThrow('foreign key')
})
