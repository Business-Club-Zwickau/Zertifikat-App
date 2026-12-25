import { useEffect, useRef, useState } from 'react'
import { Page } from '../shared/ui'

/** The check-in code inside a scanned text, if it is one of ours. */
export function checkInCode(text: string): string | undefined {
  try {
    const code = new URL(text).searchParams.get('c')
    return code && /^[0-9a-f]{20}$/.test(code) ? code : undefined
  } catch {
    return undefined
  }
}

const SCAN_EVERY_MS = 150
const MAX_WIDTH = 800 // enough detail for a QR code, still fast on old phones

export function QrScanner({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [message, setMessage] = useState('Halte die Kamera auf den QR-Code.')
  const [failed, setFailed] = useState(false)
  const report = useRef(onCode)
  report.current = onCode

  useEffect(() => {
    let current = true
    let timer = 0
    let stream: MediaStream | undefined

    async function start() {
      const [{ default: jsQR }, camera] = await Promise.all([
        import('jsqr'),
        navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }),
      ])
      stream = camera
      const video = videoRef.current
      if (!current || !video) return stop()
      video.srcObject = camera
      await video.play()

      const canvas = document.createElement('canvas')
      const context = canvas.getContext('2d', { willReadFrequently: true })!
      const scan = () => {
        if (!current) return
        const scale = Math.min(1, MAX_WIDTH / video.videoWidth)
        canvas.width = Math.round(video.videoWidth * scale)
        canvas.height = Math.round(video.videoHeight * scale)
        if (canvas.width > 0 && canvas.height > 0) {
          context.drawImage(video, 0, 0, canvas.width, canvas.height)
          const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height)
          const text = jsQR(data, width, height)?.data
          const code = text && checkInCode(text)
          if (code) return report.current(code)
          if (text) setMessage('Das ist kein Check-in-Code. Scanne den Code auf der Leinwand.')
        }
        timer = window.setTimeout(scan, SCAN_EVERY_MS)
      }
      scan()
    }
    const stop = () => stream?.getTracks().forEach((track) => track.stop())

    start().catch((error: Error) => {
      if (!current) return stop()
      setFailed(true)
      setMessage(
        error.name === 'NotAllowedError'
          ? 'Die App darf deine Kamera nicht benutzen. Erlaube es in den Einstellungen oder scanne den Code mit der normalen Kamera-App.'
          : 'Die Kamera lässt sich nicht öffnen. Scanne den Code mit der normalen Kamera-App.',
      )
    })
    return () => {
      current = false
      window.clearTimeout(timer)
      stop()
    }
  }, [])

  return (
    <Page title="QR-Code scannen">
      {!failed && <video ref={videoRef} className="camera" playsInline muted />}
      <p role={failed ? 'alert' : 'status'}>{message}</p>
      <button className="secondary" onClick={onClose}>
        Abbrechen
      </button>
    </Page>
  )
}
