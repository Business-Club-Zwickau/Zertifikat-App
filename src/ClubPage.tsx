import { CLUB_NAME } from '../supabase/functions/_shared/club'
import { loadClub } from './club'
import { Pending } from './Pending'
import { DocumentList } from './Recap'
import { useLoad } from './useLoad'

export function ClubPage({ canEdit }: { canEdit: boolean }) {
  const { state, reload } = useLoad(loadClub, '')
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />
  const { settings, contacts, documents } = state.data
  const empty = !settings.whatsapp_url && !settings.contact_email && contacts.length === 0 && documents.length === 0

  return (
    <>
      <h2>{CLUB_NAME}</h2>
      {empty && <p>Hier findest du bald Ansprechpartner, den WhatsApp-Link und Dokumente.</p>}
      {settings.contact_email && (
        <p>
          Du erreichst uns unter <a href={`mailto:${settings.contact_email}`}>{settings.contact_email}</a>.
        </p>
      )}
      {settings.whatsapp_url && (
        <a className="button" href={settings.whatsapp_url} target="_blank" rel="noreferrer">
          WhatsApp-Gruppe öffnen
        </a>
      )}
      {contacts.length > 0 && (
        <>
          <h3>Ansprechpartner</h3>
          <ul className="entries">
            {contacts.map((contact) => (
              <li key={contact.id}>
                <div>
                  {contact.name}
                  <span className="hint">{contact.task}</span>
                  {contact.email && <a href={`mailto:${contact.email}`}>{contact.email}</a>}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      {documents.length > 0 && (
        <>
          <h3>Dokumente</h3>
          <DocumentList documents={documents} />
        </>
      )}
      {canEdit && (
        <p>
          <a href="#vereinsdaten">Bearbeiten</a>
        </p>
      )}
    </>
  )
}
