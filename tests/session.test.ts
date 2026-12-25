import { beforeEach, expect, it, vi } from 'vitest'

class MemoryStorage {
  [key: string]: unknown
  getItem(key: string) {
    return (Object.hasOwn(this, key) ? this[key] : null) as string | null
  }
  setItem(key: string, value: string) {
    this[key] = value
  }
  removeItem(key: string) {
    delete this[key]
  }
}
const KEY = 'sb-test-auth-token'
const token = (access_token: string) => JSON.stringify({ access_token })

let localStorage: MemoryStorage
/** A new tab: what the browser keeps stays, the rest is empty. */
async function openTab() {
  const sessionStorage = new MemoryStorage()
  vi.stubGlobal('window', { localStorage, sessionStorage })
  vi.resetModules()
  return { ...(await import('../src/account/session')), sessionStorage }
}
beforeEach(() => {
  localStorage = new MemoryStorage()
})

it('ohne Haken endet die Anmeldung mit dem Fenster', async () => {
  const tab = await openTab()
  tab.staySignedIn(false)
  tab.sessionStore.setItem(KEY, token('a'))
  expect(tab.sessionStore.getItem(KEY)).toBe(token('a'))
  expect(localStorage.getItem(KEY)).toBeNull()
  expect((await openTab()).sessionStore.getItem(KEY)).toBeNull()
})

it('mit Haken bleibt sie, auch nach dem Erneuern, bis zum Abmelden', async () => {
  const first = await openTab()
  first.staySignedIn(true)
  first.sessionStore.setItem(KEY, token('a'))
  const second = await openTab()
  second.sessionStore.setItem(KEY, token('b'))
  expect((await openTab()).sessionStore.getItem(KEY)).toBe(token('b'))
  second.sessionStore.removeItem(KEY)
  expect((await openTab()).sessionStore.getItem(KEY)).toBeNull()
})

it('die Wahl beim neuen Passwort gilt auch für die laufende Anmeldung', async () => {
  const tab = await openTab()
  tab.sessionStore.setItem(KEY, token('a')) // through a link from a mail
  expect(localStorage.getItem(KEY)).toBeNull()
  tab.staySignedIn(true)
  expect([localStorage.getItem(KEY), tab.sessionStorage.getItem(KEY)]).toEqual([token('a'), null])
  tab.staySignedIn(false)
  expect([localStorage.getItem(KEY), tab.sessionStorage.getItem(KEY)]).toEqual([null, token('a')])
})

it('Nachrichten aus anderen Tabs zählen nur, wenn die Anmeldung geteilt ist', async () => {
  const tab = await openTab()
  expect(tab.concernsThisTab({ access_token: 'fremd' })).toBe(false)
  expect(tab.concernsThisTab(null)).toBe(true)
  tab.sessionStore.setItem(KEY, token('a'))
  expect(tab.concernsThisTab({ access_token: 'a' })).toBe(true)
  expect(tab.concernsThisTab({ access_token: 'fremd' })).toBe(false)
  expect(tab.concernsThisTab(null)).toBe(false)
})
