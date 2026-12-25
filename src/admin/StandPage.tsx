import { useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { CheckInQr, LocalAddressHint } from '../checkin/QrCode'
import logo from '../logo-name.svg'
import { ActionButton } from '../shared/forms'
import { Pending } from '../shared/Pending'
import { supabase } from '../shared/supabase'
import { Fold, Page, Panel } from '../shared/ui'
import { useLoad } from '../shared/useLoad'
import { BACK_TO_MENU } from './data'

const SIZES = [
  { name: 'A4', width: 210, note: 'füllt das ganze Blatt' },
  { name: 'A5', width: 148, note: 'halbes Blatt' },
  { name: 'A6', width: 105, note: 'Postkarte' },
]

async function loadCode() {
  const { data } = await supabase.rpc('stand_code').throwOnError()
  return data as string
}

const Stand = ({ code }: { code: string }) => (
  <div className="stand">
    <div className="stand-content">
      <img src={logo} alt="" />
      <p className="stand-title">Hier einchecken</p>
      <CheckInQr code={code} label="QR-Code des Aufstellers" />
      <ol>
        <li>Mit Handykamera oder App scannen</li>
        <li>Falls nötig, anmelden</li>
        <li>Fertig, deine Punkte sind eingetragen</li>
      </ol>
    </div>
  </div>
)

/** The printed QR code that goes along to every event. */
export function StandPage() {
  const { state, reload } = useLoad(loadCode, '')
  const [size, setSize] = useState(SIZES[1])
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />
  const code = state.data

  return (
    <Page
      title="Aufsteller"
      lead="Ein QR-Code für alle Events. Er gilt nur, solange der Check-in eines Events offen ist."
      back={BACK_TO_MENU}
    >
      <Panel>
        <Stand code={code} />
        <label htmlFor="stand-size">Größe</label>
        <select
          id="stand-size"
          value={size.name}
          onChange={(change) => setSize(SIZES.find(({ name }) => name === change.target.value) ?? size)}
        >
          {SIZES.map(({ name, note }) => (
            <option key={name} value={name}>
              {name}, {note}
            </option>
          ))}
        </select>
        <button onClick={() => window.print()}>Drucken</button>
        <p className="hint">
          Am besten am PC, auf A4-Papier und mit 100 % Größe. Kleinere Größen schneidest du an der Linie aus.
        </p>
        <LocalAddressHint />
      </Panel>

      <Fold title="Code austauschen">
        <p>
          Wenn jemand ein Foto des Codes weitergegeben hat: Mit einem neuen Code gilt der alte sofort nicht mehr. Danach
          musst du den Aufsteller neu drucken.
        </p>
        <ActionButton
          confirm="Neuen Code erzeugen? Der gedruckte Aufsteller funktioniert dann nicht mehr."
          onClick={async () => {
            await supabase.rpc('renew_stand_code').throwOnError()
            reload()
          }}
        >
          Neuen Code erzeugen
        </ActionButton>
      </Fold>

      {/* Outside the app, so that nothing else lands on the paper. */}
      {createPortal(
        <div
          className="print-sheet"
          data-size={size.name}
          style={{ '--sheet-width': `${size.width}mm` } as CSSProperties}
        >
          <style>{'@page { size: A4 portrait; margin: 0; }'}</style>
          <Stand code={code} />
        </div>,
        document.body,
      )}
    </Page>
  )
}
