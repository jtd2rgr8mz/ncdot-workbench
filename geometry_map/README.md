# Geometry map

`ncdot_geometry_map_offline.html` is one self-contained HTML page. It sends a set of NCDOT ArcGIS REST requests around a point, and draws every shape and point the answers contain on a Leaflet map:

- the input point, the server's projected copy of it, and the snapped milepost point;
- the search buffer and the state-maintained road segments within the radius;
- roadside devices (cameras, message signs, communications equipment);
- whole routes from NCDOT's Return Route tool;
- a junction graph built from where segment ends meet;
- since 15 and 16 Dec (project ledger L94 to L96), the input point placed on each route named in the form: within 100 ft it is projected onto each carriageway of the route Return Route returns, and NCDOT's Identify Route Milepost tool is asked at that spot for the official RouteID and milepost; farther than 100 ft the distance is reported and the point is not placed.

Lane counts, medians and speed limits are matched onto the segments. Clicking a shape gives its details, with buttons to look up its route and milepost, measure its length, or buffer it. The results export as GeoJSON. It does no routing: the junction graph is drawn, not searched (read in the page).

How each claim is known is marked: *run* (done and seen), *read* (read in the page, a file or the user's words) or *inferred* (reasoned, not seen). The record is `handoff/TOOLS.md` A6 and the project index's "Geometry map" row (`handoff/project_records/claude/index.md`).

## Which build is current

- **This page (since the fifth handoff, 23 Dec, D46):** sha256 `66633e5766e1f27c…`, 617,082 bytes, the project's working copy of 22 Dec (ledger L133; equal by sha256, run). The project stays the record, so a newer copy may exist there (`handoff/RECONCILIATION.md` section 1). To check a copy: `sha256sum geometry_map/ncdot_geometry_map_offline.html`. New since `293cd3d3…`: the GeoJSON download says how to draw each feature (the page's own colors, widths and fills, and icons for cameras and message signs, as simplestyle 1.1.0 values); nothing else changed (`handoff/project_records_2026-12-23/proposed/geojson_styles_2026-12-22/README.md`).
- **21 Dec (D44):** sha256 `293cd3d36abc3f07…`, 615,917 bytes, the project's working copy of 19 Dec (ledger L113), kept as `tests/reference/earlier_ncdot_geometry_map_offline.html`. New since `f6011b41…` (L113, from the skill's live runs, `handoff/project_records_2026-12-20/proposed/apps_live_run_faults_2026-12-19/README.md`): when the point is not placed on the interstate asked, the NC Route and then the US Route of the same number are asked (NCDOT codes 13 miles of I-74 in Forsyth as NC 74, with no I-74 in any `Route2`-`Route6` slot, read live 19 Dec); on shared pavement step 6c says whose direction NCDOT's `Direction` field gives and which side the asked route is on (its own slot's inventory digit). The incident skill 19k ships an older copy (`2f5e7a02…`, without this step; `handoff/OPEN_ITEMS.md` N29).
- **17 Dec (D43):** sha256 `f6011b417752b921…`, 613,251 bytes, the project's working copy of 16 Dec evening ET (ledger L97; equal by sha256, run). That page was shipped inside the skill as `skill/ncdot-traffic-incident-mapper/assets/ncdot_geometry_map_offline.html` (the 16b build), where it is the page for testing NCDOT's tools by hand.
- **What changed from 15 to 16 Dec** (project ledger, `handoff/project_records_2026-12-17/proposed/LEDGER.md`; each step's checksum is in that folder's `claude/index.md`, "Geometry map" row; each earlier page is in the project's `tool_versions/geometry_map/`):
  - L92 (`e009722b…`): the milepost pop-up lists every route on the segment (`Route2` to `Route6`) and says that NCDOT's tool answers for the nearest route of any class within about 100 ft.
  - L94 (`dd338a78…`): step 6 asks Return Route in EPSG 2264 with measures (`returnM=true`), and steps 6b and 6c place the input point on each named route as described above.
  - L95 (`d9f2f774…`): an empty county or route field is filled from the milepost tool's answer (county from `MaintCntyCode`, read as the county's position in Return Route's own county list; routes from `RouteID` and `Route2` to `Route6`) and written back into the form.
  - L96 (`b11ef889…`): each Return Route job's own SQL line, read from its job messages, is checked against the request; qualified routes (Business, Bypass, Alternate and the others) are sent with NCDOT's own qualifier codes. Ramps cannot be returned by that tool (proven by running it).
  - L97 (`f6011b41…`): the form's fields are choice lists, as in the other apps: the county from Return Route's own list; each route a row of class, number and qualifier; the number offering the routes NCDOT's roads layer has in that county for that class (read live 17 Dec and stored in the page); "lat, lon" can be pasted.
- **Before 15 Dec:** `73c2e03302e16438…`, 591,813 bytes, unchanged from 7 Nov to 15 Dec, the page this repository held until D43.
- **There is no source or build.** The page is the tool. It is not built from pieces in this repository, so any change is made to the page itself. Its embedded libraries are Leaflet 1.9.4, proj4js 2.22.0 and html2canvas 1.4.1 (read in the page).
- **Two 8 Nov variants are not current.** The 8 Nov variants `(1)` (a distance measure) and `(2)` (snapping and paths) are this page with additions. They are in the project's `tool_versions/geometry_map/`, not here (index, read).
- **History** (index, read). The page's saved results are dated 30 Oct 2026, and its map capture was added on 7 Nov (read in the page). It was with the user only until 4 Dec, when L44 copied it into the project. **Not recorded:** who first built it, and in which session.

## How to run it

Open the file in a browser. There is nothing to install and no server.

- **Offline (the default).** The page opens showing the results saved on 30 Oct 2026. The saved run is at latitude 35.121944, longitude -80.919724 in Mecklenburg County, with a 1,500 ft radius. Its snapped milepost point is on I-77 southbound. The route list is filled with US 21, I-77 and I-485, but the saved results hold no whole route (the summary shows 0, run). Only the background map needs an internet connection (read in the page).
- **Live.** "Run all requests live" sends the same requests again from the browser to `gis11.services.ncdot.gov`. The inputs are a point (or a pasted "lat, lon"), a radius, a junction snap tolerance (6 ft), a county chosen from Return Route's list, and the routes, each a row of class, number and qualifier. Empty county and route fields are filled from the milepost tool's answer. A request the browser can't make can be opened from the request log and its JSON pasted into "Add a saved response".

## Tests

Since D46, `npm test` also runs `tests/geometry_map/geojson_style.test.js`: the same features drawn on the 19 Dec page and on this one, offline; the two GeoJSON downloads differ only by the drawing styles, and every style value is valid.

Since D44, `npm test` also runs `tests/geometry_map/number_coded.test.js` (the project's `apps_live_run_faults_2026-12-19/tests/geometry_map_number_coded.test.js` with its data path pointed at `handoff/project_records_2026-12-17/`; checks 1 to 7: I-74 / NC 74 in Forsyth and the shared-pavement side, offline with gis11 stubbed). Since D43, `npm test` runs one test of this page: `handoff/project_records_2026-12-17/proposed/return_route_events_2026-12-15/tests/geometry_map_place.test.js` (`node <that test> geometry_map/ncdot_geometry_map_offline.html`). It is the project's test, kept where the project keeps it, because it reads the stored live runs beside it (`data/`, and `../identify_route_milepost_events_2026-12-15/data/run_2026-12-15.json`). Every request the page makes to NCDOT is answered from those runs of 15 and 16 Dec, so the page does what it did live, with no network. It checks placing the pin on the named road (an event on the other carriageway, an exit ramp, a pin past a route's recorded end, an empty route box), filling the form from the milepost tool, the choice lists, and each Return Route job's SQL. On 17 Dec it passed all its checks on this page (run; the project's record is 32 of 32, with the 10 form checks failing on the L96 page).

On 11 Dec, before these changes, the page was opened in Chromium from disk with every outside request refused (run): it drew its saved results with no page errors, showed 38 road segments, 34 graph nodes (14 junctions), 14 devices (6 cameras) and 92 features to export, and made one outside request, for the background map tiles. The saved view is unchanged since (the project's test checks it).

Live mode was not run from this repository. The project ran the same requests live on 15 and 16 Dec from a browser (L92 to L97), but the page itself has not been run end to end live: the browser the project used cannot open a local file (L94).

## Inputs, and where they live

| Input | Where |
|---|---|
| Saved results (30 Oct) | Inside the page, as the `SAVED` object: the point, the projection, the buffer, the segments, the lane, median and speed records, the devices and the milepost lookups |
| Live data | NCDOT services named in the page's script: Identify Route Milepost, Return Route, the Geometry service, `NCDOT_StateMaintainedRoadsQtr` (roads), `NCDOT_ITSDevices`, `RoadNC_RoadData` layers 29 (through lanes) and 23 (median), and `NCDOT_SpeedLimitQtr` |
| Background map | Esri's `server.arcgisonline.com`, online only |

**Limits** (stated in the page, read):

- Road segments come only from the state-maintained roads layer, so city streets are missing.
- Speed limits are marked unverified. On 30 Oct both speed layers gave 35 mph for 18.5 miles of I-77 southbound.
- The Return Route tool can't return ramps or rest areas (run again 16 Dec, L96: the ramp qualifiers fail the job with a script error).
- Devices are matched to roads by location, never by the mile marker in their names. That marker is the signed one, and the layers use the LRS measure.

## How it connects to the other tools

No tool in this repository calls the page, reads its GeoJSON, or shares code with it (search, run). The page does not mention the workbench, the incident log or the app (read). Its connections are rules, the skill and history:

- **The skill ships it** (since the skill build of 16 Dec, L96): `skill/ncdot-traffic-incident-mapper/assets/` holds this page, and `SKILL.md` names it as the page for testing NCDOT's tools by hand.
- **The route-data rules 14 to 16** (`handoff/project_records_2026-12-17/claude/ncdot_route_data_ways_of_working.md`) came from the tests this page now applies: check Identify Route Milepost's answer against the event (14), put the point on the road the event names before asking for a milepost (15), and read Return Route's own job messages for its codes (16). The incident log's typed coordinates follow rule 15 too (L96).

- **Shared rules from the project's 5 and 6 Nov work** (read in the page's "Limits" text). It resends a `Failed to execute query.` answer up to 5 times (`RESEND_LIMIT = 5`), the rule in the skill's `references/locating.md` §8. It joins segment ends within 6 ft into one node, except where a ramp's route continues across an interstate. Only cameras and signs count for traffic use. Whether these were written here first, or in the skill first, is not recorded.
- **Route Tracer and the workbench's distance measure.** The 8 Nov variants' distance module is the one the Route Tracer files of that day add: 230 of variant `(2)`'s 231 added lines (index, read). Route Tracer has been a record since 19 Nov. Its distance measure is in workbench 1.8.4 and later (`handoff/TOOLS.md` B). This page holds none of it.
- **The shared road segments rule** (L61, 10 Dec). The page asks the roads layer for `Route2`, and shows it as "Also signed as" in a segment's details (read in the script). Whether the page draws a segment shared by two routes once or twice has not been checked. That check is open item P1 (`handoff/OPEN_ITEMS.md`).
- **The detour rules** don't apply, because the page does no routing (index, read).

## Not recorded

- Where the page belongs among the apps. On 15 Dec the project answered this as a recommendation only (ship it in the skill as the tool-test page, done L96); nothing else was moved (L95).
- A run of the whole page live, end to end (see "Tests").
