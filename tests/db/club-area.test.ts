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
  await store('club/satzung.pdf')
  await t.runAs(admin.auth, `insert into club_documents (title, path) values ('Satzung', 'club/satzung.pdf')`)
  await t.runAs(admin.auth, `insert into club_contacts (name, task, email) values ('Erika Muster', 'Vorsitz', 'vorsitz@example.org')`)
  await t.runAs(admin.auth, `update club_settings set whatsapp_url = 'https://example.org/gruppe' where only_row`)
})
afterAll(() => t.db.close())

const store = (path: string, by = admin) =>
  t.runAs(by.auth, `insert into storage.objects (bucket_id, name) values ('content', $1)`, [path])
const TABLES = ['club_settings', 'club_contacts', 'club_documents']

it('Telefonnummern pflegt nur der Vorstand, in einheitlicher Schreibweise', async () => {
  const change = (person: typeof admin, phone: string) =>
    t.runAs(person.auth, 'update club_contacts set phone = $1 returning phone', [phone])
  expect(await change(admin, '+4915123456789')).toEqual([{ phone: '+4915123456789' }])
  for (const person of [anna, editor]) expect(await change(person, '+4915199999999')).toEqual([])
  expect(await t.runAs(anna.auth, 'select phone from club_contacts')).toEqual([{ phone: '+4915123456789' }])
  for (const phone of ['0151 23456789', 'javascript:x']) {
    await expect(change(admin, phone), phone).rejects.toThrow('check constraint')
  }
  expect(await change(admin, '')).toEqual([{ phone: '' }])
})

it('alle Mitglieder lesen, ohne Anmeldung niemand', async () => {
  for (const table of TABLES) {
    expect(await t.runAs(anna.auth, `select * from ${table}`), table).toHaveLength(1)
    await expect(t.runAs(null, `select * from ${table}`), table).rejects.toThrow('permission denied')
  }
  const files = `select name from storage.objects where bucket_id = 'content'`
  expect(await t.runAs(anna.auth, files)).toEqual([{ name: 'club/satzung.pdf' }])
  expect(await t.runAs(null, files)).toEqual([])
})

it('deaktivierte Mitglieder lesen nichts mehr', async () => {
  const former = await t.addMember()
  await t.run('update members set active = false where id = $1', [former.id])
  for (const table of [...TABLES, 'events', 'event_details', 'event_files', 'storage.objects']) {
    expect(await t.runAs(former.auth, `select * from ${table}`), table).toEqual([])
  }
})

it('nur Admins pflegen den Bereich, auch die Redaktion nicht', async () => {
  for (const person of [anna, editor]) {
    await expect(
      t.runAs(person.auth, `insert into club_contacts (name, task) values ('x', 'y')`),
    ).rejects.toThrow('row-level security')
    await expect(store('club/x.pdf', person)).rejects.toThrow('row-level security')
    expect(await t.runAs(person.auth, `update club_contacts set name = 'x' returning id`)).toEqual([])
    expect(await t.runAs(person.auth, `update club_settings set whatsapp_url = '' returning only_row`)).toEqual([])
    expect(await t.runAs(person.auth, `delete from club_documents returning id`)).toEqual([])
    expect(await t.runAs(person.auth, `delete from storage.objects returning id`)).toEqual([])
  }
})

it('ein Dokument bekommt eine neue Fassung, die alte ist dann weg', async () => {
  const update = () => t.runAs(admin.auth, `update club_documents set path = 'club/neu.pdf' where title = 'Satzung' returning path`)
  await expect(update()).rejects.toThrow('nicht angekommen')
  await store('club/neu.pdf')
  expect(await update()).toHaveLength(1)
  expect(await t.runAs(anna.auth, 'select name from storage.objects')).toEqual([{ name: 'club/neu.pdf' }])
  const remove = () => t.runAs(admin.auth, `delete from club_documents where title = 'Satzung' returning id`)
  await expect(remove()).rejects.toThrow('aus dem Speicher')
  await t.runAs(admin.auth, `delete from storage.objects where name = 'club/neu.pdf'`)
  expect(await remove()).toHaveLength(1)
})

it('der WhatsApp-Link muss eine sichere Adresse sein', async () => {
  await expect(
    t.runAs(admin.auth, `update club_settings set whatsapp_url = 'javascript:alert(1)' where only_row`),
  ).rejects.toThrow('check constraint')
})
