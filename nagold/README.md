# Nagold in Trümmern

3D-Sandbox im Browser: die ganze Stadt Nagold mit Teilorten, begehbar, befahrbar, zerstörbar, mit Verkehr, Polizei und 17 Aufträgen.
Statische Seite ohne Build-Schritt. Zum Testen `python3 -m http.server` im Repo starten und `/nagold/` öffnen.

- `js/world.js` Gelände, Bodentexturen, Straßen · `js/build.js` Gebäude, Bauteile, Statik · `js/vehicles.js` Fahrzeuge und Rammen
- `js/web.js` Schwingen, Wandlauf, Netz-Zug · `js/hero.js` Spielfigur
- `js/ducks.js` Enten · `js/weapons.js` Waffenmodelle
- `js/traffic.js` Straßennetz, Navi, Verkehr, Passanten, Polizei (Daten: `tools/bake5.py`) · `js/missions.js` Aufträge, Geld, goldene Enten · `js/radio.js` Autoradio
- `js/env.js` Tageszeit und Wetter · `js/train.js` Nagoldtalbahn · `js/life.js` Weihnachtsmarkt, Banden, Stilpunkte, Immobilien, Controller
- `js/scenery.js` Bäume, parkende Autos · `js/fx.js` Partikel, Klang · `js/main.js` Spieler, Waffen, Oberfläche
- `js/landmarks.js` Brunnen, Märkte, Tankstellen, Schilder, Straßenmöbel (Daten: `tools/bake4.py`)
- `js/textures.js` Fassaden mit Relief · `js/post.js` Himmel, Wolken, Bildnachbearbeitung · `js/flora.js` Bäume, Gras
- `data/` erzeugt mit `tools/`: `fetch.py`, `bake.py` (Straßen, Flächen), dann mit heruntergeladenen LGL-Kacheln `r1.py`, `g1.py`, `dop.py`, `match*.py`, `bake2.py`, `bake3.py`
- `lib/` three.js 0.180 (MIT), Rapier 3D 0.19 (Apache-2.0)

Gebäude (LoD2), Gelände (DGM1/DOM1) und Luftbilder (DOP20): Datenquelle LGL, www.lgl-bw.de, dl-de/by-2-0, bearbeitet.
Straßen und Flächen: © OpenStreetMap-Mitwirkende (ODbL), Overture Maps Foundation.
