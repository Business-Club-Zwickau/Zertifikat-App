import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import { createTestDb, type TestDb } from './helpers'

type Person = { id: string; auth: string }
let t: TestDb
let admin: Person, editor: Person, anna: Person, event: string
let counter = 0

beforeAll(async () => {
  t = await createTestDb()
  admin = await t.addMember('admin')
  editor = await t.addMember('editor')
  anna = await t.addMember()
})
afterAll(() => t.db.close())
beforeEach(async () => {
  event = await t.addEvent()
})

const store = (path: string, by = editor) =>
  t.runAs(by.auth, `insert into storage.objects (bucket_id, name) values ('content', $1)`, [path])
const attach = (path: string, kind = 'image', title = 'Folien', by = editor) =>
  t.runAs(by.auth, 'insert into event_files (event_id, kind, title, path) values ($1, $2, $3, $4)', [
    event,
    kind,
    title,
    path,
  ])
async function addFile(kind: 'image' | 'document' = 'image') {
  const path = `events/${event}/${(counter += 1)}.${kind === 'image' ? 'jpg' : 'pdf'}`
  await store(path)
  await attach(path, kind)
  return path
}
const files = async (person: Person | null) =>
  (
    await t.runAs(person?.auth ?? null, `select name from storage.objects where name like 'events/' || $1 || '/%'`, [
      event,
    ])
  ).map((f) => f.name)
const removeFile = (path: string, by = editor) =>
  t.runAs(by.auth, 'delete from storage.objects where name = $1 returning name', [path])

it('Bilder und Dokumente sehen nur angemeldete Mitglieder, und erst nach dem Veröffentlichen', async () => {
  const path = await addFile()
  expect(await files(anna)).toEqual([path])
  expect(await files(null)).toEqual([])
  await expect(t.runAs(null, 'select * from event_files')).rejects.toThrow('permission denied')
  await t.run('update event_details set published = false where event_id = $1', [event])
  expect(await files(anna)).toEqual([])
  expect(await t.runAs(anna.auth, 'select * from event_files where event_id = $1', [event])).toEqual([])
  expect(await files(editor)).toEqual([path])
  expect(await t.run(`select public from storage.buckets where id = 'content'`)).toEqual([{ public: false }])
})

it('Mitglieder laden nichts hoch und löschen nichts', async () => {
  const path = await addFile()
  await expect(store(`events/${event}/x.jpg`, anna)).rejects.toThrow('row-level security')
  await expect(attach(path, 'image', '', anna)).rejects.toThrow()
  expect(await removeFile(path, anna)).toEqual([])
  expect(await t.runAs(anna.auth, 'delete from event_files returning id')).toEqual([])
  expect(await t.runAs(anna.auth, `update event_details set recap = 'x' returning event_id`)).toEqual([])
})

it('die Redaktion kommt nicht an Zertifikate oder andere Ordner', async () => {
  await expect(
    t.runAs(editor.auth, `insert into storage.objects (bucket_id, name) values ('certificates', 'x/y.pdf')`),
  ).rejects.toThrow('row-level security')
  await expect(store('club/satzung.pdf')).rejects.toThrow('row-level security')
  await t.run(`insert into storage.objects (bucket_id, name) values ('certificates', 'fremd/scan.pdf')`)
  expect(await t.runAs(editor.auth, `select * from storage.objects where bucket_id = 'certificates'`)).toEqual([])
})

it('höchstens 3 Bilder, Dokumente ohne Grenze', async () => {
  for (let i = 0; i < 3; i += 1) await addFile()
  await expect(addFile()).rejects.toThrow('Mehr als 3 Bilder')
  for (let i = 0; i < 4; i += 1) await addFile('document')
})

it('nur vorhandene Dateien im Ordner des Events, Dokumente brauchen einen Namen', async () => {
  await expect(attach(`events/${event}/fehlt.jpg`)).rejects.toThrow('nicht angekommen')
  const other = await t.addEvent()
  await store(`events/${other}/a.jpg`)
  await expect(attach(`events/${other}/a.jpg`)).rejects.toThrow('check constraint')
  await store(`events/${event}/b.pdf`)
  await expect(attach(`events/${event}/b.pdf`, 'document', ' ')).rejects.toThrow('check constraint')
  await expect(attach(`events/${event}/b.pdf`, 'image')).rejects.toThrow('check constraint')
})

it('Löschen lässt keine Dateien zurück', async () => {
  const path = await addFile()
  const removeRow = () => t.runAs(editor.auth, 'delete from event_files where path = $1 returning id', [path])
  const removeEvent = () => t.runAs(admin.auth, 'delete from events where id = $1 returning id', [event])
  await expect(removeRow()).rejects.toThrow('aus dem Speicher')
  await expect(removeEvent()).rejects.toThrow('aus dem Speicher')
  expect(await removeFile(path)).toHaveLength(1)
  expect(await removeRow()).toHaveLength(1)
  expect(await removeEvent()).toHaveLength(1)
})

it('die Vereinsadresse lesen alle Mitglieder, ändern nur Admins', async () => {
  const change = (person: Person) =>
    t.runAs(
      person.auth,
      `update club_settings set contact_email = 'verein@example.org' where only_row returning contact_email`,
    )
  expect(await change(anna)).toEqual([])
  expect(await change(editor)).toEqual([])
  expect(await change(admin)).toHaveLength(1)
  expect(await t.runAs(anna.auth, 'select contact_email from club_settings')).toEqual([
    { contact_email: 'verein@example.org' },
  ])
  await expect(t.runAs(null, 'select * from club_settings')).rejects.toThrow('permission denied')
})
