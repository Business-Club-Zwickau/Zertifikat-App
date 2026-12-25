# Architektur

Für Entwicklerinnen, Entwickler und KI-Assistenten, die an der App weiterarbeiten. Erst [README.md](README.md) (einrichten, starten, veröffentlichen), dann diese Datei. Die fachlichen Regeln stehen in [CLAUDE.md](CLAUDE.md), sie sind verbindlich. Ohne Vorwissen hilft [LERNSKRIPT.md](LERNSKRIPT.md).

Tabellen, Funktionen und Ordner, die hier fehlen, meldet `tests/db/architecture.test.ts`.

## Überblick
```mermaid
flowchart LR
  subgraph Geraet["Handy oder PC"]
    App["App im Browser<br/>src/"]
  end
  Pages["GitHub Pages<br/>liefert die App aus"] --> App
  App -- "lesen, schreiben" --> DB
  App -- "Bilder, PDFs" --> Files
  App -- "anmelden" --> Auth
  App -- "einladen, löschen" --> Fn
  subgraph Supabase["Supabase (Irland)"]
    Auth["Anmeldung"]
    DB[("Postgres<br/>Regeln und Rechte")]
    Files["Speicher<br/>content, certificates"]
    Fn["Funktionen<br/>supabase/functions"]
    DB -- "jede Nacht" --> Fn
    Fn --> DB
    Fn --> Files
  end
```

Es gibt keinen eigenen Server. Die App spricht direkt mit Supabase. Daraus folgt der wichtigste Grundsatz:

**Alles, was sicher sein muss, steht in der Datenbank.** Die App im Browser kann jeder verändern. Sie blendet aus, was jemand nicht darf, aber verhindern muss es die Datenbank.

## Ordner
| Ordner | Inhalt |
|---|---|
| `src/` | `main.tsx` startet, `App.tsx` entscheidet zwischen Anmeldung und App, `Home.tsx` wählt die Seite, `StartPage.tsx`, `TabBar.tsx`, `styles.css` |
| `src/account/` | Anmelden, Passwort wählen, „Angemeldet bleiben“, Rollen, Knopf „App laden“ (`install.ts`) |
| `src/events/` | Event-Liste, Event-Seite, Zusage, Recap, Kalenderdatei |
| `src/checkin/` | QR-Code zeigen, scannen und einlösen |
| `src/points/` | Punktestand, Verlauf, Benachrichtigungen |
| `src/certificates/` | Text, Layout und PDF des Zertifikats, Hochladen der Scans |
| `src/club/` | Bereich „Verein“ |
| `src/legal/` | Datenschutz und Impressum |
| `src/admin/` | alles hinter „Verwalten“, eine Datei je Seite, Einstieg `AdminArea.tsx` |
| `src/shared/` | Bausteine für alle: Seiten und Listen (`ui.tsx`), Formulare (`forms.tsx`), Laden (`useLoad.ts`), Fehlertexte (`errors.ts`), Datum (`format.ts`), Zugang zu Supabase (`supabase.ts`) |
| `supabase/migrations/` | die Datenbank als Folge von Änderungen |
| `supabase/functions/` | `invite-member`, `cleanup`, `send-emails` (noch aus), gemeinsame Texte in `_shared` |
| `supabase/templates/` | Mailtexte |
| `tests/`, `tests/db/` | Tests der App und der Datenbank |

Dateinamen: `...Page.tsx` ist eine Seite, `.tsx` enthält Oberfläche, `.ts` reine Logik oder Datenzugriff. Reine Logik liegt getrennt, damit sie sich testen lässt.

## So arbeitet die App
- **Adressen:** Alles hinter `#` in der Adresse bestimmt die Seite (`src/shared/useHash.ts`), z. B. `#events/<id>`. `Home.tsx` verteilt die Mitgliederseiten, `AdminArea.tsx` die Verwaltung. Es gibt keine Router-Bibliothek.
- **Laden:** `useLoad(laden, id)` liefert `loading`, `failed` oder `ready` samt `reload`. Jede Seite beginnt damit und zeigt bis dahin `<Pending>`. Einen gemeinsamen Datenspeicher gibt es nicht, jede Seite lädt selbst.
- **Speichern:** `ActionForm` und `ActionButton` sperren den Knopf, zeigen Erfolg oder Fehler und übersetzen Fehler über `describeError`. Danach `reload()`.
- **Datenbankaufrufe** enden mit `.throwOnError()`. Die Typen stehen von Hand neben der Abfrage: Wer eine Spalte ändert, sucht in `src/` nach ihrem Namen.
- **Fehlermeldungen der Datenbank:** `raise exception '…'` in einer Datenbankfunktion erscheint wörtlich in der App (Code `P0001`), also deutsch und verständlich formulieren.
- **Dateien:** erst hochladen, dann in der Datenbank eintragen. Beim Löschen erst die Datei, dann der Eintrag. Die Datenbank verweigert die falsche Reihenfolge, damit nichts verwaist.

## Datenbank
Der heutige Stand ergibt sich aus allen Migrationen zusammen. `public` ist für die App erreichbar, `private` nicht.

### Tabellen
| Tabelle | Inhalt | Ändern darf |
|---|---|---|
| `members` | Mitglieder: Name, E-Mail, Rolle, aktiv, Austritt, sammelt Punkte. `auth_user_id` verbindet mit dem Anmeldekonto | Admin |
| `events` | Titel, Art, Termin, Check-in-Fenster. Alles, was über Punkte entscheidet | Admin |
| `event_details` | Texte zum Event, Recap, veröffentlicht oder Entwurf (1:1 zu `events`) | Redaktion |
| `event_files` | Bilder und PDFs eines Events, Pfad im Speicher `content` | Redaktion |
| `rsvps` | Zusagen | jeder für sich, über `set_rsvp` |
| `attendances` | Teilnahmen mit Punkten. Ohne `event_id` ist es eine Sonderbuchung | Check-in oder Admin |
| `contributions` | bestätigte Mitarbeit je Semester | Admin |
| `semesters`, `teams`, `team_members` | Semester, Projektteams und wer dazugehört | Admin |
| `point_values` | Arten und ihre Punkte | per Migration (die App bietet es nicht an) |
| `certificates` | Zertifikate mit Nummer, verbrauchten Punkten, Einträgen (`items`) und Scan | nur über Funktionen |
| `certificate_records` | Echtheitsnachweis: Nummer, Name, Datum. Bleibt ohne Mitglied bestehen | entsteht von selbst |
| `notifications` | Hinweise zu Zertifikaten | entsteht von selbst |
| `club_settings`, `club_contacts`, `club_documents` | Bereich „Verein“ | Admin |
| `club_contact_details` | Telefonnummer und Porträt, sichtbar nur mit Datum der Einwilligung | Admin |
| `retention_periods` | Löschfristen | nur per Migration |
| `cleanup_runs` | Protokoll der Löschläufe | Funktion `cleanup` |

`member_balances` ist eine Sicht: Sie rechnet den Punktestand jedes Mal aus den Buchungen aus. Es gibt keinen gespeicherten Punktestand, der falsch werden könnte.

Nicht erreichbar von außen: `private.event_secrets` (Geheimnis für den wechselnden Code), `private.stand_code` (Code des Aufstellers), `private.checkin_tickets` (15 Minuten gültige Einlass-Tickets), `private.certificate_counter` (laufende Nummern), `private.cleanup_access` (Schlüssel und Adresse der Löschfunktion).

### Funktionen
| Funktion | Zweck |
|---|---|
| `scan_checkin_code` | tauscht einen gescannten Code gegen ein Ticket. Einzige Funktion, die ohne Anmeldung geht |
| `check_in` | löst das Ticket ein und bucht die Punkte |
| `checkin_display` | wechselnder Code und Zahlen für die Leinwand |
| `stand_code`, `renew_stand_code` | Code des Aufstellers lesen, austauschen |
| `set_rsvp`, `rsvp_count` | zu- und absagen, Zahl der Zusagen ohne Namen |
| `needs_password` | hat das Mitglied schon ein eigenes Passwort? |
| `create_certificate` | prüft Punkte, vergibt die Nummer, verbucht 100 Punkte |
| `attach_certificate_scan`, `cancel_certificate` | Scan eintragen (damit ausgestellt), stornieren |
| `cleanup_key_valid`, `cleanup_begin`, `cleanup_due`, `cleanup_image`, `cleanup_member`, `cleanup_rows`, `cleanup_finish` | Schritte des nächtlichen Löschens, nur für die Funktion `cleanup` |

Viele Regeln hängen als Auslöser (Trigger) an den Tabellen, etwa: Punkte aus der Punktetabelle übernehmen, letzten Admin schützen, Check-ins nur bei veröffentlichten Events, Punkte nicht unter null. Suche im Ordner `supabase/migrations` nach `create trigger` und nimm die **neueste** Fassung einer Funktion: Spätere Migrationen ersetzen frühere mit `create or replace`.

### Rechte
Jede Tabelle hat zwei Sperren: Rechte auf Tabelle und Spalten (`grant`) und Regeln je Zeile (Row Level Security). Die Regeln nutzen `private.is_admin()`, `private.is_editor()` und `private.current_member_id()`. Redaktion darf Texte, aber keine punkterelevanten Felder ändern. Deshalb sind `events` und `event_details` getrennt.

Die Funktionen auf dem Server arbeiten als `service_role`. Diese Rolle überspringt die Zeilenregeln, braucht aber trotzdem `grant`. Sie hat nur, was sie braucht (Migration `function_access`).

## Die vier wichtigen Abläufe
1. **Einladung:** Admin legt `members` an → Funktion `invite-member` → Supabase schickt die Mail → Konto entsteht, ein Trigger verbindet es über die E-Mail-Adresse → das Mitglied wählt ein Passwort.
2. **Check-in:** QR-Code öffnet `…/?c=<code>` → `scan_checkin_code` prüft Code und Zeit, gibt ein Ticket → bei Bedarf Anmeldung → `check_in` bucht. Das Ticket überbrückt die Anmeldung, weil der Code sich inzwischen ändert.
3. **Zertifikat:** `member_balances` meldet „möglich“ → `create_certificate` → die PDF entsteht im Browser (`src/certificates/certificatePdf.ts`) → Scan hochladen → `attach_certificate_scan` → das Mitglied kann herunterladen.
4. **Löschen:** `pg_cron` ruft um 2:17 Uhr UTC `private.start_cleanup()` → Funktion `cleanup` → fällige Dateien, dann Einträge löschen → Ergebnis in `cleanup_runs`. Die Datenbank prüft jede Frist selbst noch einmal.

## Typische Änderungen
**Text ändern:** in `src/` nach dem Wortlaut suchen.

**Neue Seite in der Verwaltung:** Datei in `src/admin/` nach dem Vorbild von `ExportPage.tsx`, Adresse in `AdminArea.tsx` (`ADMIN_PAGES` und `switch`), Zeile in `AdminMenu.tsx`.

**Neues Textfeld am Event:**
1. Migration: `alter table public.event_details add column … text not null default '';` und `grant update (…) on public.event_details to authenticated;`
2. `src/events/events.ts`: Typ `EventDetails` und `CONTENT_COLUMNS`
3. Eingabe in `src/admin/EventAdminPage.tsx`, Anzeige in `src/events/EventPage.tsx`

**Punktwert ändern oder neue Art:** Migration mit `update` oder `insert` auf `point_values`. Alte Buchungen behalten ihre Punkte.

**Neue Tabelle:** Migration mit `create table`, dann `revoke all … from public, anon, authenticated`, gezielte `grant`, `enable row level security` und Regeln. Danach ein Test je Rolle nach dem Vorbild `tests/db/club-area.test.ts` und eine Zeile in dieser Datei.

**Löschfrist ändern:** Migration auf `retention_periods`, zugleich der Datenschutztext (`src/legal/Privacy.tsx`) und `BETRIEB.md`. Den Text gibt der Vorstand frei.

**Reihenfolge beim Veröffentlichen:** erst `npx supabase db push`, dann Funktionen hochladen, dann `git push`. Die neue App darf nie auf eine alte Datenbank treffen.

## Tests
`npm test` baut für jede Testdatei eine Postgres-Datenbank im Arbeitsspeicher (PGlite) aus den echten Migrationen auf. `tests/db/supabase-stub.sql` ersetzt, was sonst Supabase mitbringt. `tests/db/helpers.ts` führt Abfragen als Mitglied, Redaktion, Admin oder ohne Anmeldung aus.

- `all-access.test.ts` prüft **alle** Tabellen und Funktionen auf offene Rechte, auch künftige.
- `rules.test.ts` enthält die Prüffälle zu den Punkten aus `CLAUDE.md`.
- `demo-data.test.ts` prüft die beiden Skripte für Vorführdaten und das Löschen der Testdaten.
- `function-access.test.ts` prüft die Rechte der Serverfunktionen.

Nicht abgedeckt: Oberfläche im Browser, echte Mails, Kamera, `pg_cron` und die Dateien `index.ts` der Funktionen (sie laufen nur bei Supabase). Nach einer Änderung daran von Hand prüfen.

## Stolperfallen
- Supabase lehnt aus der App `update` und `delete` ohne `where` ab, auch in Funktionen.
- Neue Tabellen sind für niemanden offen, auch nicht für die Serverfunktionen. Fehlt ein Recht, steht im Protokoll `permission denied for table …`.
- Uhrzeiten liegen in UTC in der Datenbank, angezeigt und eingegeben wird deutsche Zeit (`src/shared/format.ts`).
- Mit „Angemeldet bleiben“ liegt die Anmeldung im `localStorage`, sonst im `sessionStorage`. Tabs melden sich An- und Abmeldungen gegenseitig (`src/account/session.ts`).
- Auf Windows schneidet `npx supabase db query "…"` mehrzeiliges SQL nach der ersten Zeile ab. Nimm `--file`.

## Fehler suchen
1. Meldung in der App lesen. „Fehler in der App“ nennt Code und Text der Datenbank.
2. `npx supabase logs --remote --since 1h --level error` zeigt Datenbank und Funktionen.
3. Löschläufe: Verwalten → „Löschfristen“. Veröffentlichung: GitHub → Actions.
4. Fehler zuerst mit einem Test in `tests/db` nachstellen, dann beheben.
