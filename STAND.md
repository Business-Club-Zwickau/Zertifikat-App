# Stand

Was fertig ist, was offen ist und was später kommen kann. Die Regeln stehen in `CLAUDE.md`.

## Fertig
- Punkte, QR-Check-in, Zertifikate, Export
- **Stufe 1, Anmeldung:** eigenes Passwort, Einladung und „Passwort vergessen“ mit Link und Code, Scan-Knopf in der App, Hilfe für den Startbildschirm. Offene Registrierung ist gesperrt.
- **Stufe 2, Struktur und Events:** Leiste unten, Rolle Redaktion, Event-Seiten mit Entwurf und Veröffentlichen, Zusage, Kalender-Datei, Startseite, Check-in führt auf die Event-Seite.
- **Stufe 3, Recap:** Text, bis zu 3 Bilder (im Browser verkleinert, ohne Aufnahmeort), Dokumente als PDF, Links, nächstes Event darunter, letzter Recap auf der Startseite.
- **Stufe 4, Verein:** Vereinsadresse, WhatsApp-Link, Ansprechpartner und Dokumente, vom Vorstand in der App gepflegt, Dokumente durch neue Fassung ersetzbar.

## Offen
- Einladungsfunktion bei Supabase hochladen: `npx supabase functions deploy invite-member --use-api`. Bis dahin meldet „Einladen“ einen Fehler.
- Eigene Mailtexte mit Code: erst mit eigenem Mailserver möglich, siehe `supabase/config.toml`.
- Logo als SVG, endgültiger Zertifikatstext, Datenschutztext, zweiter Admin
- Vor dem Start: Testdaten löschen, Zertifikatsnummern wieder bei 1 beginnen

## Später
- Fortschrittsbalken, Rangliste (nur mit Einwilligung), Abgleich mit VereinOnline
- Benachrichtigungen per E-Mail (vorbereitet in `supabase/functions/send-emails`)
