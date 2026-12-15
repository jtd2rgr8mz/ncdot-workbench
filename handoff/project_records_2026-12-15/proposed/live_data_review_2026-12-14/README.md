# PROPOSED, NOT IN FORCE: embedded data versus live data in the apps (14 Dec 2026)

Asked by Austin, 14 Dec 2026 9:58 AM ET: the apps "still heavily rely on offline saved data in places where live would be better. Determine what data should stay embedded and what should be fetched. Don't rely on past attempts that resulted in failures for browser actions, retry."

This folder holds a recommendation for each dataset. It changes no tool. Any code change comes later, as its own proposal with a ledger row, after Austin picks from this list.

Every claim is marked: **run** (done today and seen), **read** (read in a file or record), or **inferred** (reasoned, not checked). A guess is labelled APPROXIMATE.

## What "embedded", "live" and "live with fallback" mean here

- **Embedded**: the data is written into the app's HTML when the page is built. It works with no network, but it is only as current as the day it was captured.
- **Live**: the app asks the NCDOT (or Esri / USGS) server each time it needs the data.
- **Live with fallback**: the app asks the server first. If the server fails or is unreachable, it uses the embedded copy and says, on screen, how old that copy is.

## The live sources were tested today (run, 14 Dec 2026, about 15:05 to 15:30 UTC)

**From the cloud container:** every host was refused by the container's network proxy (gis11.services.ncdot.gov, services.arcgis.com, server.arcgisonline.com, services.arcgisonline.com, elevation.nationalmap.gov, cdnjs.cloudflare.com). This is the container's network setting. It says nothing about whether the apps can reach NCDOT.

**From the built-in browser in Austin's Claude desktop app:** every source the apps use answered. The table lists each request, how many results came back and how long it took.

| Source | Request | Result |
|---|---|---|
| gis11 roads layer (`NCDOT_StateMaintainedRoadsQtr/MapServer/0`) | I-40 in Wake County, with geometry, POST (as the incident log asks) | 231 features, 408 ms |
| gis11 roads layer | 3-mile box around scenario 1, GET (as the workbench asks) | 1,352 features, 306 ms |
| gis11 ITS devices (`NCDOT_ITSDevices/.../MapServer/0`) | same box | 131 features, 132 ms |
| gis11 structures (`NCDOT_Structures/MapServer/0`) | same box | 40 features, 83 ms |
| gis11 GeometryServer `project` | one point, 2264 to 4326 | 1 point, 54 ms |
| gis11 route shields (`NCDOT_ShieldsQtr`) export | 600×600 image | PNG, 52 KB, 239 ms |
| gis11 milepost hatching (`NCDOT_MilePostHatching`) export | 600×600 image | PNG, 34 KB, 125 ms |
| gis11 county boundaries (`NCDOT_CountyBdy_Poly`) | all counties | 100 counties, 99 ms |
| AGOL `NCDOT_HighwayExitsER` | count, then all rows | 2,544 exits; data last edited 27 Sep 2022 |
| AGOL `NCDOT_Mile_Markers_Published_View` | count, then the interstate rows | 6,084 markers (4,051 on interstates); data last edited 25 Nov 2026 |
| AGOL `NCDOT_TIMS_Incidents` | points layer and closure-lines layer | 650 events, 489 closure lines; updated 15:00 UTC today; 42 events carry Detour text |
| AGOL `NCDOT_Cameras` | count | 1,313 cameras; edited 4 Dec 2026 |
| AGOL `Interchanges_v2` | layer 46 | answers; layer 0 does not exist (the layer id is 46) |
| Esri street and imagery tiles (the workbench basemap) | one tile each | 200, 140 to 263 ms |
| Esri Light Gray Base and World Hillshade export (the incident log snapshot) | 600×600 | 200, 0.9 to 1.7 s |
| USGS 3DEP exportImage (the snapshot's relief) | 400×400 hillshade | 200, 9.4 s |
| cdnjs html2canvas (the workbench capture's backup copy) | the script | 200, 198,689 bytes |

**The same requests also work from a page with no web address.** The apps are opened as files from `~/Downloads`, and a browser treats such a page as having a "null" origin. A server can refuse that origin. To check, the requests were repeated from a sandboxed frame whose origin is also "null". gis11, the AGOL services, Esri and USGS all answered 200 (run). So a page opened from a file can use all of them, in the built-in browser. Chrome on the shift network has not been tried (inferred to behave the same; the shift network's own firewall is unknown).

## Recommendation for each dataset

### Detour workbench (1.9.3, `unified/ncdot_detour_workbench.html`)

| # | Dataset | Where | Size / date | Today | Recommendation | Why |
|---|---|---|---|---|---|---|
| W1 | Scenario 1 road network (`NET_DATA`) | `workbench/data/net_data.json` | 74 KB, roads + devices of 2 Nov 2026 | **Loaded at start-up** (`loadOffline()` in `18_start.js`, read) | **Live with fallback.** Start with a live load; use this copy only if NCDOT fails, with "offline, data of 2 Nov 2026" on screen. Keep it in the page. | The page opens on six-week-old data even when NCDOT answers in under half a second (run). The copy is still needed: it is the offline fallback and `npm test` runs on it. |
| W2 | Saved views of scenarios 1 to 10 (`SNAP_DATA`) | `workbench/data/snap_data.json` | 223 KB, taken 19 Nov 2026 (run) | **Shown when you pick scenarios 2 to 10** (`$("sc").onchange`, read); live only after "Load live" | **Live with fallback.** Picking a scenario loads it live. The saved view is shown only when the live load fails, as now. | The same reason as W1. `loadLive()` already falls back to the saved view on an error (read). Only the default changes. |
| W3 | Scenario cards with measured positions (`SCEN`) | `00_header.js` | 10 rows | Embedded | **Keep embedded.** Re-measure the positions in `npm run test:live`. | They are the training scenarios' definitions, not road data. |
| W4 | Class names, search areas, closure length, resend rule (`CLASS`, `TRIES`, `CLOSE`, `RESEND`) | `00_header.js` | small | Embedded | **Keep embedded.** | Rules and settings, not data. |
| W5 | Basemap tiles, route shields, milepost hatching | `14_map.js` | n/a | Live already | **Keep live.** | Nothing to embed. The map still draws the network without them. |
| W6 | Leaflet and html2canvas libraries | `vendor/` | 147 KB + 199 KB | Embedded (cdnjs as backup for html2canvas) | **Keep embedded.** | They are code, not data. Embedding them keeps the page working where CDNs are blocked (inferred). |

### Incident log (`incident_log/tmc_incident_log.html`, `a7ba5143…`)

| # | Dataset | Where | Size / date | Today | Recommendation | Why |
|---|---|---|---|---|---|---|
| L1 | Interstate exit list (`exit_index.json`) | `incident_log/data/` | 91 KB, 875 rows on 24 interstates; exit lists read from Wikipedia, with NCDOT corrections since | Embedded; the location snapshot places the point live | **Keep embedded as the exit list. Add a live check of each chosen exit's mile marker** against NCDOT's signed mile markers. | NCDOT's only live exit table cannot replace it (run, details below): it is 2022 data and has no rows at all for I-42, I-87, I-587, I-885, I-785 or I-85 BUS. It also has no city, notes or "unbuilt" flags. NCDOT's mile-marker layer is current (edited 25 Nov 2026), so it can check the mile marker shown for an exit. |
| L2 | Counties with their division (`COUNTIES`) | `01_config.js` | 100 rows, from the Shift Update Template v32 | Embedded | **Keep embedded, check it in `npm run test:live`.** **Decision for Austin:** see "Finding 1" below. | The dropdown and the section headings follow the template. 98 of 100 counties match NCDOT's division (run). |
| L3 | ICM zones (`ICM_ZONES`) | `01_config.js` | 9 rows | Embedded | **Keep embedded.** Generate it from `icm_engine/data/tblDMRoutes.csv` at build time, and test it there. | The source is the ICM backend database. No live service exists for it (read, 4 Dec ICM work). |
| L4 | Route prefixes, suffixes and qualifiers, directions, detection sources, lane names, weather, road condition | `01_config.js` | small | Embedded | **Keep embedded.** | They are the template's lists and NCDOT's code values (read). |
| L5 | Hand-made corrections (`RETIRED`, the exit-note contradictions table) | `12_ncdot_lookups.js`, `06_exit_lookup.js` | a few rows | Embedded | **Keep embedded, recheck in `npm run test:live`.** | They record decisions on top of the exit list. A live check makes sure they still agree with NCDOT. |
| L6 | Counties a route runs through; snapshot point, ramps, cross roads, cameras; HighwayExit fallback; snapshot basemaps | `12_ncdot_lookups.js`, `12b_snapshot_map.js` | n/a | Live already | **Keep live.** Label the HighwayExit fallback "NCDOT exit table, 2022" on screen, as it already does in the method text (read). | Every source answered today (run). USGS relief took 9.4 s, within the log's 25 s wait (read: L60). |

### Other tools

| # | Dataset | Today | Recommendation | Why |
|---|---|---|---|---|
| G1 | Geometry map: saved results of 30 Oct 2026 (`SAVED`, 34 KB) | Shown at start-up. "Run all requests live" sends them again (read). | **Live with fallback**, as W1. | The same reason as W1. It is lower priority: the map has been unchanged since 7 Nov and has no routing. |
| I1 | ICM engine backend tables (`icm_engine/data/`) | Local files from Austin's Access database | **Keep.** | There is no live source. |
| S1 | Skill references | Text | No change. | They are not data. |

### New live sources the apps could use

These would add live data to the apps. They do not replace anything embedded. Each would be its own proposal.

- **N1, TIMS / DriveNC incidents** (650 live events today, 42 with detour text, run). In the incident log, an entry could be filled from a DriveNC event (road, direction, county, lanes, full closure, TIMS id). In the workbench, a real incident and its closure line could be loaded as the scenario. The events' detour text is also a test set for the workbench's missing turn-by-turn output (read: 4 Dec app review).
- **N2, NCDOT signed mile markers** (run). These would give the "MM" shown for a snapshot point from NCDOT's own signs, rather than from the exit list. This is the live check named in L1.
- **N3, TIMS camera images** (`NCDOT_Cameras.ImageUrl`, run: the field exists). A snapshot could link the nearest camera's live image. The workbench's device records should stay on gis11 `NCDOT_ITSDevices`, because that layer also holds the message signs (read).

## Finding 1: two counties in the wrong division (run; a decision for Austin)

The incident log's county list (`01_config.js`) puts **Surry** and **Yadkin** in **Division 9**. NCDOT's county layer (`NCDOT_CountyBdy_Poly`, `DIV_NBR`) puts both in **Division 11**. The other 98 counties match, and all 100 are in the same order as NCDOT's county codes (run, `checks/gis11_counties_divisions_2026-12-14.txt`).

The division decides which section of the Shift Update an entry is listed under. As the list stands, Surry and Yadkin entries go under TRIAD (7/9). NCDOT's division would put them under Catch-All (8/11).

The values come from the Shift Update Template v32 (read, the file's header comment). The template may group these two counties with the Triad on purpose. This finding does not show whether that is so. So it is Austin's call:
- (a) Follow NCDOT, Division 11. Entries go under Catch-All.
- (b) Keep the template's grouping, and add a comment saying it is deliberate.

## Finding 2: the exit list against NCDOT's live exit table and mile markers (run; the mile-marker comparison is APPROXIMATE)

`tools/compare_exit_index.py` compares the exit list with the live data captured today (`checks/agol_exits_and_interstate_mile_markers_2026-12-14.json`, SHA-256 `cd3f7208…`, the same checksum as computed in the browser). Its output is `checks/exit_index_vs_live_2026-12-14.txt`.

- **Coverage (run).** The live exit table has no rows for I-42, I-87, I-587, I-885, I-785 or I-85 BUS. It also lacks about half of the exits the log lists on I-73, I-74, I-540, I-840, I-295, I-285 and I-140. These are mostly routes numbered or opened since its 2022 data. On I-40, I-77, I-85, I-95, I-240, I-277, I-440 and I-485, both have nearly the same exit numbers. The differences there are lettering (log 293A/293B, NCDOT 293) and shared stretches filed under the other route.
- **Mile markers (APPROXIMATE).** For each matched exit, NCDOT's measure was turned into a signed mile marker using the two nearest live mile-marker signs on the same RouteID. Of 470 exits compared, 162 agree within 0.2 mi, 184 differ by 0.2 to 0.5 mi, and 124 differ by more than 0.5 mi. Some of the large differences are faults of this quick method: two signs either side of a county line give nonsense (for example I-40 exit 227 gives 196.6). Others look real. On I-85 from Orange County to Vance County, the log's mile marker is about 1 to 1.6 mi above NCDOT's signs at nearly every exit (for example exit 173: log 174.2, signs give 173.0). The exit list's mileage may come from Wikipedia's route mileage rather than from the signs (inferred). **This needs a proper check before any value in the log is changed:** take the exit's ramp junction on the carriageway, and use NCDOT's milepost tool (`IdentifyRouteMilepostUsingPointTool`).

## Order of work proposed (each step a separate proposal, built from the source tree, `npm test`, compared with the version before it)

1. W1 and W2: the workbench starts live and opens scenarios live, with the embedded data as the labelled fallback. This is the largest gain for the smallest change.
2. Finding 1: Austin's choice on Surry and Yadkin.
3. N2 / L1: a live mile-marker check on the chosen exit and the snapshot point, and Finding 2 resolved with the milepost tool.
4. `npm run test:live` extended to check L2, L3 and L5, and the W3 positions, against live data.
5. G1: the geometry map starts live.
6. N1: TIMS events as a source for log entries and workbench scenarios. This is new functionality, so it needs Austin's go-ahead on its scope.

## Files

- `checks/agol_exits_and_interstate_mile_markers_2026-12-14.json`: NCDOT_HighwayExitsER (all 2,544 rows: RouteID, Measure, ExitNumber, ExitName, ToDate) and NCDOT_Mile_Markers_Published_View (4,051 interstate rows), read 14 Dec 2026 in the built-in browser. It came out of the browser through the tool harness, not copied by hand, and its SHA-256 was checked on both sides.
- `checks/gis11_counties_divisions_2026-12-14.txt`: NCDOT county code, name and division (100 rows).
- `checks/exit_index_vs_live_2026-12-14.txt`: the comparison output.
- `tools/compare_exit_index.py`: run as `python3 tools/compare_exit_index.py checks/agol_exits_and_interstate_mile_markers_2026-12-14.json`. It reads the exit list and county list from `../modular_restructure_2026-11-28/incident_log/`.
