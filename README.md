# SNOWLINE kostenlos in der Cloud

Nach der Einrichtung läuft der Multiplayer bei Render. Dein PC kann aus sein.
Das Paket nutzt Render Free für das Spiel und Neon Free für die Ranglisten.

## Einmalige Einrichtung

1. Erstelle ein kostenloses Projekt bei https://console.neon.tech/ .
   Kopiere die angezeigte PostgreSQL-Verbindungszeichenfolge (Connection string).
2. Entpacke dieses ZIP. Lade die Dateien in den Hauptordner eines
   GitHub-Repositories. `render.yaml` und `package.json` müssen dort liegen.
3. Öffne https://dashboard.render.com/ und erstelle einen Blueprint aus dem
   Repository. Trage bei der Abfrage `DATABASE_URL` die Zeichenfolge von Neon ein.
   Veröffentliche sie nicht im Repository.
4. Prüfe, dass der Webservice den Plan **Free** verwendet, und starte das Deploy.
5. Teile die von Render angezeigte öffentliche URL mit deinen Freunden.

## Betrieb

Render Free schläft nach 15 Minuten ohne eingehende Anfragen ein. Der erste
Aufruf kann etwa eine Minute dauern. Lobbys werden bei einem Neustart geleert.
Die Ranglisten werden in Neon gespeichert und bleiben erhalten.

Beide Anbieter haben kostenlose Nutzungsgrenzen. Render gewährt 750 freie
Instanzstunden pro Monat je Workspace. Neon Free hat eigene Speicher- und
Rechenlimits. Bei Überschreitung kann der Dienst pausieren. Prüfe die aktuellen
Tarife, bevor du auf einen kostenpflichtigen Plan wechselst.

Die 3D-Bibliothek wird über ein CDN geladen. Alle Spieler benötigen Internet.
Dieses Paket ist vorbereitet und wurde noch nicht online bereitgestellt.

## Lokal testen

Mit Node.js 18 oder neuer `npm install` und `npm start` ausführen.
Ohne DATABASE_URL und ohne SNOWLINE_REQUIRE_DB=1 verwendet der Server lokal
eine JSON-Datei für die Ranglisten.

## Dokumentation

- https://render.com/docs/free
- https://render.com/docs/blueprint-spec
- https://neon.com/docs/introduction/plans
