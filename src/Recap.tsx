import { useState } from 'react'
import { downloadDocument, loadImageUrls, type EventFile } from './content'
import type { ClubEvent } from './events'
import { ActionButton } from './forms'
import { splitLinks } from './links'
import { Pending } from './Pending'
import { supabase } from './supabase'
import { useLoad } from './useLoad'

/** Text as typed in, with addresses that can be tapped. */
export function LinkedText({ children }: { children: string }) {
  return (
    <p className="text">
      {splitLinks(children).map(({ text, href }, index) =>
        href ? (
          <a key={index} href={href} target="_blank" rel="noreferrer">
            {text}
          </a>
        ) : (
          text
        ),
      )}
    </p>
  )
}

const loadUrls = (paths: string) => loadImageUrls(paths.split(' '))

type ImagesProps = { files: EventFile[]; label: string; onDelete?: (file: EventFile) => Promise<void> }

/** Small images, a tap shows one of them large. Use the paths as "key". */
export function Images({ files, label, onDelete }: ImagesProps) {
  const { state, reload } = useLoad(loadUrls, files.map((file) => file.path).join(' '))
  const [large, setLarge] = useState<number>()
  if (state.status !== 'ready') return <Pending failed={state.status === 'failed'} retry={reload} />
  const describe = (index: number) => `${label}, Bild ${index + 1}`
  return (
    <div className="gallery">
      {files.map((file, index) => (
        <figure key={file.id}>
          <button type="button" className="thumbnail" aria-label={`${describe(index)} vergrößern`} onClick={() => setLarge(index)}>
            <img src={state.data[index]} alt={describe(index)} />
          </button>
          {onDelete && (
            <ActionButton small onClick={() => onDelete(file)}>
              Löschen
            </ActionButton>
          )}
        </figure>
      ))}
      {large !== undefined && (
        <dialog
          className="large-image"
          ref={(dialog) => {
            if (dialog && !dialog.open) dialog.showModal()
          }}
          onClose={() => setLarge(undefined)}
          onClick={() => setLarge(undefined)}
        >
          <img src={state.data[large]} alt={describe(large)} />
          <button type="button" className="secondary">
            Schließen
          </button>
        </dialog>
      )}
    </div>
  )
}

async function loadContact() {
  const { data } = await supabase
    .from('club_settings')
    .select('contact_email')
    .single<{ contact_email: string }>()
    .throwOnError()
  return data.contact_email
}

function Objection() {
  const { state } = useLoad(loadContact, '')
  const address = state.status === 'ready' && state.data
  return (
    <p className="hint">
      Du bist auf einem Bild und möchtest das nicht?{' '}
      {address ? (
        <>
          Schreib uns an <a href={`mailto:${address}`}>{address}</a>, dann nehmen wir es heraus.
        </>
      ) : (
        'Sag dem Vorstand Bescheid, dann nehmen wir es heraus.'
      )}
    </p>
  )
}

export function DocumentList({ documents }: { documents: { id: string; title: string; path: string }[] }) {
  return (
    <ul className="entries">
      {documents.map((document) => (
        <li key={document.id}>
          <div>{document.title}</div>
          <div>
            <ActionButton small onClick={() => downloadDocument(document)}>
              Herunterladen
            </ActionButton>
          </div>
        </li>
      ))}
    </ul>
  )
}

export function Recap({ event }: { event: ClubEvent }) {
  const { recap, recap_links } = event.details
  const images = event.files.filter((file) => file.kind === 'image')
  const documents = event.files.filter((file) => file.kind === 'document')
  return (
    <>
      {recap && <LinkedText>{recap}</LinkedText>}
      {images.length > 0 && (
        <>
          <Images key={images.map((image) => image.path).join()} files={images} label={event.title} />
          <Objection />
        </>
      )}
      {recap_links && <LinkedText>{recap_links}</LinkedText>}
      {documents.length > 0 && (
        <>
          <h3>Dokumente</h3>
          <DocumentList documents={documents} />
        </>
      )}
    </>
  )
}
