import { useLoad } from '../useLoad'
import type { Role } from '../roles'
import { CertificatesPage, countOpen, loadCertificates } from './CertificatesPage'
import { CheckInDisplay } from './CheckInDisplay'
import { ClubAdminPage } from './ClubAdminPage'
import { ContributionsPage } from './ContributionsPage'
import { EventAdminPage, EventsAdminPage } from './EventsAdminPage'
import { ExportPage } from './ExportPage'
import { MemberPage } from './MemberPage'
import { MembersPage } from './MembersPage'
import { SpecialBookingsPage } from './SpecialBookingsPage'

const PAGES: [target: string, label: string][] = [
  ['veranstaltungen', 'Events'],
  ['mitglieder', 'Mitglieder'],
  ['mitarbeit', 'Mitarbeit'],
  ['sonderbuchungen', 'Sonderbuchungen'],
  ['zertifikate', 'Zertifikate'],
  ['vereinsdaten', 'Verein'],
  ['export', 'Export'],
]

/** Editors only see the first page; the database enforces the same. */
export const managedPages = (role: Role) =>
  role === 'admin' ? PAGES : role === 'editor' ? PAGES.slice(0, 1) : []

type AdminAreaProps = { ownId: string; role: Role; hash: string }

export function AdminArea({ ownId, role, hash }: AdminAreaProps) {
  // Addresses look like "#mitglieder", "#mitglieder/<id>" or "#veranstaltungen/<id>/qr".
  const [page, id, view] = hash.split('/')
  if (role !== 'admin') {
    return id ? <EventAdminPage key={id} eventId={id} isAdmin={false} /> : <EventsAdminPage isAdmin={false} />
  }

  function content(certificatesChanged: () => void) {
    switch (page) {
      case 'mitglieder':
        return id ? <MemberPage key={id} memberId={id} ownId={ownId} /> : <MembersPage />
      case 'mitarbeit':
        return <ContributionsPage semesterId={id} />
      case 'sonderbuchungen':
        return <SpecialBookingsPage />
      case 'zertifikate':
        return <CertificatesPage ownId={ownId} onChange={certificatesChanged} />
      case 'vereinsdaten':
        return <ClubAdminPage />
      case 'export':
        return <ExportPage />
      default:
        if (id && view === 'qr') return <CheckInDisplay key={id} eventId={id} />
        return id ? <EventAdminPage key={id} eventId={id} isAdmin /> : <EventsAdminPage isAdmin />
    }
  }
  return <AdminPages page={page}>{content}</AdminPages>
}

type AdminPagesProps = { page: string; children: (certificatesChanged: () => void) => React.ReactNode }

function AdminPages({ page, children }: AdminPagesProps) {
  // Loaded again on every page change, so the number in the menu stays right.
  const { state, reload } = useLoad(loadCertificates, page)
  const open = state.status === 'ready' ? countOpen(state.data) : 0

  return (
    <>
      <nav className="pages" aria-label="Verwaltung">
        {PAGES.map(([target, label]) => (
          <a key={target} href={`#${target}`} aria-current={page === target ? 'page' : undefined}>
            {label}
            {target === 'zertifikate' && open > 0 && ` (${open})`}
          </a>
        ))}
      </nav>
      {children(reload)}
    </>
  )
}
