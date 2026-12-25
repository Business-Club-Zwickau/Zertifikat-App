# Briefing: Von der Punkte-App zur Mitglieder-App

> **Archiv.** Auftrag vom Dezember 2026, umgesetzt. Es gilt nur noch `CLAUDE.md`, einiges hier ist überholt.

## Ziel
Die bestehende App wird zur kleinen Mitglieder-App des Business Club Zwickau. Kern ist die Veranstaltung: Info, Zusage, Check-in, Recap, Bilder und Dokumente hängen an einer Event-Seite. Der Punktestand ist ein Bereich davon.

CLAUDE.md gilt weiter (Technik, Punkteregeln, Datenschutz, Gestaltung). Dieses Briefing ergänzt sie. Punkteregeln und Zertifikatsablauf bleiben unverändert. Neu geregelt ist die Anmeldung: Sie ersetzt die Vorgabe „nur per E-Mail-Link, keine Passwörter“ aus CLAUDE.md.

## Vorgehen
1. Lies CLAUDE.md, STAND.md (falls vorhanden), dieses Briefing und den vorhandenen Code.
2. Sag mir, was schon da ist, was sich ändert und wo dieses Briefing dem Code widerspricht. Schlag dann einen Plan in Schritten vor und warte auf meine Freigabe.
3. Nimm nach der Freigabe die neuen Regeln in CLAUDE.md auf, damit es nur eine gültige Vorgabe gibt.
4. Baue in den Stufen unten. Nach jeder Stufe: Tests, Git-Commit, Hochladen zu GitHub, STAND.md aktualisieren und mir in einfachen Worten sagen, was ich testen soll. Erst nach meinem OK weiter.
5. Datenbankänderungen nur als neue Migrationen, ohne vorhandene Daten zu löschen.

**Voraussetzung:** Punkte, Check-in und Zertifikat funktionieren und sind getestet. Falls nicht, zuerst das abschließen.

## Anmeldung
1. Ein Admin legt das Mitglied an. Es bekommt eine Einladungsmail mit Link und 6-stelligem Code zum Eintippen.
2. Beim ersten Öffnen vergibt das Mitglied selbst ein Passwort (mindestens 10 Zeichen). Admins können Passwörter weder sehen noch festlegen.
3. Danach Anmeldung mit E-Mail und Passwort. Das Gerät bleibt angemeldet, bis man sich abmeldet.
4. „Passwort vergessen“ schickt Link und Code, danach neues Passwort.

- Manche Mailserver rufen Links zur Prüfung vorab auf und machen sie damit ungültig. Der Link führt deshalb auf eine Seite mit dem Button „Weiter“, erst dieser löst ihn ein. Der Code ist der zweite Weg.
- Eingabefelder so auszeichnen, dass der Passwortmanager des Handys sie erkennt.
- Keine offene Registrierung, auch nicht über die Supabase-Schnittstelle.
- Nach der ersten Anmeldung kurz erklären, wie man die App auf den Startbildschirm legt (iPhone und Android).
- In der App gibt es einen Button „QR-Code scannen“ mit der Kamera. Auf dem iPhone sind Browser und App auf dem Startbildschirm getrennt angemeldet, mit dem Button entfällt eine zweite Anmeldung beim Event. Der Scan mit der normalen Handykamera funktioniert weiterhin.

## Domain und E-Mail kommen später
- Die Vereinsdomain gibt es voraussichtlich erst nach der Mitgliederversammlung am 21.01.2027. Bis dahin läuft die App unter der Adresse von GitHub Pages, nur mit Testdaten.
- Webadresse, Absender und angezeigter Vereinsname stehen je an einer Stelle als Einstellung, damit der Wechsel ohne Umbau geht.
- Baue Einladung und „Passwort vergessen“ vollständig und liefere die deutschen E-Mail-Vorlagen für Supabase. Getestet wird vorerst mit dem eingebauten Versand (nur an Adressen aus dem Supabase-Team, sehr wenige Mails pro Stunde).
- Erkläre mir, wie ich weitere Testkonten mit Passwort direkt im Supabase-Dashboard anlege, damit Tester keine E-Mail brauchen.
- Lege UMZUG_DOMAIN.md an: Schritt für Schritt, was bei Domain-Anbieter, GitHub, Supabase und Brevo einzutragen ist, wie die Testdaten gelöscht werden und wie wir prüfen, dass alles läuft.

## Navigation
Vier Bereiche, auf dem Handy als Leiste unten. Admin und Redaktion bekommen zusätzlich den Eintrag „Verwalten“.

| Bereich | Inhalt |
|---|---|
| Start | Nächstes Event mit Zusage-Button, eigener Punktestand, letzter Recap |
| Events | Kommende (nächstes zuerst) und vergangene (neuestes zuerst) |
| Meine Punkte | Punktestand, Verlauf, Zertifikate (vorhandene Ansicht) |
| Verein | Ansprechpartner, WhatsApp-Link, Satzung, wichtige Dokumente |

## Rollen
| Rolle | Darf |
|---|---|
| Mitglied | Veröffentlichte Events und den Bereich „Verein“ lesen, zusagen und absagen, einchecken, eigene Punkte sehen |
| Redaktion (Marketing-Team) | Zusätzlich Event-Texte, Recaps, Bilder und Dokumente pflegen, Events veröffentlichen. Sieht keine Punkte, Zertifikate oder Zusagelisten anderer. |
| Admin (Vorstand) | Alles. Nur Admins legen Events an und bestimmen Art (Punktwert), Termin und Check-in-Fenster, nur Admins vergeben Rollen. |

Diese Grenzen gelten in der Datenbank, nicht nur in der Oberfläche. Achtung: Row Level Security schützt Zeilen, keine einzelnen Spalten. Trenne daher zum Beispiel redaktionelle Inhalte und punkterelevante Felder in zwei Tabellen.

## Event-Seite
**Status:** Entwurf (nur Admin und Redaktion) → Veröffentlicht. „Kommend“, „läuft“ und „vergangen“ ergeben sich aus dem Termin.

**Vorher**
- Titel, Kurzinfo, Beschreibung, Ort, Beginn und Ende, Art und Punkte, Ansprechpartner
- Button „Ich bin dabei“, bis zum Beginn widerrufbar. Alle sehen die Anzahl, die Namen nur Admins.
- Eine Zusage gibt keine Punkte, nur der Check-in.
- Button „In Kalender speichern“ (.ics, Zeitzone Europe/Berlin)

**Währenddessen**
- Der QR-Code führt auf die Event-Seite und checkt dort ein. Die Seite zeigt „Du bist eingecheckt, +X Punkte“.
- Admins sehen Zusagen und Check-ins nebeneinander.

**Danach**
- Recap: kurzer Text, bis zu 3 Bilder, Dokumente, optional ein Zusatztext mit Links
- Darunter immer das nächste kommende Event mit Zusage-Button. Gibt es keines, entfällt der Block.
- Ohne Recap bleibt die Seite mit den Infos stehen, ohne leere Felder.

## Bilder und Dokumente
- Privater Speicher in Supabase, lesbar nur für angemeldete Mitglieder.
- Bilder vor dem Hochladen im Browser verkleinern (längste Seite 1600 px, Ziel unter 400 KB) und Metadaten wie den Standort entfernen. Der Gratis-Tarif hat 1 GB Speicher.
- Dokumente nur als PDF, höchstens 10 MB. Vor dem Hochladen bestätigen: „Wir dürfen dieses Dokument an Mitglieder weitergeben.“
- Unter jedem kommenden Event steht: „Bei der Veranstaltung wird fotografiert. Wenn du nicht aufs Bild möchtest, sag uns vor Ort Bescheid.“ Unter jeder Bildergalerie steht die Vereinsadresse für Widersprüche.
- Bilder lassen sich mit einem Klick löschen, dann auch aus dem Speicher.

## Bereich „Verein“
- Admins pflegen Ansprechpartner (Name, Aufgabe, nur Vereinsadressen), WhatsApp-Link und Dokumente direkt in der App. Ein Dokument lässt sich durch eine neue Fassung ersetzen.
- **Das Repository ist öffentlich:** WhatsApp-Link, Namen, Adressen, Bilder und Dokumente stehen nur in der Datenbank bzw. im Speicher, nie im Code, in Testdaten oder in Commits.

## Stufen
1. **Anmeldung:** Einladung, eigenes Passwort, „Passwort vergessen“, Scan-Button
2. **Struktur und Events:** Navigation, Rolle Redaktion, Event-Seite mit Infos, Status, Zusage und Kalender-Button, Startseite, Check-in auf der Event-Seite
3. **Recap:** Text, Bilder, Dokumente, Hinweis auf das nächste Event
4. **Verein:** Ansprechpartner, WhatsApp-Link, Dokumente
5. **Abschluss:** Tests der Zugriffsrechte, Texte, BETRIEB.md, UMZUG_DOMAIN.md

## Fertig, wenn
- ein Admin ein Event anlegt und die Redaktion Infos und Recap ergänzt, ohne Programmierkenntnisse,
- ein neues Mitglied sein Passwort selbst vergibt und beim nächsten Öffnen noch angemeldet ist,
- ein Mitglied auf dem Handy zusagt, den Termin speichert, eincheckt und danach den Recap sieht,
- Tests für jede Rolle belegen: Mitglieder sehen keine Entwürfe und keine Daten anderer, die Redaktion sieht keine Punkte und kann Art, Termin und Check-in-Fenster nicht ändern, ohne Anmeldung ist nichts lesbar,
- alle bisherigen Punkte- und Zertifikatstests weiter bestehen,
- das Löschen eines Mitglieds auch seine Zusagen entfernt,
- BETRIEB.md aktuell ist und eine kurze Anleitung „Für die Redaktion“ enthält,
- die Seite „Datenschutz“ Platzhalter für Zusagen, Bilder und Dokumente hat.

## Nicht bauen
Chat, Mitgliederverzeichnis, Beiträge und Zahlungen, Rangliste, Kommentare, Push-Nachrichten. Benachrichtigungen per E-Mail erst, wenn Domain und Brevo eingerichtet sind. Neue Ideen bitte nur in STAND.md unter „Später“ notieren.
