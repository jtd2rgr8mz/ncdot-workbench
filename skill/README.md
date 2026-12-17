# Skill `ncdot-traffic-incident-mapper` (16b build, 16 Dec)

A claude.ai skill: instructions and scripts that Claude loads when the user's work touches NCDOT's road data. It covers testing NCDOT's public ArcGIS services (`gis11.services.ncdot.gov`) and making maps from them. It also covers placing an incident on the network from a route, direction and signed mile marker (stage L), and choosing a detour with its cameras and message signs (stages 7 to 9). Stage I asks whether an ICM response applies. Two folders are here:

- `ncdot-traffic-incident-mapper/`: the skill itself, 59 files (counted, run). `SKILL.md` is the entry point, with a stage map. `references/` holds nine method and reference texts. `scripts/` holds two offline Python modules, a browser probe and stored fixtures. `assets/` (since the 16 Dec build) holds the geometry map page, the same file as `geometry_map/ncdot_geometry_map_offline.html`.
- `ncdot-traffic-incident-mapper-evals/`: `test_cases.md` (test cases and results to 12 Nov) and two review files of 13 Nov (`feedback_iteration1.json`, `feedback_iteration2.json`). These are the skill-creator reviews of test rounds 1 and 2 (project index, read).

This README is outside the skill folder on purpose. A file added inside `ncdot-traffic-incident-mapper/` would change the package's file list and tree checksum. How each claim is known is marked: *run* (done and seen), *read* (read in a file or the user's words) or *inferred* (reasoned, not seen). The full record is `handoff/TOOLS.md` A5 and the project index's "Skill" row (`handoff/project_records/claude/index.md`).

## Which build is current

- **The 16b build** (project ledger L97, brought here by the third handoff, D43). Package `ncdot-traffic-incident-mapper_build_2026-12-16b.skill`, sha256 `93db7288331d9474…`, 378,605 bytes, 59 files, tree `230770dd030d`. The 59 files here are the package's, unpacked (run, 17 Dec: `python3 -I -B scripts/skill_tree_hash.py skill/ncdot-traffic-incident-mapper` prints `59 230770dd030d`). The project's reference copy is this build too.
- **Installed in the user's claude.ai account:** on 17 Dec 03:10 UTC the installed copy was the 16 Dec build (tree `29a58608a036`, read from a session's synced copy, run then); 16b was waiting for the user to upload it (`handoff/OPEN_ITEMS.md` N12). The installed copy can't be measured from this repository.
- **What changed since the 4 Dec build**, which this repository held until D43 (with two reference files of 14 Dec since D42) (each package's README is in `handoff/project_records_2026-12-17/proposed/skill_build_<date>/`, and the 14 Dec one in `handoff/project_records_2026-12-15/proposed/skill_build_2026-12-14/`):
  - 14 Dec (L75 to L77; never uploaded): NCDOT's spatial references (ask for 4269 or 2264 to compare, 4326 only for web maps), mile-marker signs as anchors, comparing two routes (§8), Stages 23 and 24.
  - 15 Dec (L83, L84; installed 15 Dec): scenario positions from the signs; gaps in route rules are Claude-review questions ("Claude review, then the reviewer"); Stage 25.
  - 15b (L87, L88; installed 15 Dec): RoadData 16's `OI` and `OO` are Oneway Inventory and Oneway Opposite (read from the service's domain); "Where the tools stand" names workbench 1.9.7; Stage 26.
  - 15c (L93; never uploaded): `ncdot_tim.py check milepost --expect-route --expect-dir` checks an Identify Route Milepost answer against the event; ncdot-services §10; Stage 27.
  - 15d (L94; installed 15 Dec): `ncdot_tim.py snap` (Return Route with Identify Route Milepost: put the point on the named road first); ncdot-services §9 and §11; Stage 28.
  - 16 Dec (L96; installed, tree `29a58608a036`): Return Route's class, qualifier and county codes read from its job SQL, and `ncdot_tim.py check gpjob --expect-request`; the geometry map as `assets/`; Stage 29.
  - 16b (L97; awaits upload): the geometry map with its choice-list form; `SKILL.md` Stage 1 and Stage 29's note.
- **Earlier builds.** The packages of 10 Nov to 16 Dec are in the project's `tool_versions/skill/` and `proposed/skill_build_*` folders, not here. Their history is the project index's "Skill" row (`handoff/project_records_2026-12-17/claude/index.md`).

## How to use it, and how to run its scripts

**As a skill:** it works only when installed in claude.ai. Then Claude reads `SKILL.md` whenever the user's message fits its description (the `description` field at the top of `SKILL.md`).

**To install a new build** (from `handoff/TOOLS.md` A5, read): zip the `ncdot-traffic-incident-mapper/` folder as a `.skill` package, and the user uploads it in claude.ai. Then check that the installed copy's tree equals the package's with `scripts/skill_tree_hash.py <skill folder>` (the project's `proposed/skill_build_2026-11-27/scripts/tree_hash.py`, copied by D43): it hashes every file's relative path and sha256, skipping `__pycache__`, `evals` and `.DS_Store`, and prints the file count and the first 12 hex digits of the hash. **Not recorded in this repository:** the exact zip command (each build kept the previous package's entry order and dates; the packages are in the project's `proposed/skill_build_*` folders).

**The scripts** use only Python 3's standard library and make no network requests. They write request URLs, read responses that were saved elsewhere, and check their own output (read in their headers). Run them from the skill folder, because `locate.py` imports from `ncdot_tim.py`:

```sh
cd skill/ncdot-traffic-incident-mapper
python3 scripts/ncdot_tim.py selftest
python3 scripts/locate.py selftest
python3 scripts/ncdot_tim.py --help      # point, urls, devices, webmap, validate, testplan, check, snap
python3 scripts/locate.py --help         # urls, anchors, locate, chain, decode
```

`scripts/probe_roads_error.js` is pasted into a browser tab on NCDOT's server. It re-measures the roads layer's intermittent `Failed to execute query.` error. It is read-only and takes under a minute (`SKILL.md`, read). It is not run by any test.

## Tests

`npm test` runs both self-tests as its "skill self-tests" step (`tests/run_all.sh`, read). Each prints `SELFTEST PASSED`. On 17 Dec, with the 16b build, `ncdot_tim.py selftest` passed 55 checks and `locate.py selftest` passed 47 (run). The 15 checks added since the 4 Dec build's 40 are the milepost, snap and job-SQL checks of 15c, 15d and 16 Dec, on fixtures cut from the project's live runs (`scripts/fixtures/milepost_events_2026-12-15.json`, `return_route_events_2026-12-15.json`). The checks run offline on the stored fixtures in `scripts/fixtures/`.

Not run by `npm test`: the test cases in the evals folder. They need Claude with the skill installed. The index says that three held-out cases are named in `test_cases.md` but kept only in the skill's working copy, so their assertions can't be read here (read). **Not recorded:** where that working copy is now.

## Inputs, and where they live

| Input | Where |
|---|---|
| Stored NCDOT responses for the self-tests | `ncdot-traffic-incident-mapper/scripts/fixtures/`. ITS sample of 31 Oct, the ten training scenarios of 2 Nov with measures of 5 Nov, the roads-error probe of 6 Nov, returns of 12 Nov, and the Identify Route Milepost and Return Route runs of 15 Dec. |
| Live NCDOT data | Fetched outside the scripts, by a browser or the cloud fetcher, then saved and passed to the scripts. Which channel to use for which request length is in `references/browser-and-routines.md` and `SKILL.md` stage 2. |
| The SOP manual (the centre's Control Room SOP Manual VER 2-11) | The project's `sop_manual/`, not here (D23). The skill's playbook and method texts summarise rules taken from it. |
| The project documents `SKILL.md` names | It names them by the project's paths. Here: `icm_engine/` is the same path; the workbench is `workbench/`, not `unified/ncdot_detour_workbench.html`; the geometry map is `geometry_map/`; the `claude/*.md` documents it cites are in `handoff/project_records/claude/`, with the newest copies of the index and the route-data rules in `handoff/project_records_2026-12-17/claude/`. Two are not here: `claude/ncdot_sop_manual_requirements_2026-11-09.md` (it quotes the SOP) and `detour_engine/` (`handoff/TOOLS.md` B). |

## How it connects to the other tools

- **Detour workbench** (`workbench/`). `references/diversion-method.md` states the detour rules in words, and the workbench implements them in code. When a rule changes, both are changed. For example, on 27 Nov: L7 adopted workbench 1.9.2 (the bridge rule for a ramp), and L14 adopted the skill build that put the same rule in the method text. Nothing checks automatically that they agree; the project index's "Diversion method" row records each time the text was brought up to the workbench. `SKILL.md` names the workbench as the one detour tool.
- **ICM engine** (`icm_engine/`). `SKILL.md` stage I uses the engine and its rows, which it says are kept outside the skill. Stage L (`locate.py`) gives the signed mile marker that the engine's `find_segment` needs. The engine refuses an LRS measure.
- **Incident log** (`incident_log/`). `references/log-records.md` maps TMC log fields to NCDOT's keys (county codes, signed mile markers). The log does its own NCDOT lookups in `incident_log/src/log/12_ncdot_lookups.js` and shares no code with the skill (read). The HighwayExit table that the 4 Dec build added as an anchor is the one the log has used for exits since L52 (read, `handoff/TOOLS.md` B).
- **Operator app** (`app/`). `app/lib/site.js` is the project's proposed site workflow built as modules (D20): a point in, and the road, measure, nearby roads, structures and a map out. The site workflow was proposed as a stage of this skill. Whether that stage is still wanted is not decided (`handoff/OPEN_ITEMS.md` P12).
- **The resend rule.** The skill says to resend a `Failed to execute query.` answer up to 5 times (`references/locating.md` §8). The geometry map, the app's client (`app/lib/ncdot.js`) and the incident log also try 5 times. The workbench resends once (`handoff/OPEN_ITEMS.md` P8, read).

## Cautions

- `locate.py` reads Interstate names only. Do not extend it to NC 540 by matching names: a test with NC 540 records renamed to I-540 gave queue cameras downstream of the incident (project index, "Use with the stated caution", read).
- Some sentences in the reference texts describe tools "as of" a date. "Where the tools stand" in `diversion-method.md` is headed "brought to 2026-12-15" (workbench 1.9.7). Check `handoff/TOOLS.md` for the current state.
