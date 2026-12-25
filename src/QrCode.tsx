import qrcode from 'qrcode-generator'

const MARGIN = 4 // empty border in modules, required by the QR standard

function QrCode({ text, label }: { text: string; label: string }) {
  const qr = qrcode(0, 'M')
  qr.addData(text)
  qr.make()

  const count = qr.getModuleCount()
  let path = ''
  for (let row = 0; row < count; row++) {
    for (let column = 0; column < count; column++) {
      if (qr.isDark(row, column)) path += `M${column + MARGIN} ${row + MARGIN}h1v1h-1z`
    }
  }
  const size = count + 2 * MARGIN

  return (
    <svg className="qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#14171a" />
    </svg>
  )
}

/** Opens the app under its present address and checks in there. */
export const CheckInQr = ({ code, label }: { code: string; label: string }) => (
  <QrCode text={`${window.location.origin}${window.location.pathname}?c=${code}`} label={label} />
)

export const LocalAddressHint = () =>
  window.location.hostname === 'localhost' ? (
    <p className="hint">
      Zum Testen mit dem Handy öffne die App über ihre öffentliche Adresse. Diese hier kennt nur dieser Rechner.
    </p>
  ) : null
