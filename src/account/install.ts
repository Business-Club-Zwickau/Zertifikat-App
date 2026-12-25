import { useSyncExternalStore } from 'react'

/** Phones can always install the app, only the way there differs. */
export function phoneKind(userAgent: string, touchPoints: number) {
  // An iPad pretends to be a Mac, but Macs have no touch screen.
  if (/iPhone|iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1)) return 'iphone'
  return /Android/.test(userAgent) ? 'android' : undefined
}
export const phone = phoneKind(navigator.userAgent, navigator.maxTouchPoints)

/** Chrome, Edge and Samsung let a page ask for the installation. Safari and Firefox do not. */
type Offer = Event & { prompt: () => Promise<unknown> }

let offer: Offer | undefined
let installed =
  window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

const listeners = new Set<() => void>()
const changed = () => listeners.forEach((listener) => listener())

// The browser says this only once, possibly before the first page is shown.
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  offer = event as Offer
  changed()
})
window.addEventListener('appinstalled', () => {
  installed = true
  changed()
})

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** False inside the installed app, and on computers whose browser cannot install it. */
export const useInstallable = () => useSyncExternalStore(subscribe, () => !installed && Boolean(phone || offer))

/** Lets the browser ask. False if it cannot, then the person has to find the way through the menu. */
export async function askBrowser() {
  const current = offer
  if (!current) return false
  offer = undefined // works only once, the browser may offer it again
  try {
    await current.prompt()
    return true
  } catch {
    return false
  } finally {
    changed()
  }
}
