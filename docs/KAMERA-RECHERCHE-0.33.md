# Kameraerkennung: Recherche und Umsetzung 0.33

Stand: 16. November 2026. Geprüft wurde die Handykamera in der gelieferten App 0.32.
Die externe PC-Erkennung ist in diesem Paket nur über eine Ergebnis-Schnittstelle
angebunden; ihr eigentlicher Detektor ist nicht enthalten.

## Vergleich mit anderen Projekten

| Quelle | Relevanter Ansatz | Konsequenz für unsere App |
| --- | --- | --- |
| [Autodarts: Konfiguration](https://autodarts.diy/config/) | Dokumentiert Differenzschwellen, Rauschfilter, Größenfilter und getrennte Bewegungs-/Pfeilanalyse. Die Seite bezieht sich ausdrücklich auf ältere Versionen. | Einstellbare Empfindlichkeit und nachvollziehbare Diagnose statt kommentarloser Ablehnung. |
| [Autodarts: Fehlersuche](https://autodarts.diy/getting-started/troubleshooting/) | Sichtbare Bewegungs- und Dartbilder helfen beim Einrichten und Analysieren von Fehlzählungen. | Ein Differenzbild zeigt die tatsächlich ausgewerteten Veränderungen direkt unter Optionen. |
| [DartCaller/darts-recognition](https://github.com/DartCaller/darts-recognition) | Nutzt Vorher-/Nachher-Bilder, Rauschfilterung und zusammenhängende Bildbereiche. Das Projekt arbeitet mit zwei Kameras. | Bestehenden Bildvergleich verbessert; neue Kandidaten zusätzlich zeitlich bestätigen. Keine Übertragung einer Zwei-Kamera-Genauigkeit auf unser Handy. |
| [opencv-steel-darts](https://github.com/hanneshoettinger/opencv-steel-darts) | Kalibriert die perspektivische Abbildung und kombiniert zwei Kameras. | Prüfgitter für unsere manuelle Kalibrierung; Ein-Kamera-Grenzen bleiben bestehen. |
| [DeepDarts, Originalarbeit](https://openaccess.thecvf.com/content/CVPR2021W/CVSports/html/McNally_DeepDarts_Modeling_Keypoints_as_Objects_for_Automatic_Scorekeeping_in_Darts_CVPRW_2021_paper.html) und [Originalprojekt](https://github.com/wmcnally/deep-darts) | Ein trainiertes neuronales Modell lokalisiert Dart- und Kalibrierpunkte in Einzelbildern. | Das ist eine andere Architektur als unser kleines Richtungsmodell. In 0.33 wurde kein DeepDarts-Modell integriert oder dessen Treffergenauigkeit übernommen. |

Die Änderungen sind eigene Implementierungen auf Basis dieser allgemeinen Verfahren.
Keine fremden Quelldateien, Modellgewichte oder Bilder wurden in das Paket übernommen.

## Nachgewiesene Schwächen im bisherigen Code

- Die Gesamtfläche musste nach jedem Pfeil wachsen. Bei Überdeckungen ist das keine
  verlässliche Voraussetzung. Jetzt werden neue und entfernte Pixelbereiche verglichen.
- Ein manuell ergänzter Dart aktualisierte das Vergleichsbild nicht. Er konnte später
  nochmals erkannt werden. Jetzt wird der nächste ruhige Zustand als erfasst übernommen.
- Der Kontrast akzeptierter Darts beeinflusste die Erkennungsschwelle. Helle Darts
  konnten die Erkennung nachfolgender schwacher Konturen erschweren. Die Schwelle
  basiert nun auf Leerbildrauschen und der gewählten Empfindlichkeit.
- Ein einzelnes Bild diente als Leerreferenz. Nun wird ein Median aus sieben ruhigen,
  verschiedenen Kamerabildern gebildet.
- Zeitgeberaufrufe wurden ohne Prüfung eines neuen Videobilds verarbeitet. Jetzt
  wird die Videozeit geprüft; stockende Streams zählen nicht als weitere Bestätigung.
- Unklare, kleine Änderungen konnten ins Leerbild übernommen werden. Dieses
  automatische Aktualisieren wurde entfernt; bewusste Neukalibrierung bleibt möglich.

## Aussagekraft der Tests

27 Kamera- und 14 Trainingstests bestanden. Kamera-Tests verwenden generierte
Pixelbilder und den produktiven Analyseablauf. Sie belegen die geprüften Logikfälle,
keine Erkennungsquote für echte Würfe. Perspektivische Abbildung und die mathematische
Feldzuordnung wurden separat geprüft. Der Chromium-Start scheiterte an einer
Umgebungsbeschränkung; die tatsächliche mobile Bedienoberfläche ist nicht visuell validiert.

## Was noch fehlt

Für belastbare Genauigkeitsmessungen brauchen wir reale, korrekt beschriftete
Vorher-/Nachher-Sequenzen verschiedener Beleuchtungen und Kamerawinkel. Ein späteres
trainiertes Bildmodell müsste hinsichtlich Nutzbarkeit, Browserlaufzeit, Spitzenfehlern
und echten, getrennten Testdaten geprüft werden. Ein Endpunkt-Richtungsmodell lernt
nicht automatisch, beliebige Pfeile in bislang unbekannten Kamerabildern zu erkennen.
