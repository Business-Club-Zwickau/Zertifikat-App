import { afterAll, beforeAll, expect, it } from 'vitest'
import { createTestDb, type TestDb } from './helpers'

// The same queries that supabase/functions send, with the rights the functions
// have. bypassrls skips the row rules, but not missing table rights.

let t: TestDb
beforeAll(async () => {
  t = await createTestDb()
})
afterAll(() => t.db.close())

const asService = (sql: string, params: unknown[] = []) =>
  t.db.transaction(async (tx) => {
    await tx.exec('set local role service_role')
    return (await tx.query<Record<string, any>>(sql, params)).rows
  })

it('die Funktionen erkennen einen angemeldeten Admin', async () => {
  const admin = await t.addMember('admin')
  const rows = await asService(
    `select id from members where auth_user_id = $1 and role = 'admin' and active
     and (left_on is null or left_on >= current_date)`,
    [admin.auth],
  )
  expect(rows).toEqual([{ id: admin.id }])
})

it('die Einladung findet die Adresse des Mitglieds', async () => {
  const member = await t.addMember()
  const rows = await asService(
    'select email from members where id = $1 and active and (left_on is null or left_on >= current_date)',
    [member.id],
  )
  expect(rows).toHaveLength(1)
})

it('der Mailversand liest offene Hinweise und vermerkt den Versand', async () => {
  const member = await t.addMember()
  await t.run(
    `insert into notifications (member_id, kind, certificate_number) values ($1, 'certificate_created', '2026-001')`,
    [member.id],
  )
  const [row] = await asService(
    `select n.id, n.kind, n.certificate_number, m.name, m.email from notifications n join members m on m.id = n.member_id
     where n.emailed_at is null and n.created_at > now() - interval '1 day' and m.active order by n.created_at`,
  )
  await asService('update notifications set emailed_at = now() where id = $1', [row.id])
  expect(await t.run('select 1 from notifications where emailed_at is null')).toEqual([])
})

it('mehr dürfen die Funktionen an den Tabellen nicht', async () => {
  const member = await t.addMember()
  await expect(asService('select * from certificates')).rejects.toThrow('permission denied')
  await expect(asService(`update members set role = 'admin' where id = $1`, [member.id])).rejects.toThrow(
    'permission denied',
  )
  await expect(asService('delete from members where id = $1', [member.id])).rejects.toThrow('permission denied')
})
