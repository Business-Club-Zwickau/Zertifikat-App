import { useState } from 'react'

const SEEN = 'installHintSeen'

const platform = /iPhone|iPad/.test(navigator.userAgent)
  ? 'iphone'
  : /Android/.test(navigator.userAgent)
    ? 'android'
    : undefined

const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

/** Shown once after signing in with a phone's browser. */
export function InstallHint() {
  const [hidden, setHidden] = useState(() => localStorage.getItem(SEEN) !== null)
  if (hidden || !platform || isInstalled()) return null

  return (
    <div role="note">
      <h3>Leg die App auf deinen Startbildschirm</h3>
      {platform === 'iphone' ? (
        <>
          <p>Tippe in Safari unten auf „Teilen“ (Viereck mit Pfeil) und dann auf „Zum Home-Bildschirm“.</p>
          <p>Öffne die App danach von dort und melde dich einmal an. So bleibst du dauerhaft angemeldet.</p>
        </>
      ) : (
        <p>Tippe in Chrome oben rechts auf die drei Punkte und dann auf „Zum Startbildschirm hinzufügen“.</p>
      )}
      <button
        className="secondary small"
        onClick={() => {
          localStorage.setItem(SEEN, '1')
          setHidden(true)
        }}
      >
        Verstanden
      </button>
    </div>
  )
}
