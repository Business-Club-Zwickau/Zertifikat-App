import {
  addClubDocument,
  deleteClubDocument,
  deleteContact,
  deletePortrait,
  loadClub,
  replaceClubDocument,
  replacePortrait,
  saveConsent,
  withdrawConsent,
  type ClubDocument,
  type Contact,
} from '../club/club'
import { Portrait } from '../club/ClubPage'
import { formatPhone, normalizePhone } from '../club/phone'
import { InputError } from '../shared/errors'
import { formatDay, today } from '../shared/format'
import { ActionButton, ActionForm, Field } from '../shared/forms'
import { ImageButton } from '../shared/ImageButton'
import { Pending } from '../shared/Pending'
import { supabase } from '../shared/supabase'
import { Fold, Page, Panel } from '../shared/ui'
import { useLoad } from '../shared/useLoad'
import { BACK_TO_MENU } from './data'
import { DocumentFields } from './DocumentFields'

export function ClubAdminPage() {
  const { state, reload } = useLoad(loadClub, '')
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />
  const { settings, contacts, documents } = state.data

  return (
    <Page
      title="Verein bearbeiten"
      lead="Das sehen alle Mitglieder unter „Verein“. Was leer ist, wird nicht angezeigt."
      back={BACK_TO_MENU}
    >
      <h2>Erreichbarkeit</h2>
      <Panel>
        <ActionForm
          submitLabel="Speichern"
          success="Gespeichert."
          onSubmit={async (value) => {
            const whatsapp_url = value('whatsapp')
            if (whatsapp_url && !whatsapp_url.startsWith('https://')) {
              throw new InputError('Der WhatsApp-Link muss mit https:// beginnen. Kopiere ihn aus der Gruppe.')
            }
            await supabase
              .from('club_settings')
              .update({ contact_email: value('email'), whatsapp_url })
              .eq('only_row', true)
              .throwOnError()
            reload()
          }}
        >
          <Field
            label="E-Mail-Adresse des Vereins"
            name="email"
            type="email"
            required={false}
            defaultValue={settings.contact_email}
            autoComplete="off"
          />
          <Field
            label="WhatsApp-Link"
            name="whatsapp"
            type="url"
            required={false}
            defaultValue={settings.whatsapp_url}
            autoComplete="off"
          />
        </ActionForm>
      </Panel>

      <h2>Ansprechpartner</h2>
      {contacts.map((contact) => (
        <Fold key={contact.id} title={`${contact.name}, ${contact.task}`}>
          <ContactForm contact={contact} onSaved={reload} />
          <ConsentEditor contact={contact} onSaved={reload} />
          <ActionButton
            confirm={`${contact.name} als Ansprechpartner löschen, mit Telefonnummer und Bild?`}
            onClick={async () => {
              await deleteContact(contact)
              reload()
            }}
          >
            Ansprechpartner löschen
          </ActionButton>
        </Fold>
      ))}
      <Fold title="Ansprechpartner hinzufügen" add>
        <ContactForm onSaved={reload} />
      </Fold>

      <h2>Dokumente</h2>
      {documents.map((document) => (
        <DocumentEditor key={document.id} document={document} onSaved={reload} />
      ))}
      <Fold title="Dokument hinzufügen" add>
        <ActionForm
          submitLabel="Hochladen"
          success="Hochgeladen."
          resetAfter
          onSubmit={async (value, _raw, file) => {
            await addClubDocument(value('title'), file('file'))
            reload()
          }}
        >
          <DocumentFields />
        </ActionForm>
      </Fold>
    </Page>
  )
}

function ContactForm({ contact, onSaved }: { contact?: Contact; onSaved: () => void }) {
  return (
    <ActionForm
      submitLabel={contact ? 'Speichern' : 'Hinzufügen'}
      success={contact ? 'Gespeichert.' : 'Hinzugefügt.'}
      resetAfter={!contact}
      onSubmit={async (value) => {
        const entry = { name: value('name'), task: value('task'), email: value('email') }
        if (contact) await supabase.from('club_contacts').update(entry).eq('id', contact.id).throwOnError()
        else await supabase.from('club_contacts').insert(entry).throwOnError()
        onSaved()
      }}
    >
      <Field label="Name" name="name" defaultValue={contact?.name} autoComplete="off" />
      <Field label="Aufgabe" name="task" defaultValue={contact?.task} autoComplete="off" />
      <Field
        label="E-Mail"
        name="email"
        type="email"
        required={false}
        defaultValue={contact?.email}
        autoComplete="off"
        hint="Nur Vereinsadressen, keine privaten."
      />
      {!contact && <p className="hint">Telefonnummer und Porträtbild ergänzt du danach.</p>}
    </ActionForm>
  )
}

/** Phone number and portrait: voluntary, only with a date of consent. */
function ConsentEditor({ contact, onSaved }: { contact: Contact; onSaved: () => void }) {
  const hasDetails = contact.consent_on !== null || contact.phone !== '' || contact.photo_path !== null
  return (
    <>
      <h3>Telefonnummer und Porträtbild</h3>
      {hasDetails && !contact.consent_on && (
        <p role="alert">
          Hier fehlt das Datum der Einwilligung. Mitglieder sehen Telefonnummer und Bild erst, wenn du es einträgst. Hat{' '}
          {contact.name} nicht zugestimmt, tippe auf „Einwilligung widerrufen“.
        </p>
      )}
      {/* The key empties the fields after a withdrawal, so that saving cannot bring the number back. */}
      <ActionForm
        key={String(hasDetails)}
        submitLabel="Speichern"
        success="Gespeichert."
        onSubmit={async (value) => {
          const phone = value('phone') && normalizePhone(value('phone'))
          if (phone === undefined) {
            throw new InputError(
              'Das ist keine vollständige Telefonnummer. Schreib sie zum Beispiel so: 0151 23456789.',
            )
          }
          await saveConsent(contact, value('consent'), phone)
          onSaved()
        }}
      >
        <Field
          label="Einwilligung erteilt am"
          name="consent"
          type="date"
          max={today()}
          defaultValue={contact.consent_on ?? ''}
          hint="Freiwillig. Lass dir die Einwilligung schriftlich geben, eine Mail reicht."
        />
        <Field
          label="Telefonnummer"
          name="phone"
          type="tel"
          required={false}
          defaultValue={formatPhone(contact.phone)}
          autoComplete="off"
          hint="Alle Mitglieder sehen die Nummer und können darüber auf WhatsApp schreiben."
        />
      </ActionForm>
      {contact.consent_on ? (
        <div className="contact">
          <Portrait contact={contact} />
          <div className="row-main">
            <ImageButton
              label={contact.photo_path ? 'Bild ersetzen' : 'Bild hinzufügen'}
              shape="portrait"
              onImage={async (image) => {
                await replacePortrait(contact, image)
                onSaved()
              }}
            />
            {contact.photo_path && (
              <ActionButton
                quiet
                confirm={`Bild von ${contact.name} löschen?`}
                onClick={async () => {
                  await deletePortrait(contact)
                  onSaved()
                }}
              >
                Bild löschen
              </ActionButton>
            )}
          </div>
        </div>
      ) : (
        <p className="hint">Ein Bild kannst du hinzufügen, sobald das Datum gespeichert ist.</p>
      )}
      {hasDetails && (
        <ActionButton
          quiet
          confirm={`Einwilligung von ${contact.name} widerrufen? Telefonnummer und Bild werden sofort gelöscht.`}
          onClick={async () => {
            await withdrawConsent(contact)
            onSaved()
          }}
        >
          Einwilligung widerrufen
        </ActionButton>
      )}
      <h3>Aufgabe beendet?</h3>
    </>
  )
}

function DocumentEditor({ document, onSaved }: { document: ClubDocument; onSaved: () => void }) {
  return (
    <Fold title={document.title}>
      <p>Diese Fassung ist vom {formatDay(document.updated_at)}.</p>
      <ActionForm
        submitLabel="Durch neue Fassung ersetzen"
        success="Ersetzt."
        onSubmit={async (value, _raw, file) => {
          await replaceClubDocument(document, value('title'), file('file'))
          onSaved()
        }}
      >
        <DocumentFields title={document.title} />
      </ActionForm>
      <ActionButton
        quiet
        confirm={`„${document.title}“ löschen?`}
        onClick={async () => {
          await deleteClubDocument(document)
          onSaved()
        }}
      >
        Dokument löschen
      </ActionButton>
    </Fold>
  )
}
