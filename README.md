# SNOWLINE Multiplayer

## Lokal starten

Node.js 18 oder neuer installieren. Im Projektordner ausführen

    npm install
    npm start

Danach http://localhost:8080 öffnen. Die HTML-Datei allein und GitHub Pages
stellen keinen Multiplayer-Server bereit. Alle Spieler müssen dieselbe
Server-URL öffnen. Für lokale Tests können zwei Browserfenster verwendet werden.

## Online betreiben

Das Repository bei Render als Blueprint mit render.yaml bereitstellen.
Für dauerhafte Ranglisten DATABASE_URL im Render-Dashboard setzen.
Der Server muss laufen, damit Lobbys und Rider-Positionen übertragen werden.
Lobbys werden bei einem Serverneustart geleert. Bei leerem DATABASE_URL
verwendet der lokale Server eine JSON-Datei für Ranglisten. Das Render-Setup
fordert mit SNOWLINE_REQUIRE_DB=1 eine Datenbankverbindung an.

## Multiplayer

Es gibt zwei öffentliche Lobbys und private Lobbys mit Code. Die erste Person
legt den Park fest. Andere müssen diesen Park bereits freigeschaltet haben.
Die Verbindung verwendet den Snowline-Server derselben URL.

## Prüfung

    npm test

Der lokale Test startet einen temporären Server und prüft Lobby-Beitritt,
Rider-Updates und Ranglisten. Er benötigt keine Datenbank.
