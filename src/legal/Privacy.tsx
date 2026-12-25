import {
  APP_NAME,
  CLUB_ADDRESS,
  CLUB_EMAIL,
  CLUB_LEGAL_NAME,
  PRIVACY_DATE,
} from '../../supabase/functions/_shared/club'
import { Page, Panel } from '../shared/ui'

/** The periods named here are the ones in the table "retention_periods". Change both together. */
export function Privacy() {
  return (
    <Page title={`Datenschutzerklärung der ${APP_NAME}`} back={{ href: '#', label: 'Zurück zur App' }}>
      {!PRIVACY_DATE && (
        <p role="note">
          <strong>Entwurf:</strong> Der Vorstand prüft diesen Text vor dem Start.
        </p>
      )}
      <Panel>
        <h3>Wer verantwortlich ist</h3>
        <p>
          {CLUB_LEGAL_NAME}, vertreten durch den Vorstand, {CLUB_ADDRESS},{' '}
          <a href={`mailto:${CLUB_EMAIL}`}>{CLUB_EMAIL}</a>. An diese Adresse kannst du dich mit allen Fragen zum
          Datenschutz wenden. Einen Datenschutzbeauftragten müssen wir nicht benennen.
        </p>
        <section className="callout">
          <h3>Dein Recht auf Widerspruch</h3>
          <p>
            <strong>
              Du kannst jederzeit widersprechen, wenn wir deine Daten nach Art. 6 Abs. 1 Buchst. f DSGVO verarbeiten und
              du dafür Gründe hast, die sich aus deiner besonderen Situation ergeben. Das betrifft Zusagen, Bilder von
              Events, Angaben zu Ansprechpartnern, die Echtheitsprüfung von Zertifikaten und technische Daten. Eine
              formlose Mail an uns genügt. Bei Bildern von Events brauchst du keinen Grund.
            </strong>
          </p>
        </section>
        <h3>Dein Konto und deine Punkte</h3>
        <p>
          Wir speichern deinen Namen, deine E-Mail-Adresse, deine Rolle in der App, deine Teilnahmen, deine Mitarbeit,
          deine Punkte und deine Zertifikate mit dem unterschriebenen Scan. Name und E-Mail-Adresse übernehmen wir aus
          deiner Mitgliedschaft. Deine Mitarbeit trägt der Vorstand ein, nachdem dein Team oder der übrige Vorstand sie
          bestätigt hat. Beim Check-in speichern wir, dass du da warst.
        </p>
        <p>
          Wir brauchen die Daten für deinen Zugang und, wenn du am freiwilligen Punkteprogramm teilnimmst, für Punkte
          und Zertifikat (Art. 6 Abs. 1 Buchst. b DSGVO). Möchtest du keine Punkte sammeln, sag uns Bescheid. Ohne Name
          und E-Mail-Adresse können wir dir keinen Zugang geben. Über ein Zertifikat entscheidet immer ein Mensch, nie
          die App allein.
        </p>
        <p>
          In der App sehen diese Daten nur du und der Vorstand. Wer die App für uns technisch betreut, kann bei Bedarf
          darauf zugreifen. Dein Passwort speichern wir nicht im Klartext, auch wir können es nicht lesen. Das
          Kamerabild beim Scannen verlässt dein Gerät nicht.
        </p>
        <h3>Echtheit von Zertifikaten</h3>
        <p>
          Fragt jemand mit der Zertifikatsnummer bei uns nach, bestätigen wir nur, ob das Zertifikat echt ist. So
          schützen wir dich und uns vor Fälschungen (Art. 6 Abs. 1 Buchst. f DSGVO).
        </p>
        <h3>Zusagen</h3>
        <p>
          Sagst du bei einem Event zu, sehen alle Mitglieder die Anzahl der Zusagen. Deinen Namen sieht nur der
          Vorstand. So können wir Events planen (Art. 6 Abs. 1 Buchst. f DSGVO). Bis zum Beginn kannst du die Zusage
          zurücknehmen.
        </p>
        <h3>Bilder von Events</h3>
        <p>
          Bei Events wird fotografiert. Bis zu drei Bilder je Event zeigen wir in der App, nur für angemeldete
          Mitglieder. So berichten wir über das Vereinsleben (Art. 6 Abs. 1 Buchst. f DSGVO). Wir zeigen das Event,
          keine Einzelporträts. Dafür fragen wir dich vorher. Den Aufnahmeort und andere versteckte Angaben im Foto
          entfernt die App vorher.
        </p>
        <p>
          Möchtest du nicht aufs Bild, sag uns vor Ort Bescheid. Bist du schon auf einem Bild, schreib uns, dann nehmen
          wir es heraus. Diese Erklärung gilt nur für die App. Über Bilder auf Instagram, LinkedIn und unserer Website
          informieren wir dich gesondert.
        </p>
        <h3>Ansprechpartner und Dokumente</h3>
        <p>
          Name, Aufgabe und Vereinsadresse der Ansprechpartner sehen alle Mitglieder, damit du weißt, an wen du dich
          wenden kannst (Art. 6 Abs. 1 Buchst. f DSGVO). Telefonnummer und Porträtbild zeigen wir nur mit Einwilligung
          (Art. 6 Abs. 1 Buchst. a DSGVO). Sie lässt sich jederzeit für die Zukunft widerrufen. Dokumente sehen nur
          angemeldete Mitglieder.
        </p>
        <h3>Technische Daten</h3>
        <p>
          Beim Aufrufen der App und beim Anmelden werden deine IP-Adresse, der Zeitpunkt und Angaben zu deinem Browser
          verarbeitet. Das ist nötig, damit die App funktioniert und sicher bleibt (Art. 6 Abs. 1 Buchst. f DSGVO).
        </p>
        <p>
          Deine Anmeldung wird im Speicher deines Browsers abgelegt. Das ist für den Zugang nötig (§ 25 Abs. 2 Nr. 2
          TDDDG). Wählst du „Angemeldet bleiben“, gilt sie, bis du dich abmeldest. Sonst endet sie, wenn du die App
          schließt. Melde dich auf fremden Geräten bitte ab. Wir nutzen kein Tracking und keine Werbung.
        </p>
        <h3>Wer Daten bekommt</h3>
        <p>
          <strong>Supabase</strong> (Supabase Pte. Ltd., Singapur) betreibt für uns Datenbank, Anmeldung und
          Dateispeicher. Diese Daten liegen in Irland. Supabase und seine Dienstleister können auch von außerhalb der EU
          darauf zugreifen, zum Beispiel aus Singapur oder den USA. Dafür gelten die Standardvertragsklauseln der EU. Du
          findest sie unter{' '}
          <a href="https://supabase.com/legal/dpa" target="_blank" rel="noreferrer">
            supabase.com/legal/dpa
          </a>{' '}
          oder bekommst eine Kopie von uns.
        </p>
        <p>
          <strong>Brevo</strong> (Brevo SAS, Paris, Frankreich) verschickt für uns die Mails zu Einladung und Passwort
          und erhält dafür deine E-Mail-Adresse.
        </p>
        <p>
          <strong>Microsoft</strong> (Microsoft Ireland Operations Ltd., Irland) betreibt unser E-Mail-Postfach.
          Schreibst du uns, liegt deine Mail dort. Soweit Microsoft Daten außerhalb der EU verarbeitet, gelten das EU-US
          Data Privacy Framework oder die Standardvertragsklauseln der EU.
        </p>
        <p>
          <strong>GitHub</strong> (GitHub, Inc., USA) liefert die App aus. Dabei speichert GitHub deine IP-Adresse in
          eigener Verantwortung zur Sicherheit. Wir nutzen GitHub, um die App zuverlässig bereitzustellen (Art. 6 Abs. 1
          Buchst. f DSGVO). GitHub ist nach eigenen Angaben nach dem EU-US Data Privacy Framework zertifiziert. Punkte,
          Bilder und andere Inhalte liegen dort nicht. Mehr dazu steht in der Datenschutzerklärung von GitHub:{' '}
          <a
            href="https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement"
            target="_blank"
            rel="noreferrer"
          >
            docs.github.com/site-policy/privacy-policies/github-general-privacy-statement
          </a>
        </p>
        <h3>WhatsApp-Gruppe</h3>
        <p>
          Die WhatsApp-Gruppe ist freiwillig. Trittst du bei, sehen die anderen in der Gruppe deine Nummer und deinen
          Profilnamen. WhatsApp verarbeitet deine Daten nach eigenen Regeln.
        </p>
        <h3>Wie lange wir speichern</h3>
        <ul className="bullets">
          <li>
            <strong>Konto, Teilnahmen, Mitarbeit, Punkte und Scans:</strong> bis spätestens zwölf Monate nach deinem
            Austritt. So kannst du ein verdientes Zertifikat noch bekommen.
          </li>
          <li>
            <strong>Zusagen:</strong> bis vier Wochen nach dem Event.
          </li>
          <li>
            <strong>Bilder von Events:</strong> bis spätestens drei Jahre nach dem Event, auf deinen Wunsch kürzer.
          </li>
          <li>
            <strong>Zertifikatsnummer, Name und Ausstellungsdatum:</strong> fünf Jahre ab Ausstellung, damit wir die
            Echtheit bestätigen können.
          </li>
          <li>
            <strong>Angaben zu Ansprechpartnern:</strong> bis die Aufgabe endet. Telefonnummer und Porträtbild auch
            früher, wenn die Einwilligung widerrufen wird.
          </li>
          <li>
            <strong>Technische Protokolle:</strong> Supabase kann sie nach einer Löschung noch bis zu 365 Tage
            aufbewahren. Wie lange GitHub speichert, steht in dessen Datenschutzerklärung.
          </li>
        </ul>
        <h3>Deine weiteren Rechte</h3>
        <p>
          Du kannst Auskunft über deine Daten verlangen, sie berichtigen, löschen oder einschränken lassen und sie in
          einem gängigen Format bekommen. Eine formlose Mail an uns genügt.
        </p>
        <p>
          Du kannst dich außerdem beschweren, zum Beispiel bei der Sächsischen Datenschutz- und Transparenzbeauftragten,
          Maternistraße 17, 01067 Dresden,{' '}
          <a href="https://www.datenschutz.sachsen.de" target="_blank" rel="noreferrer">
            www.datenschutz.sachsen.de
          </a>
          .
        </p>
        <p className="hint">Stand: {PRIVACY_DATE || 'Entwurf'}</p>
      </Panel>
    </Page>
  )
}
