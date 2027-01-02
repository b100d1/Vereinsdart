# Feature-Worker: Ideen für neue Funktionen

Hier sammelt der Feature-Worker Ideen für neue, sichtbare Funktionen. Pro Lauf baut er genau eine davon.

**Daniel, so steuerst du das:** Schreib **(zuerst)** vor eine Idee, dann ist sie als Nächstes dran. Schreib **(nein)** davor,
dann wird sie nie gebaut. Eigene Ideen einfach unter „Neue Ideen“ dazuschreiben.
Ohne Markierung nimmt der Worker die Idee mit dem besten Verhältnis von Nutzen zu Aufwand und wechselt die Bereiche ab.

Nutzen: 1 (nett) bis 5 (bringt allen viel) · Aufwand: 1 (klein) bis 5 (sehr groß)

## Neue Ideen

- **Tic-Tac-Dart** (Vereinsabend · Nutzen 4 · Aufwand 2): Drei gewinnt mit neun Feldern aus Zahlen, Doppeln und Triples.
  Für zwei Leute, die zwischen zwei Turnierspielen schnell eine Runde spielen wollen.
- **Abendtabelle am TV** (TV · Nutzen 3 · Aufwand 3): Die Siege aus dem Team-Duell („Heute Abend“) laufen groß auf dem
  Fernseher mit. Für alle, die donnerstags gerade nicht am Board stehen.
- **Jubel-Knopf für Zuschauer** (TV · Nutzen 5 · Aufwand 3): Wer zuschaut, tippt am Handy auf Applaus, „Ooooh“ oder Feuerwerk,
  und es fliegt sofort über den Fernseher. Für alle im Vereinsheim, die beim Finale am Donnerstag mitfiebern.
- **Spannungskurve** (Statistik · Nutzen 4 · Aufwand 2): Nach dem Spiel zeigt eine Linie, wer wann vorne lag und welche Aufnahme
  das Spiel gedreht hat. Für beide Spieler direkt nach dem letzten Dart und zum Teilen.
- **Quiz-Runde am TV** (Vereinsabend · Nutzen 4 · Aufwand 3): Das Checkout-Quiz groß auf dem Fernseher, alle raten am eigenen
  Handy mit, der Schnellste bekommt Extrapunkte. Für die Pause zwischen zwei Turnierrunden am Donnerstag.

## In Arbeit

(nichts)

## Gebaut

- 2027-01-02 · 0.79 · **Checkout-Quiz** (Training · Nutzen 4 · Aufwand 2): Die App zeigt einen Rest, du tippst auf der Scheibe den
  Weg zum Doppel. Mit Runde des Tages, freiem Üben und Karte zum Nachschlagen. Für alle, die zu Hause ohne Board lernen wollen. (PR #NR)
- 2027-01-01 · 0.78 · **Team-Duell** (Vereinsabend · Nutzen 5 · Aufwand 3): Teams fair auslosen und an einem Board gemeinsam
  gegeneinander spielen. Für den Donnerstag, wenn Anfänger und Starke zusammen spielen wollen. (PR #7)

## Abgelehnt

(nichts)

## Gelernt

Gehört nach docs/WORKER-LERNEN.md. Die Datei kommt erst mit PR #11, deshalb steht es bis dahin hier.

- 2027-01-02 (Checkout-Quiz): Nach dem Laden liegt etwa 2 bis 3 Sekunden das Startbild über allem. Für Bildschirmfotos so lange warten.
- 2027-01-02: Texte in festen Feldern für alle Fälle messen (scrollHeight gegen clientHeight), nicht nur für ein Beispiel.
  Auf 360×640 liefen sonst bei den langen Wegen ab 119 die Erklärungen über.
- 2027-01-02: js/checkout.js schlägt für 122 bis 128 Wege vor, die nach einer einfachen 20 oder 19 kaum noch zu retten sind
  (122: T20 · T20 · D1, üblich ist T18 · T18 · D7). Das Quiz zeigt dort bessere, der Scorer noch nicht.
