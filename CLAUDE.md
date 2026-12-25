# Bauplan: Mitglieder-App Business Club Zwickau

## Ziel
Die kleine Mitglieder-App des Business Club Zwickau. Kern ist die Veranstaltung: Info, Zusage, Check-in, Recap, Bilder und Dokumente hängen an einer Event-Seite. Dazu sammeln Mitglieder Punkte für das Zertifikat „Mitglied mit besonderem Engagement“ und sehen ihren Punktestand. Teilnahmen erfassen sie selbst per QR-Code, Mitarbeit und Sonderfälle trägt der Vorstand ein. Die App muss von einem Nachfolger nach kurzer Einweisung allein betrieben werden können.

## Arbeitsweise für Claude Code
- Lies diese Datei vollständig. Schlag zuerst einen Plan in Schritten vor und warte auf meine Freigabe.
- Baue in kleinen Schritten. Nach jedem Schritt: Git-Commit mit deutscher Nachricht, kurze Zusammenfassung, was ich testen kann.
- Stufen: 1. Anmeldung · 2. Struktur und Events · 3. Recap · 4. Verein · 5. Abschluss (Rechte, Texte, Anleitungen). Punkte, Check-in und Zertifikat waren vorher fertig.
- Nach jeder Stufe: Tests, Commit, hochladen, `STAND.md` aktualisieren. Neue Ideen nur in `STAND.md` unter „Später“ notieren.
- Datenbankänderungen nur als neue Migrationen, ohne vorhandene Daten zu löschen.
- Code und Variablennamen Englisch, Oberfläche und Dokumentation Deutsch.
- Frag nach, bevor du neue Dienste, Bibliotheken mit Kosten oder Konten einführst.
- Aufbau des Codes, Datenbank und typische Änderungen stehen in `ARCHITEKTUR.md`. Lies sie vor der ersten Änderung und zieh sie mit. Ein Test meldet fehlende Tabellen, Funktionen und Ordner.

## Technik
- Web-App (PWA), statisch auslieferbar, tauglich für GitHub Pages. Kein App-Store.
- Vite, React, TypeScript. Möglichst wenige Abhängigkeiten.
- Supabase: Postgres-Datenbank, Anmeldung mit E-Mail und Passwort (siehe Anmeldung), Row Level Security auf allen Tabellen. Region EU.
- Datenbankschema ausschließlich als Migrationen im Ordner `supabase/migrations`, damit es sich später in ein neues Projekt einspielen lässt.
- Kein Docker. Entwickelt wird direkt gegen das Supabase-Projekt in der Cloud (Free-Tarif, vor dem Start nur Testdaten). Migrationen spielst du mit der Supabase CLI über `npx` ein; falls das nicht geht, gib mir das SQL zum Einfügen im Supabase-SQL-Editor.
- Webadresse, Supabase-URL und öffentlicher Schlüssel nur als Umgebungsvariablen (`.env`, Vorlage `.env.example`). Keine Geheimnisse im Repository. Die Domain kommt später (`UMZUG_DOMAIN.md`). Name von Verein und App stehen nur in `supabase/functions/_shared/club.ts`.
- Das Repository ist öffentlich: WhatsApp-Link, Namen, Adressen, Bilder und Dokumente stehen nur in der Datenbank bzw. im Speicher, nie im Code, in Testdaten oder in Commits. Ausnahme: Anschrift und E-Mail des Vereins, sie sind Pflicht im Datenschutztext.
- Kein Tracking, keine Analyse-Dienste, keine extern geladenen Schriften.

## Rollen
- **Mitglied:** liest veröffentlichte Events und den Bereich „Verein“, sagt zu und ab, checkt ein, sieht nur die eigenen Punkte, lädt eigene ausgestellte Zertifikate herunter. Kann kein Zertifikat selbst ausstellen.
- **Redaktion (Marketing-Team):** zusätzlich Event-Texte (Kurzinfo, Beschreibung, Ort, Ansprechpartner), Recaps, Bilder und Dokumente pflegen, Events veröffentlichen. Sieht keine Punkte, Zertifikate oder Zusagelisten anderer.
- **Admin (Vorstand):** alles. Nur Admins legen Events an und bestimmen Titel, Art (Punktwert), Termin und Check-in-Fenster. Nur Admins vergeben Rollen, tragen Mitarbeit und Sonderfälle ein, erstellen und stornieren Zertifikate, laden Scans hoch, exportieren Daten, tragen Austritte ein und pflegen den Bereich „Verein“.
- Diese Grenzen gelten in der Datenbank, nicht nur in der Oberfläche. Redaktionelle Inhalte (`event_details`) und punkterelevante Felder (`events`) sind deshalb getrennte Tabellen.

## Anmeldung
1. Ein Admin legt das Mitglied an und lädt es ein. Die Mail enthält einen Link und einen 6-stelligen Code.
2. Beim ersten Öffnen vergibt das Mitglied selbst ein Passwort (mindestens 10 Zeichen). Admins können es in der App weder sehen noch festlegen.
3. Danach Anmeldung mit E-Mail und Passwort. „Angemeldet bleiben“ ist nicht vorausgewählt: Mit Haken gilt die Anmeldung bis zum Abmelden, ohne Haken nur, bis die App geschlossen wird (`src/account/session.ts`).
4. „Passwort vergessen“ schickt Link und Code, danach neues Passwort.

- Der Link führt auf eine Seite mit dem Knopf „Weiter“, erst dieser löst ihn ein, weil manche Mailserver Links vorab aufrufen.
- Echte Mitglieder werden erst eingeladen, wenn Brevo eingerichtet ist.
- Keine offene Registrierung, auch nicht über die Supabase-Schnittstelle (`enable_signup = false` in `supabase/config.toml`).
- Eigene Mailtexte und der Code gehen erst mit eigenem Mailserver (Brevo). Bis dahin verschickt Supabase seine Standardmail.
- „QR-Code scannen“ gibt es auch in der App, weil Browser und Startbildschirm-App auf dem iPhone getrennt angemeldet sind.

## Punkteregeln (verbindlich)
| Mitarbeit je Semester | Punkte |
|---|---|
| Vorstandsamt | 50 |
| Teamleitung | 35 |
| Teammitglied | 25 |

| Teilnahme je Termin | Punkte |
|---|---|
| Börsenführerschein bestanden | 20 |
| Exkursion, mehrtägig | 15 |
| Exkursion, eintägig | 10 |
| Workshop | 5 |
| Mitgliederversammlung | 5 |
| Vortrag | 3 |

1. Mitarbeitspunkte gibt es nur, wenn die Mitarbeit bestätigt ist (mehrheitlich durch den übrigen Vorstand bzw. das übrige Team). Der Admin trägt sie mit Bestätigungsvermerk ein, z. B. Verweis auf das Protokoll.
2. Je Semester zählt nur eine Mitarbeitsrolle, die mit den meisten Punkten.
3. Welche Projektteams es gibt und wer dazugehört, legt der Admin je Semester an.
4. Ein Zertifikat braucht 100 Punkte. Davon zählen höchstens 50 aus Teilnahme.
5. Beim Erstellen eines Zertifikats werden verbraucht: Teilnahme t = min(verfügbare Teilnahme, 50), Mitarbeit m = 100 − t. Möglich nur, wenn m ≤ verfügbare Mitarbeit. Der Rest bleibt stehen, weitere Zertifikate sind möglich. Bei einer Stornierung werden die Punkte zurückgebucht.
6. Je Mitglied und Veranstaltung höchstens ein Check-in.
7. Die Punktwerte liegen in einer Tabelle, nicht fest im Code.
8. Das Punkteprogramm ist freiwillig. Admins können das Sammeln je Mitglied abschalten: Dann entstehen keine neuen Punkte und kein Check-in, vorhandene Punkte bleiben.

Prüffälle für die Tests:
- Vorstand, ein Jahr: je Semester 50 Mitarbeit und 50 Teilnahme ergeben 2 Zertifikate, Rest 0.
- Teammitglied, ein Jahr: 25 + 25 Mitarbeit, 55 Teilnahme ergeben 1 Zertifikat, Rest 5 Teilnahme.
- Nur Teilnahme: nie ein Zertifikat.

## Zertifikatsablauf
1. **Auszustellen:** Das Mitglied hat 100 anrechenbare Punkte. Es sieht den Hinweis „Zertifikat erreicht, wird vom Vorstand ausgestellt“.
2. **Wartet auf Unterschrift:** Ein Admin klickt „Zertifikat erstellen“. Das vergibt die laufende Nummer, verbucht die Punkte nach Regel 5 und erzeugt eine druckbare PDF.
3. **Ausgestellt:** Ein Admin lädt den unterschriebenen Scan hoch. Erst jetzt kann das Mitglied ihn herunterladen.

- Admins sehen alle Zertifikate als Liste mit diesen drei Status.
- Kein Admin darf sein eigenes Zertifikat erstellen. Das prüft die Datenbank.
- Admins können ein Zertifikat stornieren. Die Punkte werden zurückgebucht, der Scan wird gelöscht, die Nummer wird nicht neu vergeben.
- Scans liegen in einem privaten Speicher (Supabase Storage), lesbar nur für das Mitglied und Admins.
- Nummern zählen je Jahr: `2028-001`.
- **Echtheitsnachweis:** Bei jeder Ausstellung speichert die Datenbank Nummer, Name und Datum in `certificate_records`, nur für Admins lesbar. Der Eintrag bleibt fünf Jahre, auch wenn das Mitglied gelöscht wird. Beim Stornieren verschwindet er. Admins prüfen eine Nummer unter „Zertifikate“.
- Das Zertifikat führt Mitarbeit und Teilnahme einzeln auf, die ältesten zuerst, bis die verbrauchten Punkte gedeckt sind. Jeder Eintrag steht auf höchstens einem gültigen Zertifikat. Die Liste wird beim Erstellen gespeichert und ändert sich danach nicht mehr. Passt sie nicht auf die Seite, werden gleiche Arten zusammengefasst.
- Text und Layout des Zertifikats stehen nur in `src/certificates/certificateTemplate.ts` (Wortlaut der Einträge in `src/certificates/certificateItems.ts`).
- Benachrichtigungen erscheinen vorerst nur in der App. E-Mails sind vorbereitet und werden später mit Brevo eingeschaltet (`supabase/functions/send-emails`). Alle Texte dazu stehen in `supabase/functions/_shared/notifications.ts`.

## QR-Check-in
- Der Admin legt eine Veranstaltung an: Titel, Art (aus der Punktetabelle), Beginn und Ende, Check-in-Fenster von–bis.
- **Aufsteller (Normalfall):** ein gedruckter QR-Code für alle Events. Er gilt für das veröffentlichte Event, dessen Fenster gerade offen ist. Zwei Events mit Aufsteller dürfen sich dabei nicht überschneiden. Admins drucken ihn unter „Aufsteller“ (A4, A5, A6) und können den Code austauschen, der alte gilt dann nicht mehr.
- **Wechselnder QR-Code:** je Event wählbar, für Events mit vielen Punkten. Die Admin-Ansicht zeigt ihn während des Fensters, er ändert sich alle 30 Sekunden. Er funktioniert als Ersatz auch, wenn der Aufsteller gilt.
- Beide Codes funktionieren erst, wenn das Event veröffentlicht ist.
- Das Mitglied scannt mit der Handykamera oder in der App (bei Bedarf erst Anmeldung, danach zurück), landet auf der Event-Seite und erhält die Punkte: „Du bist eingecheckt, +X Punkte“.
- Die Prüfung von Fenster, Code und Doppel-Check-in passiert in der Datenbank (Funktion), nicht im Browser.
- Die Admin-Ansicht zeigt live Zahl und Namen der Check-ins, damit das Event-Team sie mit den Anwesenden vergleichen kann.
- Der Admin kann Check-ins nachtragen und löschen, z. B. nach einer Papierliste.

## Event-Seite
- Status: Entwurf (nur Admin und Redaktion) → Veröffentlicht. „Kommend“, „läuft“ und „vergangen“ ergeben sich aus dem Termin.
- **Vorher:** Infos, „Ich bin dabei“ (bis zum Beginn widerrufbar, gibt keine Punkte), „In Kalender speichern“ (.ics, Europe/Berlin). Alle sehen die Anzahl der Zusagen, die Namen nur Admins. Hinweis, dass fotografiert wird.
- **Danach:** Recap mit kurzem Text, bis zu 3 Bildern (klein nebeneinander, Antippen vergrößert), Dokumenten und optionalem Zusatztext mit Links, darunter das nächste kommende Event. Die Infos von vorher entfallen dann. Leeres wird nicht angezeigt.
- Beim Hochladen steht: „Nur Bilder vom Event, keine Einzelporträts ohne Einwilligung.“
- Bilder und Dokumente liegen im privaten Speicher. Beim Hinzufügen wählt man den Ausschnitt (Events 4:3, Porträts quadratisch). Bilder verkleinert der Browser vorher (längste Seite 1600 px, unter 400 KB, ohne Metadaten). Dokumente nur PDF bis 10 MB, vorher bestätigen, dass wir sie weitergeben dürfen.
- Löschen entfernt Dateien auch aus dem Speicher.

## Ansichten
- Leiste unten: Start (oben Punktzahl, dann laufendes und nächstes Event, letzter Recap) · Events (vergangene nach Jahren) · Punkte · Verein (Ansprechpartner mit Porträtbild und Telefonnummer, WhatsApp-Link, Dokumente). Admin und Redaktion zusätzlich „Verwalten“. Am PC steht die Leiste oben im Kopf.
- Im Browser steht oben rechts im Kopf „App laden“, in der installierten App nicht. Kann der Browser selbst installieren, fragt er direkt, sonst (z. B. iPhone) erscheint eine kurze Anleitung.
- Jede Seite ist gleich aufgebaut: Zurück-Link, Titel, ein Satz, weiße Flächen und Listen. Die Bausteine dafür stehen in `src/shared/ui.tsx`, die Gestaltung in `src/styles.css`.
- **Mitglied:** Punktestand (Mitarbeit, Teilnahme, Summe, noch fehlend bis zum Zertifikat; die Grenze für Teilnahme rechnet die App still mit), kurze Erklärung zum Zertifikat (Voraussetzung, 5 ECTS), Verlauf aller Buchungen, Benachrichtigungen (auf der Startseite), Zertifikate mit Status und Download des unterschriebenen Scans.
- **Admin:** Mitglieder (anlegen, einladen, deaktivieren, löschen) · Veranstaltungen mit QR-Ansicht · Aufsteller drucken · Mitarbeit je Semester · Sonderbuchungen (z. B. Börsenführerschein) · Löschfristen mit letztem Lauf und Fehlern · Übersicht aller Mitglieder mit „Zertifikat möglich“ · Zertifikate nach Status (siehe Zertifikatsablauf) · Export als CSV (Mitglieder mit Punkten, alle Buchungen).
- Später, nicht in Version 1: Fortschrittsbalken, Rangliste (nur mit Einwilligung), App-Store-Apps, Abgleich mit VereinOnline.
- Nicht bauen: Chat, Mitgliederverzeichnis, Beiträge und Zahlungen, Kommentare, Push-Nachrichten.

## Datenschutz
- Der Datenschutztext (`src/legal/Privacy.tsx`) kommt vom Verein und wird nicht eigenmächtig geändert. Trifft eine Aussage nicht mehr zu, sag es. Vereinsname, Anschrift, Mail und Stand-Datum stehen in `club.ts`. Solange das Stand-Datum leer ist, zeigt die Seite „Entwurf“.
- Gespeichert werden nur Name, E-Mail, Austrittsdatum, Punkte, Buchungen, Zertifikate mit unterschriebenem Scan und Benachrichtigungen dazu, Zusagen, Event-Bilder und Dokumente, Ansprechpartner des Vereins mit Porträtbild und Telefonnummer.
- Telefonnummer und Porträtbild liegen in `club_contact_details` und sind nur mit Datum der Einwilligung sichtbar. Ein Widerruf löscht beides sofort.
- Fotos verlieren vor dem Hochladen alle Metadaten, auch fotografierte Scans.
- Jedes Mitglied sieht ausschließlich die eigenen persönlichen Daten. Teste die Zugriffsregeln ausdrücklich.
- Löschen eines Mitglieds entfernt alle seine Daten, auch Zusagen, Scans und das Anmeldekonto. Nur der Echtheitsnachweis bleibt bis zu seiner Frist.
- Eine Seite „Datenschutz“, die der Vorstand prüft. Eine Seite „Impressum“, deren Inhalt später kommt. Beide sind ohne Anmeldung lesbar.
- **Löschfristen** stehen nur in der Tabelle `retention_periods` und müssen zum Datenschutztext passen: Zusagen 4 Wochen nach dem Event, Event-Bilder 3 Jahre nach dem Event, ausgetretene Mitglieder 12 Monate nach dem Austrittsdatum, Echtheitsnachweise 5 Jahre ab Ausstellung.
- Gelöscht wird jede Nacht: Die Datenbank (`pg_cron`) ruft die Funktion `supabase/functions/cleanup` auf. Sie löscht erst die Datei über die Speicher-Schnittstelle, dann den Eintrag. Die Datenbank prüft die Frist dabei selbst. Außer beim Nachweis läuft das drei Tage vor Fristende, falls eine Nacht ausfällt.
- Der Zugang endet nach dem Austrittstag.

## Gestaltung
- Schrift Arial. Blau #1B3A5C für Überschriften und Schaltflächen, Text #14171A, Flächen und Linien #C6CED6.
- Rot #A8232F nur für Struktur (Nummern, schmale Balken, feiner Rahmen um Bilder), nie für Text oder Flächen.
- Ansprache per Du, kurz und klar. Optimiert für das Handy.
- Verein: Business Club Zwickau. Die App heißt „Business Club“ (Startbildschirm, Browser-Tab, Mails), die Kopfzeile zeigt den Vereinsnamen und darunter klein „Mitglieder-App“. Logo: weißer Schwan mit rotem Schnabel auf Blau (`src/logo.svg`).

## Übergabe
- `README.md`: Einstieg, einrichten, lokal starten, Migrationen einspielen, veröffentlichen.
- `ARCHITEKTUR.md`: Aufbau für Entwickler und KI. `LERNSKRIPT.md`: dasselbe für Laien.
- `supabase/vorfuehrdaten.sql`: erfundene Daten für Vorführungen und Testprojekte. `supabase/testdaten_loeschen.sql` entfernt alles wieder.
- `UMZUG_DOMAIN.md`: Umstellung auf Vereinsdomain und Brevo.
- `BETRIEB.md` (mit Abschnitt „Für die Redaktion“) für Admins ohne Programmierkenntnisse: Mitglied anlegen, Veranstaltung anlegen und QR zeigen, Mitarbeit eintragen, Zertifikat ausstellen, Daten exportieren, Supabase-Projekt nach Pause wieder starten, was tun bei Fehlern.
- GitHub Actions: Veröffentlichung auf GitHub Pages und ein Aufruf alle 3 Tage, damit das Supabase-Gratisprojekt nicht pausiert.
