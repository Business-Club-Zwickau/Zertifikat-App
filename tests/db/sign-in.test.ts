import { afterAll, beforeAll, expect, it } from 'vitest'
import { createTestDb, type TestDb } from './helpers'

let t: TestDb
beforeAll(async () => {
  t = await createTestDb()
})
afterAll(() => t.db.close())

/** Creates a login the way the Supabase sign-in service does. */
const signUp = (email: string) =>
  t.db.transaction(async (tx) => {
    await tx.exec('set local role supabase_auth_admin')
    const { rows } = await tx.query<{ id: string; encrypted_password: string }>(
      `insert into auth.users (email, encrypted_password) values ($1, 'geheim') returning *`,
      [email],
    )
    return rows[0]
  })
const addMember = (email: string, active = true) =>
  t.run('insert into members (name, email, active) values ($1, $1, $2)', [email, active])
const member = async (email: string) => (await t.run('select * from members where email = $1', [email]))[0]

it('unbekannte und deaktivierte Adressen bekommen keine Anmeldung', async () => {
  await addMember('inaktiv@example.org', false)
  await expect(signUp('fremd@example.org')).rejects.toThrow('keinem aktiven Mitglied')
  await expect(signUp('inaktiv@example.org')).rejects.toThrow('keinem aktiven Mitglied')
})

it('erste Anmeldung wird mit dem Mitglied verknüpft, ohne Passwort', async () => {
  await addMember('anna@example.org')
  const user = await signUp('Anna@example.org')
  expect((await member('anna@example.org')).auth_user_id).toBe(user.id)
  expect(user.encrypted_password).toBe('')
  const [changed] = await t.run(`update auth.users set encrypted_password = 'x' where id = $1 returning *`, [user.id])
  expect(changed.encrypted_password).toBe('')
})

it('niemand kann seine Anmeldung auf eine fremde Adresse umstellen', async () => {
  await addMember('cem@example.org')
  const user = await signUp('cem@example.org')
  await expect(
    t.run(`update auth.users set email = 'fremd@example.org' where id = $1`, [user.id]),
  ).rejects.toThrow('keinem aktiven Mitglied')
})

it('neue E-Mail-Adresse: alte Anmeldung verliert den Zugang', async () => {
  await addMember('alt@example.org')
  const old = await signUp('alt@example.org')
  await t.run(`update members set email = 'neu@example.org' where email = 'alt@example.org'`)
  expect(await t.runAs(old.id, 'select * from members')).toEqual([])
  expect(await t.run('select * from auth.users where id = $1', [old.id])).toEqual([])
  const fresh = await signUp('neu@example.org')
  expect(await t.runAs(fresh.id, 'select email from members')).toEqual([{ email: 'neu@example.org' }])
})

it('Löschen eines Mitglieds entfernt auch die Anmeldung', async () => {
  await addMember('weg@example.org')
  const user = await signUp('weg@example.org')
  await t.run(`delete from members where email = 'weg@example.org'`)
  expect(await t.run('select * from auth.users where id = $1', [user.id])).toEqual([])
})
