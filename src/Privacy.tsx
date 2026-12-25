import { CLUB_ADDRESS, CLUB_EMAIL, CLUB_LEGAL_NAME } from '../supabase/functions/_shared/club'
import { Page, Panel } from './ui'

export function Privacy() {
  return (
    <Page title="Datenschutz" back={{ href: '#', label: 'Zurück zur App' }}>
      <p role="note">
        <strong>Entwurf:</strong> Der Vorstand prüft diesen Text vor dem Start.
      </p>
      <Panel>
        <h3>Wer verantwortlich ist</h3>
        <p>
          {CLUB_LEGAL_NAME}, vertreten durch den Vorstand, {CLUB_ADDRESS},{' '}
          <a href={`mailto:${CLUB_EMAIL}`}>{CLUB_EMAIL}</a>. An diese Adresse kannst du dich mit allen Fragen zum
          Datenschutz wenden.
        </p>

        <h3>Dein Konto und deine Punkte</h3>
        <p>
          Wir speichern deinen Namen, deine E-Mail-Adresse, deine Rolle in der App, deine Teilnahmen, deine Mitarbeit,
          deine Punkte und deine Zertifikate mit dem unterschriebenen Scan und den Hinweisen dazu. Dein Passwort ist nur
          verschlüsselt gespeichert, niemand kann es lesen. Diese Daten sehen nur du und der Vorstand.
        </p>
        <p>
          Wir brauchen sie, um die Mitgliedschaft zu verwalten und Zertifikate auszustellen (Art. 6 Abs. 1 Buchst. b
          DSGVO). Ohne Name und E-Mail-Adresse können wir dir keinen Zugang geben. Über ein Zertifikat entscheidet immer
          ein Mensch, nie die App allein.
        </p>

        <h3>Zusagen und Check-in</h3>
        <p>
          Sagst du bei einem Event zu, sehen alle Mitglieder die Anzahl der Zusagen. Deinen Namen sieht nur der
          Vorstand. So können wir Events planen (Art. 6 Abs. 1 Buchst. f DSGVO). Bis zum Beginn kannst du die Zusage
          zurücknehmen. Beim Check-in speichern wir, dass du da warst, damit du die Punkte bekommst. Das Kamerabild beim
          Scannen verlässt dein Gerät nicht.
        </p>

        <h3>Bilder von Events</h3>
        <p>
          Bei Events wird fotografiert. Bis zu drei Bilder je Event zeigen wir in der App, nur für angemeldete
          Mitglieder. So berichten wir über das Vereinsleben (Art. 6 Abs. 1 Buchst. f DSGVO). Den Aufnahmeort und andere
          versteckte Angaben im Foto entfernt die App vorher. Möchtest du nicht aufs Bild, sag uns vor Ort Bescheid.
          Bist du schon auf einem Bild, schreib uns, dann nehmen wir es heraus.
        </p>

        <h3>Ansprechpartner und Dokumente</h3>
        <p>
          Name, Aufgabe und Vereinsadresse der Ansprechpartner sehen alle Mitglieder (Art. 6 Abs. 1 Buchst. f DSGVO).
          Telefonnummer und Porträtbild zeigen wir nur mit Einwilligung (Art. 6 Abs. 1 Buchst. a DSGVO). Sie lässt sich
          jederzeit für die Zukunft widerrufen. Auch Dokumente sehen nur angemeldete Mitglieder.
        </p>

        <h3>Technische Daten</h3>
        <p>
          Beim Aufrufen der App und beim Anmelden werden deine IP-Adresse, der Zeitpunkt und Angaben zu deinem Browser
          verarbeitet. Das ist nötig, damit die App funktioniert und sicher bleibt (Art. 6 Abs. 1 Buchst. f DSGVO). Dein
          Gerät merkt sich deine Anmeldung, bis du dich abmeldest. Wir nutzen kein Tracking und keine Werbung.
        </p>

        <h3>Wer die Daten für uns verarbeitet</h3>
        <ul className="bullets">
          <li>
            <strong>Supabase</strong> (Supabase Pte. Ltd., Singapur) betreibt Datenbank, Anmeldung und Dateispeicher und
            verschickt die Mails zu Einladung und Passwort. Die Daten liegen in Irland. Soweit Supabase von außerhalb
            der EU darauf zugreift, gelten die Standardvertragsklauseln der EU.
          </li>
          <li>
            <strong>GitHub</strong> (GitHub, Inc., USA) liefert die App aus und speichert dabei zur Sicherheit deine
            IP-Adresse. GitHub nimmt am EU-US Data Privacy Framework teil. Punkte und andere Inhalte liegen dort nicht.
          </li>
        </ul>
        <p>
          Öffnest du die WhatsApp-Gruppe, gelten dort die Regeln von WhatsApp. Ob du beitrittst, entscheidest du selbst.
        </p>

        <h3>Wie lange wir speichern</h3>
        <p>
          Deine Daten bleiben gespeichert, solange du Mitglied bist. Spätestens zwei Semester nach deinem Austritt
          löschen wir dein Konto mit allen Punkten, Zusagen und Scans. Bilder von Events bleiben in der App, solange wir
          sie brauchen, um über das Vereinsleben zu berichten.
        </p>
        <p>
          Haben wir dir ein Zertifikat ausgestellt, bleiben danach nur dessen Nummer, dein Name und das Datum
          gespeichert. Das sieht nur der Vorstand. So können wir bestätigen, dass dein Zertifikat echt ist, zum Beispiel
          wenn ein Arbeitgeber nachfragt (Art. 6 Abs. 1 Buchst. f DSGVO). Eine feste Frist gibt es dafür nicht, weil du
          das Zertifikat auch Jahre später noch vorlegen kannst. Möchtest du das nicht, schreib uns, dann löschen wir
          den Eintrag. Die Echtheit können wir danach nicht mehr bestätigen.
        </p>

        <h3>Deine Rechte</h3>
        <p>
          Du kannst Auskunft über deine Daten verlangen, sie berichtigen, löschen oder einschränken lassen und sie in
          einem gängigen Format bekommen. Soweit wir uns auf Art. 6 Abs. 1 Buchst. f DSGVO stützen, kannst du aus
          Gründen, die sich aus deiner besonderen Situation ergeben, jederzeit widersprechen. Eine formlose Mail an uns
          genügt.
        </p>
        <p>
          Du kannst dich außerdem beschweren, zum Beispiel bei der Sächsischen Datenschutz- und Transparenzbeauftragten,
          Maternistraße 17, 01067 Dresden,{' '}
          <a href="https://www.datenschutz.sachsen.de" target="_blank" rel="noreferrer">
            www.datenschutz.sachsen.de
          </a>
          .
        </p>
        <p className="hint">Stand: Dezember 2026</p>
      </Panel>
    </Page>
  )
}
