# Vereinsdart Pro – Training 0.20

## Installation
Dieses vollständige Paket ersetzt die bisherigen Webdateien. ZIP entpacken und den Inhalt
(mit index.html direkt im Stamm) in das bestehende Netlify-Projekt hochladen.
Danach App neu laden und angebotenes Update übernehmen. Keine SQL-Dateien ausführen.
Kamera-PC bleibt unverändert. Das Paket wurde noch nicht live veröffentlicht.

## Bedienung
Training öffnen, Spielmodus wählen, Mitglieder oder Gäste hinzufügen, bei Bedarf Bots ergänzen.
„Alle Mitglieder“ ergänzt das vorhandene Vereinsverzeichnis ohne doppelte Mitgliedseinträge.
Den voreingestellten Gast „Du“ bei Bedarf entfernen. Reihenfolge entspricht der Liste.
AVG je Bot einstellen (20–120); nur Bots ohne menschlichen Spieler sind nicht erlaubt.
Darts mit Single/Double/Triple und Zahl eingeben. Danach nächste Aufnahme bestätigen.
„Letzte Eingabe zurück“ nimmt den letzten menschlichen Dart und darauf folgende Botwürfe zurück.
Nach Neuladen: Training → Laufendes Training fortsetzen. Kein geräteübergreifendes Training.

## Spiele und unsere Regelvarianten
- X01: 301/501/701/1001, Double oder Straight Out, Best of 1/3/5/7/9.
  Erster Listeneintrag startet, nächstes Leg beginnt der nächste Spieler.
  Überwerfen setzt die Aufnahme zurück und zählt drei Darts. Mehrheit der Legs gewinnt;
  nach maximaler Leg-Anzahl entscheidet der höchste Leg-Stand, Gleichstand ist möglich.
- Around the Clock: 1–20 und Bull, jedes passende Segment zählt ein Ziel, erster Finisher gewinnt.
- Doppel-Runde: D1–D20 und Bullseye, ausschließlich das geforderte Doppel zählt.
- Bob’s 27: 27 Startpunkte, D1–D20 und Bullseye, je drei Darts pro Ziel. Treffer addieren
  den Doppelwert, drei Fehlwürfe ziehen ihn einmal ab. Unter null wird weitertrainiert.
  Nach 21 Runden gewinnt der höchste Wert; bei Gleichstand gemeinsamer erster Platz.
- Cricket: 20–15 und Bull, drei Marken schließen ein Ziel. Überschüssige Marken punkten,
  solange mindestens ein Gegner offen ist. Alle Ziele zu und nicht weniger Punkte als jeder
  andere Spieler bedeutet Sieg. Solo: alle schließen, Darts zählen.
- Shanghai: Runden 1–7. Nur die Rundenzahl punktet. S+D+T dieser Zahl in einer Aufnahme
  gewinnt sofort, sonst höchste Punktzahl nach sieben Runden.
- Highscore: zehn Aufnahmen; höchste Summe gewinnt.
- Ballon-Challenge: eigene grafische Variante. Zehn wechselnde, für alle gleiche Zielzahlen;
  Single/Double/Triple geben 1/2/3 Punkte. Animierte SVG-Ballons, reduzierte Animationen
  bei entsprechender Geräteeinstellung. Höchster Gesamtwert gewinnt.

## Bot
Keine absichtliche Leistungsabnahme und kein erzwungener Ausgleich vergangener Aufnahmen.
Zufällige legale Einzelpfeile, gezielte Finish-Vorbereitung und passende Doppelstärke.
Der angegebene X01-AVG bezeichnet das langfristige Niveau vollständiger Legs einschließlich
Doppelphase und Busts. Ein kurzes Match kann merklich abweichen. Es ist normal, dass ein
laufender AVG durch die Doppelphase sinkt; die Kalibrierung berücksichtigt das bereits.
Doppelchance ist ein Modell (z.B. AVG60 ca.30% pro gezieltem Doppel), keine gemessene Vereinsquote.
In Zielspielen bestimmt der AVG die Treffergenauigkeit und ist kein Punktedurchschnitt.
Bei menschlichen Spielern nur echte Doppelversuche mit dem Kästchen markieren.
Die bestehenden Einzelübungen speichern weiterhin Bestleistungen im Mitgliedskonto.
Neue gemeinsame Spiele speichern nur auf diesem Gerät und bleiben außerhalb der Rangliste.
Klassisches Bot-X01 mit Eingabe kompletter Aufnahmen bleibt zusätzlich erreichbar.

## Recherche, 04.11.2026
Regeln wurden eigenständig implementiert; kein fremder App-Code oder fremde Bilder übernommen.
Die Quellen beschreiben teils andere Hausregeln; maßgeblich sind die oben genannten Varianten.
- https://www.playce-hotel.com/download/darts_rules_the_playroom.pdf – X01, Clock, Cricket.
- https://dartskeeper.com/rules/ – Überblick klassischer Trainingsspiele.
- https://chuckdarts.com/how-to-play/bobs-27 – Bob’s 27 und Varianten; unsere Variante
  ergänzt Bullseye als Runde21 und erlaubt Weitertrainieren unter null.

## Prüfung und Grenzen
14 Regel-/Simulationstests; 144.000 separate Simulationslegs (48 Konfigurationen).
Maximale Abweichung vom Ziel-AVG: 1,11 Punkte, 60er-Bot bei 501 Double Out: 60,07.
Browser mit simuliertem Backend: Mitglieder-/Bot-Auswahl, Undo, Reload, bestehende
Einzelübungen, Navigation, X01-Automatik und klassische Aufnahme-Eingabe bestanden.
Handy-Hoch-/Querformat und Desktop ohne horizontalen Überlauf geprüft.
Kein angemeldeter Live-, Netlify- oder Hardwaretest. Keine neue Datenbankänderung nötig.
Neue Trainingsspiele sind für gemeinsames Spielen an einem Gerät, nicht für Fernspiele;
Kameraeingabe bleibt auf die bisherigen unterstützten Spiele beschränkt.
