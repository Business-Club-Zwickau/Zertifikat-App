# Stand

Was fertig ist, was offen ist und was später kommen kann. Die Regeln stehen in `CLAUDE.md`.

## Fertig
- Punkte, QR-Check-in, Zertifikate, Export
- **Stufe 1, Anmeldung:** eigenes Passwort, Einladung und „Passwort vergessen“ mit Link und Code, Scan-Knopf in der App, Hilfe für den Startbildschirm. Offene Registrierung ist gesperrt.
- **Stufe 2, Struktur und Events:** Leiste unten, Rolle Redaktion, Event-Seiten mit Entwurf und Veröffentlichen, Zusage, Kalender-Datei, Startseite, Check-in führt auf die Event-Seite.
- **Stufe 3, Recap:** Text, bis zu 3 Bilder (im Browser verkleinert, ohne Aufnahmeort), Dokumente als PDF, Links, nächstes Event darunter, letzter Recap auf der Startseite.
- **Stufe 4, Verein:** Vereinsadresse, WhatsApp-Link, Ansprechpartner und Dokumente, vom Vorstand in der App gepflegt, Dokumente durch neue Fassung ersetzbar. Ansprechpartner mit freiwilliger Telefonnummer und WhatsApp.
- **Stufe 5, Abschluss:** Rechte-Tests für alle Rollen und Tabellen, Platzhalter im Datenschutz, `BETRIEB.md`, `README.md`, `UMZUG_DOMAIN.md`, Skript zum Löschen der Testdaten.
- **Überarbeitung von Aufbau und Layout:** alle Seiten einheitlich aufgebaut, Leiste am PC oben, Übersicht unter „Verwalten“, Punktestand auch auf „Meine Punkte“, Porträtbilder für Ansprechpartner.
- **Logo:** in der Kopfzeile und als App-Symbol.
- **Zertifikat:** endgültige Gestaltung mit Rahmen und Logo, Mitarbeit und Teilnahme einzeln aufgeführt, Nummern je Jahr wie „2028-001“. Echtheitsnachweis fünf Jahre ab Ausstellung, Prüfung per Nummer.
- **Aufsteller:** ein fester QR-Code für alle Events, zum Ausdrucken und Austauschen. Je Event lässt sich stattdessen der wechselnde QR-Code wählen.
- **Datenschutz:** neuer Text, automatische Löschfristen mit Anzeige der Läufe, Austrittsdatum, „Angemeldet bleiben“, Einwilligung mit Datum für Telefonnummer und Porträtbild, Punktesammeln je Mitglied abschaltbar, Metadaten auch bei fotografierten Scans entfernt.
- **Aufbau für Nachfolger:** Code nach Themen geordnet, `ARCHITEKTUR.md` für Entwickler und KI, `LERNSKRIPT.md` für Laien, erfundene Daten für Vorführungen in `supabase/vorfuehrdaten.sql`.

## Offen
- Aufsteller endgültig erst nach dem Umzug auf die Domain drucken, die Adresse steckt im QR-Code
- Domain und Mailversand: `UMZUG_DOMAIN.md`. Bis dahin kommen Einladungen nur bei Adressen aus dem Supabase-Team an.
- Datenschutztext: Freigabe fehlt. Danach `PRIVACY_DATE` in `club.ts` eintragen
- Impressum: Seite und Link stehen, der Inhalt fehlt
- Zertifikat: Freigabe durch den Vorstand
- Zweiter Admin

## Später
- Fortschrittsbalken, Rangliste (nur mit Einwilligung), Abgleich mit VereinOnline
- Benachrichtigungen per E-Mail (vorbereitet in `supabase/functions/send-emails`)
