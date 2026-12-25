# Betrieb der Mitglieder-App

Für den Vorstand und die Redaktion. Du brauchst keine Programmierkenntnisse.

Was du suchst:
- [Mitglieder](#mitglieder) · [Was die App von selbst löscht](#was-die-app-von-selbst-löscht) · [Events und QR-Code](#events-und-qr-code) · [Punkte eintragen](#punkte-eintragen) · [Zertifikat ausstellen](#zertifikat-ausstellen) · [Bereich „Verein“](#bereich-verein) · [Daten exportieren](#daten-exportieren)
- [Für die Redaktion](#für-die-redaktion)
- [Wenn etwas nicht klappt](#wenn-etwas-nicht-klappt) · [App startet nicht: Datenbank pausiert](#app-startet-nicht-datenbank-pausiert)
- [Übergabe an den nächsten Vorstand](#übergabe-an-den-nächsten-vorstand)

Alles, was der Vorstand pflegt, steht in der App unter **Verwalten**: am Handy unten rechts, am PC oben rechts. Dort siehst du als Admin eine Übersicht aller Bereiche.

## Wer darf was
| Rolle | Darf |
|---|---|
| Mitglied | Events lesen, zusagen, einchecken, eigene Punkte und Zertifikate sehen |
| Redaktion | zusätzlich Event-Texte, Recaps, Bilder und Dokumente pflegen, Events veröffentlichen |
| Admin (Vorstand) | alles |

Es sollte immer **mindestens zwei Admins** geben. Niemand kann das eigene Zertifikat erstellen, und wenn der einzige Admin ausfällt, kommt niemand mehr in die Verwaltung.

## Mitglieder
**Anlegen und einladen**
1. Verwalten → Mitglieder → „Mitglied anlegen“: Name und E-Mail-Adresse eintragen.
2. Das Mitglied in der Liste öffnen und auf „Einladen“ tippen.
3. Es bekommt eine Mail, tippt auf den Link und wählt selbst ein Passwort.

Solange der eigene Mailserver fehlt (siehe `UMZUG_DOMAIN.md`), kommen Einladungen nur bei Adressen an, die zum Supabase-Team gehören. Bis dahin helfen [Testkonten](#testkonten-bis-der-mailversand-läuft).

**App aufs Handy:** Wer die App im Browser öffnet, sieht oben rechts den Knopf „App laden“. Auf Android fragt das Handy meist direkt, ob es die App installieren soll. Auf dem iPhone erscheint eine Anleitung in drei Schritten, einen direkten Weg lässt Apple nicht zu. In der installierten App ist der Knopf weg.

**Passwort vergessen:** Auf der Anmeldeseite gibt es dafür einen Link. Du kannst auch beim Mitglied auf „Neuen Link schicken“ tippen. Passwörter sehen oder festlegen kann in der App niemand.

**Rolle ändern:** Mitglied öffnen → „Angaben ändern“ → „Rolle in der App“.

**Austritt:** Mitglied öffnen → „Austritt“ → letzten Tag als Mitglied eintragen.
- Nach diesem Tag endet der Zugang. Spätestens zwölf Monate später löscht die App Konto, Punkte, Zertifikate und Scans von selbst.
- Bis dahin kannst du ein verdientes Zertifikat noch ausstellen. Schick es per Mail, denn die Person kommt nicht mehr in die App.
- Datum vertippt? Feld leeren und speichern.
- **Trag jeden Austritt ein.** Ohne Datum löscht die App nichts, und das Versprechen aus dem Datenschutztext wäre gebrochen.

**Jemand möchte keine Punkte sammeln:** Mitglied öffnen → „Punktesammeln“ → „Abschalten“. Dann entstehen keine neuen Punkte, auch nicht beim Check-in. Schon gesammelte bleiben.

**Sofort sperren oder löschen:** Mitglied öffnen → „Deaktivieren oder löschen“.
- *Deaktivieren* sperrt den Zugang, die Daten bleiben ohne Frist.
- *Endgültig löschen* entfernt Punkte, Zusagen und Scans. Das lässt sich nicht zurückholen. Nur Nummer, Name und Datum ausgestellter Zertifikate bleiben bis fünf Jahre nach der Ausstellung.

## Was die App von selbst löscht
Jede Nacht, nachzusehen unter Verwalten → „Löschfristen“:

| Was | Wann |
|---|---|
| Zusagen | 4 Wochen nach dem Event |
| Event-Bilder | 3 Jahre nach dem Event |
| Ausgetretene Mitglieder mit allen Daten | 12 Monate nach dem Austritt |
| Echtheitsnachweis eines Zertifikats | 5 Jahre ab Ausstellung |

Meist passiert das drei Tage früher, damit eine ausgefallene Nacht nicht stört. Steht in der Übersicht neben „Löschfristen“ der Hinweis **Prüfen**, hat etwas nicht geklappt: Öffne die Seite, lies die Meldung und tippe auf „Jetzt ausführen“. Bleibt der Fehler, gib die Meldung an die Technik weiter.

## Events und QR-Code
**Anlegen (nur Admins)**
1. Verwalten → Events → „Event anlegen“.
2. Titel, Art und Beginn eintragen. Ende und Check-in-Zeit schlägt die App vor, du kannst sie ändern. Die Art bestimmt die Punkte.
   Bei „Check-in mit“ bleibt normalerweise „Aufsteller“. Bei Events mit vielen Punkten, z. B. Exkursionen, nimm den wechselnden QR-Code.
3. Das Event ist jetzt ein **Entwurf**, Mitglieder sehen es noch nicht. Texte ergänzt du oder die Redaktion.
4. „Veröffentlichen“ antippen.

**Aufsteller drucken (einmalig):** Verwalten → „Aufsteller“ → Größe wählen → „Drucken“, am besten am PC. Es ist immer derselbe QR-Code. Er gilt nur, solange der Check-in eines Events offen ist, und die App weiß selbst, für welches.

**Am Abend mit dem Aufsteller**
1. Aufsteller hinstellen. Mitglieder scannen mit der Handykamera oder in der App über „QR-Code scannen“.
2. Verwalten → Events → Event öffnen. Unter „Zusagen und Check-ins“ erscheinen neue Check-ins von selbst, mit Namen.
3. **Wichtig:** Vergleiche die Zahl mit den Leuten im Raum. Wer ein Foto des Codes hat, könnte sich auch von zu Hause einchecken. Falsche Check-ins löschst du in der Liste.

Halte die Check-in-Zeit kurz, z. B. bis zum Ende der Getränkepause. Macht ein Foto die Runde: Verwalten → „Aufsteller“ → „Code austauschen“ und neu drucken.

**Am Abend mit dem wechselnden QR-Code:** Event öffnen → „QR-Code anzeigen“, am besten auf Beamer oder Laptop. Er ändert sich alle 30 Sekunden, ein weitergeschicktes Foto hilft deshalb kaum. Das geht auch als Ersatz, wenn der Aufsteller vergessen wurde.

**Danach:** Auf der Seite des Events siehst du Zusagen und Check-ins nebeneinander. Dort kannst du Check-ins nachtragen oder löschen.

**Ändern:** „Titel, Art und Termin ändern“. Art und Datum sind fest, sobald jemand eingecheckt ist.

**Löschen** geht nur ohne Check-ins. Bilder und Dokumente verschwinden mit.

## Punkte eintragen
**Mitarbeit je Semester:** Verwalten → Mitarbeit
1. Semester anlegen, z. B. „WS 2026/27“, dann die Projektteams und ihre Mitglieder.
2. „Mitarbeit eintragen“: Mitglied, Rolle, bei Bedarf Team und „Bestätigt durch“, z. B. „Protokoll vom 12.02.2027“.

Punkte gibt es nur, wenn der übrige Vorstand oder das übrige Team zugestimmt hat. Je Semester zählt nur die Rolle mit den meisten Punkten.

**Börsenführerschein und Sonderfälle:** Verwalten → Sonderbuchungen → „Sonderbuchung eintragen“. Den Grund sieht auch das Mitglied.

## Zertifikat ausstellen
Verwalten → Zertifikate. In der Übersicht steht daneben, wie viele offen sind.
1. **Auszustellen:** „Zertifikat erstellen“ antippen. Die App vergibt die Nummer, bucht 100 Punkte ab und lädt eine PDF herunter.
2. PDF ausdrucken und unterschreiben lassen, dann einscannen.
3. **Wartet auf Unterschrift:** „Unterschriebenen Scan hochladen“ (PDF, JPG oder PNG bis 10 MB). Erst jetzt kann das Mitglied das Zertifikat herunterladen.

**Was darauf steht:** jede Mitarbeit mit Semester und jede Teilnahme mit Monat, die ältesten zuerst, bis die 100 Punkte erreicht sind. Bei mehreren Zertifikaten steht jeder Eintrag nur auf einem. Passen nicht alle Termine auf die Seite, fasst die App gleiche zusammen, z. B. „Vortrag, 9 Termine“. Namen von Events und Teams erscheinen genau so, wie du sie angelegt hast: Prüfe sie vor dem Erstellen. Spätere Änderungen wirken nicht mehr auf das Zertifikat. Bei Sonderbuchungen zählt der Monat, in dem du sie einträgst.

**Nummern:** „2028-001“ ist das erste Zertifikat des Jahres 2028.

**Fehler gemacht?** „Stornieren“ bucht die Punkte zurück und löscht den Scan. Die Nummer wird nicht noch einmal vergeben. Einträge, die auf einem Zertifikat stehen, lassen sich erst nach dem Stornieren löschen.

**Jemand fragt, ob ein Zertifikat echt ist:** Verwalten → Zertifikate → „Echtheit prüfen“, Nummer eintippen. Lass dir den Namen nennen und vergleiche ihn. Antworte nur, ob das Zertifikat echt ist, und gib nichts anderes heraus. Der Nachweis bleibt fünf Jahre ab Ausstellung, auch wenn das Mitglied längst gelöscht ist. Widerspricht jemand, tippe nach dem Prüfen auf „Nachweis löschen“.

## Bereich „Verein“
Verwalten → Bereich „Verein“: Vereinsadresse, WhatsApp-Link, Ansprechpartner und Dokumente wie die Satzung.
- Trage nur Vereinsadressen ein, keine privaten.
- **Telefonnummer und Porträtbild:** freiwillig. Lass dir die Einwilligung schriftlich geben, eine Mail reicht, und heb sie auf. Trage dann beim Ansprechpartner das Datum ein. Ohne Datum sieht kein Mitglied Nummer oder Bild.
- **Widerruf:** „Einwilligung widerrufen“ löscht Nummer und Bild sofort. Name und Aufgabe bleiben.
- **Aufgabe beendet:** „Ansprechpartner löschen“ entfernt alles auf einmal, auch die Bilddatei.
- Beim Porträtbild verschiebst und vergrößerst du nach dem Auswählen den Ausschnitt. Die App entfernt den Aufnahmeort. Ohne Bild stehen dort die Initialen.
- Neue Fassung eines Dokuments: Dokument öffnen → „Durch neue Fassung ersetzen“. Die alte wird gelöscht.

## Daten exportieren
Verwalten → Export: „Mitglieder mit Punkten“ oder „Alle Buchungen“ als Datei für Excel.

**Mach das einmal im Monat** und bewahre die Dateien sicher auf. Der Gratis-Tarif von Supabase legt keine Sicherungskopien an, auf die du zurückgreifen kannst. Bilder, Dokumente und Scans sind im Export nicht enthalten: Hebe die unterschriebenen Zertifikate zusätzlich selbst auf.

**Auch für diese Kopien gelten die Löschfristen.** Lösche alte Exporte, sobald der neue da ist. Vernichte Papier und Dateien zu einem Mitglied spätestens zwölf Monate nach seinem Austritt.

## Für die Redaktion
Du ergänzt Events, die der Vorstand angelegt hat. Titel, Termin und Art ändert nur der Vorstand.

**Vor dem Event**
1. Verwalten → Event öffnen → „Infos zum Event“.
2. Kurzinfo (ein Satz, steht auf der Startseite), Beschreibung, Ort und Ansprechpartner eintragen, speichern.
3. Mit „Event-Seite ansehen“ prüfen, dann „Veröffentlichen“.

Sobald jemand zugesagt hat, lässt sich das Event nicht mehr in den Entwurf zurückziehen.

**Nach dem Event**
1. Event öffnen → „Recap, Bilder und Dokumente“.
2. Kurzen Text schreiben. Im „Zusatztext mit Links“ werden Adressen wie https://… antippbar.
3. Bis zu 3 Bilder hinzufügen: nur Bilder vom Event, keine Einzelporträts ohne Einwilligung. Nach dem Auswählen legst du den Ausschnitt fest: Bild verschieben, mit dem Regler oder zwei Fingern vergrößern, „Übernehmen“. Die App verkleinert das Bild und entfernt den Aufnahmeort. Für einen anderen Ausschnitt lösche das Bild und füge es neu hinzu.
4. Dokumente nur als PDF bis 10 MB, und nur, wenn wir sie weitergeben dürfen. Bei Folien vorher die Referenten fragen.

Mitglieder sehen den Recap, sobald das Event vorbei ist. Leeres wird nicht angezeigt. Beschreibung, Ort und Ansprechpartner sind dann nicht mehr zu sehen, schreib Wichtiges in den Recap.

**Jemand möchte nicht auf einem Bild sein:** Event öffnen → „Löschen“ unter dem Bild. Das Bild ist sofort weg, auch aus dem Speicher.

## Testkonten, bis der Mailversand läuft
Nur zum Ausprobieren, mit erfundenen Namen:
1. In der App das Mitglied anlegen (Name und Adresse, z. B. test1@example.org) und die Rolle wählen. **Das muss zuerst passieren**, sonst lehnt Supabase die Adresse ab.
2. Auf [supabase.com](https://supabase.com/dashboard) das Projekt öffnen → **Authentication** → **Users** → **Add user** → **Create new user**.
3. Dieselbe Adresse und ein Passwort mit mindestens 10 Zeichen eintragen, „Auto Confirm User“ angehakt lassen, anlegen.
4. In der App mit Adresse und Passwort anmelden, am besten in einem privaten Browserfenster. So bleibst du nebenbei als Admin angemeldet.

Für echte Mitglieder nimm diesen Weg nicht: Sie sollen ihr Passwort selbst wählen. Lade sie erst ein, wenn Brevo eingerichtet ist.

## App vorführen
Für eine Vorführung gibt es erfundene Mitglieder und Events in `supabase/vorfuehrdaten.sql`. „Mia Muster“ fehlt darin ein Workshop bis zum Zertifikat. **Nur vor dem Start**, denn die erfundenen Einträge sehen alle Mitglieder.
1. Inhalt der Datei in Supabase unter **SQL Editor** einfügen und ausführen.
2. Für mia@example.org und rita@example.org (Redaktion) Konten anlegen, wie bei den Testkonten ab Schritt 2.
3. Vor jedem weiteren Durchlauf das Zertifikat stornieren, neue Bilder bei „Gründen neben dem Studium“ löschen und Schritt 1 wiederholen. Events mit „(Vorführung)“ am Ende des Titels verschwinden dabei von selbst.

Vor dem Start alles Erfundene entfernen: `supabase/testdaten_loeschen.sql`. Lies vorher die Hinweise oben in der Datei, sie löscht alle Events und Punkte.

## Wenn etwas nicht klappt
| Problem | Lösung |
|---|---|
| Einladung kommt nicht an | Spam-Ordner prüfen, Adresse prüfen, „Neuen Link schicken“. Ohne eigenen Mailserver kommen nur Mails an das Supabase-Team an. |
| Plötzlich kommen gar keine Mails mehr an | Der SMTP-Schlüssel von Brevo verfällt nach 90 Tagen ohne eine einzige Mail. Neuen Schlüssel erstellen und in Supabase eintragen (`UMZUG_DOMAIN.md`, Schritt 4). |
| „Link abgelaufen“ | Links und Codes gelten nur einmal und nur kurz. Neuen Link schicken. |
| Aufsteller: „Gerade ist kein Check-in geöffnet“ | Ist das Event veröffentlicht? Liegt die Uhrzeit in der Check-in-Zeit? |
| Aufsteller: „Bei diesem Event gilt der Aufsteller nicht“ | Event öffnen → „Titel, Art und Termin ändern“ → „Check-in mit“ auf „Aufsteller“ stellen. Oder den QR-Code auf dem Bildschirm zeigen. |
| „In dieser Zeit ist der Aufsteller schon vergeben“ | Zwei Events mit Aufsteller dürfen sich beim Check-in nicht überschneiden. Zeit ändern oder bei einem den wechselnden QR-Code nehmen. |
| Den Knopf „App laden“ gibt es nicht | Am Handy: Die App ist schon installiert und offen. Am PC: Nur manche Browser können das, nimm Chrome oder Edge. |
| Ich muss mich ständig neu anmelden | Beim Anmelden „Angemeldet bleiben“ anhaken, nur auf dem eigenen Gerät. |
| „Das Punktesammeln ist für dich abgeschaltet“ | Mitglied öffnen → „Punktesammeln“ → „Wieder einschalten“. |
| Kein QR-Code zu sehen | Ist das Event veröffentlicht? Liegt die Uhrzeit in der Check-in-Zeit? Beides steht auf der Seite des Events. |
| „Dein Scan ist abgelaufen“ | Noch einmal scannen. |
| Kamera geht in der App nicht | In den Einstellungen des Handys der App oder dem Browser die Kamera erlauben. Oder mit der normalen Handykamera scannen. |
| iPhone fragt beim Scannen nach der Anmeldung | Browser und App auf dem Startbildschirm sind dort getrennt angemeldet. In der App auf „QR-Code scannen“ tippen, dann entfällt das. |
| Beim Event ist kein Internet da | Namen auf Papier sammeln und als Check-in nachtragen. |
| „Fehler in der App … Gib bitte diese Meldung weiter“ | Meldung abfotografieren und an die Person schicken, die sich um die Technik kümmert (siehe `README.md`). |

## App startet nicht: Datenbank pausiert
Die Datenbank liegt im Gratis-Tarif von Supabase und kann nach einer Woche ohne Nutzung pausieren. Ein Automatismus bei GitHub verhindert das normalerweise. Passiert es doch:
1. Auf [supabase.com](https://supabase.com/dashboard) mit dem Konto des Vereins anmelden und das Projekt öffnen.
2. „Resume project“ anklicken, bestätigen und einige Minuten warten. Die Daten sind noch da.
3. Auf GitHub im Repository unter **Actions** → **Datenbank wach halten** nachsehen, ob der letzte Lauf rot ist. Mit **Run workflow** startest du ihn neu.

Warte damit nicht zu lange: Wieder starten lässt sich das Projekt nur eine begrenzte Zeit. Die Frist zeigt Supabase beim pausierten Projekt an.

## Übergabe an den nächsten Vorstand
1. Neue Admins anlegen oder ihre Rolle auf „Admin“ stellen, **bevor** alte gehen.
2. Zugänge weitergeben: Supabase, GitHub, Domain-Anbieter und Brevo. Am besten laufen sie über eine Vereinsadresse und nicht über eine Person.
3. Ausgeschiedene Admins auf „Mitglied“ zurückstellen. Verlassen sie den Verein, das Austrittsdatum eintragen.
4. Ansprechpartner, ihre Telefonnummern und Bilder unter „Verein“ anpassen. „Ansprechpartner löschen“ entfernt alles davon.
5. Diese Anleitung einmal gemeinsam durchgehen, am besten mit einem Test-Event.
