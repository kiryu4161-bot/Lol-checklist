# Nagold in Trümmern

3D-Sandbox im Browser: die ganze Stadt Nagold mit Teilorten, begehbar, befahrbar, zerstörbar, mit Verkehr, Polizei und 27 Aufträgen.
Statische Seite ohne Build-Schritt. Zum Testen `python3 -m http.server` im Repo starten und `/nagold/` öffnen.

- `js/world.js` Gelände, Bodentexturen, Straßen · `js/build.js` Gebäude, Bauteile, Statik · `js/vehicles.js` Fahrzeuge und Rammen
- `js/web.js` Schwingen, Wandlauf, Netz-Zug · `js/hero.js` Spielfigur und Aussehen der Verwandlungen
- `js/figur.js` zeichnet Figuren mit Haut, Stoff, Haaren, Augen und Fell; die Körper formt `tools/figuren.mjs` als Distanzfelder (`MESHOPT=<Pfad zu meshoptimizer/index.js> VOX=.0054 node tools/figuren.mjs [Namen]`, schreibt `data/figuren.bin`)
- `js/regie.js` Vorspann, Filmmusik nach Spannung, Zeitlupe beim letzten Gegner, Fotomodus
- `js/powers.js` Verwandlungen (Mensch, Tuchmacher, Tüftler, Komet, Burgriese, Eilbote, Kalte Sophie, Ultimate Cat), Kräfte, Auswahlrad
- `js/ducks.js` Enten · `js/weapons.js` Waffenmodelle
- `js/traffic.js` Straßennetz, Navi, Verkehr, Passanten, Polizei (Daten: `tools/bake5.py`) · `js/missions.js` Aufträge, Geld, goldene Enten · `js/radio.js` Autoradio
- `js/env.js` Tageszeit und Wetter · `js/train.js` Nagoldtalbahn · `js/life.js` Weihnachtsmarkt, Banden, Stilpunkte, Immobilien, Controller
- `js/extra.js` Straßen- und Schwungrennen, Schanzen, Brezeln, Entdeckungen, Level, Erfolge, Tagesaufgaben, Zufallsereignisse, Bandenwellen, Laden, Feuerwerk und Schwarzes Loch
- `js/scenery.js` Bäume, parkende Autos · `js/fx.js` Partikel, Klang · `js/main.js` Spieler, Waffen, Oberfläche
- `js/landmarks.js` Brunnen, Märkte, Tankstellen, Schilder, Straßenmöbel (Daten: `tools/bake4.py`)
- `js/textures.js` Fassaden mit Relief · `js/post.js` Himmel, Wolken, Bildnachbearbeitung · `js/flora.js` Bäume, Gras
- `data/` erzeugt mit `tools/`: `fetch.py`, `bake.py` (Straßen, Flächen), dann mit heruntergeladenen LGL-Kacheln `r1.py`, `g1.py`, `dop.py`, `match*.py`, `bake2.py`, `bake3.py`
- `lib/` three.js 0.180 (MIT), Rapier 3D 0.19 (Apache-2.0)

Gebäude (LoD2), Gelände (DGM1/DOM1) und Luftbilder (DOP20): Datenquelle LGL, www.lgl-bw.de, dl-de/by-2-0, bearbeitet.
Straßen und Flächen: © OpenStreetMap-Mitwirkende (ODbL), Overture Maps Foundation.

## Fahrzeugmodelle (Quellen und Lizenzen)

Bearbeitet (vereinfacht, umgefärbt, Logos entfernt) mit `tools/cars_atlas.py` und `tools/cars_mesh.mjs`, Ergebnis: `data/cars.bin`, `data/cars.webp`.

- „Car Concept“, © 2024 Darmstadt Graphics Group GmbH, Eric Chadwick, nach einem gemeinfreien Modell von Unity Fan, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), [Khronos glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept)
- „Classic Muscle car“ von [Alexus16](https://sketchfab.com/Alexus16), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), [Sketchfab](https://sketchfab.com/3d-models/classic-muscle-car-641efc889e5f4543bae51d0922e6f4b3)
- Hatchback, SUV, Pickup, Ambulance, Fire truck, Bus: Nate Koenig / OSRF, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), [gazebo_models](https://github.com/osrf/gazebo_models)
