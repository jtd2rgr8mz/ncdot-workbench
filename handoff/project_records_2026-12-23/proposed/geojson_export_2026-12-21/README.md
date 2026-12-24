# Standard GeoJSON export in the workbench and the incident log (21 Dec 2026, ledger L132)

Status: installed. Workbench 1.9.18 `711d6ed6661f280d…` (15,533,838 bytes) and incident log `ce61a6fed75422e5…` (410,819 bytes), both built from `proposed/modular_restructure_2026-11-28/`.

## What Austin asked

Austin, 21 Dec 2026: "I think the next step is moving from a custom JSON export to allowing a standard GeoJSON export as an other non-novel export option", then: "Well the export feature shouldn't remove any existing functionality, just be an additional feature." He did not say which app, so every app was checked (ways-of-working rule 26):

| App | Before | Now |
|---|---|---|
| Detour workbench | Copy and Share (its own JSON), KMZ | The same, plus a **GeoJSON** button beside KMZ |
| TMC incident log | Export and Import (its own JSON) | The same, plus **Export GeoJSON** beside Export |
| Geometry map | Already downloads and copies GeoJSON (read) | Not changed |

GeoJSON is the open format for map data (RFC 7946) that ArcGIS, QGIS and web maps read.

## What the files hold

**Both apps**
- One FeatureCollection per file. Coordinates are longitude then latitude in WGS84, as RFC 7946 requires.
- Every property is a plain value (text, number, true/false or empty), because GIS tables do not show nested values.
- NCDOT's identifiers stay in the properties: RouteID, milepost (LRS measure, NCDOT's distance along the route in the county), county and direction. NCDOT's coordinates are in NAD83, so each point is moved to WGS84 with the same step NCDOT's server uses for `outSR=4326` (Esri 108190). That is about 2.7 ft.

**Workbench**, file `detour_s<incident number>_<date>-<time>.geojson` (UTC, like its other exports). The `layer` property says what each feature is:

| `layer` | Shape | Holds |
|---|---|---|
| `incident` | point | route, direction, mile marker, county, RouteID, measure, where the position comes from, the network's source and date |
| `closure` | lines | the closed carriageway, one line per NCDOT road record, with RouteID and measures |
| `detour` | one line per detour | rank, total miles, turns, signs along it |
| `detour_road` | lines | each detour's roads in driving order, with RouteID, county, direction and measures |
| `detour_question` | points | what a reviewer still has to check |
| `message_sign`, `camera` | points | the incident plan's devices |
| `shortest_route`, `traced_route`, `traced_route_stop`, `traced_route_turn` | lines, points | only when the user has made them |

**Incident log**, file `tmc_incident_log_<date>.geojson`: one feature per filled entry, every filled value as a property.
- The point comes from the entry's location snapshot. Where the snapshot could only place the entry at a reference such as an exit, the point is marked approximate.
- An entry with no current snapshot is still in the file, with no point, and the page names it after the export. The log does not guess a position.
- `lanes_closed_now` and `lanes_closed_highest` are separate, so a cleared entry does not read as if nothing happened.
- One addition to the log's own JSON: a new snapshot now also stores the RouteID it found. Older files import as before.
- This file cannot be imported back into the log. Export (the log's own JSON) stays the way to hand a shift over.

## Checks (run 21 to 22 Dec UTC unless marked)

- `tests/geojson_workbench.test.js`: the ten scenarios and a new incident at NC-540 and NC-54 give valid files whose values equal the workbench's own JSON; Copy, Share and KMZ still work. `tests/geojson_log.test.js`: valid, every value kept, Export unchanged and Import reads it back. Output: `checks/geojson_tests.txt`.
- The WGS84 step agrees within 0.024 ft with the one point recorded from NCDOT's server on 10 Dec and with 41 points computed by the polyline bridge, which was itself checked against that server on 10 Dec. NCDOT was not asked again this time: its server cannot be reached from the cloud session.
- Outside tools: Python's `geojson` validator accepts all 12 files, and GDAL (the library QGIS reads files with) opens all 12 with every feature and WGS84 (`checks/external_validation.txt`; the script reads the four files kept in `samples/`). Leaflet's standard GeoJSON reader draws scenario 1 (`checks/scenario_1_in_leaflet.png`).
- `npm test` with the previous versions as reference: 37 of 40 parts pass (`checks/npm_test_against_previous_versions.txt`). The 3 that differ are the intended changes: the workbench's version number, and the new button in the screenshots of both pages (measured: the differing pixels are the button rows, plus the 9 corner pixels of rule 29).
- Not done: opening a file in ArcGIS Online or the QGIS program itself. Esri's documentation (read) says a `.geojson` file in WGS84 can be added, and that a mixed point and line file works as a local file; adding one by web address has a known Esri bug (BUG-000170221).

## Samples

`samples/`: scenario 1, scenario 10, NC-540 at NC-54, and an incident log made from test entries (not real incidents).

## Way back

`tool_versions/workbench/ncdot_detour_workbench_1.9.17.html`, `tool_versions/incident_log/tmc_incident_log_2026-12-21_joined_log.html` and `tool_versions/source_zip/ncdot-detour-workbench-and-incident-log_2026-12-21_look_settle.zip`; the source and records with `proposed/_history/2026-12-21_geojson_export.diff`.
