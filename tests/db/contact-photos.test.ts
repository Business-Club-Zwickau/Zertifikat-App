import { afterAll, beforeAll, expect, it } from 'vitest'
import { createTestDb, type TestDb } from './helpers'

type Person = { id: string; auth: string }
let t: TestDb
let admin: Person, editor: Person, anna: Person

beforeAll(async () => {
  t = await createTestDb()
  admin = await t.addMember('admin')
  editor = await t.addMember('editor')
  anna = await t.addMember()
})
afterAll(() => t.db.close())

const store = (path: string) =>
  t.runAs(admin.auth, `insert into storage.objects (bucket_id, name) values ('content', $1)`, [path])
const add = (path: string | null) =>
  t.runAs(admin.auth, `insert into club_contacts (name, task, photo_path) values ('Erika Muster', 'Vorsitz', $1) returning id`, [path])
const seen = (person: Person | null) =>
  t.runAs(person?.auth ?? null, `select name from storage.objects where name like 'club/%.jpg'`)

it('das Porträt sehen nur Mitglieder, und nur solange es zu einem Ansprechpartner gehört', async () => {
  await expect(add('club/fehlt.jpg')).rejects.toThrow('nicht angekommen')
  await store('club/a.jpg')
  expect(await seen(anna)).toEqual([])
  const [{ id }] = await add('club/a.jpg')
  expect(await seen(anna)).toEqual([{ name: 'club/a.jpg' }])
  expect(await seen(null)).toEqual([])
  for (const person of [anna, editor]) {
    expect(await t.runAs(person.auth, 'update club_contacts set photo_path = null returning id')).toEqual([])
    expect(await t.runAs(person.auth, `delete from storage.objects where name = 'club/a.jpg' returning id`)).toEqual([])
  }

  const remove = () => t.runAs(admin.auth, 'delete from club_contacts where id = $1 returning id', [id])
  await expect(remove()).rejects.toThrow('aus dem Speicher')
  await t.runAs(admin.auth, `delete from storage.objects where name = 'club/a.jpg'`)
  expect(await remove()).toHaveLength(1)
})

it('ohne Porträt geht es auch, andere Dateien werden abgelehnt', async () => {
  const [{ id }] = await add(null)
  expect(await t.runAs(admin.auth, 'delete from club_contacts where id = $1 returning id', [id])).toHaveLength(1)
  await store('club/satzung.pdf')
  await expect(add('club/satzung.pdf')).rejects.toThrow('check constraint')
})
