# A Slice of Life

(Projektname im Code und Repository: LebenPlaner · CCPD)

Dein Leben als Krimiserie in Miami. Du bist Forensik-Analyst beim frei erfundenen
**Coral Coast Police Department (CCPD)**. Aufgaben sind Fälle: Pflichtaufgaben aus Schule und
Arbeit landen in den **offiziellen Akten**, persönliche Ziele in Sport, Gesundheit und Privatleben
verfolgst du als **private Ermittlungen**.

Stand: **Phase 2 (Stadt)**. Zur offline nutzbaren Aufgaben-App mit Spielmechanik (Phase 1) kommt
jetzt die 3D-Stadt im Tab „Stadt“: Miami als Diorama mit Tageszeit-Licht, Verkehr, Booten und
Leuchtturm. An jedem Ort zeigen Marker die offenen Fälle; Antippen öffnet die Akten des Ortes.
Vernachlässigte Lebensbereiche bekommen ein Gewitter, überfällige Fälle lassen das Blaulicht an der
Wache blinken, und die Everglades-Hütte leuchtet, wenn private Ermittlungen laufen. Für schwache
Handys gibt es „3D sparsam“ und eine flache „Karte“ (wird auch automatisch ohne WebGL genutzt).

Phase 3 (Spielgefühl, begonnen): Die Stadt ist ein Straßenraster mit eigenen Grundstücken und
Bezirkstypen (Hochhäuser, Reihenhäuser, Villen, Bungalows, Parks, Palmen und Laubbäume). Nachts leuchten
Fenster und Neon. Klänge werden im Browser erzeugt (Stempel, Funk, Beförderungsfanfare) und lassen sich
unter „Mehr“ abschalten. Bei neuem Level oder Rang erscheint eine Beförderung.

Phase 4 (Ausbau):
- **Sync zwischen Geräten:** Unter „Mehr → Geräte verbinden“ einen GitHub-Token mit nur dem Recht
  „gist“ eintragen und ein eigenes Sync-Passwort wählen. Die Daten werden im Browser verschlüsselt
  (AES-GCM, Schlüssel aus dem Passwort) und in einem geheimen Gist abgelegt. Auf jedem Gerät denselben
  Token und dasselbe Passwort eingeben. Abgleich beim Start und kurz nach jeder Änderung; der neueste
  Stand je Akte gewinnt, Löschungen werden mit übertragen.
- **Stadt komplett:** Laternen, Strandschirme, Marina, Laufbahn, Hubschrauber, Campusturm, Pier,
  Wolkenkratzer, Luftschiff, Roller und Boot sind von Anfang an da. Dazu die Miami Metro Police Station
  (Turm auf breitem Sockel mit Marina), deine Wohnung in Coconut Grove, Freedom Tower, Riesenrad am
  Bayfront, Domino-Park in Little Havana und Rettungstürme am Strand. Die Karte ist eine Insel.
- **Fahrmodus:** Mit dem Roller auf Straßen und Brücken, mit dem Boot auf dem Wasser. Steuerung per
  Pfeiltasten/WASD oder Knöpfen auf dem Handy. In der Nähe eines Ortes lassen sich seine Akten öffnen.

## Was drin ist

- **Briefing** mit den Fällen des Tages, innerer Stimme, Verdachtsdruck und innerer Unruhe
- **Akten**: offizielle Fälle, private Ermittlungen, Archiv, Filter nach Lebensbereich, Suche
- **Schnelleingabe**: „Mathe-Hausaufgabe morgen“, „Joggen 3x pro Woche“, „Bericht 15.12. #arbeit !!“
- **Missionstypen**: Routine-Einsatz, Fall, Großer Fall mit Spuren, Langzeit-Ermittlung, Sonderauftrag
- **Wiederholungen**: täglich, Wochentage, X-mal pro Woche, alle X Tage, monatlich
- **XP, Level, Ränge**, Ortsränge je Lebensbereich, Cold Cases (doppelte XP), Balance-Bonus,
  Serie mit einem Gnadentag pro Woche, Abzeichen, Münzen und eigene echte Belohnungen
- **Miami-Karte** mit deinen Orten (Vorstufe der 3D-Welt)
- **Backup** als JSON-Datei und **Import aus der alten LebenPlaner-App**
- Installierbar als App (PWA), funktioniert offline. Alle Daten bleiben auf deinem Gerät.

## Kostenlos online stellen (GitHub Pages)

1. Auf github.com ein **öffentliches** Repository anlegen, z. B. `lebensplaner`.
   (GitHub Pages ist im kostenlosen Plan nur für öffentliche Repositories verfügbar. Im Repository
   liegt nur der Code, nie deine Aufgaben.)
2. Den Inhalt dieses Ordners hochladen (ohne `node_modules` und `dist`).
3. Im Repository unter **Settings → Pages → Build and deployment → Source** „**GitHub Actions**“ wählen.
4. Nach ein bis zwei Minuten läuft die App unter `https://DEIN-NAME.github.io/lebensplaner/`.
5. Auf dem iPhone in Safari öffnen → Teilen → **Zum Home-Bildschirm**.

Jede Änderung auf dem Branch `main` wird automatisch neu gebaut und veröffentlicht
(siehe `.github/workflows/deploy.yml`).

## Lokal starten

Voraussetzung: Node.js 22 oder neuer.

```bash
npm install
npm run dev      # Entwicklungsserver
npm test         # Tests der Spiellogik
npm run build    # fertige Dateien im Ordner dist/
```

## Daten

- Gespeichert in der Browser-Datenbank (IndexedDB) auf deinem Gerät, kein Konto, kein Server.
- Unter **Mehr → Daten und Backup** regelmäßig ein Backup herunterladen (z. B. nach iCloud Drive).
- Alte App: dort unter „Daten & Backup“ ein Komplett-Backup speichern und hier laden.

## Technik

Vite, React, Dexie (IndexedDB), vite-plugin-pwa, lucide-react, Schriften über Fontsource
(Bebas Neue, Special Elite, Inter). Alle Bibliotheken sind Open Source (MIT/Apache/OFL).

Alle Figuren, die Behörde und die Texte der inneren Stimme sind frei erfunden.
