import { downloadDocument } from './content'
import { ActionButton } from './forms'
import { List, Row } from './ui'

/** Documents with a button for downloading. */
export function DocumentList({ documents }: { documents: { id: string; title: string; path: string }[] }) {
  return (
    <List>
      {documents.map((document) => (
        <Row
          key={document.id}
          title={document.title}
          detail="PDF"
          after={
            <ActionButton small onClick={() => downloadDocument(document)}>
              Herunterladen
            </ActionButton>
          }
        />
      ))}
    </List>
  )
}
