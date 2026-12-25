import { afterAll, beforeAll, expect, it } from 'vitest'
import { createTestDb, type TestDb } from './helpers'

type Person = { id: string; auth: string }
let t: TestDb
let admin: Person
beforeAll(async () => {
  t = await createTestDb()
  admin = await t.addMember('admin')
})
afterAll(() => t.db.close())

const LIST = 'select number, name, issued_on::text from certificate_records order by number'
const store = (path: string) =>
  t.runAs(admin.auth, `insert into storage.objects (bucket_id, name) values ('certificates', $1)`, [path])
async function issue(person: Person) {
  await t.addContribution(person.id, await t.addSemester(), 'board')
  await t.addContribution(person.id, await t.addSemester(), 'board')
  const [certificate] = await t.runAs(admin.auth, 'select *, created_on::text as day from create_certificate($1)', [
    person.id,
  ])
  const path = `${person.id}/${certificate.id}.pdf`
  expect(await t.run('select * from certificate_records where number = $1', [certificate.number])).toEqual([])
  await store(path)
  const attach = () => t.runAs(admin.auth, 'select attach_certificate_scan($1, $2)', [certificate.id, path])
  await attach()
  return { id: certificate.id, number: certificate.number, day: certificate.day, path, attach }
}

it('der Nachweis entsteht beim Ausstellen und bleibt nach dem Löschen des Mitglieds', async () => {
  const anna = await t.addMember()
  const issued = await issue(anna)
  const [{ name }] = await t.run('select name from members where id = $1', [anna.id])
  const entry = { number: issued.number, name, issued_on: issued.day }
  expect(await t.runAs(admin.auth, LIST)).toEqual([entry])
  await issued.attach() // Replacing the scan changes nothing.
  expect(await t.runAs(admin.auth, LIST)).toEqual([entry])

  await t.run('delete from storage.objects where name = $1', [issued.path])
  await t.runAs(admin.auth, 'delete from members where id = $1', [anna.id])
  expect(await t.run('select * from certificates where member_id = $1', [anna.id])).toEqual([])
  expect(await t.runAs(admin.auth, LIST)).toEqual([entry])
  const columns = await t.run(
    `select column_name as c from information_schema.columns where table_name = 'certificate_records'`,
  )
  expect(columns.map(({ c }) => c).sort()).toEqual(['issued_on', 'name', 'number'])
})

it('beim Stornieren verschwindet der Nachweis', async () => {
  const cem = await t.addMember()
  const { id, number, path } = await issue(cem)
  await t.run('delete from storage.objects where name = $1', [path])
  await t.runAs(admin.auth, 'select cancel_certificate($1)', [id])
  expect(await t.run('select * from certificate_records where number = $1', [number])).toEqual([])
})

it('nur Admins lesen und löschen Nachweise, ändern kann sie niemand', async () => {
  const ben = await t.addMember()
  const { number } = await issue(ben)
  const remove = 'delete from certificate_records where number = $1 returning number'
  for (const person of [ben, await t.addMember('editor')]) {
    expect(await t.runAs(person.auth, LIST)).toEqual([])
    expect(await t.runAs(person.auth, remove, [number])).toEqual([])
  }
  await expect(t.runAs(null, LIST)).rejects.toThrow('permission denied')
  await expect(t.runAs(admin.auth, `update certificate_records set name = 'X' where true`)).rejects.toThrow(
    'permission denied',
  )
  await expect(
    t.runAs(admin.auth, `insert into certificate_records values ('2026-999', 'X', '2026-01-01')`),
  ).rejects.toThrow('permission denied')
  expect(await t.runAs(admin.auth, remove, [number])).toEqual([{ number }])
})
