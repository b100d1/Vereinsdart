Regeltests: node verification/training.cjs (aus Paketwurzel).
Kalibrierung neu berechnen: node verification/calibrate.cjs (aus Paketwurzel).
Kalibrierungsscript schreibt bot-calibration.js und verification/bot-validation.json.
Browserprüfung in isoliertem Chromium mit simulierten Backendantworten durchgeführt.
Keine echten Konten oder Ergebnisse benutzt.

0.34: node verification/phone-camera.cjs (28 Fälle),
node verification/camera-tracking.cjs (8 Fälle).
Optionaler Rastertest: node verification/camera-canvas.cjs benötigt @napi-rs/canvas.
Alle Kameratests sind synthetisch. Reale Handy-/Browserprüfung noch ausstehend.

0.78d: scorer-sync.cjs (6 Fälle im Browser, Turnier-Scorer: Spielstand springt nicht zurück). Nutzt mock.cjs, die gemeinsame
Attrappe für Server, Anmeldung und Webserver (Anleitung oben in der Datei). Benötigt Playwright mit Chromium.
0.78: team.cjs (Team-Duell: Auslosung, Reihenfolge, Überwerfen, Checkouts, Abendtabelle).
0.77e: voice-score.cjs (6 Fälle, Spracheingabe von Gesamtpunkten; 0.78b: Dartzahl beim Checkout).
0.61: bermuda.cjs (14 Fälle, Bermuda-Regeln, Rangliste, Reihenfolge, Training).
0.58: camera-samples.cjs (6 Fälle, Trainingsbeispiele).
0.57: camera-settings.cjs (7 Fälle, feste Belichtung/Einrichtungs-Check).
0.56: camera-adapt.cjs (10 Fälle, Selbstlernen), camera-color.cjs (9 Fälle, Farbe/Schatten), phone-camera.cjs (37 Fälle).
0.35: phone-camera.cjs (35 Fälle), camera-tracking.cjs (9 Fälle),
camera-tip-perspective.cjs (5 Fälle), camera-canvas.cjs (zusätzlich @napi-rs/canvas).
