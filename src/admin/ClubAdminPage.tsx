import { Portrait } from '../ClubPage'
import {
  addClubDocument,
  addContact,
  deleteClubDocument,
  deleteContact,
  deletePortrait,
  loadClub,
  replaceClubDocument,
  replacePortrait,
  type ClubDocument,
  type Contact,
} from '../club'
import { InputError } from '../errors'
import { ActionButton, ActionForm, Field } from '../forms'
import { formatDay } from '../format'
import { Pending } from '../Pending'
import { supabase } from '../supabase'
import { Fold, Page, Panel } from '../ui'
import { UploadButton } from '../UploadButton'
import { useLoad } from '../useLoad'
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
            hint="Steht auch unter Bildern, falls jemand widersprechen möchte."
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
          <PortraitEditor contact={contact} onSaved={reload} />
          <ContactForm contact={contact} onSaved={reload} />
          <ActionButton
            quiet
            confirm={`${contact.name} als Ansprechpartner löschen?`}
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

const PORTRAIT_HINT = 'Nur mit Einverständnis der Person. Die App schneidet das Bild quadratisch zu.'

function PortraitEditor({ contact, onSaved }: { contact: Contact; onSaved: () => void }) {
  return (
    <>
      <div className="contact">
        <Portrait contact={contact} />
        <div className="row-main">
          <UploadButton
            label={contact.photo_path ? 'Bild ersetzen' : 'Bild hinzufügen'}
            accept="image/*"
            onFile={async (file) => {
              await replacePortrait(contact, file)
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
      <p className="hint">{PORTRAIT_HINT}</p>
    </>
  )
}

function ContactForm({ contact, onSaved }: { contact?: Contact; onSaved: () => void }) {
  return (
    <ActionForm
      submitLabel={contact ? 'Speichern' : 'Hinzufügen'}
      success={contact ? 'Gespeichert.' : 'Hinzugefügt.'}
      resetAfter={!contact}
      onSubmit={async (value, _raw, file) => {
        const entry = { name: value('name'), task: value('task'), email: value('email') }
        if (contact) await supabase.from('club_contacts').update(entry).eq('id', contact.id).throwOnError()
        // Without a choice the browser hands over an empty file.
        else await addContact(entry, file('photo').size > 0 ? file('photo') : undefined)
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
      {!contact && (
        <Field
          label="Porträtbild (freiwillig)"
          name="photo"
          type="file"
          accept="image/*"
          required={false}
          hint={PORTRAIT_HINT}
        />
      )}
    </ActionForm>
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
