# Umzug auf die Vereinsdomain

Schritt für Schritt von der Testadresse zur Vereinsdomain mit eigenem Mailversand. Plane einen ruhigen Nachmittag ein und mach es **vor** dem Start mit echten Mitgliedern. Zwischen Schritt 1 und 2 kann bis zu einem Tag Wartezeit liegen.

**Echte Mitglieder werden erst eingeladen, wenn Brevo eingerichtet ist (Schritt 4 bis 6).** Der Datenschutztext nennt Brevo als Absender der Mails.

Im Text steht `app.vereinsdomain.de` für die spätere Adresse der App und `vereinsdomain.de` für die Domain. Ersetze beides.

**Du brauchst:** Zugang zum Domain-Anbieter, Admin-Rechte im GitHub-Repository, das Supabase-Konto, ein Brevo-Konto des Vereins und einen Rechner, auf dem die App eingerichtet ist (`README.md`). Die Befehle kann auch Claude Code ausführen.

## 1. GitHub und Domain-Anbieter
Zuerst GitHub, dann die Domain. So kann niemand anderes die Adresse in der Zwischenzeit belegen.

1. GitHub-Repository → **Settings** → **Pages** → **Custom domain**: `app.vereinsdomain.de` eintragen, speichern. GitHub meldet zunächst, dass die Prüfung noch aussteht. Ab jetzt leitet die alte Adresse auf die neue um, die App ist also bis zum Ende von Schritt 2 nicht erreichbar.
2. Beim Domain-Anbieter in der Verwaltung der Domain (DNS-Einträge) einen neuen Eintrag anlegen:

| Typ | Name | Ziel |
|---|---|---|
| CNAME | `app` | `business-club-zwickau.github.io` (ohne Namen des Repositorys) |

Vorhandene Einträge, etwa für Website und Mail, nicht verändern. Es kann bis zu einem Tag dauern, bis der Eintrag überall gilt.

## 2. Sichere Verbindung
1. Auf derselben Seite bei GitHub warten, bis die Prüfung grün ist, dann **Enforce HTTPS** anhaken. Ohne HTTPS geht die Kamera nicht. Bis sich der Haken setzen lässt, kann ein Tag vergehen.
2. `https://app.vereinsdomain.de` öffnen: Die Anmeldeseite muss erscheinen.

## 3. Supabase: neue Adresse
1. In der Datei `.env` die Zeile ändern: `APP_URL=https://app.vereinsdomain.de/` (mit Schrägstrich am Ende).
2. `npx supabase config diff` zeigt, was sich ändert. Erwartet wird nur die neue Adresse.
3. `npx supabase config push` übernimmt sie.

Ohne diesen Schritt führen Links in Mails noch zur alten Adresse.

## 4. Brevo: Mailversand
1. Bei [brevo.com](https://www.brevo.com/de/) ein Konto für den Verein anlegen, am besten mit einer Vereinsadresse, und den Vertrag zur Auftragsverarbeitung abschließen.
2. In den Einstellungen unter **Absender, Domains** die Domain hinzufügen. Brevo zeigt DNS-Einträge an: Diese beim Domain-Anbieter eintragen und in Brevo prüfen lassen.
3. Einen Absender anlegen, z. B. `app@vereinsdomain.de`.
4. Unter **SMTP & API** einen SMTP-Schlüssel erstellen. Er ist ein Passwort: nur in Supabase eintragen, nie in eine Datei oder einen Chat. **Achtung:** Er verfällt, wenn 90 Tage lang keine Mail verschickt wurde. Dann einen neuen erstellen und in Supabase eintragen.
5. In Supabase: **Authentication** → **Emails** → **SMTP Settings** → „Enable custom SMTP“:

| Feld | Wert |
|---|---|
| Sender email | der Absender aus Punkt 3 |
| Sender name | Business Club Zwickau |
| Host | `smtp-relay.brevo.com` |
| Port | `587` |
| Username | der SMTP-Login, den Brevo neben dem Schlüssel anzeigt (nicht deine Anmeldung bei Brevo) |
| Password | der SMTP-Schlüssel |

6. **Authentication** → **Rate Limits**: Die erlaubten Mails je Stunde stehen anfangs auf 30. Für die Einladung aller Mitglieder auf die Mitgliederzahl erhöhen. Brevo erlaubt im Gratis-Tarif 300 Mails am Tag.
7. **Öffnungs- und Klickmessung ausschalten.** Im Datenschutztext steht, dass wir kein Tracking nutzen. Such die Einstellung in Brevo bei den Transaktionsmails (Stichwort „Tracking“). Findest du sie nicht, frag den Support von Brevo.
8. Zur Kontrolle eine Einladung an dich selbst schicken und den Link in der Mail ansehen (Maus darüber halten, nicht klicken): Er muss direkt zur Adresse der App führen, nicht erst zu Brevo. Sonst ist die Messung noch an, **dann niemanden einladen**.

## 5. Eigene Mailtexte mit Code einschalten
1. In `supabase/config.toml` am Ende die sechs Zeilen ab `[auth.email.template.invite]` einschalten: jeweils das `# ` am Anfang entfernen.
2. `npx supabase config diff` ansehen, dann `npx supabase config push`.
3. Falls noch nicht geschehen: `npx supabase functions deploy invite-member --use-api`.
4. Änderung speichern und hochladen (`git commit`, `git push`).

## 6. Mails probieren
Mit einem erfundenen Mitglied und einer eigenen zweiten Adresse:
- [ ] Einladung kommt an, nicht im Spam. Absender und Texte stimmen.
- [ ] Der Link öffnet die **neue** Adresse. Nach „Weiter“ lässt sich ein Passwort wählen.
- [ ] Der 6-stellige Code funktioniert auch ohne den Link.
- [ ] „Passwort vergessen“ schickt eine Mail, danach gilt das neue Passwort.

## 7. Testdaten löschen
**Das lässt sich nicht rückgängig machen.** Danach sind alle Events, Punkte, Zertifikate und alle Mitglieder außer den Admins weg. Der Bereich „Verein“ bleibt.

1. In der App einen Export machen, falls du etwas behalten willst.
2. Prüfen, dass alle echten Admins in der App die Rolle „Admin“ haben und aktiv sind. Erfundene Admins vorher löschen.
3. In Supabase unter **Storage** im Speicher `certificates` alle Ordner löschen und im Speicher `content` den Ordner `events`. Den Ordner `club` behalten.
4. Unter **SQL Editor** den Inhalt der Datei `supabase/testdaten_loeschen.sql` einfügen und ausführen. Liegen noch Dateien im Speicher, bricht das Skript mit einem Hinweis ab und ändert nichts.

Die Nummern der Zertifikate beginnen danach wieder bei 001.

## 8. Vor dem Start
- [ ] Datenschutztext ist vom Vorstand freigegeben. Dann in `supabase/functions/_shared/club.ts` bei `PRIVACY_DATE` das Datum eintragen, der Hinweis „Entwurf“ verschwindet dadurch
- [ ] Öffnungs- und Klickmessung bei Brevo ist aus
- [ ] Unter Verwalten → „Löschfristen“ steht ein Lauf aus der letzten Nacht ohne Fehler
- [ ] Bei jedem Ansprechpartner mit Telefonnummer oder Bild ist das Datum der Einwilligung eingetragen
- [ ] Impressum steht in `src/legal/Imprint.tsx`
- [ ] Name, Anschrift und E-Mail-Adresse des Vereins in `supabase/functions/_shared/club.ts` stimmen noch
- [ ] Verträge zur Auftragsverarbeitung mit Supabase und Brevo liegen vor
- [ ] Zertifikat ist freigegeben (Text in `src/certificates/certificateTemplate.ts`, dort steht auch die E-Mail-Adresse für die Echtheitsprüfung aus `club.ts`)
- [ ] Mindestens zwei Admins können sich anmelden
- [ ] Zugänge zu Domain, GitHub, Supabase und Brevo kennen mindestens zwei Personen
- [ ] Unter „Verein“ stehen Vereinsadresse, WhatsApp-Link, Ansprechpartner und Satzung

## 9. Läuft alles?
Einmal komplett mit zwei Handys, möglichst iPhone und Android:
- [ ] Admin legt ein Event an, die Redaktion ergänzt Texte und veröffentlicht
- [ ] Mitglied sagt zu und speichert den Termin im Kalender
- [ ] Mitglied scannt den QR-Code mit der Handykamera, ein zweites in der App
- [ ] Punkte erscheinen unter „Meine Punkte“
- [ ] Nach dem Ende ein Recap mit Bild: Das Mitglied sieht ihn
- [ ] Auf GitHub sind unter **Actions** beide Abläufe grün
- [ ] Aufsteller ist mit der **neuen** Adresse gedruckt (Verwalten → „Aufsteller“) und ein Scan damit klappt. Die Adresse der App steckt im QR-Code, alte Ausdrucke wegwerfen.

Danach das Test-Event löschen (vorher die Check-ins) und die Mitglieder einladen.

**Wichtig für alle, die schon getestet haben:** Die App unter der neuen Adresse ist für das Handy eine neue App. Altes Symbol vom Startbildschirm entfernen, neue Adresse öffnen, anmelden und wieder zum Startbildschirm hinzufügen.

## Später: Benachrichtigungen per Mail
Hinweise zu Zertifikaten erscheinen bisher nur in der App. Der Versand per Mail ist vorbereitet, die Schritte stehen oben in `supabase/functions/send-emails/index.ts`. Er braucht einen API-Schlüssel von Brevo und einen regelmäßigen Aufruf. Vorher den Datenschutztext ergänzen: Brevo bekäme dann auch den Namen und die Zertifikatsnummer.
