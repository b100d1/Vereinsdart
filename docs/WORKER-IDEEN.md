# Nacht-Worker: Ideen und Erledigtes

Pro Nacht wird genau eine kleine, abgeschlossene Aufgabe umgesetzt.

## Ideen (offen)

- **Als Nächstes:** Turnier-Scorer auf kleinen Handys: Die Zahlentasten sind auf 360×640 nur 6 px und auf 375×667 nur 10 px
  hoch und damit nicht zu treffen (390×844: 43 px, 412×915: 57 px). Auch die Tasten bei „Aufnahme gesamt“ sind auf 360×640
  zusammengedrückt. Figuren, Ansage-Karte und die Leiste „Manuell / Kamera“ nehmen den Platz weg.
- Turnier-Scorer mit langen Namen: Auf 390×844 schrumpfen die Zahlentasten auf unter 30 px, die Ziffern sind abgeschnitten.
- Turnier-Scorer: „Mikro bleibt an“ ragt auf 360 px Breite rechts aus dem Bild.
- Turnier-Scorer, „Aufnahme gesamt“: Der Checkout fragt über zwei Browser-Fenster (OK/Abbrechen und Zahl eintippen).
  Schöner wären große Knöpfe wie bei der Spracheingabe im Training.
- Statistik nach dem Leg: Bei einem langen Namen wird die zweite Spalte so schmal, dass „78.2“ umbricht.
- Spracheingabe beim Highscore-Training: Gesamtzahl annehmen (heute verlangt die App dort einzelne Pfeile).
- Spracheingabe kurz nach einer Aufnahme: Die Meldung „Gerade ist der Bot am Zug“ erscheint auch, wenn nur
  der Spielerwechsel läuft. Der Text sollte das unterscheiden.
- Training auf sehr kleinen Handys (360×640) bei Bermuda und Checkout-Trainer: Die Zahlentasten sind dort noch etwas
  niedrig (rund 30 px), weil zusätzlich die Rundenleiste und der Hinweis Platz brauchen.

## Erledigt

- 2027-01-02: Turnier-Scorer: Spielstand springt bei langsamem WLAN und bei 701/1001 nicht mehr zurück (PR #NR).
- 2027-01-02: Spracheingabe: Angesagter Checkout fragt nach der Anzahl der Darts, Average stimmt wieder (PR #9).
- 2027-01-01: Training: Nach dem Spiel gibt es eine Rangliste und den Knopf „Nochmal spielen“ (PR #8).
- 2027-01-02: Training: Cricket-Tafel zeigt alle Marken, Karten ab 4 Spielern überlappen nicht mehr (PR #10).
- 2027-01-01: Liga-Spieltag: Korrektur im Scorer ändert auch das eingetragene Liga-Ergebnis (PR #6).
- 2027-01-01: Training auf kleinen Handys: Zahlentasten wieder gut treffbar, Stream-Knopf verdeckt nichts mehr (PR #5).
- 2027-01-01: Training: Knopf „Weiter“ zwischen zwei Aufnahmen ist wieder lesbar (PR #4).
- 2026-12-31: Liga-Einzel mit dem Scorer zählt in der eigenen Statistik und Gutschrift (PR #3).
- 2026-12-31: Korrigiertes Trainingsspiel zählt nicht mehr doppelt in der Statistik (PR #2).
- 2026-12-30: Spracheingabe im Training bucht Gesamtpunkte immer als volle Aufnahme (PR #1).

## Bereiche geprüft

Noch nie geprüft heißt: zuerst dran. Datum = letzte gründliche Prüfung.

- Turnier-Scorer: 2027-01-02 (Einzelpfeile, Aufnahme gesamt, Überwerfen, Checkout, Zurück, PIN-Freigabe, späte Antworten)
- Noch nicht nach diesem Plan geprüft: Startseite, Turnierplan, Training (alle Modi), Arcade, Fernduell, Liga-Spieltag,
  Team-Duell, TV-Ansicht, Rangliste und Statistik, Getränke und Kasse, Spieler und Admin, Shop und Avatare,
  Quests und Abzeichen, Spracheingabe
