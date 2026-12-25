import {
  addClubDocument,
  deleteClubDocument,
  loadClub,
  replaceClubDocument,
  type ClubDocument,
  type Contact,
} from '../club'
import { InputError } from '../errors'
import { ActionButton, ActionForm, Field, Fold } from '../forms'
import { formatDay } from '../format'
import { Pending } from '../Pending'
import { supabase } from '../supabase'
import { useLoad } from '../useLoad'
import { DocumentFields } from './DocumentFields'

export function ClubAdminPage() {
  const { state, reload } = useLoad(loadClub, '')
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />
  const { settings, contacts, documents } = state.data

  return (
    <>
      <h2>Verein bearbeiten</h2>
      <p>Das sehen alle Mitglieder unter „Verein“. Was leer ist, wird nicht angezeigt.</p>

      <h3>Erreichbarkeit</h3>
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

      <h3>Ansprechpartner</h3>
      {contacts.map((contact) => (
        <Fold key={contact.id} title={`${contact.name}, ${contact.task}`}>
          <ContactForm contact={contact} onSaved={reload} />
          <ActionButton
            confirm={`${contact.name} als Ansprechpartner löschen?`}
            onClick={async () => {
              await supabase.from('club_contacts').delete().eq('id', contact.id).throwOnError()
              reload()
            }}
          >
            Löschen
          </ActionButton>
        </Fold>
      ))}
      <Fold title="Ansprechpartner hinzufügen">
        <ContactForm onSaved={reload} />
      </Fold>

      <h3>Dokumente</h3>
      {documents.map((document) => (
        <DocumentEditor key={document.id} document={document} onSaved={reload} />
      ))}
      <Fold title="Dokument hinzufügen">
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
    </>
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
        const table = supabase.from('club_contacts')
        await (contact ? table.update(entry).eq('id', contact.id) : table.insert(entry)).throwOnError()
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
        confirm={`„${document.title}“ löschen?`}
        onClick={async () => {
          await deleteClubDocument(document)
          onSaved()
        }}
      >
        Löschen
      </ActionButton>
    </Fold>
  )
}
