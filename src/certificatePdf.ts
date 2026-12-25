import regularUrl from '@expo-google-fonts/arimo/400Regular/Arimo_400Regular.ttf?url'
import boldUrl from '@expo-google-fonts/arimo/700Bold/Arimo_700Bold.ttf?url'
import type { CertificateData } from './certificateTemplate'
import { saveFile } from './files'

async function loadFont(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Schrift nicht geladen: ${response.status}`)
  return response.arrayBuffer()
}

/** Creates the printable certificate. The PDF library is only loaded here. */
export async function downloadCertificatePdf(data: CertificateData) {
  const [{ drawCertificate }, regular, bold] = await Promise.all([
    import('./certificateTemplate'),
    loadFont(regularUrl), // Arimo: free font with the same widths as Arial
    loadFont(boldUrl),
  ])
  const bytes = await drawCertificate(data, { regular, bold })
  saveFile(bytes as Uint8Array<ArrayBuffer>, 'application/pdf', `Zertifikat-${data.number}.pdf`)
}
