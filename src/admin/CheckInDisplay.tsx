import { useEffect, useState } from 'react'
import { formatDay, formatTime } from '../format'
import { Pending } from '../Pending'
import { QrCode } from '../QrCode'
import { supabase } from '../supabase'
import { Page } from '../ui'
import { useLoad } from '../useLoad'

type ClubEvent = { title: string; checkin_from: string; checkin_until: string; details: { published: boolean } }
type Display = { code: string | null; checkins: number; rsvps: number }

const REFRESH_MS = 3000

async function loadEvent(id: string) {
  const { data } = await supabase
    .from('events')
    .select('title, checkin_from, checkin_until, details:event_details(published)')
    .eq('id', id)
    .single<ClubEvent>()
    .throwOnError()
  return data
}

/** Asks for code and count every few seconds; the database changes the code. */
function useDisplay(eventId: string) {
  const [display, setDisplay] = useState<Display>()
  const [offline, setOffline] = useState(false)

  useEffect(() => {
    let timer = 0
    let current = true
    async function refresh() {
      const { data, error } = await supabase.rpc('checkin_display', { p_event_id: eventId }).single<Display>()
      if (!current) return
      setOffline(error !== null)
      if (!error) setDisplay(data)
      timer = window.setTimeout(refresh, REFRESH_MS)
    }
    refresh()
    return () => {
      current = false
      window.clearTimeout(timer)
    }
  }, [eventId])

  return { display, offline }
}

/** Keeps the screen on while the code is shown, where the browser allows it. */
function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined
    let current = true
    async function request() {
      if (document.visibilityState !== 'visible') return
      try {
        const next = await navigator.wakeLock?.request('screen')
        if (current) lock = next
        else await next?.release()
      } catch {
        // Not allowed, e.g. in battery saving mode. The code still works.
      }
    }
    request()
    // The browser drops the lock whenever the page is hidden.
    document.addEventListener('visibilitychange', request)
    return () => {
      current = false
      document.removeEventListener('visibilitychange', request)
      lock?.release()
    }
  }, [])
}

export function CheckInDisplay({ eventId }: { eventId: string }) {
  const { state, reload } = useLoad(loadEvent, eventId)
  const { display, offline } = useDisplay(eventId)
  useWakeLock()
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />

  const event = state.data
  const address = window.location.origin + window.location.pathname

  return (
    <Page title={event.title} back={{ href: `#veranstaltungen/${eventId}`, label: 'Zurück zum Event' }}>
      <div className="panel display">
        {offline && (
          <p role="alert">Keine Verbindung. Der Code wird aktualisiert, sobald das Internet wieder da ist.</p>
        )}
        {display?.code ? (
          <>
            <p>Scanne den Code mit der Kamera deines Handys.</p>
            <QrCode text={`${address}?c=${display.code}`} label="QR-Code für den Check-in" />
          </>
        ) : (
          display && (
            <p role="status">
              {event.details.published
                ? `Der Check-in ist gerade geschlossen. Geöffnet am ${formatDay(event.checkin_from)} von ${formatTime(event.checkin_from)} bis ${formatTime(event.checkin_until)} Uhr.`
                : 'Das Event ist noch ein Entwurf. Veröffentliche es, dann erscheint hier der QR-Code.'}
            </p>
          )
        )}
        {display && (
          <p className="headline">
            <strong>{display.checkins}</strong> eingecheckt · {display.rsvps} zugesagt
          </p>
        )}
        {display?.code && (
          <p className="hint">
            Der Code ändert sich alle 30 Sekunden. Check-in bis {formatTime(event.checkin_until)} Uhr.
          </p>
        )}
        {window.location.hostname === 'localhost' && (
          <p className="hint">
            Zum Testen mit dem Handy öffne die App über ihre öffentliche Adresse. Diese hier kennt nur dieser Rechner.
          </p>
        )}
      </div>
    </Page>
  )
}
