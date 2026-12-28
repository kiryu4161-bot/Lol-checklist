# Nagold in Trümmern

3D-Sandbox im Browser: die ganze Stadt Nagold mit Teilorten, begehbar, befahrbar, zerstörbar.
Statische Seite ohne Build-Schritt. Zum Testen `python3 -m http.server` im Repo starten und `/nagold/` öffnen.

- `js/world.js` Gelände, Bodentexturen, Straßen · `js/build.js` Gebäude, Bauteile, Statik · `js/vehicles.js` Fahrzeuge und Rammen
- `js/scenery.js` Bäume, parkende Autos · `js/fx.js` Partikel, Klang · `js/main.js` Spieler, Waffen, Oberfläche
- `data/` aus echten Geodaten erzeugt mit `tools/bake.py`
- `lib/` three.js 0.180 (MIT), Rapier 3D 0.19 (Apache-2.0)

Daten: © OpenStreetMap-Mitwirkende (ODbL), Overture Maps Foundation, Microsoft Building Footprints. Höhen: Mapzen / AWS Terrain Tiles.
