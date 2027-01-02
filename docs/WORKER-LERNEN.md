# Was die Worker gelernt haben

Gemeinsame Erfahrungen von Qualitäts-Worker und Feature-Worker. Neueste zuerst, je Lauf 1 bis 3 kurze Sätze.

- 2027-01-02 (Turnier-Scorer): `verification/mock.cjs` stellt Server und Anmeldung nach, damit lässt sich das Turnier komplett
  im Browser durchspielen. Mit `__mock.hold('matches')` hält man eine Antwort zurück und findet so Fehler, die nur bei
  langsamem WLAN auftreten.
- 2027-01-02: Viele Funktionen (`submitFinalTurnScore`, `fetchMatchesFromDb`, `openLiveScorer`) werden in mehreren Dateien
  nacheinander umhüllt. Vor einer Änderung immer mit grep alle Hüllen ansehen, der Fehler steckt oft in einer alten.
- 2027-01-02: `camera-canvas.cjs` braucht das Zusatzpaket @napi-rs/canvas und startet hier nicht. Das ist kein neuer Fehler.
