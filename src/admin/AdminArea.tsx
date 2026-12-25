import { MemberView } from '../MemberView'
import { CheckInDisplay } from './CheckInDisplay'
import { ContributionsPage } from './ContributionsPage'
import { EventPage, EventsPage } from './EventsPage'
import { MemberPage } from './MemberPage'
import { MembersPage } from './MembersPage'
import { SpecialBookingsPage } from './SpecialBookingsPage'

const PAGES = [
  ['', 'Mein Stand'],
  ['mitglieder', 'Mitglieder'],
  ['veranstaltungen', 'Veranstaltungen'],
  ['mitarbeit', 'Mitarbeit'],
  ['sonderbuchungen', 'Sonderbuchungen'],
]

export function AdminArea({ ownId, hash }: { ownId: string; hash: string }) {
  // Addresses look like "#mitglieder", "#mitglieder/<id>" or "#veranstaltungen/<id>/qr".
  const [page, id, view] = hash.split('/')

  function content() {
    switch (page) {
      case 'mitglieder':
        return id ? <MemberPage key={id} memberId={id} ownId={ownId} /> : <MembersPage />
      case 'veranstaltungen':
        if (id && view === 'qr') return <CheckInDisplay key={id} eventId={id} />
        return id ? <EventPage key={id} eventId={id} /> : <EventsPage />
      case 'mitarbeit':
        return <ContributionsPage semesterId={id} />
      case 'sonderbuchungen':
        return <SpecialBookingsPage />
      default:
        return <MemberView memberId={ownId} own />
    }
  }

  return (
    <>
      <nav aria-label="Verwaltung">
        {PAGES.map(([target, label]) => (
          <a key={target} href={`#${target}`} aria-current={page === target ? 'page' : undefined}>
            {label}
          </a>
        ))}
      </nav>
      {content()}
    </>
  )
}
