import type { CSSProperties } from 'react'
import { DocumentList } from '../shared/DocumentList'
import { Pending } from '../shared/Pending'
import { Page, Panel } from '../shared/ui'
import { useLoad } from '../shared/useLoad'
import { loadClub, type Contact } from './club'
import { formatPhone, whatsAppLink } from './phone'

const initials = (name: string) => {
  const parts = name.trim().split(/\s+/)
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase()
}

/** Round picture, or the initials as long as there is none. */
export const Portrait = ({ contact }: { contact: Pick<Contact, 'name' | 'photo'> }) =>
  contact.photo ? (
    <img className="portrait framed" src={contact.photo} alt={`Porträt von ${contact.name}`} />
  ) : (
    <span className="portrait framed" aria-hidden="true">
      {initials(contact.name)}
    </span>
  )

/** The font shrinks with the number of characters, so that the address stays on one line. */
const MailLink = ({ address }: { address: string }) => (
  <a className="mail" href={`mailto:${address}`} style={{ '--chars': address.length } as CSSProperties}>
    <span>{address}</span>
  </a>
)

const PhoneLinks = ({ phone }: { phone: string }) => {
  const chat = whatsAppLink(phone)
  return (
    <div className="phone">
      <a href={`tel:${phone}`}>{formatPhone(phone)}</a>
      {chat && (
        <a href={chat} target="_blank" rel="noreferrer">
          WhatsApp
        </a>
      )}
    </div>
  )
}

export function ClubPage({ canEdit }: { canEdit: boolean }) {
  const { state, reload } = useLoad(loadClub, '')
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />
  const { settings, contacts, documents } = state.data
  const reachable = settings.contact_email || settings.whatsapp_url
  const empty = !reachable && contacts.length === 0 && documents.length === 0

  return (
    <Page title="Verein">
      {empty && <Panel>Hier findest du bald alles rund um den Verein.</Panel>}
      {contacts.length > 0 && (
        <>
          <h2>Ansprechpartner</h2>
          <ul className="contacts">
            {contacts.map((contact) => (
              <li key={contact.id} className="panel">
                <div className="contact">
                  <Portrait contact={contact} />
                  <div className="row-main">
                    <span className="row-title">{contact.name}</span>
                    <span className="row-detail">{contact.task}</span>
                  </div>
                </div>
                {(contact.phone || contact.email) && (
                  <div className="reach">
                    {contact.phone && <PhoneLinks phone={contact.phone} />}
                    {contact.email && <MailLink address={contact.email} />}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {reachable && (
        <>
          <h2>Kontakt zum Verein</h2>
          <Panel>
            {settings.contact_email && (
              <>
                <span className="row-detail">Allgemeine Fragen an</span>
                <MailLink address={settings.contact_email} />
              </>
            )}
            {settings.whatsapp_url && (
              <a className="button" href={settings.whatsapp_url} target="_blank" rel="noreferrer">
                WhatsApp-Gruppe öffnen
              </a>
            )}
          </Panel>
        </>
      )}
      {documents.length > 0 && (
        <>
          <h2>Dokumente</h2>
          <DocumentList documents={documents} />
        </>
      )}
      {canEdit && (
        <a className="button secondary" href="#vereinsdaten">
          Bereich bearbeiten
        </a>
      )}
    </Page>
  )
}
