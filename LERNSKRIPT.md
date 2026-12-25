# Lernskript: So ist die App aufgebaut

Für alle, die keine Informatiker sind und trotzdem verstehen wollen, was wo steht und warum. Du musst nichts auswendig lernen. Lies die Kapitel 1 bis 3 am Stück, den Rest dann, wenn du ihn brauchst.

## 1. Die App in fünf Minuten
Die App besteht aus vier Teilen. Sie liegen an verschiedenen Orten.

```
  Dein Handy                GitHub
  zeigt die App   <------   bewahrt den Code auf und liefert die App aus
      |
      |  fragt nach Daten, schickt Änderungen
      v
  Supabase
  Anmeldung  |  Datenbank  |  Dateien  |  Funktionen
```

| Teil | Aufgabe | Wo |
|---|---|---|
| **Oberfläche** | alles, was du siehst und antippst | läuft auf dem Handy, im Browser |
| **Datenbank** | merkt sich Mitglieder, Events, Punkte und prüft alle Regeln | Supabase, Rechenzentrum in Irland |
| **Dateien** | Bilder, Dokumente, unterschriebene Zertifikate | Supabase |
| **Funktionen** | kleine Programme für Dinge, die kein Handy darf: einladen und nachts löschen | Supabase |

**GitHub** ist das Archiv für den Code und zugleich die Stelle, von der die Handys die App laden. **Supabase** ist ein Dienst, der Datenbank, Anmeldung und Dateien fertig bereitstellt. Einen eigenen Server hat der Verein nicht. Deshalb muss auch niemand einen warten.

Auf GitHub liegt nur der Code, für jeden lesbar. Namen, Punkte und Bilder liegen nur bei Supabase, geschützt durch die Anmeldung.

**Warum eine Web-App und keine aus dem App-Store?** Sie läuft auf jedem Handy, kostet keine Store-Gebühren, und eine Änderung ist nach wenigen Minuten bei allen.

## 2. Die eine Idee, die alles erklärt
**Die Oberfläche ist freundlich, die Datenbank ist streng.**

Was auf einem Handy läuft, kann ein geschickter Mensch verändern. Er könnte einen versteckten Knopf wieder sichtbar machen. Deshalb verlässt sich die App nie darauf, dass die Oberfläche etwas verhindert. Jede wichtige Regel steht in der Datenbank:

- Du siehst nur deine eigenen Punkte.
- Einchecken geht nur im Zeitfenster und nur einmal.
- Kein Admin erstellt sein eigenes Zertifikat.

Stell dir einen Schalter mit einer Angestellten dahinter vor. Die Oberfläche ist das Formular, das du ausfüllst. Die Datenbank ist die Angestellte: Sie prüft jedes Mal, wer du bist und ob das erlaubt ist. Ein gefälschtes Formular hilft dir nicht.

Daran erkennst du auch, wo eine Änderung hingehört. Soll etwas anders **aussehen** oder heißen, betrifft es die Oberfläche. Soll etwas anders **erlaubt** sein oder anders zählen, betrifft es die Datenbank.

## 3. Drei Wege durch die App
### Mia öffnet die App
1. Das Handy lädt die App von GitHub.
2. Die App fragt Supabase: Ist hier schon jemand angemeldet? Wenn nicht, kommt die Anmeldeseite.
3. Danach fragt sie die Datenbank nach Mias Punkten und den nächsten Events.
4. Die Datenbank prüft, dass es wirklich Mia ist, und antwortet.
5. Die App macht aus der Antwort die Startseite.

*Im Code:* `src/App.tsx` entscheidet zwischen Anmeldung und App, `src/Home.tsx` wählt die Seite, `src/StartPage.tsx` zeigt sie.

### Mia checkt ein
1. Der QR-Code enthält nur eine Adresse mit einem Code am Ende.
2. Die App schickt den Code an die Datenbank. Die prüft: Ist er echt? Ist gerade Check-in-Zeit?
3. Wenn ja, bekommt Mia ein Ticket, das 15 Minuten gilt. So bleibt Zeit, sich erst noch anzumelden.
4. Die Datenbank löst das Ticket ein, prüft auf doppelten Check-in und schreibt die Teilnahme mit den Punkten auf.

*Im Code:* `src/checkin/CheckIn.tsx`, in der Datenbank die Funktionen `scan_checkin_code` und `check_in`.

### Der Vorstand stellt ein Zertifikat aus
1. Die Datenbank rechnet aus, wer 100 anrechenbare Punkte hat.
2. Ein Admin tippt auf „Zertifikat erstellen“. Die Datenbank prüft noch einmal, vergibt die Nummer und zieht 100 Punkte ab.
3. Die PDF entsteht im Browser des Admins.
4. Der unterschriebene Scan wird hochgeladen. Erst jetzt kann Mia ihn herunterladen.

*Im Code:* `src/admin/CertificatesPage.tsx` für die Seite, der Ordner `src/certificates/` für die PDF, in der Datenbank `create_certificate`.

## 4. Führung durch die Ordner
### Ganz oben
| Datei oder Ordner | Wozu |
|---|---|
| `src/` | die Oberfläche |
| `supabase/` | Datenbank, Funktionen, Mailtexte |
| `tests/` | automatische Prüfungen |
| `public/` | die App-Symbole |
| `certificate-background/` | Vorlage für den Rahmen des Zertifikats |
| `.github/workflows/` | was GitHub von selbst erledigt |
| `archiv/` | alte Unterlagen, nicht mehr gültig |
| `package.json` | Liste der fremden Bausteine, die wir benutzen |
| Dateien mit `.md` | Anleitungen, siehe Kapitel 9 |

Einige Dateien daneben sind reine Einstellungen für die Werkzeuge. Die brauchst du nie anzufassen.

Nur auf deinem Rechner gibt es außerdem `node_modules/` (die heruntergeladenen Bausteine) und `.env` (Adresse und Schlüssel der Datenbank).

### Die Oberfläche: `src/`
Die Ordner heißen wie die Bereiche der App:

| Ordner | In der App |
|---|---|
| `src/account/` | Anmelden, Passwort |
| `src/events/` | Events, Zusage, Recap |
| `src/checkin/` | QR-Code scannen und anzeigen |
| `src/points/` | Meine Punkte, Hinweise |
| `src/certificates/` | Zertifikat: Text, Layout, PDF |
| `src/club/` | Verein |
| `src/legal/` | Datenschutz, Impressum |
| `src/admin/` | alles unter „Verwalten“ |
| `src/shared/` | Bausteine, die alle benutzen: Listen, Formulare, Fehlertexte |

`src/styles.css` legt fest, wie alles aussieht: Farben, Abstände, Schrift.

An der Endung erkennst du, was drinsteckt:
- `.tsx`: etwas zum Ansehen, eine Seite oder ein Teil davon
- `.ts`: reine Logik, zum Beispiel „Was ist das nächste Event?“
- `.css`: Aussehen
- `.sql`: Anweisungen an die Datenbank

Die Namen im Code sind englisch, weil das üblich ist und jeder Entwickler sich so zurechtfindet. Alles, was du in der App liest, ist deutsch.

### Eine Datei von innen
So sieht ein Stück aus `src/points/Score.tsx` aus. Es zeigt die große Punktzahl:

```
const total = totalPoints(balance)
return (
  <section className="panel score">
    <p className="score-number">
      <strong>{total}</strong> {total === 1 ? 'Punkt' : 'Punkte'}
    </p>
  </section>
)
```

- `total` ist die ausgerechnete Summe.
- Was in spitzen Klammern steht, beschreibt, was auf dem Bildschirm erscheint.
- Was in geschweiften Klammern steht, wird ausgerechnet: hier die Zahl und ob es „Punkt“ oder „Punkte“ heißt.
- `className` verbindet mit dem Aussehen in `src/styles.css`.

Aus vielen solchen Stücken ist die ganze Oberfläche zusammengesetzt. Das Werkzeug dafür heißt React.

## 5. Die Datenbank
### Tabellen
Eine Tabelle ist wie ein Blatt in Excel: Spalten mit festen Namen, eine Zeile je Eintrag. Die wichtigsten:

| Tabelle | Eine Zeile ist |
|---|---|
| `members` | ein Mitglied |
| `events` | ein Event mit Termin und Art |
| `event_details` | die Texte dazu |
| `rsvps` | eine Zusage |
| `attendances` | eine Teilnahme mit Punkten |
| `contributions` | eine bestätigte Mitarbeit |
| `point_values` | eine Art und ihre Punkte, zum Beispiel Workshop: 5 |
| `certificates` | ein Zertifikat |

Tabellen verweisen aufeinander. Eine Teilnahme enthält nicht den Namen von Mia, sondern ihre Nummer. Ändert sich der Name, stimmt trotzdem alles.

**Der Punktestand steht nirgends.** Die Datenbank rechnet ihn jedes Mal aus den Buchungen aus. So kann er nie von den Buchungen abweichen.

**Warum sind Termin und Texte getrennt?** Die Redaktion darf Texte ändern, aber nichts, was über Punkte entscheidet. Mit zwei Tabellen lässt sich das sauber trennen.

### Migrationen: das Tagebuch der Datenbank
In `supabase/migrations/` liegt der Bauplan der Datenbank, als Folge von Änderungen mit Datum im Namen. Spielt man alle der Reihe nach ab, entsteht die Datenbank von Grund auf neu.

Eine alte Migration wird nie geändert. Wer etwas ändern will, schreibt eine neue. Sonst weiß niemand mehr, welcher Stand bei Supabase gilt.

In den Migrationen steht nur der Aufbau. Die Daten selbst, also Mitglieder und Punkte, stehen nicht darin.

### Rollen
| Rolle | Darf |
|---|---|
| Mitglied | Veröffentlichtes lesen, eigene Punkte sehen |
| Redaktion | zusätzlich Texte, Bilder, Recaps |
| Admin | alles, außer das eigene Zertifikat erstellen |

Welche Rolle jemand hat, steht in `members`. Bei jeder Anfrage schlägt die Datenbank dort nach.

## 6. Wo liegt was Geheimes?
- **Passwörter** kennt nur die Anmeldung von Supabase, und auch die nur unlesbar verschlüsselt. Niemand kann sie nachsehen.
- **Der öffentliche Schlüssel** der Datenbank steckt in der App. Das ist so gedacht. Er öffnet nur den Schalter aus Kapitel 2, geprüft wird dahinter.
- **Der geheime Schlüssel** umgeht diese Prüfung. Er gehört nur in die Funktionen bei Supabase. Kopiere ihn nie in eine Datei, einen Chat oder zu GitHub.
- **Dein Zugang zu Supabase** ist der Generalschlüssel. Wer ihn hat, sieht alles. Sichere ihn mit einem guten Passwort und der Zwei-Faktor-Anmeldung.

## 7. So kommt eine Änderung zu den Mitgliedern
```
ändern  ->  prüfen  ->  Commit  ->  Push  ->  GitHub prüft und baut  ->  online
```

1. **Ändern** auf deinem Rechner. Unter `localhost:5173` siehst du das Ergebnis nur für dich.
2. **Prüfen:** Die Tests laufen durch.
3. **Commit:** ein Speicherstand mit kurzer Beschreibung. Zu jedem kann man zurück.
4. **Push:** Die Speicherstände gehen zu GitHub.
5. GitHub testet noch einmal, baut die App und stellt sie online. Schlägt ein Test fehl, bleibt die alte Fassung online.

Betrifft die Änderung auch die Datenbank, kommt sie zuerst dran. Sonst fragt die neue App nach etwas, das es noch nicht gibt.

**Achtung:** Auch unter `localhost` arbeitest du mit der echten Datenbank, solange in `.env` ihre Adresse steht. Ein Event, das du dort löschst, ist wirklich weg. Zum Üben gibt es das Testprojekt, siehe [README.md](README.md).

### Was sind Tests?
Kleine Programme, die Regeln nachprüfen. Zum Beispiel: „Nur mit Teilnahme gibt es nie ein Zertifikat“ oder „Ein Mitglied sieht keine fremden Punkte“. Sie laufen in einer Übungsdatenbank, nicht in der echten. Macht eine Änderung etwas anderes kaputt, fällt es hier auf und nicht erst beim Mitglied.

## 8. Was von selbst läuft
| Wann | Was | Wo nachsehen |
|---|---|---|
| jede Nacht | Abgelaufenes löschen, zum Beispiel Zusagen vier Wochen nach dem Event | in der App: Verwalten → Löschfristen |
| alle drei Tage | GitHub fragt kurz die Datenbank an, damit das Gratisprojekt nicht pausiert | GitHub → Actions |
| nach jedem Push | App prüfen, bauen, online stellen | GitHub → Actions |

## 9. Welche Anleitung wofür?
| Datei | Für wen |
|---|---|
| [BETRIEB.md](BETRIEB.md) | Vorstand und Redaktion: die App bedienen |
| [LERNSKRIPT.md](LERNSKRIPT.md) | dich, gerade eben |
| [README.md](README.md) | Technik: einrichten, starten, veröffentlichen |
| [ARCHITEKTUR.md](ARCHITEKTUR.md) | Entwickler und KI: Aufbau im Detail |
| [CLAUDE.md](CLAUDE.md) | die verbindlichen Regeln: Punkte, Rechte, Datenschutz, Gestaltung |
| [STAND.md](STAND.md) | was fertig ist, was fehlt, Ideen für später |
| [UMZUG_DOMAIN.md](UMZUG_DOMAIN.md) | Umzug auf die Vereinsdomain, Mailversand |

## 10. Wenn du etwas ändern willst
| Ich will … | Dann |
|---|---|
| ein Event, eine Rolle, einen Ansprechpartner ändern | in der App, dafür braucht es keinen Code |
| einen Text oder eine Farbe in der App ändern | Oberfläche, kleine Änderung |
| den Text des Zertifikats ändern | `src/certificates/certificateTemplate.ts` |
| Punktwerte oder Löschfristen ändern | Datenbank, neue Migration. Bei Fristen auch der Datenschutztext |
| ein neues Feld oder einen neuen Bereich | Datenbank und Oberfläche, größere Änderung |

### So arbeitest du mit einer KI weiter
Öffne den Projektordner und beschreibe, **was** du willst, nicht wie. Die Regeln liest sie selbst aus `CLAUDE.md`. Gute Aufträge klingen so:

- „Auf der Event-Seite soll unter dem Ort ein Link zur Karte stehen. Schlag erst einen Plan vor.“
- „Beim Speichern eines Recaps kommt diese Meldung: … Finde die Ursache und behebe sie.“
- „Erklär mir in einfachen Worten, was `src/events/events.ts` macht. Ändere nichts.“

Achte darauf, dass sie dich fragt, bevor sie Daten löscht. Lass dir am Ende sagen, was sie getestet hat.

### Wenn etwas kaputt ist
1. Meldung abfotografieren. Die meisten sagen schon, was zu tun ist.
2. Bei allen oder nur bei einer Person? Eine Person: meist Anmeldung oder Rolle. Alle: weiter mit 3.
3. Lässt sich gar nichts laden? In Supabase nachsehen, ob das Projekt pausiert.
4. Seit der letzten Änderung? GitHub → Actions zeigt, ob der letzte Lauf rot ist.

Häufige Fälle mit Lösung stehen in [BETRIEB.md](BETRIEB.md).

## 11. Zum Ausprobieren
Nur ansehen, dabei geht nichts kaputt:
1. **Finde einen Knopf im Code.** Öffne das Repository auf GitHub und suche nach „Doch nicht dabei“. Du landest in `src/events/EventParts.tsx`.
2. **Sieh dir eine Tabelle an.** Supabase → Table Editor → `point_values`. Das sind die Punkte aus eurer Ordnung. Nur ansehen, dort gelten Änderungen sofort.
3. **Verfolge eine Veröffentlichung.** GitHub → Actions → „App veröffentlichen“. Jeder grüne Haken ist eine Fassung, die online ging.
4. **Lies das Tagebuch.** GitHub → Commits. Jeder Eintrag sagt auf Deutsch, was sich geändert hat.

## 12. Wörterbuch
| Wort | Bedeutung |
|---|---|
| **Repository** | der Projektordner mit seiner ganzen Geschichte |
| **Commit** | ein Speicherstand mit Beschreibung |
| **Push** | Speicherstände zu GitHub hochladen |
| **`main`** | die gültige Fassung. Was hier landet, geht online |
| **Migration** | eine Änderung am Aufbau der Datenbank |
| **SQL** | die Sprache, in der man mit der Datenbank spricht |
| **Row Level Security (RLS)** | die Regel „Wer darf welche Zeile sehen?“ |
| **Trigger** | eine Regel, die die Datenbank bei jeder Änderung von selbst ausführt |
| **React, TypeScript** | Werkzeug und Sprache für die Oberfläche |
| **PWA** | eine Webseite, die sich wie eine App auf den Startbildschirm legen lässt |
| **localhost** | dein eigener Rechner |
| **`.env`** | Einstellungen, die nur auf deinem Rechner liegen |
| **Brevo** | der Dienst, der später die Mails verschickt |
