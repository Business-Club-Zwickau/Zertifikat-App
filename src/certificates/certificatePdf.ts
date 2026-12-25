import regularUrl from '@expo-google-fonts/arimo/400Regular/Arimo_400Regular.ttf?url'
import boldUrl from '@expo-google-fonts/arimo/700Bold/Arimo_700Bold.ttf?url'
import { saveFile } from '../shared/files'
import backgroundUrl from './certificateBackground.pdf?url'
import type { CertificateData } from './certificateTemplate'

async function load(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Datei nicht geladen: ${response.status}`)
  return response.arrayBuffer()
}

/** Creates the printable certificate. The PDF library is only loaded here. */
export async function downloadCertificatePdf(data: CertificateData) {
  const [{ drawCertificate }, regular, bold, background] = await Promise.all([
    import('./certificateTemplate'),
    load(regularUrl), // Arimo: free font with the same widths as Arial
    load(boldUrl),
    load(backgroundUrl),
  ])
  const bytes = await drawCertificate(data, { regular, bold, background })
  saveFile(bytes as Uint8Array<ArrayBuffer>, 'application/pdf', `Zertifikat-${data.number}.pdf`)
}
