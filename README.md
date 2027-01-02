# VereinsDart Pro 0.79 – Checkout-Quiz: Wege zum Doppel lernen, ganz ohne Board

Siehe docs/UPDATE-0.79.txt. Kein Server-Teil.

# VereinsDart Pro 0.78 – Team-Duell: Teams auslosen und gemeinsam spielen

Siehe docs/UPDATE-0.78.txt. Kein Server-Teil.

# VereinsDart Pro 0.74 – Design-Update: Spielerkarte, Steckbrief, TV-Laufband, Pausenschleife

# VereinsDart Pro 0.73 – Profi-Trainer, Tippspiel, Liga, TV-1880-Design

# VereinsDart Pro 0.72 – Rivalen, Einlaufmusik & neuer Shop

Siehe docs/UPDATE-0.72.txt.

## VereinsDart Pro 0.71 – Winter-Paket (Checkout-Trainer, Vereinsmeisterschaft, Live-Ticker, Abzeichen, Rückblick, Arcade-Duell, Silvester)

Siehe docs/UPDATE-0.71.txt.

## VereinsDart Pro 0.70 – Arcade-Challenge auf der Startseite, XP und Dart-Coins für Teilnahme und Podium

## VereinsDart Pro 0.69 – Arcade-Bestenliste und Wochen-Challenge (gleiche Partie für alle, 5 Versuche, nachgerechnete Ergebnisse)

## VereinsDart Pro 0.68 – TV-Caller fertig eingebaut (Sprachpaket „Tyler“, 0–180, You require, Namen, Publikum)

## 0.67 – TV-Caller mit KI-Stimme (ElevenLabs), Hallen-Hall und Publikum

# VereinsDart Pro 0.66 – 8 neue Arcade-Spiele (Scheiben-Invasion, Silvester-Feuerwerk, Drachenkampf, Tiefsee-Angeln, Bombenentschärfer, Turmbau, Tauziehen, Seeschlacht)

## 0.65 – Arcade: Meteorhagel, Dart-Rallye, Tresorknacker (0.65.1: neue Grafik)
Siehe docs/UPDATE-0.65.txt. Keine Migration.

## 0.64 – Statistik & Entwicklung
Siehe docs/UPDATE-0.64.txt. Migration supabase/0.64-dart_stats.sql.

## 0.63 – Avatar: Figur mit Taille, Kleider, Röcke, Tops, Jeans, Haarfarben
Siehe docs/UPDATE-0.63.txt. Migration supabase/0.63-avatar-mode.sql.

## 0.62 – Kamera: Zoom-Regler und Schnellkorrektur
Siehe docs/UPDATE-0.62.txt.

## 0.61 – Bermuda Darts: Training, Turnier und TV-Rangliste
Siehe docs/UPDATE-0.61.txt. Migration supabase/0.61-dart_bermuda.sql.

## 0.60 – Training mit Handykamera: alles sichtbar
Siehe docs/UPDATE-0.60.txt.

## 0.59 – Vereins-KI auch im Training
Siehe docs/UPDATE-0.59.txt.

## 0.58 – Vereins-KI: Trainingsbeispiele sammeln
Siehe docs/UPDATE-0.58.txt. Migration supabase/0.58-dart_ai_samples.sql.

## 0.57 – Kamera: feste Belichtung und Einrichtungs-Check
Siehe docs/UPDATE-0.57.txt.

## 0.56 – Kamera: Farbe, Schatten und Selbstlernen
Siehe docs/UPDATE-0.56.txt. Die Handykamera erkennt gleich helle Farb-Flights, trennt Schatten vom Pfeil und lernt aus Korrekturen (Spitzenversatz, Empfindlichkeit), mit gemeinsamem Startwert für alle Mitglieder (Migration supabase/0.56-dart_camera_adapt.sql).

## 0.50 – Avatare, Level für alle, Korrekturen
Siehe docs/UPDATE-0.50.txt.

## 0.48 – Training: feste Spielseite und Untermenüs
- Während einer Trainingsrunde füllt das Spiel genau den Bildschirm (kein Scrollen): oben Menü (☰) und Spielstand, in der Mitte Ziel und Wurfanzeige, unten die Eingabe (Single/Double/Triple, Zahlen 1–20, Bull, Miss). Kopfzeile, Navigation und Installationshinweis sind währenddessen ausgeblendet. „Zur Auswahl“, „Neues Training“ und „Match-Effekte“ liegen im ☰-Menü.
- Auswahlseite: Modus, Start/Finish/Best of und „Training starten“ stehen oben; Regeln, Mitspieler & Bots und weitere Werkzeuge sind aufklappbare Untermenüs. Dateien: css/training-fixed.css, js/training-layout.js (reine Anordnung, Spiellogik unverändert).

## 0.47 – Quests auf der Startseite
- **Tages-Quest (Training):** jeden Tag eine feste Aufgabe für alle (Darts-Pensum, Doppelschicht, Sparleg ≤45/≤40 Darts, Bestleistung, Marathon). Zählt über die geprüften Trainingseinheiten (Gutschrift im Training). Prämie 20–40 XP + 8–15 Coins.
- **Donnerstags-Quests:** wechseln wöchentlich (ISO-Woche): 1 leichte, 1 mittlere, 1 schwere Aufgabe aus Turnierergebnissen (Spiele, Siege, Legs, Zu-Null, Average, Checkout) plus ein **Teamziel** (Verein spielt zusammen 10/12/15 Partien). Prämie 30/50/80 XP bzw. 20 XP für das Teamziel.
- Alles wird serverseitig berechnet (`dart_quests()`, `dart_rewards.balance`), zählt erst ab dem Einführungstag (`dart_rewards.quest_launch`) und ist nicht fälschbar. Anzeige in js/quests.js.

## 0.46 – Spielerprofil, Kasse, Geburtstage, Ansage, Darstellung
- **📈 Spielerprofil & Vergleich** (Rangliste): Elo-Wertung (Start 1000, K=32), Formkurve, Abzeichen, Head-to-Head, Elo-Rangliste. Alles aus `dart_club_results` (js/results-data.js, js/player-insights.js).
- **🌙 Abend-Rückblick** als Bild (js/evening-recap.js).
- **🎂 Geburtstage** (js/birthdays.js): freiwillig, nur Tag/Monat, Tabelle `dartpro_birthdays`; Push täglich über Cron `dartpro-birthday` (`select cron.unschedule('dartpro-birthday');` schaltet ihn ab). Edge Function v6.
- **🏆 Turnierkasse** im Admin-Reiter (js/kasse.js): Startgeld, Preisgeld-Aufteilung (Standard 50/30/20 %), Sonstige Buchungen, Kassenstand, CSV. Tabelle `dartpro_kasse` (nur Admins). Wird auch im Backup gesichert.
- **🔊 Ansage** der Würfe (js/speak.js, pro Gerät, Standard aus) und **🎨 Darstellung** (js/display.js): Hell/Dunkel (per Farbfilter) und Schriftgröße bis „TV“. Offline-Balken warnt, dass ohne Verbindung nichts gespeichert wird.
- Nicht umgesetzt: Zwischenspeichern von Würfen ohne Netz (Risiko doppelter/verlorener Spielstände).

## 0.45 – Fix: Push-Hinweis verschwindet nach „Einschalten“/„Später“ (CSS überschrieb das hidden-Attribut)

## 0.44 – Push standardmäßig an
- Mitglieder mit bereits erlaubten Mitteilungen werden beim ersten Öffnen still für Push angemeldet. Alle anderen sehen oben einen Hinweis „Push-Meldungen einschalten?“ (ein Tipp genügt; „Später“ blendet ihn 3 Tage aus). Browser und iPhone erlauben die Erlaubnis nur nach einem Tippen, daher ist ein komplett stilles Einschalten nicht möglich.
- Alle Meldungsarten (Spiele, Getränke, Vereinsabende) sind standardmäßig an. Wer „Push ausschalten“ drückt, wird nicht wieder automatisch angemeldet.

## 0.43 – Admin-Reiter
- Neuer Reiter **🔧 Admin** (nur für angemeldete Admins): fasst PayPal-Zahlung, Erinnerung & Backup, Monatsabrechnung, Getränkekarte und Saison anlegen zusammen.
- **📲 Push testen:** Knopf „An meine Geräte“ und „An alle Geräte“ (mit Rückfrage). Edge Function `dartpro-push` v5, Art `admin_test` (nur für Admins).

## 0.42 – Vereinsabend, Hall of Fame, Abschluss, Abrechnung
- **Vereinsabend-Push:** Neuer Termin → Meldung an alle Mitglieder (außer dem Ersteller). Absage → Meldung an Zusagen/Vielleicht. Täglich ca. 09:00/10:00 Uhr (Berlin) Erinnerung am Termintag: Zugesagte bekommen „bis gleich“, Unentschlossene „bist du dabei?“, Abgesagte nichts. Jeder kann es in „📲 Push-Meldungen“ abschalten (Haken „Vereinsabend-Meldungen“).
  - Cron ausschalten: `select cron.unschedule('dartpro-event-reminder');` (weitere Jobs: `dartpro-debt-reminder`, `dartpro-backup`).
- **🏆 Hall of Fame** (Rangliste-Ansicht): höchster Besuch, 180er, höchstes Checkout, bester Average, meiste Siege (Funktion `dartpro_hall_of_fame`).
- **Zusagen übernehmen** (Admin, Turnier-Setup): wählt alle mit „Dabei“ für den heutigen/nächsten Vereinsabend aus (mit Rückfrage).
- **Siegerliste & Urkunden** (unter der Monats-/Saisonrangliste): Bild per Teilen-Dialog (WhatsApp) oder Download.
- **Monatsabrechnung** (Admin, Getränke-Ansicht): Anzeige, CSV (Excel, Semikolon) und Drucken/PDF.
- Edge Function `dartpro-push` v4 (neue Arten `event_new`, `event_cancel`, `event_reminder`), Funktion `dartpro_push_event_data`.

# VereinsDart Pro 0.38

Dart-App für den Verein: Turniere mit mehreren Boards, Training mit Bots, Handykamera-Pfeilerkennung, TV-Ansicht, Getränkekonto sowie XP, Dart-Coins und Vereinsshop. Statische PWA (Netlify) mit Supabase-Backend.

## Installieren
1. ZIP entpacken.
2. Den **gesamten Ordnerinhalt** (nicht nur `index.html`) im bestehenden Netlify-Projekt bereitstellen.
3. App neu laden und ein angezeigtes PWA-Update bestätigen.

## Neu in 0.38
Startseite → Spind öffnen: zwei persönliche Quests, drei kaufbare Rahmen und die gemeinsame Mission (20 Aufnahmen ab 60 Punkten). Trainings nach dem letzten Dart abschließen und gutschreiben. Abrechnung je Kalendertag in Europe/Berlin.

## Ordnerstruktur
- `index.html` – nur noch Markup (Skripte und Styles liegen in eigenen Dateien)
- `js/` – frühere Inline-Skripte, in der Ladereihenfolge der Seite (Regeln, Auth, Club, Wachstum …)
- `css/` – frühere Inline-Styles (`base.css` enthält die Grundstile)
- `*.js` / `*.css` im Hauptordner – Turnier, Training, Handykamera, PWA, Belohnungen
- `sw.js`, `manifest.webmanifest`, `offline.html`, `icons/` – PWA
- `vendor/` – Supabase-Client
- `verification/` – Tests (siehe unten)
- `docs/` – Update-Notizen und Anleitungen früherer Versionen (u. a. `START-HIER.txt`, `UPDATE-0.3x.txt`)

## Tests
Aus dem Paketwurzelverzeichnis:
```
node verification/training.cjs
node verification/phone-camera.cjs
node verification/camera-tracking.cjs
node verification/camera-tip-perspective.cjs
```
`camera-canvas.cjs` braucht zusätzlich `@napi-rs/canvas`. Alle Kameratests sind synthetisch; ein Test mit echtem Handy und Board steht noch aus.

## Hinweis zu Änderungen
Beim Ändern der Dateien in `js/` und `css/` die Versionsnummer hinter dem `?v=` in der `index.html` erhöhen, damit Handys die neue Datei laden.

## Änderung 0.38b
- Spielernamen werden in der Getränkeabrechnung (Tagesübersicht und Buchungsliste) jetzt maskiert, damit eingegebene Sonderzeichen nie als Code ausgeführt werden. Normale Namen sehen unverändert aus.

## Änderung 0.39 (Push)
- `js/push.js` und ein Push-Handler in `sw.js`: Meldungen auch bei geschlossener App. Der öffentliche VAPID-Schlüssel steht in `js/push.js`. Der private Schlüssel liegt nur im Supabase-Vault und nirgends in diesen Dateien.
- Der Server-Teil (Tabellen, Auslöser, Edge Function) liegt separat in `DartPro-Push-Server.zip` und gehört nicht in das öffentliche Netlify-Paket.

## Änderung 0.40 (Zahlungsmeldung)
- Nach dem Klick auf „Mit PayPal bezahlen“ fragt die App bei der Rückkehr, ob die Zahlung abgeschlossen wurde. Mit „OK“ (oder über „✅ Ich habe bezahlt“) wird die Zahlung nur **gemeldet**. Die Getränke bleiben offen, bis ein Admin den PayPal-Eingang prüft und wie bisher bestätigt.
- Admins sehen bei gemeldeten Zahlungen einen Hinweis in der Offene-Beträge-Karte.
- Server: Tabelle `dartpro_payment_reports` und Funktion `dartpro_report_payment`. Rückgängig: `drop function public.dartpro_report_payment(bigint[]); drop table public.dartpro_payment_reports;`

## Änderung 0.41 (Admin-Push, Schulden-Erinnerung, Ampel, Backup)
- Admins bekommen eine Push-Meldung, sobald ein Spieler eine Zahlung meldet.
- Schulden-Erinnerung: montags um ca. 18 Uhr per Push an Spieler mit aktivem Push, die über dem eingestellten Betrag (Standard 5 €) offen haben. Wer eine Zahlung gemeldet hat, wird nicht erinnert. Schalter und Betrag stehen im Admin-Bereich unter dem PayPal-Link.
- Ampel an den Karten der offenen Beträge (gelb ab 5 €, rot ab 20 €) und eine Liste „Höchste offene Beträge“ für Admins.
- Backup: Der Server legt jede Nacht eine Sicherung an (letzte 14 Tage, privat in Supabase Storage). Admins können außerdem im Admin-Bereich ein Backup als Datei herunterladen.
- Server: Tabelle `dartpro_push_settings`, Bucket `dartpro-backups`, zwei Zeitpläne (`dartpro-debt-reminder`, `dartpro-backup`). Abschalten: `select cron.unschedule('dartpro-debt-reminder');` bzw. `'dartpro-backup'`.
