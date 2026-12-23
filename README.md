# NCDOT Detour Workbench and TMC Incident Log: source

This is the source of two single-file web pages:

- **NCDOT Detour Workbench** (`ncdot_detour_workbench.html`): finds and ranks detour courses around a closed carriageway on NCDOT road data, with quick routes, a point-to-point router, an incident plan (signs and cameras), map capture, and KMZ and GeoJSON export. It loads live NCDOT data or works offline from an embedded scenario network.
- **TMC Incident Log** (`tmc_incident_log.html`): keeps a shift's incidents as a chronology of events and composes the Shift Update and Mini-Update text from it, with exit lookup, NCDOT location lookups, and JSON and GeoJSON export.

Each page is self-contained: one HTML file with its styles, scripts, libraries and data inline, opened straight from disk in a browser. The build puts the page back together from the pieces in this folder, and the result is byte-for-byte identical to the reference pages in `tests/reference/`.

## Where things stand

- **`handoff/`: start here if you are new.** On 10 Dec 2026 the claude.ai project's work was handed off to this repository, and brought up to date on 15, 17, 21 and 23 Dec: what every tool is, which copy is current, how they connect, the user's standing rules, every open item, and how the two records were joined (`handoff/README.md`). It also brought in the ICM engine (`icm_engine/`), the skill (`skill/`) and the geometry map (`geometry_map/`).
- **`AGENDA.md`**: the work decided as next: the workbench answering the Courses tab's questions from road data, and the operator app prototype for supervisors.
- **`DECISIONS.md`**: every decision about this repository, with who made it and the way back, plus the questions still open.
- **`CONTRIBUTING.md`**: how changes reach `main`.
- **`tests/live/checks/`**: kept evidence from live checks against NCDOT.

## Requirements

- Node.js 18 or later. This is all the build needs, since it uses only Node's standard library.
- For the tests, you also need:
  - [Playwright](https://playwright.dev) for Node (1.45 or later) with its Chromium browser, so that `require("playwright")` works. One way to get it: `npm install --no-save playwright && npx playwright install chromium`.
  - The TypeScript compiler `tsc` on your PATH (`npm install -g typescript`).
  - A POSIX shell (`sh`) and `cmp`.
  - Python 3 (standard library, with `sqlite3`) for the ICM engine's and the skill's tests.

No network access is needed. The tests block or stand in for every outside request. The one exception is the separate live check (below), which is not part of `npm test`.

## Build

```sh
npm run build                 # both pages, into workbench/dist/ and incident_log/dist/
npm run build:workbench       # one page
npm run build:incident_log
node build.mjs workbench out/page.html    # one page, to a path of your choice
```

The build prints each page's size and sha256, and says whether it equals `expect_sha256` in that app's `build.json`. Until you change a source file, both say IDENTICAL. After a change they say DIFFERS and exit 1. That is expected, and the tests then show what changed.

## Test

```sh
npm test                      # = sh tests/run_all.sh, outputs in a new temporary folder
sh tests/run_all.sh out/      # outputs in out/
```

The test run builds both pages into the output folder and compares each one with its reference page in `tests/reference/`. It takes about ten minutes. Every part runs even when an earlier part fails, and a summary at the end lists each part as `ok` or `FAIL`. The run exits 0 only if every part passes.

| Part | What it checks |
|---|---|
| workbench module tests (`workbench.test.js`, `workbench_probe.js`) | Offline, with the clock fixed: the embedded network and graph (nodes, edges, feet per road, bridge splits), course search (scenario 1: 8.70 mi then 9.22 mi), quick routes (7.46 / 8.70 / 10.41 mi), the router (ramp RMP-1108 to I-40 WB, 974 ft), the incident plan, text, JSON and KML output, and the ten saved views. Every recorded output must also equal the reference page's. |
| incident log regression tests (`incident_log/*.test.js`, inputs in `fixtures/incident_log/`) | Nine test files (ten steps) brought from the project with the 10 Dec incident log, each from a fault found or a change made between 4 and 10 Dec (`handoff/TOOLS.md`, A2): the lane view on the user's lane test entry, a shoulder entry moved to a lane, a snapshot on a Business route, two tabs sharing one log, typing in the new line of an empty log, two fixed-seed runs of random actions, the shift buttons (Export, Import, New shift, Clear All, Undo), the 10 Dec clean-up (numbering, blank entries, the snapshot map) and the Esri map scale. NCDOT is stubbed (`incident_log/ncdot_stub.js`) or refused. |
| workbench on the stored network (`stored_network.test.js`, inputs in `fixtures/stored_network/`) | Since 1.9.5 (D42), and against 1.9.7's own results since D43 (`stored_network_expect_1.9.7.json`; since D44 also 1.9.14's junction counts, `stored_network_expect_1.9.14.json`, as junctions now come from the prebuilt graph): the page opens on the network stored in it, and for all ten scenarios and both search areas (20 runs) the stored network gives the same input as live NCDOT gave on 15 Dec, apart from changes NCDOT made between pulls, and the same courses, routes and search window. |
| workbench carriageway on a shared stretch (`concurrency_carriageway.test.js`) | 1.9.4 (L77): the affected carriageway is followed through a stretch NCDOT records under another interstate, and stops there for files without `Route2` fields. |
| incident log checks of 14 Dec (`incident_log/exit_notes`, `exit_mileposts`, `county_divisions`, `concurrency_side`) | Brought by the second handoff (D42): exit-list notes keep movement evidence apart from context (L68); exit mile markers agree with NCDOT's mile-marker signs within 0.15 mi (L75, `fixtures/incident_log/ncdot_sign_mileposts_2026-12-14.txt`); all 100 counties have NCDOT's code and division (L71); a snapshot on a stretch two interstates share takes its side from the route's own inventory digit (L77). |
| incident log checks of 15 to 17 Dec (`incident_log/typed_coordinates`, `one_record`, `kept_lanes`, `exit_cross`) | Brought by the third handoff (D43): typed coordinates are placed on the entry's carriageway within 100 ft, else not placed (L93, L96); one thing logged at one time makes one entry, and a saved log holding pairs is joined (L98); once cleared, the entry line and snapshot keep the highest lane closure, not 0 (L99, `fixtures/incident_log/austin_screenshot_2026-12-17_cleared_lanes.json`); the cross street and the exit fill each other (L100). |
| geometry map (`handoff/project_records_2026-12-17/proposed/return_route_events_2026-12-15/tests/geometry_map_place.test.js`) | Since D43: the geometry map with every NCDOT request answered from the stored live runs of 15 and 16 Dec beside the test: the pin placed on the named road, the form filled from the milepost tool, the choice lists, each Return Route job's SQL checked. |
| ICM engine (`icm_engine/test_*.py`) | 72 tests in Python: the engine, the four schema files in SQLite, and the six real backend tables (checksums, no phone numbers, counts, the I-26 numbering jump, engine against the schemas' own view). |
| incident log checks of 18 to 20 Dec (`incident_log/reopen_clear`, `us_route_exits`, `location_in_words`, `truck_snapshot`, `number_coded_interstate`) | Brought by the fourth handoff (D44): reopen keeps a closed shoulder and Cleared resolves all (L111); US and NC route exits from NCDOT's exit table (L107); a location typed in words fills a new entry (L114); truck restrictions and low clearances near the snapshot (L106, L115); an interstate coded under an NC number, and the side on shared pavement (L113). |
| workbench checks of 17 to 20 Dec (`question_answers`, `truck_clearance`, `shared_sign_names`, `incident_entry`, `operator_flow`, `any_route`; NCDOT replies recorded 17 to 20 Dec in `fixtures/roaddata/`, read through `roaddata_stub.js`) | Brought by the fourth handoff (D44): questions looked up before they are asked (1.9.8, 1.9.9), clearance under structures (1.9.11), signs on shared pavement (1.9.10), New incident (1.9.15), the one-flow operator app (1.9.16), any road and any phrasing (1.9.17). |
| checks of 21 to 23 Dec (`geojson_workbench`, `ramp_and_lookup`, `incident_log/geojson_log`, `geometry_map/geojson_style`) | Brought by the fifth handoff (D46): the GeoJSON exports of the workbench and the incident log are valid RFC 7946, hold what the pages' own JSON holds and say how to draw each feature, with the older exports kept (L132, L133); a ramp worded by its side of the road, failed look-ups asked for again and kept out of the evidence, detours that share a road (L134); the geometry map's download differs from the 19 Dec page's (`reference/earlier_ncdot_geometry_map_offline.html`) only by its drawing styles (L133). |
| geometry map, number-coded interstates (`geometry_map/number_coded.test.js`) | Since D44 (L113): I-74 coded NC 74 in Forsyth, and the side on shared pavement. |
| skill self-tests (`skill/ncdot-traffic-incident-mapper/scripts/selftest.sh`, `skill/ncdot-incident-detour-planner/scripts/run_detours.sh`) | Since D44, the two skills' own offline self-tests, every job run against a local stand-in for NCDOT answering with saved replies (before D44: `ncdot_tim.py selftest` and `locate.py selftest` of the one skill). |
| workbench look (`look.test.js`) | Screenshots at 1920×1080, 1366×768 and 1024×768, as loaded and on each tab. They must be pixel-identical to the reference page's. |
| graph cross-check (`graph_crosscheck.js`, `graphlib/graph.ts`) | An independent graph library checks the workbench's road graph against `fixtures/scenario1_network.geojson`: edges, nodes, connected pieces, shortest routes, and that walked runs stay connected (5 checks). |
| incident log trial and variants (`incident_log.test.sh`, `full_trial.js`, `record_variant.js`) | A whole shift step by step (25 checks), including entries saved by an earlier release (`reference/earlier_tmc_incident_log.html`) still opening and listing correctly. Then eight variant logs (`fixtures/variants/`) are recorded on both pages and must be identical. |
| incident log look (`look.test.js`) | Screenshots at three sizes, empty and with `fixtures/saved_entries.json` loaded, compared with the reference page's. |
| ten stored networks (`ten_networks.js`) | The workbench runs on ten stored live NCDOT networks (`fixtures/networks/s01.json` to `s10.json`). Bridge splits, quick routes and courses must equal the reference page's. |
| site lookup (`site/site.test.mjs`) | The site lookup (`app/lib/site.js`) runs on recorded NCDOT replies (`fixtures/site/`) for four points. Every request must equal the recorded one, in order; the result must equal the recorded result; and named movements must have their known answers (`npm run test:site` runs this part alone, in under a second). |
| app: the rules (`app/rules.test.mjs`) | The app's rules in Node, 29 cases, each naming the SOP section it checks. They cover major, intermediate (at 30 and 31 minutes, D29) and minor; the impact levels, which are never lowered; detour and alternate-route triggers; the Special Alert route and criteria; and the TIMS type, condition, Reason and DOT Notes. |
| app: engines (`app/engines.test.mjs`) | In Node, 29 checks. The workbench's logic run from its source gives the decided scenario 1 result (8.70 then 9.22 mi), the quick routes and the plan, and asks NCDOT for nothing unless given a fetch. The incident log's lists equal the app's. The shared-segment rule names a road by its highest route. An incident kept in step with a log entry composes, by the log's own code, the expected Shift Update line and Mini-Update subject, and reads back from the log's storage. Follow-up and Shift Update times, and the list for when it is over. |
| app: map editing (`app/editor.test.mjs`) | In Node, 32 checks on the saved scenario 1 network: the projection against NCDOT's own; snapping to a road, a junction and a listed point; following roads (never the closed stretch, never against a one-way); each course turned into control points that reproduce it piece for piece; the turn-by-turn text; add, move, insert, remove, undo and redo; straight legs and legs that are not a road route; polygon selection; the search avoiding the selected roads; GeoJSON. |
| app: one incident through the one interface (`app/app.test.js`) | `npm run build:app`, then the file opened from disk in Demo mode with every outside request refused, 57 checks. One file, no frames, no separate screens. Where (I-40 Eastbound, Wake, 4 junctions drawn), What (verified then confirmed, the log's lane names, the log's exit list), Rules (TIMS draft; major, detour and Special Alert; Road Closed with Detour once a detour is set), Detour (the two courses, course 1 used). With the pointer: a control point dragged onto another road and snapped, the line pulled aside, right-click and Delete, Ctrl+Z and Ctrl+Y, drawing with snap, Alt for a free point, straight lines, a polygon drawn and its roads avoided, a note. Signs and cameras ticked. The log entry in the log's own storage, following the queue entered later; Mini-Update criteria, a follow-up due, the list for when it is over. The incident log page given the app's log writes the same line and draft, and the workbench page gives the same courses, signs and verify camera. Everything is kept across a reload; the incident and the detour export. No page errors. |

Options (environment variables):
- `REF_WORKBENCH=<page>` and `REF_INCIDENT_LOG=<page>` compare against other reference pages.
- `NETDIR=<folder>` runs the ten-network part on other `s01.json` to `s10.json` files.

## Live check (separate from the tests)

```sh
npm run test:live                     # = node tests/live/live_check.js, outputs in a new temporary folder
node tests/live/live_check.js out/    # outputs in out/
SCEN=1,5 npm run test:live            # only some scenarios
```

The tests above are offline and byte-exact on purpose. The live check answers a different question: does the workbench still load live NCDOT data, and what has NCDOT changed since the stored networks were taken? It needs a connection to `gis11.services.ncdot.gov`, and only that host: every other outside request (map tiles, CDN) is blocked. All its requests are reads.

For each stored network (`tests/fixtures/networks/s01.json` to `s10.json`), it runs the page's own live load with that file's settings, keeps the fresh network in `out/live/`, and puts both networks through the same page code. It then lists what differs: the features NCDOT returned (road segments, devices, bridges) and the results (graph, quick routes, courses). It waits for each scenario's requests to finish before starting the next.

A difference is information to review, not a failure. NCDOT republishes its data, and a moved temporary sign or a re-digitized segment will show up here. The run exits 0 when every scenario loaded live, and 1 when one could not be loaded (NCDOT unreachable, blocked, or an error). Options: `SCEN=<list>`, `NETDIR=<folder>` for other stored networks, and `PAGE=<page>` to run another page instead of one built from this source.

To use fresh networks in the tests, run `NETDIR=out/live npm test`. To replace the stored ones, review the differences first, then copy `out/live/s*.json` over `tests/fixtures/networks/` in its own change.

## The application (`app/`)

A prototype of a tool for TMC operators, to be proposed to supervisors. It is **one interface for one incident**: a map that shows and edits everything that has a place, and a panel beside it that walks the incident's steps. Until 11 Dec it was four interfaces side by side (an Incidents screen, a Site lookup screen, and the workbench and incident log pages in frames); D39 replaced them.

```sh
npm run build:app             # = node app/build.mjs: one self-contained file, app/dist/ncdot_operator_app.html
npm run dev                   # = node dev.mjs: builds both pages, then serves this folder at http://127.0.0.1:8080/
PORT=9000 npm run dev
```

**The single file** opens from disk with no install and no server (about 14.3 MB since 15 Dec, D42: it carries the workbench's stored network, which it does not use yet). It starts in **Demo** mode: the site lookup is answered from recorded NCDOT replies (`app/demo/recordings.json` names them), and the roads are the scenario 1 network saved in the workbench's source. **Live** mode asks NCDOT's services directly from the browser, for any point. Under `npm run dev` the same app opens at `http://127.0.0.1:8080/` and starts in Live mode. The background map (Esri tiles) needs a connection; without one the roads are still drawn.

**The logic is the two pages' own.** `app/lib/engines.js` takes the workbench's logic files (`workbench/src/app/00` to `12`) and the incident log's (`incident_log/src/log/`, the files it lists) exactly as they are and runs them inside the app, without their pages. Courses, quick routes, the sign and camera plan, the Shift Update line and the Mini-Update draft therefore come from the same code as the pages, and `workbench/` and `incident_log/` are unchanged: both pages still build IDENTICAL. The log entry is kept in the incident log's own storage and shape, so the incident log page reads the same log.

**The panel's steps** (`app/panel.js`), all on the one incident record (`app/lib/incident.js`), which is kept in this browser and exports as JSON:
1. *Where*: place the incident on the map, or give a point. The site lookup (`lib/site.js`) gives the road, direction, county, milepost, the junctions with each movement answered from road data (drawn on the map), and structures. A carriageway that carries several routes is named by the highest (Interstate, US, NC, SR), with the others as labels (the rule of 10 Dec, L61).
2. *What*: how it was detected (confirmed or verified, SOP 4.3, 4.4), which lanes and shoulders are closed (the incident log's lane names), the expected times, queue, the exit (the incident log's exit list, narrowed to the route, direction and county) and cross street, and what is involved.
3. *Rules* (`lib/rules.js`): the incident class (15.12), whether a detour or an alternate route is called for (7.1, 7.2), the Special Alert check (10.7), and the TIMS draft, each with its reasons. With a detour set, the condition becomes "Road Closed with Detour" and the detour text is offered.
4. *Detour*: the roads around the incident are loaded (Live: from NCDOT, at the incident's own route and milepost, not only the ten scenarios; Demo: scenario 1; or a network file saved from the workbench). The workbench's course search ranks the courses; one is used as the detour, or the detour is drawn. The questions the road data cannot settle are listed with Yes and No, and a No searches again. The detour is written turn by turn, one turn per sentence (a draft, `lib/editor.js`), and exports as GeoJSON.
5. *Signs and cameras*: the workbench's plan (signs on the route and on feeding roads, the verify, queue and downstream cameras). The operator ticks what is used, or clicks any camera or sign on the map.
6. *Log*: the incident log entry, made from everything known and then kept in step (`lib/logsync.js`): chronology, the Shift Update line with what it still needs, the Mini-Update criteria and draft, when the next follow-up and the next Shift Update are due, and what to take down when it is over (`lib/duties.js`).

**Editing on the map** (`app/map.js`, with the rules in `app/lib/editor.js`):
- *Draw detour*: each click adds a control point; the leg follows the roads (one-way directions, the workbench's class rule, the closed stretch avoided) or is a straight line.
- Drag a control point to move it. Drag the line itself to pull it onto another road. Right-click a point, or select it and press Delete, to remove it.
- *Snapping*: the pointer snaps to roads, junctions, cameras, signs and other points; Alt places a point freely; the hint line says what it snapped to.
- *Select area*: a polygon selects the road pieces, cameras, signs and control points inside it; Ctrl-click adds or removes one. Selected roads can be avoided (the course search and Follow roads go around them), devices added to or taken out of the plan, control points deleted.
- Undo and redo (Ctrl+Z, Ctrl+Y), Measure, notes pinned to the map, Fit, and a key for each tool (shown on its button).

**Limits, stated in the app:** the course search follows a one-way Interstate carriageway, so elsewhere the detour is drawn by hand with straight lines; Demo mode holds the roads for scenario 1 only; the turn-by-turn text is a draft from NCDOT's road names, and exit numbers and local names are the operator's to add; DMS message wording is not drafted (it needs the SOP's templates, D23).

`dev.mjs` only serves files, uses only Node's standard library, and listens on this computer only. `app/build.mjs` joins the app's ES modules into one module, each in its own scope. It accepts only `import {…} from "./…";` and `export function|async function|const|let|class`, and stops on any other form.

## Site lookup (`app/lib/`)

The first part of the move from single-file pages to an application (`AGENDA.md`). It is `window.siteWorkflow`, which only ran pasted into a tab on NCDOT's own site, as ES modules that run from any origin: NCDOT's server answers cross-origin requests. Nothing in `workbench/` or `incident_log/` uses them yet, so both pages are unchanged.

- `app/lib/ncdot.js`: `createClient()` calls NCDOT's services. It sends an ArcGIS error reply again, up to 5 times, and keeps a trace of the calls.
- `app/lib/site.js`: `siteLookup(input, client)` gives what is at a point: the primary road and its milepost, nearby roads, structures, the roadway runs at the site, and the junctions, with each movement answered from road data. It runs in a browser or in Node.

Recording a point for the tests: `node tests/site/record.mjs <name> <x> <y>` (behind an HTTPS proxy, with `NODE_USE_ENV_PROXY=1`). The live check also runs the site lookup at every recorded point and reports differences from the recording.

## Layout

```
build.mjs                 the build (one file, no dependencies)
package.json              npm run build / npm test
CONTRIBUTING.md           how changes reach main: branches, pull requests, never rewriting history
DECISIONS.md              every decision about this repository, and the questions still open
AGENDA.md                 the work decided as next; each item's plan, inputs and checks are in agenda/
dev.mjs                   serves the application locally (npm run dev)
app/                      the application: index.html, main.js (state and actions), map.js (the map and its tools), panel.js (the steps), app.css, build.mjs (the single file), demo/recordings.json
app/lib/                  ES modules: ncdot.js (NCDOT client), site.js (lookup), incident.js (the incident), rules.js (the SOP's rules and the TIMS draft), engines.js (the two pages' logic run from source), editor.js (route editing), geo.js (projection), logsync.js (the log entry), duties.js (what is due), demo.js (Demo mode)
.githooks/pre-push        the push check (git config core.hooksPath .githooks)
.github/                  the "test" check (npm test on every pull request) and the pull request template
workbench/                and incident_log/ have the same shape:
  build.json              template, output path, expected sha256 and size
  page.template.html      the page's HTML shell, with @@include(path)@@ markers
  css/                    styles
  vendor/                 Leaflet 1.9.4 and html2canvas 1.4.1, exactly as embedded (workbench only)
  data/                   embedded data: the scenario network and snap data and (workbench 1.9.5 and later) network_store.b64, or the exit index
  src/                    the scripts, one file per section, numbered in page order
icm_engine/               the ICM engine (Python), its schemas and tests, and data/ the six ICM backend tables (handoff/TOOLS.md A4)
skill/                    the two claude.ai skills: ncdot-traffic-incident-mapper (build 19k) and ncdot-incident-detour-planner (build 20a), and the evals (skill/README.md; handoff/TOOLS.md A5, A7)
geometry_map/             the offline geometry map page (handoff/TOOLS.md A6)
handoff/                  start here: the 10, 15, 17, 21 and 23 Dec handoffs from the claude.ai project, and its records in handoff/project_records/ (10 Dec), handoff/project_records_2026-12-15/, _2026-12-17/ and _2026-12-20/
scripts/                  make_network_embed.py: makes workbench/data/network_store.b64 from the project's network store (D42); skill_tree_hash.py: a skill folder's tree checksum (D43); since D44 make_prebuilt_embed.py + prebuild_graph.js (prebuilt_graph.b64), make_mm_signs.py (mm_signs.json), make_route_refs.py (route_refs.json); their inputs are the project folders named in each script's header: the prebuilt graph and the 20 Dec exit and sign pulls are copied in handoff/project_records_2026-12-20/, the 14 Dec mile-marker sign pulls are in the project only
tests/
  run_all.sh              every test
  live/live_check.js      the live check against NCDOT (npm run test:live), not part of run_all.sh
  live/checks/            kept evidence from live-check runs, one folder per run
  reference/              the reference pages, plus an earlier incident log release for the carry-over checks
  fixtures/               networks, saved entries, variant logs and their recordings
  graphlib/graph.ts       the independent graph library used by the cross-check
  incident_log/           the incident log's regression tests of 4 to 10 Dec and their NCDOT stub; inputs in fixtures/incident_log/
  site/                   the site lookup's test (site.test.mjs) and recorder (record.mjs); recordings in fixtures/site/
  app/                    the app's rules (rules.test.mjs), engines (engines.test.mjs), map editing (editor.test.mjs) and the single-file app, offline in Demo mode (app.test.js)
```

Include rules: a marker alone on its line is replaced by the whole file. A marker with other text on its line is replaced by the file without its final newline. Includes may nest (for example, `incident_log/src/log/14_v32_interface.js` includes the files in `log/v32_interface/`). Every source file must end with exactly one newline and contain no carriage returns. The build refuses anything else, so that ordinary editors keep the build exact.

## Making a change

Every change reaches `main` through a branch and a pull request, as `CONTRIBUTING.md` describes. Within that branch:

1. Edit the files under `workbench/` or `incident_log/`. Never edit a built page directly.
2. Run `npm run build`. The changed page reports DIFFERS.
3. Run `npm test`. The parts that fail list the outputs that changed, and those differences are the evidence for the change. Check that they are the ones you intended and nothing else.
4. Once the change is accepted, copy the built page over its file in `tests/reference/` and set `expect_sha256` and `expect_bytes` in that app's `build.json` to the new values. If the incident log's outputs changed on purpose, refresh `tests/fixtures/variant_recordings/` from that run's `rec_cand_*.json`. The next `npm run build` and `npm test` then pass again.

## Note on the page contents

The page sources keep the comments that are in the pages, including version notes and the dates of some rules. They have to stay because the build must reproduce the reference pages byte for byte.
