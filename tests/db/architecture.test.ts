import { readdirSync, readFileSync } from 'node:fs'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { createTestDb, type TestDb } from './helpers'

// Whoever takes over relies on ARCHITEKTUR.md. So it has to name everything there is.

const text = readFileSync('ARCHITEKTUR.md', 'utf8')
const missing = (names: string[]) => names.filter((name) => !new RegExp(`[\`.]${name}\``).test(text))

let t: TestDb
beforeAll(async () => {
  t = await createTestDb()
})
afterAll(() => t.db.close())
const names = async (sql: string) => (await t.run(sql)).map((row) => row.name as string)

it('ARCHITEKTUR.md nennt jede Tabelle und Sicht', async () => {
  const tables = await names(
    `select relname as name from pg_class
     where relnamespace in ('public'::regnamespace, 'private'::regnamespace) and relkind in ('r', 'v')`,
  )
  expect(tables.length).toBeGreaterThan(20)
  expect(missing(tables)).toEqual([])
})

it('ARCHITEKTUR.md nennt jede Funktion, die sich von außen aufrufen lässt', async () => {
  const functions = await names(`select proname as name from pg_proc where pronamespace = 'public'::regnamespace`)
  expect(functions.length).toBeGreaterThan(10)
  expect(missing(functions)).toEqual([])
})

it('ARCHITEKTUR.md nennt jeden Ordner der App und jede Serverfunktion', () => {
  const folders = (path: string) =>
    readdirSync(path, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
  expect(folders('src').filter((name) => !text.includes(`\`src/${name}/\``))).toEqual([])
  expect(missing(folders('supabase/functions'))).toEqual([])
})

it('Verweise auf Dateien in den Anleitungen stimmen', () => {
  const guides = readdirSync('.').filter((name) => name.endsWith('.md'))
  const files = readdirSync('.', { recursive: true, encoding: 'utf8' })
    .map((name) => name.replaceAll('\\', '/'))
    .filter((name) => !/^(node_modules|\.git|dist)\//.test(name))
  const wrong = guides.flatMap((guide) =>
    [...readFileSync(guide, 'utf8').matchAll(/`((?:src|supabase|tests|public|\.github)\/[\w./-]+\.\w+)`/g)]
      .map(([, path]) => path)
      .filter((path) => !files.includes(path))
      .map((path) => `${guide}: ${path}`),
  )
  const deadLinks = guides.flatMap((guide) =>
    [...readFileSync(guide, 'utf8').matchAll(/\]\(([\w-]+\.md)\)/g)]
      .map(([, path]) => path)
      .filter((path) => !files.includes(path))
      .map((path) => `${guide}: ${path}`),
  )
  expect([...wrong, ...deadLinks]).toEqual([])
})
