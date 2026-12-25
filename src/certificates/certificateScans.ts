import { InputError } from '../shared/errors'
import { startDownload } from '../shared/files'
import { withoutDetails } from '../shared/images'
import { supabase } from '../shared/supabase'
import type { Certificate } from './certificates'

const EXTENSIONS: Record<string, string> = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' }
const MAX_BYTES = 10 * 1024 * 1024 // same limit as the storage bucket

export const SCAN_TYPES = Object.keys(EXTENSIONS).join(',')

const bucket = () => supabase.storage.from('certificates')

async function removeFiles(paths: string[]) {
  const { error } = await bucket().remove(paths)
  if (error) throw error
}

/** Uploads the signed scan. Only then the certificate counts as issued. */
export async function uploadScan(certificate: Certificate, file: File) {
  if (!EXTENSIONS[file.type]) throw new InputError('Bitte wähle eine PDF, ein JPG oder ein PNG.')
  if (file.size > MAX_BYTES)
    throw new InputError('Die Datei ist größer als 10 MB. Scanne sie mit geringerer Auflösung.')

  // Photos would otherwise bring along where and with which phone they were taken.
  const scan = file.type === 'application/pdf' ? file : await withoutDetails(file)
  const path = `${certificate.member_id}/${certificate.id}.${EXTENSIONS[scan.type]}`
  const { error } = await bucket().upload(path, scan, { upsert: true, contentType: scan.type })
  if (error) throw error
  await supabase.rpc('attach_certificate_scan', { p_certificate_id: certificate.id, p_path: path }).throwOnError()
  if (certificate.scan_path && certificate.scan_path !== path) await removeFiles([certificate.scan_path])
}

export async function downloadScan(certificate: Certificate) {
  if (!certificate.scan_path) return
  const extension = certificate.scan_path.split('.').pop()
  const name = `Zertifikat-${certificate.number}-unterschrieben.${extension}`
  // A link that is valid for one minute, because the storage is private.
  const { data, error } = await bucket().createSignedUrl(certificate.scan_path, 60, { download: name })
  if (error) throw error
  startDownload(data.signedUrl, name)
}

/** Deletes the scan first; the database refuses to cancel while it exists. */
export async function cancelCertificate(certificate: Certificate) {
  const base = `${certificate.member_id}/${certificate.id}`
  await removeFiles(Object.values(EXTENSIONS).map((extension) => `${base}.${extension}`))
  await supabase.rpc('cancel_certificate', { p_certificate_id: certificate.id }).throwOnError()
}

export async function deleteScansOfMember(memberId: string) {
  const { data, error } = await bucket().list(memberId, { limit: 1000 })
  if (error) throw error
  if (data.length > 0) await removeFiles(data.map((file) => `${memberId}/${file.name}`))
}
