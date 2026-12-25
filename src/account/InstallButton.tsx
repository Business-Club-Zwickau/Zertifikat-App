import { useState } from 'react'
import { APP_NAME } from '../../supabase/functions/_shared/club'
import { Icon } from '../shared/ui'
import { askBrowser, phone, useInstallable } from './install'

const InstallSteps = () =>
  phone === 'iphone' ? (
    <>
      <ol>
        <li>
          Tippe auf <Icon name="share" /> „Teilen“. Siehst du das Zeichen nicht, tippe zuerst auf die drei Punkte.
        </li>
        <li>Wische nach unten und tippe auf „Zum Home-Bildschirm“. Fehlt der Punkt, tippe zuerst auf „Mehr“.</li>
        <li>Tippe auf „Hinzufügen“.</li>
      </ol>
      <p className="hint">Klappt es nicht, öffne diese Seite in Safari.</p>
    </>
  ) : (
    <>
      <ol>
        <li>Öffne das Menü deines Browsers. In Chrome sind das die drei Punkte oben rechts.</li>
        <li>Tippe auf „Zum Startbildschirm hinzufügen“ oder „App installieren“.</li>
        <li>Bestätige mit „Installieren“ oder „Hinzufügen“.</li>
      </ol>
      <p className="hint">Klappt es nicht, öffne diese Seite in Chrome.</p>
    </>
  )

/** In the header, as long as the app is only open in a browser. */
export function InstallButton() {
  const installable = useInstallable()
  const [open, setOpen] = useState(false)

  return (
    <>
      {installable && (
        <button className="install" aria-label="App laden" onClick={async () => setOpen(!(await askBrowser()))}>
          <Icon name="download" />
          <span>App laden</span>
        </button>
      )}
      {open && (
        <dialog
          className="dialog"
          aria-labelledby="install-title"
          ref={(dialog) => {
            if (dialog && !dialog.open) dialog.showModal()
          }}
          onClose={() => setOpen(false)}
        >
          <h2 id="install-title">So kommt die App auf dein Handy</h2>
          <InstallSteps />
          <p>Danach findest du „{APP_NAME}“ bei deinen anderen Apps. Öffne sie dort und melde dich einmal an.</p>
          <button onClick={() => setOpen(false)}>Verstanden</button>
        </dialog>
      )}
    </>
  )
}
