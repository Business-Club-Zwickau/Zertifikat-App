import type { CertificateItem } from './certificateItems'

export type Certificate = {
  id: string
  member_id: string
  /** Like "2028-001". */
  number: string
  created_on: string
  attendance_used: number
  contribution_used: number
  /** What is printed on it. */
  items: CertificateItem[]
  scan_path: string | null
  cancelled_at: string | null
}

export const CERTIFICATE_COLUMNS =
  'id, member_id, number, created_on, attendance_used, contribution_used, items, scan_path, cancelled_at'

export type CertificateStatus = 'waiting' | 'issued' | 'cancelled'

export const STATUS_LABELS: Record<CertificateStatus, string> = {
  waiting: 'Wartet auf Unterschrift',
  issued: 'Ausgestellt',
  cancelled: 'Storniert',
}

export function statusOf(certificate: Certificate): CertificateStatus {
  if (certificate.cancelled_at) return 'cancelled'
  return certificate.scan_path ? 'issued' : 'waiting'
}
