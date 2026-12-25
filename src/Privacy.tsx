import { CLUB_NAME } from '../supabase/functions/_shared/club'
import { Page, Panel } from './ui'

export function Privacy() {
  return (
    <Page title="Datenschutz" back={{ href: '#', label: 'Zurück zur App' }}>
      <p role="note">
        <strong>Platzhalter:</strong> Der Vorstand ersetzt diesen Text vor dem Start durch die geprüfte
        Datenschutzerklärung.
      </p>
      <Panel>
        <h3>Verantwortlich</h3>
        <p>{CLUB_NAME}, [Anschrift], [E-Mail-Adresse]</p>
        <h3>Welche Daten wir speichern</h3>
        <p>
          Deinen Namen, deine E-Mail-Adresse, dein Passwort (nur verschlüsselt, niemand kann es lesen), deine Punkte und
          Buchungen sowie deine Zertifikate mit dem unterschriebenen Scan und den Benachrichtigungen dazu.
        </p>
        <h3>Zusagen</h3>
        <p>
          Wenn du bei einem Event zusagst, speichern wir das. Alle Mitglieder sehen die Anzahl der Zusagen, deinen Namen
          sieht nur der Vorstand. [Zweck, Rechtsgrundlage und Dauer der Speicherung ergänzen]
        </p>
        <h3>Bilder von Events</h3>
        <p>
          Bei Events wird fotografiert. Bis zu drei Bilder je Event zeigen wir angemeldeten Mitgliedern. Den Aufnahmeort
          und andere Angaben im Foto entfernt die App vor dem Hochladen. [Rechtsgrundlage, Dauer der Speicherung und Weg
          für den Widerspruch ergänzen]
        </p>
        <h3>Dokumente</h3>
        <p>
          Dokumente zu Events und vom Verein sehen nur angemeldete Mitglieder. [Ergänzen, falls Dokumente persönliche
          Daten enthalten]
        </p>
        <h3>Ansprechpartner</h3>
        <p>
          Name, Aufgabe, Vereinsadresse und, falls vorhanden, ein Porträtbild der Ansprechpartner sehen alle Mitglieder.
          [Rechtsgrundlage ergänzen, für das Bild die Einwilligung]
        </p>
        <h3>Kamera und Gerät</h3>
        <p>
          Beim Scannen eines QR-Codes bleibt das Kamerabild auf deinem Gerät. Damit du angemeldet bleibst, merkt sich
          dein Gerät die Anmeldung, bis du dich abmeldest. Wir nutzen kein Tracking.
        </p>
        <h3>Wofür</h3>
        <p>[Zweck und Rechtsgrundlage ergänzen]</p>
        <h3>Wo die Daten liegen</h3>
        <p>[Dienstleister und Auftragsverarbeitung ergänzen: Supabase, Mailversand, GitHub Pages]</p>
        <h3>Deine Rechte</h3>
        <p>[Auskunft, Berichtigung, Löschung, Beschwerde und Ansprechperson ergänzen]</p>
      </Panel>
    </Page>
  )
}
