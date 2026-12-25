import { CLUB_NAME } from '../supabase/functions/_shared/club'

export function Privacy() {
  return (
    <>
      <h2>Datenschutz</h2>
      <p role="note">
        <strong>Platzhalter:</strong> Der Vorstand ersetzt diesen Text vor dem Start durch die geprüfte
        Datenschutzerklärung.
      </p>
      <h3>Verantwortlich</h3>
      <p>{CLUB_NAME}, [Anschrift], [E-Mail-Adresse]</p>
      <h3>Welche Daten wir speichern</h3>
      <p>
        Deinen Namen, deine E-Mail-Adresse, deine Punkte und Buchungen sowie deine Zertifikate mit dem unterschriebenen
        Scan und den Benachrichtigungen dazu.
      </p>
      <h3>Wofür</h3>
      <p>[Zweck und Rechtsgrundlage ergänzen]</p>
      <h3>Wo die Daten liegen</h3>
      <p>[Dienstleister und Auftragsverarbeitung ergänzen: Supabase, Mailversand, GitHub Pages]</p>
      <h3>Deine Rechte</h3>
      <p>[Auskunft, Berichtigung, Löschung, Beschwerde und Ansprechperson ergänzen]</p>
      <p>
        <a href="#">Zurück zur App</a>
      </p>
    </>
  )
}
