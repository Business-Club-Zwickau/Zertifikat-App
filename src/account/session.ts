/*
 * Where the sign-in is kept: with "Angemeldet bleiben" in the browser until
 * signing out, otherwise only until this window is closed.
 */
const SESSION_KEY = /^sb-.+-auth-token$/
const stores = () => [window.sessionStorage, window.localStorage]
const keysOf = (store: Storage) => Object.keys(store).filter((key) => SESSION_KEY.test(key))

let stay = keysOf(window.localStorage).length > 0

/** Chosen when signing in or choosing a password. Moves a sign-in that is there already. */
export function staySignedIn(wanted: boolean) {
  stay = wanted
  const [from, to] = wanted ? stores() : stores().reverse()
  for (const key of keysOf(from)) {
    to.setItem(key, from.getItem(key)!)
    from.removeItem(key)
  }
}

/**
 * Tabs tell each other about signing in and out, but without "Angemeldet
 * bleiben" they do not share it. True if the news is about this tab.
 */
export function concernsThisTab(session: { access_token: string } | null) {
  const stored = stores().flatMap((store) => keysOf(store).map((key) => store.getItem(key)!))[0]
  if (!stored) return session === null
  return session !== null && (JSON.parse(stored) as { access_token?: string }).access_token === session.access_token
}

/** For the Supabase client. */
export const sessionStore = {
  getItem: (key: string) => window.sessionStorage.getItem(key) ?? window.localStorage.getItem(key),
  setItem(key: string, value: string) {
    const [target, other] = stay ? stores().reverse() : stores()
    target.setItem(key, value)
    other.removeItem(key)
  },
  removeItem: (key: string) => stores().forEach((store) => store.removeItem(key)),
}
