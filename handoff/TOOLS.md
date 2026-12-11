# Every tool and record: what it is, which copy is current, how it is checked

As of 10 Dec 2026, with the incident log updated to its 11 Dec build (D37). "Project path" is where the claude.ai project kept it (paths under its `knowledge/` folder unless marked otherwise); `project_records/claude/index.md` is that project's full index, copied on 10 Dec, with each tool's whole history. This is a snapshot: the claude.ai project stays the record, so a tool may have a newer state there than here until the user next connects work to this repository (`RECONCILIATION.md` section 1).

## A. Tools held in this repository

### A1. Detour workbench 1.9.2

- **Here:** source `workbench/` (template, `css/`, `vendor/` Leaflet 1.9.4 and html2canvas 1.4.1, `data/` the embedded scenario 1 network and snap data, `src/` the scripts in page order). Reference page `tests/reference/ncdot_detour_workbench.html`.
- **Current:** sha256 `3afd100cb4896efb…`, 830,111 bytes. The same bytes as the project's working copy `unified/ncdot_detour_workbench.html` (run, 10 Dec: `npm run build` says IDENTICAL; the project's index row gives the same checksum, read).
- **What 1.9.2 is:** 1.9.1 with one bridge-rule change: a one-way ramp named "A To B" whose end is at a junction a bridge record splits goes with the road it meets (fixes ramp RMP-1108 at bridge 910348, scenario 1). Adopted 27 Nov on the user's yes (ledger L7). The rule history from 1.5 to 1.9.2 (bridge records, the full-carriageway window, the three search rules of 1.9: each junction once, no second exit, a same-street reversal over 150° is a U-turn) is in `project_records/unified/README.md` and the index's workbench row.
- **Scenario 1 decided result:** courses of 8.70 mi then 9.22 mi on the stored network (index "Decided results"; `npm test` checks it, run).
- **Open work on it here:** `AGENDA.md` item 1 (answer the Courses tab's questions from road data, D14 to D18, D31, D32).

### A2. TMC incident log, 11 Dec build

- **Here:** source `incident_log/` (template, `css/`, `data/exit_index.json`, `src/` and `src/log/`, with the Shift Update Template v32 interface cut into `src/log/v32_interface/`). Reference page `tests/reference/tmc_incident_log.html`.
- **Current here:** sha256 `0e90ad283b9ebebe…`, 338,963 bytes, the 11 Dec build: the 10 Dec build below with the eight fixes of D37 (pull request #17, merged as `a4179f4`; `npm run build` says IDENTICAL, run, 11 Dec). This repository is now ahead of the project's working copy until the project records D37 (a ledger row after L62, not yet entered).
- **10 Dec build, as handed off:** sha256 `47298adc7687acc6…`, 335,873 bytes, the project's working copy `incident_log/tmc_incident_log.html` (ledger L60). Brought into this repository by this handoff: the source is byte-identical to the project's standalone source zip `downloads/ncdot-detour-workbench-and-incident-log.zip` (`a494e0e6…`) and to the project's source tree `proposed/modular_restructure_2026-11-28/incident_log/` (run, `diff -r`, 10 Dec), and it builds IDENTICAL (run).
- **What changed since the 27 Nov build `06d8821a…` that this repository held until today** (each a ledger row in `project_records/proposed/LEDGER.md`; each build's checksum is in the index's incident log row):
  - L37: the ICM Signal Set fields removed (signal plans are preset, out of scope, L35).
  - L40: an ICM zone for I-26 exit 1B.
  - L46, L47: a lane / shoulder view under each entry line, with earlier lane states above it; a false "lanes are required" error fixed.
  - L49: a warning when the shift date is not today; a Start button in the entry forms.
  - L50: a "Shoulder Closed" entry that also closes a travel lane counts as a lane closure.
  - L51, L52: location snapshots on Business, Alternate, Bypass, Connector and Truck routes (NCDOT's `RouteQualifier`), US 19E and US 19W, exits on Business routes from NCDOT's exit table.
  - L54: copies open in several tabs keep to one log.
  - L55: typing in the new line of an empty log makes one entry, with three related faults fixed.
  - L56: New shift and Clear All set today's date; exit labels no longer cut mid-word; Help text.
  - L57: three exit-list mile markers corrected from live NCDOT data (I-73 exit 70; I-795 exits 20 and 22).
  - L59: entries numbered 1 to n by place; blank or half-filled entries quiet until Compose; the location snapshot drawn as a transportation map (new `src/log/12b_snapshot_map.js`).
  - L60: the snapshot map's Esri layers asked for at the scale Esri serves.
- **What changed since the 10 Dec build, in this repository** (D37, the code review of pull request #14, 11 Dec):
  - Another tab's save no longer drops this tab's work: an open form or a change not yet written is kept, and the operator chooses "Save over it" or "Reload".
  - The snapshot map no longer draws the entry number, which can change when entries are renumbered.
  - A cross road written "US 19E" or "US 19W" is searched as that route (qualifier 5 or 6).
  - The inset map highlights the entry's route with its qualifier, so a Business route and its mainline are not marked as one road.
  - The Start button gives a new Lanes form the start's layout and special location, as well as its blocked lanes.
  - Undo, Import and taking another tab's copy make entries quiet again until the next Compose.
  - The search on the route itself is only for retired Business routes (US 70 BUS in Wake County); others get "NCDOT shows no … in that county".
- **Its tests here:** the earlier parts (trial of 25 checks, 8 variant recordings, look) plus nine test files (ten steps of `npm test`) brought from the project in `tests/incident_log/`, with their inputs in `tests/fixtures/incident_log/` (the user's own test entries and exports of 4 Dec, and NCDOT replies recorded 6 Nov). The variant recordings in `tests/fixtures/variant_recordings/` were replaced by the project's recordings of this build. All pass (run, 10 Dec). Since D37, an eleventh step, `tests/incident_log/review_fixes.test.js` (17 checks, one or more per fix), and `cleanup.test.js` checks that the snapshot map has no entry number; with the 11 Dec build all 23 steps of `npm test` pass and the variant recordings are unchanged (run, 11 Dec).
- **The regression gate** the project used, `full_trial.js`, is `tests/full_trial.js` here, with the 9 Nov page as its "old" page (`tests/reference/earlier_tmc_incident_log.html`).
- **Not checked by any test** (index open items, read): the shift computer and its network, a real paste into email, browsers other than Chromium, the snapshot map against live gis11 and the live relief and street rasters (partly seen live on 10 Dec, L60).

### A3. Operator app prototype

- **Here:** `app/`, with `dev.mjs` and the agenda's plan in `agenda/02_application/`. Repository work only (D19 to D29); the project's records never described it (read: the index has no row for it).
- As of 10 Dec it embedded the two pages above, and with the 10 Dec incident log in it its test passed (run, 10 Dec), and with the 11 Dec build too (run, 11 Dec). **Changed on 11 Dec (D39):** it is now one interface that runs the two pages' logic files from source, unchanged (`app/lib/engines.js`); `README.md`, "The application", describes it, and its tests compare its results with the two pages' own.

### A4. ICM engine 1.1

- **Here:** `icm_engine/`: `icm_matrix.py` (the engine, sha256 `567c0ada4cebf607…`), four schema files (`icm_schema*.sql`), `load_real_data.py`, four test files, and `data/` (six tables of NCDOT's ICM Response Database backend, with `SHA256SUMS`, `manifest.json`, `attachments.tsv`).
- **Same as** the project's `icm_engine/` (copied 10 Dec; every data file matches `data/SHA256SUMS`, run).
- **What it is:** ICM is NCDOT's Integrated Corridor Management. Its Access database maps an incident (route, direction, mile marker, lanes, time band, queue) to a response: alternate route, signs, notes. `icm_matrix.py` reads that matrix and answers the same questions. History: engine 1.0 of 3 to 4 Nov had no rows; on 4 Dec the user supplied the backend `ICM Response Database_Backend.accdb` (sha256 `15ae5964…`, not in this repository), its six matrix tables were extracted with phone numbers removed, and the operator log and name tables were not copied (L32, L33). Replaying the backend's 11,361 logged responses reproduces 11,164, and 2,164 of the 2,167 in 2026 (L34, run then). L42 fixed I-26's exit-number jump (MM 2 to 30.9 no longer find `DMI26E1-31`).
- **Scope (L35, L36):** ICM signal plans and trailblazers are out of the project's objectives. Turn-by-turn text comes from the finalized detour, not from the ICM backend. No ICM open item remains.
- **Tests:** 72 (11 engine, 35 SQLite schema, 14 schema variants, 12 on the real rows, including one that fails if a phone number appears), now a part of `npm test` (run, 10 Dec, Python 3 with SQLite 3.53.1). The full write-up is `project_records/claude/icm_response_database_frontend.md`.
- **Data note:** the tables are NCDOT operational data supplied by the user. They hold towing company names with phone numbers replaced by `[phone removed]` (read). `.gitattributes` keeps them byte for byte, because some fields hold carriage returns.

### A5. Skill `ncdot-traffic-incident-mapper`, 4 Dec build

- **Here:** `skill/ncdot-traffic-incident-mapper/` (`SKILL.md`, `references/`, `scripts/` with fixtures) and `skill/ncdot-traffic-incident-mapper-evals/` (test cases and two review files).
- **Current:** package sha256 `75bca48a97550fcf…`, 56 files, tree `198e9a97ea1d` (L41, L43). The 56 files here equal the package's (run, 10 Dec: the project's reference copy matched the package in every file it holds, and the JSON fixtures, which the project kept only in the package, were taken from the package). The installed copy in the user's claude.ai account was the same tree on 4 Dec (L43, run then); it can't be measured from here.
- **Tests:** `scripts/ncdot_tim.py selftest` and `scripts/locate.py selftest`, now a part of `npm test` (run, 10 Dec, both pass).
- **To install a new build:** zip the folder as a `.skill` package and the user uploads it in claude.ai; then check the installed tree (the project's script is `proposed/skill_build_2026-11-27/scripts/tree_hash.py`, not copied here).
- **Caution** (index "Use with the stated caution", read): `locate.py` reads Interstate names only; do not extend it to NC 540 by name matching.

### A6. Geometry map

- **Here:** `geometry_map/ncdot_geometry_map_offline.html`, sha256 `73c2e03302e16438…`, 591,813 bytes (run, 10 Dec), the project's working copy (L44). Unchanged since 7 Nov; no routing, so the detour rules don't affect it. Two 8 Nov variants with a distance measure are in the project's `tool_versions/geometry_map/`, not here.
- It is one of the tools that reads NCDOT's `Route2` field, so the 10 Dec shared-segment rule (L61) has to be checked in it (`OPEN_ITEMS.md`).

## B. Kept outside this repository (in the claude.ai project's files)

Each is left out for the reason given. `RECONCILIATION.md` section 3 says how to reach them.

| What | Project path | Why it stays out |
|---|---|---|
| Earlier versions of every tool (12 workbench pages, 13 incident log builds, 30 recovered early log builds, ICM engine 1.0, skill packages, source zips) | `tool_versions/` (39 MB, `SHA256SUMS`), `incident_log/superseded/` | Rollback copies; from today git history keeps earlier versions of what is here. The index row of each tool names each version's checksum |
| Undo diffs of every project change | `proposed/_history/` (53 diffs) | The same role as git history for the project's changes up to L61 |
| SOP manual (redacted extract of VER 2-11) | `sop_manual/` | D23: its text is kept out of this repository and referred to by section number. The project's note on what it requires (`claude/ncdot_sop_manual_requirements_2026-11-09.md`) quotes it, so it is left out too |
| Lineage archive of the 2 to 6 Nov browser work, and the detour engine that replays it | `lineage_2026-11-06/` (17 MB), `detour_engine/` | Records only. The engine reproduces the 11 Nov ten-scenario report from the archive; it is not a source of results since 14 Nov |
| Route Tracer | `route_tracer/` (build script only) | A record since 19 Nov; its distance measure is in workbench 1.8.4 and later |
| Proposals not in force, and records of adopted ones | `proposed/<name>_<date>/` | Each has a README. Live ones: `erm_logging_2026-11-20/` (needs the user's ERM export, which names operators), `site_workflow_2026-11-26/` (a skill stage, needs a live rerun), `route_dictionary_2026-11-26/` (parked), `list_kit_crosscheck_2026-11-28/` (the list kit; its graph library is already here as `tests/graphlib/graph.ts`). Status of all of them: `project_records/claude/proposals_review_2026-11-27.md` and the ledger |
| Detour record 937 bundle (I-40 W, Wake) | `detour_937/` (outside `knowledge/`) | A running-thread bundle of 3 Dec; its result that reaches a tool is NCDOT's HighwayExit layer (used by the incident log since L52) |
| Project status dashboard | `proposed/dashboard_2026-11-27/`, artifact "Transport project status" | It reads the project's index; it does not read this repository |
| Session bundles, the ICM backend `.accdb`, the user's ERM export, operator logs | the user's Mac, chats | Too large, binary, or naming operators |

## C. Where each tool's history is

- The project's decisions on tools and proposals: `project_records/proposed/LEDGER.md`, rows L1 to L61 (27 Nov to 10 Dec; L1 to L19 backfilled from earlier records).
- Earlier decisions: `project_records/claude/decisions_2026-11-19.md` and `decisions_2026-11-21.md`.
- Workbench builds 1.8.4 to 1.9.2: `project_records/unified/README.md`.
- Incident log from v32 to `f23897d0` (45 steps): `project_records/claude/incident_log_progression_2026-12-07.md`.
- This repository's decisions: `DECISIONS.md`, D1 onward.
