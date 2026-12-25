import type { CSSProperties } from 'react'
import { loadClub, type Contact } from './club'
import { Pending } from './Pending'
import { DocumentList } from './Recap'
import { Page, Panel } from './ui'
import { useLoad } from './useLoad'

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
                {contact.email && <MailLink address={contact.email} />}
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
              <p>
                Allgemeine Fragen an <a href={`mailto:${settings.contact_email}`}>{settings.contact_email}</a>
              </p>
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
