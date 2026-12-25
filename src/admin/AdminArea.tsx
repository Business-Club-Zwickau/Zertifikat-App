import type { Role } from '../account/roles'
import { AdminMenu } from './AdminMenu'
import { CertificatesPage } from './CertificatesPage'
import { CheckInDisplay } from './CheckInDisplay'
import { CleanupPage } from './CleanupPage'
import { ClubAdminPage } from './ClubAdminPage'
import { ContributionsPage } from './ContributionsPage'
import { EventAdminPage } from './EventAdminPage'
import { EventsAdminPage } from './EventsAdminPage'
import { ExportPage } from './ExportPage'
import { MemberPage } from './MemberPage'
import { MembersPage } from './MembersPage'
import { SpecialBookingsPage } from './SpecialBookingsPage'
import { StandPage } from './StandPage'

const EVENTS = 'veranstaltungen'
const ADMIN_PAGES = [
  'verwalten',
  EVENTS,
  'aufsteller',
  'mitglieder',
  'mitarbeit',
  'sonderbuchungen',
  'zertifikate',
  'vereinsdaten',
  'export',
  'loeschfristen',
]

/** Editors only see the events; the database enforces the same. The first page is the entry. */
export const managedPages = (role: Role) => (role === 'admin' ? ADMIN_PAGES : role === 'editor' ? [EVENTS] : [])

type AdminAreaProps = { ownId: string; role: Role; hash: string }

export function AdminArea({ ownId, role, hash }: AdminAreaProps) {
  // Addresses look like "#mitglieder", "#mitglieder/<id>" or "#veranstaltungen/<id>/qr".
  const [page, id, view] = hash.split('/')
  const isAdmin = role === 'admin'
  if (!isAdmin || page === EVENTS) {
    if (id && view === 'qr' && isAdmin) return <CheckInDisplay key={id} eventId={id} />
    return id ? <EventAdminPage key={id} eventId={id} isAdmin={isAdmin} /> : <EventsAdminPage isAdmin={isAdmin} />
  }
  switch (page) {
    case 'aufsteller':
      return <StandPage />
    case 'mitglieder':
      return id ? <MemberPage key={id} memberId={id} ownId={ownId} /> : <MembersPage />
    case 'mitarbeit':
      return <ContributionsPage semesterId={id} />
    case 'sonderbuchungen':
      return <SpecialBookingsPage />
    case 'zertifikate':
      return <CertificatesPage ownId={ownId} />
    case 'vereinsdaten':
      return <ClubAdminPage />
    case 'export':
      return <ExportPage />
    case 'loeschfristen':
      return <CleanupPage />
    default:
      return <AdminMenu />
  }
}
