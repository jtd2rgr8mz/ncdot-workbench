# Geometry map

`ncdot_geometry_map_offline.html` is one self-contained HTML page. It sends a set of NCDOT ArcGIS REST requests around a point, and draws every shape and point the answers contain on a Leaflet map:

- the input point, the server's projected copy of it, and the snapped milepost point;
- the search buffer and the state-maintained road segments within the radius;
- roadside devices (cameras, message signs, communications equipment);
- whole routes from NCDOT's Return Route tool;
- a junction graph built from where segment ends meet.

Lane counts, medians and speed limits are matched onto the segments. Clicking a shape gives its details, with buttons to look up its route and milepost, measure its length, or buffer it. The results export as GeoJSON. It does no routing: the junction graph is drawn, not searched (read in the page).

How each claim is known is marked: *run* (done and seen), *read* (read in the page, a file or the user's words) or *inferred* (reasoned, not seen). The record is `handoff/TOOLS.md` A6 and the project index's "Geometry map" row (`handoff/project_records/claude/index.md`).

## Which build is current

- **This page:** sha256 `73c2e03302e16438…`, 591,813 bytes (run, 11 Dec). The project records it as its working copy, unchanged since 7 Nov (index, read; L44). The project stays the record, so a newer copy may exist there (`handoff/RECONCILIATION.md` section 1). To check a copy: `sha256sum geometry_map/ncdot_geometry_map_offline.html`.
- **There is no source or build.** The page is the tool. It is not built from pieces in this repository, so any change is made to the page itself. Its embedded libraries are Leaflet 1.9.4, proj4js 2.22.0 and html2canvas 1.4.1 (read in the page).
- **Two later variants are not current.** The 8 Nov variants `(1)` (a distance measure) and `(2)` (snapping and paths) are this page with additions. They are in the project's `tool_versions/geometry_map/`, not here (index, read).
- **History** (index, read). The page's saved results are dated 30 Oct 2026, and its map capture was added on 7 Nov (read in the page). It was with the user only until 4 Dec, when L44 copied it into the project. **Not recorded:** who first built it, and in which session.

## How to run it

Open the file in a browser. There is nothing to install and no server.

- **Offline (the default).** The page opens showing the results saved on 30 Oct 2026. The saved run is at latitude 35.121944, longitude -80.919724 in Mecklenburg County, with a 1,500 ft radius. Its snapped milepost point is on I-77 southbound. The route list is filled with US 21, I-77 and I-485, but the saved results hold no whole route (the summary shows 0, run). Only the background map needs an internet connection (read in the page).
- **Live.** "Run all requests live" sends the same requests again from the browser to `gis11.services.ncdot.gov`. The inputs are a point, a radius, a junction snap tolerance (6 ft), a county, and the whole routes to draw. A request the browser can't make can be opened from the request log and its JSON pasted into "Add a saved response".

## Tests

There are none, in `npm test` or elsewhere. Nothing in this repository checks the page.

Opened on 11 Dec in Chromium from disk, with every outside request refused (run), the page:

- drew its saved results with no page errors;
- showed 38 road segments, 34 graph nodes (14 junctions), 14 devices (6 cameras) and 92 features available to export;
- made only one outside request, for the background map tiles (`server.arcgisonline.com`).

Live mode was not run here.

## Inputs, and where they live

| Input | Where |
|---|---|
| Saved results (30 Oct) | Inside the page, as the `SAVED` object: the point, the projection, the buffer, the segments, the lane, median and speed records, the devices and the milepost lookups |
| Live data | NCDOT services named in the page's script: Identify Route Milepost, Return Route, the Geometry service, `NCDOT_StateMaintainedRoadsQtr` (roads), `NCDOT_ITSDevices`, `RoadNC_RoadData` layers 29 (through lanes) and 23 (median), and `NCDOT_SpeedLimitQtr` |
| Background map | Esri's `server.arcgisonline.com`, online only |

**Limits** (stated in the page, read):

- Road segments come only from the state-maintained roads layer, so city streets are missing.
- Speed limits are marked unverified. On 30 Oct both speed layers gave 35 mph for 18.5 miles of I-77 southbound.
- The Return Route tool can't return ramps or rest areas.
- Devices are matched to roads by location, never by the mile marker in their names. That marker is the signed one, and the layers use the LRS measure.

## How it connects to the other tools

No tool in this repository calls the page, reads its GeoJSON, or shares code with it (search, run). The page does not mention the workbench, the incident log or the app (read). Its connections are rules and history:

- **Shared rules from the project's 5 and 6 Nov work** (read in the page's "Limits" text). It resends a `Failed to execute query.` answer up to 5 times (`RESEND_LIMIT = 5`), the rule in the skill's `references/locating.md` §8. It joins segment ends within 6 ft into one node, except where a ramp's route continues across an interstate. Only cameras and signs count for traffic use. Whether these were written here first, or in the skill first, is not recorded.
- **Route Tracer and the workbench's distance measure.** The 8 Nov variants' distance module is the one the Route Tracer files of that day add: 230 of variant `(2)`'s 231 added lines (index, read). Route Tracer has been a record since 19 Nov. Its distance measure is in workbench 1.8.4 and later (`handoff/TOOLS.md` B). This page holds none of it.
- **The shared road segments rule** (L61, 10 Dec). The page asks the roads layer for `Route2`, and shows it as "Also signed as" in a segment's details (read in the script). Whether the page draws a segment shared by two routes once or twice has not been checked. That check is open item P1 (`handoff/OPEN_ITEMS.md`).
- **The detour rules** don't apply, because the page does no routing (index, read).

## Not recorded

- What the page is for now. The project lists it as a current tool (L44), but no record says how it is used, or whether a decision depends on it.
- Whether the live requests still succeed. No record says the page has been run live since the saved results of 30 Oct.
