import { Page, Panel } from '../shared/ui'

/*
 * Impressum: Der Inhalt kommt später. Dann den Satz im Panel ersetzen, zum Beispiel:
 *   <h3>Überschrift</h3>
 *   <p>Text</p>
 */
export function Imprint() {
  return (
    <Page title="Impressum" back={{ href: '#', label: 'Zurück zur App' }}>
      <Panel>
        <p>Das Impressum folgt.</p>
      </Panel>
    </Page>
  )
}
