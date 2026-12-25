import { MAX_IMAGES, addDocument, addImage, deleteEventFile, type EventFile } from '../content'
import type { EventDetails } from '../events'
import { ActionButton, ActionForm, TextField } from '../forms'
import { Images } from '../Recap'
import { UploadButton } from '../UploadButton'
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
        <Images
          key={images.map((image) => image.path).join()}
          files={images}
          label={event.title}
          onDelete={remove}
        />
      )}
      {images.length < MAX_IMAGES && (
        <UploadButton
          label="Bild hinzufügen"
          accept="image/*"
          onFile={async (file) => {
            await addImage(event.id, file)
            reload()
          }}
        />
      )}
      <p className="hint">Die App verkleinert Bilder und entfernt den Aufnahmeort.</p>

      <h3>Dokumente</h3>
      <ul className="entries">
        {documents.map((document) => (
          <li key={document.id}>
            <div>{document.title}</div>
            <div>
              <ActionButton small confirm={`„${document.title}“ löschen?`} onClick={() => remove(document)}>
                Löschen
              </ActionButton>
            </div>
          </li>
        ))}
      </ul>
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
