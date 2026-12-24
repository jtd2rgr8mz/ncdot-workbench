# Icons, sizes and line colors in the GeoJSON exports (22 Dec 2026, ledger L133)

Status: installed in the workbench (1.9.19), the incident log and the geometry map. It builds on the GeoJSON export of the day before (`proposed/geojson_export_2026-12-21/README.md`, L132).

## What Austin asked

Austin, 22 Dec 2026: "For the geojson, consider using advanced features like: "marker-symbol": "road-accident", "marker-size": "large", "marker-color": "rgba(222, 8, 194, 1)" And such for others including signage boards, camera's etc. You could even use stroke colors per certain road features like impacted route segments etc."

## What was added

Each feature now carries the style names of simplestyle 1.1.0, an open convention from Mapbox that geojson.io and other web viewers read (specification read 22 Dec). Icon names come from Maki, the open icon set simplestyle uses (version 8.2.0; every name used was checked to be in it). Nothing else in the files changed except that the shortest routes now come before the detours, so they are drawn underneath, and that workbench features have a `title`.

Colors are written `#rrggbb`, because simplestyle says other color forms, `rgba(...)` included, are not supported. `rgba(222, 8, 194, 1)` is exactly `#de08c2`.

**Workbench**

| Feature | Icon or line | Size or width | Color |
|---|---|---|---|
| Incident | `road-accident` | large | `#de08c2` (Austin's magenta) |
| Closed road | line | 8 | red `#d01010` |
| Detours 1, 2, 3 and on | line, and the roads of each on top | the detour on screen 9 with 4 on top; others 6 with 2 on top | the KMZ's: green, blue, orange, purple, teal, brown |
| Shortest and second shortest route | line | 5 | dark and light gray |
| Message sign | `information` | medium | amber on the incident's route, orange-red on other roads |
| Camera that verifies the incident | `attraction` | large | red |
| Queue and downstream cameras | `attraction` | medium | blue |
| Question still to check / already answered | `caution` / `circle` | medium / small | purple / gray |
| Traced route, its stops and turns | line; letter or `marker`; number 1 to 9, then `circle` | 5; medium; small | purple if kept, pink if current |

Maki has no icon for a message sign or a road camera. `information` stands for the sign, and `attraction` is Maki's name for its camera picture.

**Incident log:** the icon is the type (`road-accident` for a crash, `cross` for a dismissed report, `caution` when no type is set). Size and color are the state: active is large magenta, lanes reopened is medium amber, cleared or dismissed is small gray.

**Geometry map:** every feature carries the color, width and fill the page itself draws it with. Cameras and signs have the icons above. GeoJSON pasted into the page keeps its own style.

## Checks (run 22 Dec unless marked)

- On geojson.io itself, a small hand-made sample with these values (13 features, made-up places) drew the icons, sizes, colors and line widths as intended (`checks/styles_on_geojson_io.jpg`). The blue dot there is the selected point.
- The full scenario 1 file, drawn in Leaflet by a small script that follows geojson.io's published sizes and the real Maki icons: `checks/scenario_1_drawn_by_its_styles.png`. A full export was not opened on geojson.io.
- `tests/geojson_workbench.test.js`, `tests/geojson_log.test.js` (in the source tree) and `tests/geometry_map_geojson_style.test.js` (here) check that every feature has valid values (`checks/geojson_tests.txt`). The geometry map's export is otherwise the same as the previous page's on 103 features, and its two earlier tests pass.
- All 12 files pass Python's `geojson` validator and open in GDAL with every feature (`checks/external_validation.txt`).
- `npm test` against the previous versions: see `checks/npm_test_against_previous_versions.txt`; 39 of 40 parts pass; the one that differs is the workbench's version number.
- The screenshot check (`tests/look.test.js`) failed at first on 9 pixels one shade apart, which two copies of the same page also show. It now counts at most 100 pixels one shade apart as the same and names them; two shades, 150 pixels or a 0.3 px letter spacing still fail (run).
- Read or expected, not run: ArcGIS and QGIS show these names as ordinary columns and use their own default symbols until the user sets the symbols there.

## Way back

`tool_versions/workbench/ncdot_detour_workbench_1.9.18.html`, `tool_versions/incident_log/tmc_incident_log_2026-12-21_geojson_export.html`, `tool_versions/geometry_map/ncdot_geometry_map_offline_2026-12-19_number_coded.html` and `tool_versions/source_zip/ncdot-detour-workbench-and-incident-log_2026-12-21_geojson_export.zip`; the source and records with `proposed/_history/2026-12-22_geojson_styles.diff`.
