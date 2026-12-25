import { useEffect, useState, type ReactNode } from 'react'
import { describeError } from './errors'
import { formatPoints } from './format'
import { supabase } from './supabase'

/*
 * The QR code opens the app with "?c=<code>". The code is exchanged at once
 * for a ticket "?t=<ticket>", which stays in the address during sign-in, so
 * that the link in the mail leads back to it.
 */
const params = new URLSearchParams(window.location.search)
const code = params.get('c')
const ticketFromAddress = params.get('t')

function keepInAddress(ticket?: string) {
  const url = new URL(window.location.href)
  url.searchParams.delete('c')
  url.searchParams.delete('t')
  if (ticket) url.searchParams.set('t', ticket)
  window.history.replaceState(null, '', url)
}

async function exchange(scannedCode: string) {
  try {
    const { data } = await supabase.rpc('scan_checkin_code', { p_code: scannedCode }).throwOnError()
    keepInAddress(data as string)
    return { ticket: data as string }
  } catch (error) {
    keepInAddress()
    return { error: describeError(error) }
  }
}

export type Scan = { ticket?: string; error?: string }

// Once per page load, not per rendering.
const firstScan: Promise<Scan> = code ? exchange(code) : Promise.resolve({ ticket: ticketFromAddress ?? undefined })

/** undefined while a scanned code is being checked. */
export function useScan() {
  const [scan, setScan] = useState<Scan | undefined>(code ? undefined : { ticket: ticketFromAddress ?? undefined })
  useEffect(() => {
    if (code) firstScan.then(setScan)
  }, [])
  return { scan, finishScan: () => setScan({}) }
}

type Result = { title: string; points: number; already_checked_in: boolean }

let running: { ticket: string; result: Promise<Result> } | undefined

/** Redeems a ticket; a second call for the same ticket joins the first. */
function redeem(ticket: string) {
  if (running?.ticket !== ticket) {
    const request = async () => {
      const { data } = await supabase.rpc('check_in', { p_ticket: ticket }).single<Result>().throwOnError()
      return data
    }
    running = { ticket, result: request() }
  }
  return running.result
}

type Outcome = { text: string; failed: boolean; canRetry?: boolean }

/** Checks the signed-in member in, then shows the rest of the app. */
export function CheckIn({ scan, onFinished, children }: { scan: Scan; onFinished: () => void; children: ReactNode }) {
  const { ticket, error } = scan
  const [outcome, setOutcome] = useState<Outcome | undefined>(error ? { text: error, failed: true } : undefined)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!ticket) return
    let current = true
    const finish = (next: Outcome) => {
      if (!current) return
      setOutcome(next)
      if (next.canRetry) return
      keepInAddress()
      onFinished()
    }
    redeem(ticket).then(
      ({ title, points, already_checked_in }) =>
        finish({
          text: already_checked_in
            ? `Du bist bei „${title}“ schon eingecheckt.`
            : `Eingecheckt bei „${title}“. Du bekommst ${formatPoints(points)}.`,
          failed: false,
        }),
      (reason) => {
        running = undefined
        // Refused by the database: trying again would not help.
        const refused = (reason as { code?: string }).code === 'P0001'
        finish({ text: describeError(reason), failed: true, canRetry: !refused })
      },
    )
    return () => {
      current = false
    }
  }, [ticket, attempt])

  if (ticket && !outcome) return <p>Dein Check-in wird eingetragen …</p>
  return (
    <>
      {outcome && <p role={outcome.failed ? 'alert' : 'status'}>{outcome.text}</p>}
      {outcome?.canRetry && (
        <button
          onClick={() => {
            setOutcome(undefined)
            setAttempt(attempt + 1)
          }}
        >
          Check-in noch einmal versuchen
        </button>
      )}
      {children}
    </>
  )
}
