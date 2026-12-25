import type { EventDetails } from '../events/events'
import { Images } from '../events/Recap'
import { MAX_IMAGES, addDocument, addImage, deleteEventFile, type EventFile } from '../shared/content'
import { ActionButton, ActionForm, TextField } from '../shared/forms'
import { ImageButton } from '../shared/ImageButton'
import { List, Row } from '../shared/ui'
import { DocumentFields } from './DocumentFields'

type RecapEditorProps = {
  event: { id: string; title: string; details: EventDetails; files: EventFile[] }
  save: (changes: Partial<EventDetails>) => Promise<void>
  reload: () => void
}

export function RecapEditor({ event, save, reload }: RecapEditorProps) {
  const images = event.files.filter((file) => file.kind === 'image')
  const documents = event.files.filter((file) => file.kind === 'document')
  const remove = async (file: EventFile) => {
    await deleteEventFile(file)
    reload()
  }

  return (
    <>
      <p>Mitglieder sehen den Recap, sobald das Event vorbei ist. Was du leer lässt, wird nicht angezeigt.</p>
      <ActionForm
        submitLabel="Text speichern"
        success="Gespeichert."
        onSubmit={(value) => save({ recap: value('recap'), recap_links: value('links') })}
      >
        <TextField label="Kurzer Text" name="recap" defaultValue={event.details.recap} />
        <TextField
          label="Zusatztext mit Links"
          name="links"
          rows={3}
          defaultValue={event.details.recap_links}
          hint="Freiwillig. Adressen wie https://… werden automatisch zu Links."
        />
      </ActionForm>

      <h3>
        Bilder ({images.length} von {MAX_IMAGES})
      </h3>
      {images.length > 0 && (
        <Images key={images.map((image) => image.path).join()} files={images} label={event.title} onDelete={remove} />
      )}
      {images.length < MAX_IMAGES && (
        <ImageButton
          label="Bild hinzufügen"
          shape="event"
          onImage={async (image) => {
            await addImage(event.id, image)
            reload()
          }}
        />
      )}
      <p>Nur Bilder vom Event, keine Einzelporträts ohne Einwilligung.</p>
      <p className="hint">Du wählst den Ausschnitt. Die App verkleinert das Bild und entfernt den Aufnahmeort.</p>

      <h3>Dokumente</h3>
      <List>
        {documents.map((document) => (
          <Row
            key={document.id}
            title={document.title}
            after={
              <ActionButton quiet confirm={`„${document.title}“ löschen?`} onClick={() => remove(document)}>
                Löschen
              </ActionButton>
            }
          />
        ))}
      </List>
      <ActionForm
        submitLabel="Dokument hochladen"
        success="Hochgeladen."
        resetAfter
        onSubmit={async (value, _raw, file) => {
          await addDocument(event.id, value('title'), file('file'))
          reload()
        }}
      >
        <DocumentFields />
      </ActionForm>
    </>
  )
}
