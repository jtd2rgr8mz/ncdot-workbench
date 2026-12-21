# Turn radius and clearance: what NCDOT's servers hold, and the clearance check added (20 Dec 2026, ledger L115)

Austin, 20 Dec 2026, 01:11 UTC: "Read https://gis11.services.ncdot.gov/arcgis/sdk/rest/index.html and https://tims.ncdot.gov/tims/V2/webservices. The first URL seeks to check if your clicks about turn radio and such can't be determined with the server and its data."

The claim checked: the workbench's truck answer said "Turn radii and clearances are not in NCDOT's data", and the incident log's truck list said "Turn radii and vertical clearances are not in NCDOT's data". **Run** means a query or test ran, **read** means a page, code or field list was read, and **inferred** means a conclusion drawn from those. All live reads were made from the built-in browser on Austin's Mac, because the container's proxy blocks gis11.

## What the two pages are

- **gis11 `/arcgis/sdk/rest/index.html` (read).** This is Esri's own ArcGIS REST API reference for version 10.9.1, served by NCDOT's server. It is not a catalog of NCDOT's data. Its "Routing Services" section (NAServer: Route, Closest Facility, Service Area, OD Cost Matrix) is the part that could answer turn restrictions, but only on a server that publishes a network dataset.
- **gis11 services (run).** There are 118 services: 109 MapServer, 6 GPServer, 2 GeocodeServer and 1 GeometryServer. There is **no NAServer**, so NCDOT serves no turn restrictions and no routing solver.
- **TIMS V2 web services (read, run).** The page lists `eapps.ncdot.gov/services/traffic-prod/v1/` incidents, events, regions, counties and roads APIs. A request to them now returns "As of May 27, 2026, information about API data can be found at https://drivenc.gov/help/endpoint/event". The successor is `www.drivenc.gov/api/v2/get/event`. It needs a developer key, which was not registered. It gives, per event, `Restrictions` (width, height, length, weight, speed), `DetourInstructions` (turn by turn) and `DetourPolyline` (a Google encoded polyline, which the polyline-codec skill decodes). Most of the same events are already in the ArcGIS Online `NCDOT_TIMS_Incidents` service (memory note of 4 Dec).

## Field scan of every gis11 layer (run)

Every layer's field names and aliases were matched against radius, curve, turn, angle, width, clearance, grade, lane, shoulder, median, truck, intersection and signal.

- **Vertical clearance: held.** It is in `NCDOTApp_PIMSPub/NCDOT_PIMSNetworkSourceUploaded/MapServer/3`, "Structures". The service is described as "Statewide routing service - uploaded fgdb (geoservice date: 3/2/2021)". The layer has 28,937 rows. 11,780 have `MIN_VERT_UND_CLR` > 0, in feet, and give the road beneath in `UNDERRTE_I` + `UNDER_MP`. 28,680 have `VERT_OVER_CLR` > 0, where 999.9 or 99.9 means no limit. Statewide, 99 rows are under 13 ft 6 in by the under clearance, 69 of them with a road beneath; 23 rows are under 13 ft 6 in by `VERT_OVER_CLR`. Layer 5, `NetworkBase_Modified`, is a 2021 statewide routing network of 297,844 pieces with OneWay, Time_Minutes, F_ZLEV/T_ZLEV and the same clearances. Layer 7 holds 19 weigh stations. The current `NCDOT_Structures` layers have no clearance field, which is why the 18 Dec reading said none existed.
- **Placement check (run).** Each of the 69 low rows with a road beneath was looked up on today's `NCDOT_StateMaintainedRoadsQtr` by `UNDERRTE_I` at `UNDER_MP`, using outSR 2264. 58 of them sit on that piece, at 0 ft. The other 11 are non-system roads (class 5), which are not in that layer.
- **`VERT_OVER_CLR` is not used.** It repeats the under clearance on rows such as I-85 bridge 900113 (12 and 12) and NC 581 bridge 630043 (8.917 and 8.917) (read). Reading it as the height over an interstate's deck would be wrong.
- **Turn radius: not held as an attribute.** `RowMS/NCDOT_RowMS_ExistingRoad/MapServer/8`, "Exist Roads", has 770,981 MicroStation lines grouped by right-of-way ProjectID, all on one level. Some of them are true arcs (`returnTrueCurves`; an `a` segment gives the centre). In a box around I-40 and Wade Ave there were 3,962 lines from 4 projects, holding 81 arcs with a median radius of 10.6 ft: 51 under 15 ft, 22 from 15 to 75 ft and 8 from 75 to 300 ft. Nothing marks a line as a curb or a turn, and lines exist only where a project was surveyed. Inferred: this does not settle a turn question.
- **Other finds (run).** `NCDOTApp_GeometricsRpt/NCDOT_GeometricsReportQtr` table 49 lists every route junction as (routeid, intersection RouteID or county line, measure), 2,529,686 rows. `NCDOT_RoadCharacteristicsQtr/0` holds lane, shoulder and turn-lane widths. Turn-prohibition signs are in no layer.

## WZDx: NCDOT's work zone feed (Austin, 20 Dec 01:37 UTC: "Make sure you acknowledge and note the WZDx API spec")

- **Where it is (read, live 20 Dec).** DriveNC's developer page `https://www.drivenc.gov/developers/doc` lists a WZDx feed beside Events, Special Alerts, Ferries and Weigh Stations: `https://www.drivenc.gov/api/wzdx`. The earlier read of the TIMS V2 page missed it, because that page does not name it. A fetch from the DriveNC page returned HTTP 400 `{"message":"Invalid Key"}` (run), the same as `/api/v2/get/event`: it needs the DriveNC developer key, which the project does not have. So no NC work zone rows were read.
- **The spec (read, `github.com/usdot-jpo-ode/wzdx`, main branch, 20 Dec).** Current version 4.2: a Work Zone Feed and a Device Feed, both GeoJSON. Each road event has `core_details` (`event_type` work-zone or detour, `road_names`, `direction`, `related_road_events`, `description`), `start_date`/`end_date`, `vehicle_impact` (all-lanes-closed, some-lanes-closed, alternating-one-way, flagging, and so on), `lanes`, `beginning_milepost`/`ending_milepost`, `beginning_cross_street`/`ending_cross_street`, `reduced_speed_limit_kph`, `worker_presence` and `restrictions`. A restriction is `type` + optional `value` + `unit` (feet, inches, centimeters, pounds, tons, kilograms). Its types include `no-trucks`, `reduced-height`, `reduced-width`, `reduced-length`, `reduced-weight`, `axle-load-limit`, `gross-weight-limit`, `permitted-oversize-loads-prohibited` and `local-access-only`. A detour can be its own road event linked to the work zone through `related_road_events`.
- **What it would add (inferred).** The truck check reads permanent data only: posted structures, light-traffic roads, truck ordinances and the 2021 clearances. A work zone can lower height, width or weight for weeks (falsework under a bridge, a narrowed lane), and that is what WZDx `restrictions` carry. The truck answer does not cover these today. Its milepost fields would need the same route and milepost placement rules as DriveNC events (ways-of-working rules 14 and 15), because `road_names` is text, not a RouteID.
- **Archive (read).** The USDOT ITS JPO keeps NC's earlier WZDx feed (Oct 2019 to Aug 2024, raw and per work zone) on data.gov, by request form. It is history, not a live source.
- **Needed to use it:** a DriveNC developer key, which only Austin can register. Then the workbench truck question, the incident log snapshot and the detour-planner skill would each read the feed's restrictions on the course (rule 26). Until then each truck YES should be read as "no permanent restriction found".

## Applied

- **Workbench 1.9.11** (`src/app/12b_answer_questions.js`): the truck question reads layer 3 live for the course's RouteIDs (`UNDERRTE_I IN (...) AND MIN_VERT_UND_CLR>0 AND MIN_VERT_UND_CLR<13.5`). A structure over a course piece at its `UNDER_MP`, within the piece's span ±0.002 mi, is a NO. The answer names the structure, the height in feet and inches, the 13 ft 6 in legal height (G.S. 20-116(c)) and the 2 Mar 2021 date. A YES says no structure over the course is lower than that, and that turn radii are not in NCDOT's data. With layer 3 unreachable, the question stays open and says so.
- **Incident log** (`src/log/12_ncdot_lookups.js`, `v32_interface/12_location_snapshot.js`): the snapshot's truck list adds "low clearance" items within 3 mi, giving the road beneath, the structure, the height and the 2021 source. Rows over water (`UNDERRTE_I = 'NA'`) are left out. The closing line now says turn radii are not in NCDOT's data and that clearances come from the 2021 source. Live query run at downtown Durham: 8 rows, including bridge 310081 over US 15/501 BUS at 12 ft and 310068 over Gregson St at 12.5 ft.
- **Rule 26 check:**
  - **Geometry map (read):** not applicable, because it has no truck output.
  - **ICM engine (read):** not applicable.
  - **The detour-planner skill (19k, read):** `detour.js` has the same truck logic and `fetch.py` fetches its data, so the check applies there. It is **not applied yet**, because rule 25 needs a live run of the package on Austin's Mac. The skill's `references/review.md`, `diversion-method.md` and `ncdot-data.md` repeat the wrong "no layer carries vertical clearance" and need the same correction.
- **Ten scenarios (run):** unchanged. No recorded low structure lies over any course. The truck answers stay at 34, with the same 5 NOs in scenarios 5 and 8. All 145 questions are counted as before.

## Builds and tests (run)

| | Before | After |
|---|---|---|
| Workbench | 1.9.10 `008c7fc4…` (now `tool_versions/workbench/ncdot_detour_workbench_1.9.10.html`) | 1.9.11 `5d9f07ca…`, 12,843,153 bytes |
| Incident log | `1b47b6d3…` (now `tool_versions/incident_log/tmc_incident_log_2026-12-20_location_in_words.html`) | `b91e1c50…`, 400,844 bytes |

- `tests/truck_clearance.test.js` (new): 8 of 8 on 1.9.11, 4 fail on 1.9.10.
- `tests/truck_snapshot.test.js` (checks 1 and 8 updated, 8b and a fourth run added): 12 of 12 on the new log, 3 fail on the old log.
- `tests/shared_sign_names.test.js`: its version check now accepts 1.9.10 or later.
- Recording: `tests/inputs/clearance_ncdot_pims_2026-12-20.json` holds every layer 3 row under 13 ft 6 in by either clearance, taken live. Its sha256 is `aac8920c…`, the same in the browser and on disk.
- The full `npm test` and the source zip results are in `claude/index.md`, rows for the workbench, the log and the zip.

## Undo

- Pages: copy back the two `tool_versions/` copies named above, and set each `build.json`'s `expect_sha256` and `expect_bytes` back.
- Source and records: `patch -R -p1` with `proposed/_history/2026-12-20_truck_clearance.diff`, run from `knowledge/`.
