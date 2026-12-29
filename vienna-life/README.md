# Vienna Life

Lebens- und Fahrsimulation in einem aus Geodaten gebauten Wien. Läuft im Browser (WebGL2), ohne Installation.

```
npm install
npm run dev      # http://localhost:5173
npm test         # Physik, Wirtschaft, Straßennetz, Erreichbarkeit aller Räume
npm run build    # fertige Fassung nach dist/
```

## Was es gibt

- **Stadt:** 11 × 13 km Wien und Rand des Wienerwalds. Gebäude, Straßen, Gleise, Grün und Wasser stammen aus Overture Maps/OpenStreetMap, das Gelände aus Höhendaten. Eigens modelliert sind u. a. Stephansdom, Hofburg, Staatsoper, Rathaus, Parlament, Karlskirche, Schönbrunn, Belvedere, Riesenrad und Donauturm.
- **Begehbar:** Wohnungen, Penthouse, Villen mit Garten und Pool, fünf Autohäuser, Café, Restaurant, Boutique, Büro, Maklerbüro, Werkstatt, Depot, Baustelle, Tankstellen.
- **Fahrzeuge:** 17 kaufbare Modelle mit Cockpit, Licht, Türen, Fahrmodi, Verbrauch und sichtbarem Unfallschaden; acht Kameras.
- **Leben:** zehn Berufe mit eigenen Handgriffen, 14 Missionen, Bank, Kredit, Miete, Versicherung, fünf Betriebe, drei Spielstände.
- **Umgebung:** Tageslauf, Regen, Nebel, nasse Straßen, Ampelverkehr mit Taxis, Bussen, Straßenbahnen und Einsatzfahrzeugen, Passant:innen.

Steuerung (frei belegbar, auch Gamepad und Touch): WASD, Maus, E Aktion, F ein-/aussteigen, C Kamera, V Fahrmodus, M Karte, Tab Menü. Die ganze Liste steht im Spiel unter „Spiel“.

## Warum eine eigene Codebasis

| Repository | Technik, Lizenz | Ergebnis der Prüfung |
|---|---|---|
| opencity | Godot, MIT | sauberer Fahrprototyp mit erfundener Stadt; liegt unverändert neben diesem Ordner |
| city-action-prototype, template-3d-procedural-road-world, simple_godot_car_simulation | Godot, MIT | Einzelmechaniken; nur als Vergleich genutzt, kein Code übernommen |
| roadsimulation | Unity, MIT | Straßengenerator für die Unity-Umgebung |
| skyscraper | C++/OGRE, GPL-2 | Gebäudesimulator; GPL verträgt sich nicht mit MIT-Code |
| open-city-3d | alle Rechte vorbehalten | nicht verwendbar |
| GTA-6-KytyPS5-GTA6-GTAVI | kein Quellcode | nur Downloadlink und Binärdaten, typisches Schadsoftware-Muster; nichts ausgeführt oder übernommen |

Keines enthält Wien. Three.js/WebGL2 ist auf jedem Rechner sofort spielbar und lässt sich automatisiert testen.

## Aufbau

- `tools/`: baut Weltdaten, Texturen und Figuren (Python/Node). Die Ergebnisse liegen in `public/`.
- `src/world`: Streaming in 256-m-Feldern im Worker, Boden, Wahrzeichen, Himmel, Straßennetz
- `src/render`: Materialien, Kaskadenschatten, Umgebungsverdeckung, Bloom, Qualitätsstufen
- `src/vehicles`: Modelldaten, Karosserien, Fahrphysik, Verkehr
- `src/interior`: Räume mit Kollision und Interaktionspunkten
- `src/people`: Figuren, Kleidung, Passant:innen
- `src/game`: Spielablauf, Berufe, Missionen, Spielstand, Oberfläche

Neue Autos kommen in `vehicles/data.ts`, Räume in `interior/sites.ts`, Missionen in `game/missions.ts`.

## Bewusste Abweichungen und Grenzen

- **Keine echten Automarken.** Für Namen, Logos und geschützte Formen liegen keine Nutzungsrechte vor. Die Marken im Spiel sind erfunden.
- **Grafik:** Kein Unreal-Niveau. Globale Beleuchtung ist über Himmelslicht und Umgebungsverdeckung angenähert, Spiegelungen über Umgebungskarten statt Raytracing.
- **Gebäude:** Umriss, Höhe und Lage folgen den Geodaten, die Fassaden sind erzeugt und keine Kopien der echten Häuser. Von den Tausenden Gebäuden sind nur die genannten begehbar.
- **Figuren:** Kleidung, Farben und Accessoires sind wählbar, Gesichter nur aus festen Vorlagen. Es gibt keine Sprachausgabe.
- **Autobahn und Umland** reichen bis zum Kartenrand.
- **Bildrate:** Bisher nur mit Softwarerendern geprüft. Werte auf echten Grafikkarten fehlen noch. Die Spiellogik braucht dabei etwa 1–3 ms je Bild.

## Quellen und Lizenzen

Der Code steht unter MIT. Für Daten und Modelle gelten eigene Bedingungen:

- Karten: © OpenStreetMap contributors, Overture Maps Foundation, **ODbL 1.0** (gilt auch für `public/world`)
- Gelände: Terrain Tiles (Mapzen, AWS Open Data) mit den dort genannten Quellen
- Figuren: Microsoft Rocketbox, MIT
- Vorführwagen: „Car Concept“, Eric Chadwick, © 2024 Darmstadt Graphics Group GmbH, **CC BY 4.0**, nach einem CC0-Modell von Unity Fan; Logos und Kennzeichen entfernt
- Schriften: Federo, Instrument Sans, OFL 1.1
- Bibliotheken: three (MIT), postprocessing (Zlib), n8ao (CC0), earcut (ISC)
- Klänge und Texturen werden im Projekt selbst erzeugt.
