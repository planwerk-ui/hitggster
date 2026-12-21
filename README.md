# HitGGster App einrichten

Die App scannt die HitGGster-Karten und spielt den Song über Spotify ab, ohne Titel oder Interpret anzuzeigen. Sie läuft im Browser und lässt sich wie eine App auf den Startbildschirm legen.

Du brauchst einmalig etwa 20 Minuten und drei Dinge: ein Spotify-Premium-Konto, einen kostenlosen GitHub-Account und diesen Ordner.

## 1. App bei GitHub Pages hochladen

1. Auf github.com anmelden (oder kostenlos registrieren). Merke dir deinen Benutzernamen, im Folgenden `BENUTZER`.
2. Oben rechts auf "+" und "New repository". Name: `hitggster`, Sichtbarkeit "Public", dann "Create repository".
3. Auf der leeren Repository-Seite "uploading an existing file" anklicken und alle Dateien aus diesem Ordner hineinziehen (nicht den Ordner selbst, sondern seinen Inhalt). Unten "Commit changes".
4. Im Repository auf "Settings", links "Pages". Bei "Branch" `main` und `/ (root)` wählen, "Save".
5. Nach ein bis zwei Minuten ist die App erreichbar unter:
   `https://BENUTZER.github.io/hitggster/`

Hinweis: Das Repository ist öffentlich. Wer es findet, könnte in `cards.js` die Lösungen sehen. Für ein privates Spiel ist das kein Problem.

## 2. App bei Spotify anmelden

1. developer.spotify.com/dashboard öffnen und mit deinem Spotify-Premium-Konto anmelden. Beim ersten Mal den Bedingungen zustimmen.
2. "Create app":
   - App name: `HitGGster`
   - App description: `Privates Musikquiz`
   - Redirect URI: `https://BENUTZER.github.io/hitggster/` (genau so, mit Schrägstrich am Ende), dann "Add"
   - Bei "Which API/SDKs are you planning to use?" das Häkchen bei "Web API" setzen
   - Bedingungen bestätigen, "Save"
3. In der App auf "Settings": Dort steht die Client ID (32 Zeichen). Kopieren.
4. Soll jemand anderes als du die App mit seinem eigenen Spotify-Konto nutzen (zum Beispiel die Beschenkten): unter "User Management" Name und E-Mail seines Spotify-Kontos eintragen. Es gehen höchstens fünf Personen. Auch diese Konten brauchen Premium, weil Spotify die Fernsteuerung nur für Premium erlaubt.

Spotify erlaubt solche privaten Apps nur, solange dein eigenes Konto Premium hat.

## 3. Auf dem Handy einrichten

Wichtig auf dem iPhone: erst auf den Startbildschirm legen, dann einrichten. Die App dort hat einen eigenen Speicher und übernimmt nichts aus Safari.

1. `https://BENUTZER.github.io/hitggster/` im Handy-Browser öffnen (iPhone: Safari, Android: Chrome) und auf den Startbildschirm legen: iPhone über "Teilen" und "Zum Home-Bildschirm", Android über das Menü und "App installieren". Danach den Browser schließen und HitGGster über das neue Symbol öffnen.
2. Client ID einfügen, "Speichern".
3. "Mit Spotify verbinden" antippen und bestätigen.
4. "Abspielen auf" antippen und das Gerät wählen. Taucht es nicht auf: Spotify auf dem Gerät öffnen, kurz etwas abspielen, "Aktualisieren".

## Spielen

"Karte scannen", QR-Code in den Rahmen halten, die Musik startet auf dem gewählten Gerät. Den Knopf "Zum Auflösen gedrückt halten" kurz festhalten, dann erscheint die Lösung wie auf der Kartenrückseite. Ein kurzer Tipp reicht absichtlich nicht, damit niemand aus Versehen spoilert. Verweigert Spotify einen Song, erscheint "Notfalls in Spotify öffnen"; dann sieht man allerdings den Titel. Beim nächsten Scan pausiert der alte Song automatisch.

Musik auf dem Scan-Handy: bei "Abspielen auf" den ersten Eintrag "Dieses Handy" wählen. Die Musik kommt dann direkt aus der App, über den Web-Player von Spotify. Zeigt die App nach dem Scan "Tippe auf Play", einmal auf den runden Knopf tippen. Die Spotify-App auf demselben Handy besser nicht nehmen, sie zeigt den Titel an.

Ohne Spotify ausprobieren: auf der Einrichtungsseite "Ohne Spotify ausprobieren (Demo)". Im Demo-Modus simuliert ein Tipp auf den Kamerarahmen einen Scan.

## Häufige Probleme

- "INVALID_CLIENT: Invalid redirect URI": Die Redirect URI im Spotify-Dashboard stimmt nicht exakt mit der Adresse der App überein (Schrägstrich am Ende prüfen).
- "Spotify lässt die Steuerung nicht zu": Das verbundene Konto hat kein Premium oder ist nicht unter "User Management" eingetragen.
- "Gerät nicht erreichbar": Spotify auf dem Gerät öffnen und das Gerät in der App neu wählen.
- Kamera geht nicht: Kamerazugriff für die Seite in den Browser-Einstellungen erlauben.

## Dateien

- `index.html`, `app.js`: die App (aus der Vorlage, nicht hier ändern)
- `theme.js`: Name, Farben, Schriften, Texte und Bilder des Spiels
- `cards.js`: Lösungen aller Karten (Jahr, Interpret, Titel), damit die Auflösung die korrigierten Jahre zeigt
- `jsQR.js`: QR-Erkennung (Bibliothek jsQR, Apache-2.0-Lizenz)
- `sw.js`, `manifest.webmanifest`, Icons, Bilder des Spiels: Startbildschirm-App und Offline-Cache
