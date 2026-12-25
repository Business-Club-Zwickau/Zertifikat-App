# Bauplan: Punkte-App Business Club Zwickau

## Ziel
Eine Web-App, in der Mitglieder Punkte für das Zertifikat „Mitglied mit besonderem Engagement“ sammeln und ihren Punktestand sehen. Teilnahmen erfassen sie selbst per QR-Code bei Veranstaltungen. Mitarbeit und Sonderfälle trägt der Vorstand ein. Die App muss von einem Nachfolger nach kurzer Einweisung allein betrieben werden können.

## Arbeitsweise für Claude Code
- Lies diese Datei vollständig. Schlag zuerst einen Plan in Schritten vor und warte auf meine Freigabe.
- Baue in kleinen Schritten. Nach jedem Schritt: Git-Commit mit deutscher Nachricht, kurze Zusammenfassung, was ich testen kann.
- Reihenfolge: 1. Datenmodell und Punkteregeln mit Tests · 2. Anmeldung · 3. Mitgliederansicht · 4. Verwaltung · 5. QR-Check-in · 6. Zertifikat und Export · 7. Dokumentation.
- Code und Variablennamen Englisch, Oberfläche und Dokumentation Deutsch.
- Frag nach, bevor du neue Dienste, Bibliotheken mit Kosten oder Konten einführst.

## Technik
- Web-App (PWA), statisch auslieferbar, tauglich für GitHub Pages. Kein App-Store.
- Vite, React, TypeScript. Möglichst wenige Abhängigkeiten.
- Supabase: Postgres-Datenbank, Anmeldung nur per E-Mail-Link (Magic Link), keine Passwörter, Row Level Security auf allen Tabellen. Region EU.
- Datenbankschema ausschließlich als Migrationen im Ordner `supabase/migrations`, damit es sich später in ein neues Projekt einspielen lässt.
- Kein Docker. Entwickelt wird direkt gegen das Supabase-Projekt in der Cloud (Free-Tarif, vor dem Start nur Testdaten). Migrationen spielst du mit der Supabase CLI über `npx` ein; falls das nicht geht, gib mir das SQL zum Einfügen im Supabase-SQL-Editor.
- Webadresse, Supabase-URL und öffentlicher Schlüssel nur als Umgebungsvariablen (`.env`, Vorlage `.env.example`). Keine Geheimnisse im Repository. Die Domain kommt später.
- Kein Tracking, keine Analyse-Dienste, keine extern geladenen Schriften.

## Rollen
- **Mitglied:** sieht nur die eigenen Daten, checkt bei Veranstaltungen ein, lädt eigene ausgestellte Zertifikate herunter. Kann kein Zertifikat selbst ausstellen.
- **Admin (Vorstand):** legt Mitglieder und Veranstaltungen an, zeigt den QR-Code, trägt Mitarbeit und Sonderfälle ein, erstellt und storniert Zertifikate, lädt die unterschriebenen Scans hoch, exportiert Daten.
- Mitglieder registrieren sich nicht selbst. Ein Admin legt sie mit Name und E-Mail an, sie bekommen einen Anmeldelink.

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
- Text und Layout des Zertifikats stehen nur in `src/certificateTemplate.ts`, sie ändern sich noch.
- Benachrichtigungen erscheinen vorerst nur in der App. E-Mails sind vorbereitet und werden später mit Brevo eingeschaltet (`supabase/functions/send-emails`). Alle Texte dazu stehen in `supabase/functions/_shared/notifications.ts`.

## QR-Check-in
- Der Admin legt eine Veranstaltung an: Titel, Art (aus der Punktetabelle), Datum, Check-in-Fenster von–bis.
- Während des Fensters zeigt die Admin-Ansicht einen QR-Code, der sich alle 30 Sekunden ändert.
- Das Mitglied scannt mit der Handykamera, landet in der App (bei Bedarf erst Anmeldung per Link, danach zurück) und erhält die Punkte.
- Die Prüfung von Fenster, Code und Doppel-Check-in passiert in der Datenbank (Funktion), nicht im Browser.
- Die Admin-Ansicht zeigt live die Zahl der Check-ins, damit das Event-Team sie mit den Anwesenden vergleichen kann.
- Der Admin kann Check-ins nachtragen und löschen, z. B. nach einer Papierliste.

## Ansichten
- **Mitglied:** Punktestand (Mitarbeit, Teilnahme, davon anrechenbar, noch fehlend bis zum Zertifikat), Verlauf aller Buchungen, Benachrichtigungen, Zertifikate mit Status und Download des unterschriebenen Scans.
- **Admin:** Mitglieder (anlegen, einladen, deaktivieren, löschen) · Veranstaltungen mit QR-Ansicht · Mitarbeit je Semester · Sonderbuchungen (z. B. Börsenführerschein) · Übersicht aller Mitglieder mit „Zertifikat möglich“ · Zertifikate nach Status (siehe Zertifikatsablauf) · Export als CSV (Mitglieder mit Punkten, alle Buchungen).
- Später, nicht in Version 1: Fortschrittsbalken, Rangliste (nur mit Einwilligung), App-Store-Apps, Abgleich mit VereinOnline.

## Datenschutz
- Gespeichert werden nur Name, E-Mail, Punkte, Buchungen, Zertifikate mit unterschriebenem Scan und Benachrichtigungen dazu.
- Jedes Mitglied sieht ausschließlich die eigenen Daten. Teste die Zugriffsregeln ausdrücklich.
- Löschen eines Mitglieds entfernt alle seine Daten, auch die Scans.
- Eine Seite „Datenschutz“ mit Platzhaltertext, den der Vorstand ersetzt.

## Gestaltung
- Schrift Arial. Blau #1B3A5C für Überschriften und Schaltflächen, Text #14171A, Flächen und Linien #C6CED6.
- Rot #A8232F nur für Struktur (Nummern, schmale Balken), nie für Text oder Flächen.
- Ansprache per Du, kurz und klar. Optimiert für das Handy.
- Name: Business Club Zwickau. Das Logo liefere ich als SVG nach.

## Übergabe
- `README.md`: einrichten, lokal starten, Migrationen einspielen, veröffentlichen.
- `BETRIEB.md` für Admins ohne Programmierkenntnisse: Mitglied anlegen, Veranstaltung anlegen und QR zeigen, Mitarbeit eintragen, Zertifikat ausstellen, Daten exportieren, Supabase-Projekt nach Pause wieder starten, was tun bei Fehlern.
- Später als GitHub Action: Veröffentlichung auf GitHub Pages und ein Aufruf alle 3 Tage, damit das Supabase-Gratisprojekt nicht pausiert.
