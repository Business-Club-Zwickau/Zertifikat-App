# Mitglieder-App des Business Club Zwickau

Hier fängst du an, wenn du dich um die Technik kümmerst.

| Du willst … | Lies |
|---|---|
| die App einrichten, starten, veröffentlichen | diese Datei |
| den Code verstehen und ändern | [ARCHITEKTUR.md](ARCHITEKTUR.md) |
| verstehen, wie alles zusammenhängt, ohne Informatiker zu sein | [LERNSKRIPT.md](LERNSKRIPT.md) |
| wissen, welche Regeln gelten (Punkte, Rechte, Datenschutz, Gestaltung) | [CLAUDE.md](CLAUDE.md), verbindlich für Menschen und KI |
| wissen, was fertig und was offen ist | [STAND.md](STAND.md) |
| die App bedienen (Vorstand, Redaktion) | [BETRIEB.md](BETRIEB.md) |
| auf die Vereinsdomain umziehen, Mails einrichten | [UMZUG_DOMAIN.md](UMZUG_DOMAIN.md) |

**Dieses Repository ist öffentlich.** Namen, Adressen, WhatsApp-Link, Bilder, Dokumente und Passwörter gehören nie hierher. Ausnahme: Anschrift und E-Mail des Vereins, sie sind Pflicht im Datenschutztext.

## In Kürze
- **App:** React und TypeScript in `src/`, gebaut mit Vite, ausgeliefert von GitHub Pages.
- **Datenbank, Anmeldung, Dateien:** Supabase, Region EU. Alle Regeln und Rechte stehen als Migrationen in `supabase/migrations`.
- **Einladungen:** Supabase-Funktion `invite-member`. `send-emails` ist vorbereitet, aber noch aus.
- **Löschfristen:** Die Datenbank ruft jede Nacht die Supabase-Funktion `cleanup` auf (Erweiterungen `pg_cron` und `pg_net`). Den Zugangsschlüssel dafür erzeugt die Datenbank selbst, er steht nur in `private.cleanup_access`.

Oft gesucht:
| Was | Wo |
|---|---|
| Name von Verein und App | `supabase/functions/_shared/club.ts` (auch in `supabase/templates`, ein Test meldet Abweichungen) |
| Text und Layout des Zertifikats | `src/certificates/certificateTemplate.ts`, Wortlaut der Einzelposten in `src/certificates/certificateItems.ts` |
| Rahmen, Wellen und Logo des Zertifikats | `certificate-background/`, siehe unten |
| Datenschutztext | `src/legal/Privacy.tsx`, Stand-Datum in `supabase/functions/_shared/club.ts` |
| Löschfristen | Tabelle `retention_periods`, nur mit neuer Migration ändern, zusammen mit dem Datenschutztext |
| Impressum (noch leer) | `src/legal/Imprint.tsx` |
| Name, Anschrift und E-Mail des Vereins im Datenschutztext | `supabase/functions/_shared/club.ts` |
| Texte der Benachrichtigungen | `supabase/functions/_shared/notifications.ts` |
| Punktwerte | Tabelle `point_values` in der Datenbank, nur mit neuer Migration ändern |
| Logo in der Kopfzeile | `src/logo.svg` (Fassung „Logo WR“, ohne leeren Rand) |
| App-Symbol | `public/` (`icon-maskable-512.png` hat mehr Rand, weil Android es rund zuschneidet) |

## Einrichten
Nötig sind [Node.js](https://nodejs.org) (Version 24) und Git.

```
git clone https://github.com/Business-Club-Zwickau/Zertifikat-App.git
cd Zertifikat-App
npm ci
```

Danach `.env.example` als `.env` kopieren und die Werte aus Supabase eintragen (Project Settings → API Keys). Nur den **öffentlichen** Schlüssel (publishable) verwenden. `.env` wird nie hochgeladen.

## Lokal starten
```
npm run dev
```
Die App läuft dann unter http://localhost:5173.

**Vorsicht:** Mit den Werten der echten Datenbank in `.env` gilt alles, was du dort änderst, auch für die Mitglieder. Zum Entwickeln nimm ein eigenes Testprojekt.

## Testprojekt anlegen (empfohlen)
Der Gratis-Tarif von Supabase erlaubt zwei Projekte. So probierst du gefahrlos aus:
1. Zweites Projekt anlegen, wie unten bei „In ein neues Supabase-Projekt umziehen“, Schritte 1 bis 4.
2. Dessen Adresse und öffentlichen Schlüssel in die lokale `.env` eintragen, nicht bei GitHub.
3. Erfundene Daten einspielen: `npx supabase db query --remote --file supabase/vorfuehrdaten.sql`

Prüfe vor jedem `db push`, mit welchem Projekt du verbunden bist: `npx supabase projects list` zeigt es an. Mit `npx supabase link --project-ref <Projekt-ID>` wechselst du.

## Prüfen
```
npm test
npm run build
```
Die Tests spielen alle Migrationen in eine Datenbank im Arbeitsspeicher ein und prüfen Punkteregeln und Zugriffsrechte je Rolle. Sie berühren die echte Datenbank nicht.

Einheitliche Schreibweise (Einstellungen in `.prettierrc.json`):
```
npx prettier@3 --write src tests supabase/functions
```

## Datenbank ändern
Bestehende Migrationen nie ändern, immer eine neue Datei in `supabase/migrations` anlegen (Name mit Datum und Uhrzeit vorn). Einmalig verbinden, die Projekt-ID steht in der Adresse des Dashboards:

```
npx supabase login
npx supabase link --project-ref <Projekt-ID>
```

Danach einspielen, immer **vor** dem Hochladen der App:

```
npm test
npx supabase db push
```

Supabase lehnt aus der App jedes `update` und `delete` ohne `where` ab, auch in Datenbankfunktionen. Ein Test achtet darauf.

## Einstellungen und Funktionen
```
npx supabase config diff
npx supabase config push
npx supabase functions deploy invite-member --use-api
npx supabase functions deploy cleanup --use-api
```
Nach dem ersten Hochladen von `cleanup` einmal in der App unter Verwalten → „Löschfristen“ auf „Jetzt ausführen“ tippen. Dabei merkt sich die Datenbank die Adresse der Funktion, ab dann läuft es jede Nacht.

`config push` liest `supabase/config.toml` und die Adresse der App (`APP_URL`) aus `.env`. Lies vorher die Vorschau von `config diff`. Offene Registrierung (`enable_signup`) muss aus bleiben.

## Hintergrund des Zertifikats ändern
Rahmen, Wellen und Logo liegen fertig in `src/certificates/certificateBackground.pdf`. Nach einer Änderung an `certificate-background/background.svg` oder `src/logo-name.svg` diese Datei neu erzeugen: `certificate-background/background.html` in Edge oder Chrome öffnen, als PDF drucken (A4, ohne Ränder, ohne Kopf- und Fußzeilen, mit Hintergrundgrafiken) und unter dem alten Namen speichern.

## Veröffentlichen
Jeder Push auf `main` startet auf GitHub „App veröffentlichen“: Tests, Bauen, Ausliefern. Schlägt ein Test fehl, bleibt die alte Fassung online. Den Lauf siehst du unter **Actions**.

Einmalig nötig (Settings im Repository):
- Pages → Source: „GitHub Actions“
- Secrets and variables → Actions → **Variables**: `VITE_SUPABASE_URL` und `VITE_SUPABASE_PUBLISHABLE_KEY`

„Datenbank wach halten“ läuft alle 3 Tage, damit das Gratisprojekt nicht pausiert.

## In ein neues Supabase-Projekt umziehen
1. Projekt in der EU anlegen, `link` und `db push` wie oben. Damit sind Tabellen, Rechte und Speicher da.
2. `.env` und die Variablen bei GitHub anpassen, dann `config push` und beide Funktionen hochladen (siehe oben).
3. Ersten Admin im SQL-Editor anlegen: `insert into members (name, email, role) values ('Name', 'adresse', 'admin');`
4. Unter Authentication → Users → „Add user“ mit derselben Adresse ein Konto anlegen und danach in der App über „Passwort vergessen“ ein eigenes Passwort wählen.
5. Nach der ersten Anmeldung unter „Löschfristen“ einmal „Jetzt ausführen“.

Vorhandene Daten ziehen dabei nicht mit um.
