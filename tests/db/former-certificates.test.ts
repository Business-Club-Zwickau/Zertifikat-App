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

const LIST = 'select number, name, created_on::text from former_certificates order by number'
async function create(person: Person) {
  await t.addContribution(person.id, await t.addSemester(), 'board')
  await t.addContribution(person.id, await t.addSemester(), 'board')
  return (await t.runAs(admin.auth, 'select *, created_on::text as day from create_certificate($1)', [person.id]))[0]
}
async function issue(person: Person) {
  const certificate = await create(person)
  const path = `${person.id}/${certificate.id}.pdf`
  await t.runAs(admin.auth, `insert into storage.objects (bucket_id, name) values ('certificates', $1)`, [path])
  await t.runAs(admin.auth, 'select attach_certificate_scan($1, $2)', [certificate.id, path])
  return { id: certificate.id, number: certificate.number, day: certificate.day, path }
}
const removeFiles = (person: Person) => t.run('delete from storage.objects where name like $1', [`${person.id}/%`])
const removeMember = (person: Person) => t.runAs(admin.auth, 'delete from members where id = $1', [person.id])

it('nach dem Löschen bleiben nur Nummer, Name und Datum gültiger Zertifikate', async () => {
  const anna = await t.addMember()
  const issued = await issue(anna)
  const cancelled = await issue(anna)
  await t.run('delete from storage.objects where name = $1', [cancelled.path])
  await t.runAs(admin.auth, 'select cancel_certificate($1)', [cancelled.id])
  const waiting = await create(anna)
  const [{ name }] = await t.run('select name from members where id = $1', [anna.id])

  // Refused while there are scans; then nothing may end up in the list either.
  await expect(removeMember(anna)).rejects.toThrow('Zuerst müssen die unterschriebenen Zertifikate')
  expect(await t.run(LIST)).toEqual([])

  await removeFiles(anna)
  await removeMember(anna)
  expect(await t.runAs(admin.auth, LIST)).toEqual([{ number: issued.number, name, created_on: issued.day }])
  expect([issued.number, cancelled.number, waiting.number]).toHaveLength(3)
  expect(await t.run('select * from certificates where member_id = $1', [anna.id])).toEqual([])
  const columns = await t.run(`select column_name as c from information_schema.columns where table_name = 'former_certificates'`)
  expect(columns.map(({ c }) => c).sort()).toEqual(['created_on', 'name', 'number'])
})

it('nur Admins lesen und löschen Einträge, ändern kann sie niemand', async () => {
  const ben = await t.addMember()
  const { number } = await issue(ben)
  await removeFiles(ben)
  await removeMember(ben)
  const remove = 'delete from former_certificates where number = $1 returning number'
  for (const role of ['member', 'editor'] as const) {
    const person = await t.addMember(role)
    expect(await t.runAs(person.auth, LIST)).toEqual([])
    expect(await t.runAs(person.auth, remove, [number])).toEqual([])
  }
  await expect(t.runAs(null, LIST)).rejects.toThrow('permission denied')
  await expect(t.runAs(admin.auth, `update former_certificates set name = 'X' where true`)).rejects.toThrow('permission denied')
  await expect(
    t.runAs(admin.auth, `insert into former_certificates values ('2026-999', 'X', '2026-01-01')`),
  ).rejects.toThrow('permission denied')
  expect(await t.runAs(admin.auth, remove, [number])).toEqual([{ number }])
})
