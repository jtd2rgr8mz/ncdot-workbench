# How the project's records and this repository's records were joined (10 Dec 2026)

Until 10 Dec 2026 the work had two records that each said the other was not authoritative. This file names each conflict, how it is resolved, and why, so that a later reader does not have to rediscover it.

## 1. Which record is authoritative

| Before | Said | Source |
|---|---|---|
| The claude.ai project's index, rule 7 (4 Dec, L44) | "Austin's repo `jtd2rgr8mz/ncdot-workbench` is read-only context and is not counted." Copies outside the project are convenience copies, "safe to use only while its checksum matches a row here" | `project_records/claude/index.md` (read) |
| This repository's D7 (28 Nov) | "For git, this repository is the source of truth, kept separate from other records." The user: "Keep the repo as the source of truth for now as far as the git is concerned. Do not bleed contexts." | `DECISIONS.md` (read) |

The two did not contradict each other in practice: the project ran the tools, and this repository ran git. They did mean that neither described the other's work. The project's index has no row for the app prototype, the live check or the agenda (read), and this repository had the incident log of 27 Nov while the project's was ten builds later (run, `diff -r`).

**Resolved by the user in two messages of 10 Dec.** At 1:26 PM ET: "Remember the repo now. We need to pass off our work to it." At 7:57 PM ET, after #14 merged and when asked whether the project's index should now call this repository the record: "It's should be updated, but not reversing the read only part. Keep it in the project until a direct reconnecting to the repo. Like I did so here." (both read). So:

- **The claude.ai project stays the record.** Its index rule 7 stands, with a dated note of the handoff (project ledger L62).
- **This repository holds a snapshot** of the project's tools and records as of 10 Dec (`TOOLS.md` section A), complete enough for a reader with only the repository.
- **The repository is changed only when the user directly connects a thread or session to it**, as for this handoff. Work done in the project in between is not mirrored here automatically; the next direct connection brings it over the same way.
- "Do not bleed contexts" (D7) still holds: the handoff brought in only this project's work.
- An earlier reading in D33, that the repository had become the record and the project the archive, is corrected by D35.

## 2. Two decision records

- **The project's ledger** (`project_records/proposed/LEDGER.md`): rows L1 to L61, 27 Nov to 10 Dec, every decision on a proposal and how to return to it. Its reverse diffs are in the project's `proposed/_history/`.
- **This repository's `DECISIONS.md`**: D1 onward, every decision about the repository.

Both continue. **Work done in the project is recorded in its ledger** (L62 onward; `project_records/proposed/LEDGER.md` is its copy of 10 Dec). **Work done in this repository is recorded in `DECISIONS.md`.** When project work is next handed over, its L rows come with it. Ledger rows are referred to as "L<n>" and this repository's as "D<n>", so the two never collide.

Where they overlap:

| Project | Repository | Relation |
|---|---|---|
| L29 (28 Nov): the workbench and incident log built from the source tree `proposed/modular_restructure_2026-11-28/` | D1 (28 Nov): this repository filled from that tree's standalone zip `d1f49de0…` | The same source, same day. From then the two copies diverged: the project changed the incident log (L37 to L60), the repository added the git practices, the live check, the agenda and the app (D5 to D32) |
| L7 (27 Nov): workbench 1.9.2 adopted | D1, and every reference page since | The same page, `3afd100c…` (run, 10 Dec) |
| L37 to L60: incident log builds `cb11ee66…` to `47298adc…` | (none until this handoff) | Brought in by this handoff; the D entry for it is added with this pull request |
| L24, L27, L30: the list kit's graph library as a cross-check of the workbench graph | `tests/graph_crosscheck.js` with `tests/graphlib/graph.ts` | The same cross-check, renamed for the repository (read: both headers describe it) |
| The project's ten 18 Nov live networks (`tests/inputs/net_2026-11-18_s01-s10.zip`) | `tests/fixtures/networks/s01.json` to `s10.json` | The same files (run, 10 Dec: `cmp` on s01, s05 and s10) |
| `proposed/` folders with a "PROPOSED, NOT IN FORCE" README | a pull request, or a folder under `agenda/` while the decision is open | The same role |

## 3. What was brought in, and what was left out

Brought in by this handoff (each checked by checksum or by its tests, run 10 Dec):

- The incident log source at build `47298adc…`, its reference page, its eight variant recordings, and nine regression test files (ten steps of `npm test`) with their inputs (`tests/incident_log/`, `tests/fixtures/incident_log/`). Paths in the tests were changed only where the repository's layout differs (`ncdot_stub.js` reads `tests/fixtures/incident_log/`).
- `icm_engine/` with its six backend tables, `skill/` (the 4 Dec build, all 56 files), `geometry_map/`.
- `handoff/project_records/`: 21 of the project's documents, byte for byte (run: every sha256 equal to the project file's). Left out of them on purpose: `claude/ncdot_sop_manual_requirements_2026-11-09.md`, because it quotes the SOP (D23).

Left out, with where each is: `TOOLS.md` section B.

## 4. Paths: project to repository

| Project path (under `knowledge/` unless marked) | Here |
|---|---|
| `unified/ncdot_detour_workbench.html` (working copy) | built from `workbench/`; reference `tests/reference/ncdot_detour_workbench.html` |
| `incident_log/tmc_incident_log.html` (working copy) | built from `incident_log/`; reference `tests/reference/tmc_incident_log.html` |
| `incident_log/superseded/tmc_incident_log_2026-11-09.html` | `tests/reference/earlier_tmc_incident_log.html` (the same 9 Nov page, the trial's "old" page; read in `README.md`) |
| `proposed/modular_restructure_2026-11-28/{workbench,incident_log,build.mjs}` | `workbench/`, `incident_log/`, `build.mjs` |
| `proposed/modular_restructure_2026-11-28/tests/*.test.js` (the ten added 4 to 10 Dec) | `tests/incident_log/` |
| `proposed/modular_restructure_2026-11-28/tests/inputs/` | `tests/fixtures/incident_log/` (the 18 Nov network zip is `tests/fixtures/networks/`) |
| `proposed/incident_log_validation_2026-11-27/final_checks/full_trial.js` | `tests/full_trial.js` |
| `icm_engine/` | `icm_engine/` |
| `skill/ncdot-traffic-incident-mapper/`, `…-evals/` | `skill/` |
| `geometry_map/ncdot_geometry_map_offline.html` | `geometry_map/` |
| `downloads/ncdot-detour-workbench-and-incident-log.zip` | the repository itself; a zip of `main` replaces it |
| `claude/*.md`, `proposed/LEDGER.md`, `unified/README.md` | `handoff/project_records/` (frozen copies) |

## 5. Convenience copies on the user's Mac

The user's `~/Downloads` holds convenience copies of the current tools (the incident log page and the source zip were last replaced on 4 to 5 Dec, L53; later builds may or may not have been copied there, not checked in this handoff). They are not the record. Built pages from this repository's `main` replace them; superseded copies go to `~/Downloads/_deprecated_tool_copies/<tool>/` (`RULES.md`).

## 6. The second handoff, 15 Dec 2026 (D42)

The user connected this session to the repository on 15 Dec ("Hand off to the repo now", read), as section 1 provides. Between the two handoffs both records had changed:

| Project (ledger, to L80) | Repository (decisions, to D40) |
|---|---|
| L63: this repository's H2 READMEs entered in the project | D36 (H2), D37 (the eight review fixes to the incident log), D38 (handoff docs), D39 and D40 (the app's one interface) |
| L64 to L67: polyline-codec, a separate skill, joined to NCDOT's ArcGIS server and given a plot command (installed) | none |
| L68, L71, L75, L77: incident log builds to `8adc2d96…`; workbench 1.9.3 and 1.9.4 | D37: incident log `0e90ad28…` |
| L69, L70, L72 to L74, L76, L78: proposals, records and rules (ERM full row, embedded vs live, interstate route data, ways of working with NCDOT route data, the routing network plan) | none |
| L79, L80: workbench 1.9.5 on the stored network, installed | none |

How they were joined:

- **Workbench:** only the project had changed it, so its source tree was taken as is; the page built here equals the project's working copy (`808ba202…`, run).
- **Incident log:** both had changed it from `47298adc…`. The project's source was committed on the 10 Dec base and merged with git, so each side's change is kept and the history shows both. One overlap, in `locate()`, was joined by hand (D42). The result, `a7f1b3d4…`, passes both sides' tests (run).
- **Tests:** the project's six new test files were placed by this repository's layout (workbench tests in `tests/`, incident log tests in `tests/incident_log/`, inputs in `tests/fixtures/`), with the same arguments. The project's other test files had changed only in comments and paths since 10 Dec, so the repository's versions were kept.
- **Records:** `project_records_2026-12-15/` holds the project's index, ledger, workbench README, the new rules document, the README of every proposal of 10 to 15 Dec, and the network store with the scripts that pulled and checked it, byte for byte (`SHA256SUMS`, run). `project_records/` keeps the 10 Dec copies unchanged.
- **Records of this repository's work in the project:** D36 to D42 are entered in the project's ledger as a row after L80 by the session that made this handoff (the project's ledger is the project's; this repository only copies it).

Paths, project to repository, added by this handoff (section 4 still holds for the rest):

| Project path (under `knowledge/`) | Here |
|---|---|
| `proposed/modular_restructure_2026-11-28/workbench/data/network_store.b64` | `workbench/data/network_store.b64` |
| `proposed/modular_restructure_2026-11-28/scripts/make_network_embed.py` | `scripts/make_network_embed.py` |
| `proposed/modular_restructure_2026-11-28/tests/{stored_network,concurrency_carriageway}.test.js` | `tests/` |
| `proposed/modular_restructure_2026-11-28/tests/{exit_notes,exit_mileposts,county_divisions,concurrency_side}.test.js` | `tests/incident_log/` |
| `proposed/modular_restructure_2026-11-28/tests/inputs/ncdot_{counties_divisions,sign_mileposts}_2026-12-14.txt` | `tests/fixtures/incident_log/` |
| `proposed/embedded_routing_network_2026-12-15/full_pull/check4_{inputs.json.gz,graphs_out.json}` | `tests/fixtures/stored_network/` |
| `claude/ncdot_route_data_ways_of_working.md`, `claude/index.md`, `proposed/LEDGER.md`, `unified/README.md`, the proposals' READMEs, the network store | `handoff/project_records_2026-12-15/` (same paths below it) |

## 7. The third handoff, 17 Dec 2026 (D43)

The user connected this session to the repository on 17 Dec ("We need to update from Code now, for the repo", 9:45 AM ET, read), as section 1 provides. Between the second and third handoffs only the project had changed: this repository's `main` was still the merge of the second handoff (`959b116`, run: no commit since).

| Project (ledger, L83 to L100) | Repository |
|---|---|
| L83, L88, L89: workbench 1.9.6 and 1.9.7 | none |
| L93, L96, L98, L99, L100: incident log builds `91a3fd8e…`, `12b683b8…`, `0aa26eb9…`, `5a1b0fb9…`, `3c507bbd…` | none (the joined build of D42 stood) |
| L92, L94 to L97: geometry map, five steps to `f6011b41…` | none |
| L83 to L97: skill builds 15 Dec to 16b | none |
| L84, L87, L91, L92, L94, L96: route-data rules 9 to 16 | none |
| L85, L86, L90: records (installs, the ICM row) | none |

How they were joined:

- **Workbench:** only the project had changed it, so its source was taken as is; the page built here equals the project's working copy `d3cd320c…` (run).
- **Incident log:** the project's changes since 15 Dec start from its own line (`8adc2d96…`), which never took D37. The project's current source was committed on top of the commit that held its 15 Dec source (`a7e0eea`, branch `side/project-l99` locally) and merged into the handoff branch, so git applied only the project's new changes to the joined source. One conflict, in the import handler of `src/log/15_page_wiring.js`: D37 clears the set of checked fields on import; L98 joins duplicate entries on import. Both kept. The result is `c077c23c7f95e535…`, new to both records, as `a7f1b3d4…` was.
- **Skill:** the 16b package's 59 files replace `skill/ncdot-traffic-incident-mapper/` (tree `230770dd030d`, run).
- **Geometry map:** the project's working copy replaces the page (`f6011b41…`, run).
- **Tests:** the project's three new incident log tests (`typed_coordinates`, `one_record`, `kept_lanes`, `exit_cross`) go to `tests/incident_log/` with their fixture in `tests/fixtures/incident_log/`; the changed `stored_network.test.js` goes to `tests/` with its 1.9.7 expectation in `tests/fixtures/stored_network/`; the geometry map's test runs from the records copy (below). Two of this repository's tests follow the project's intended changes: `tests/app/engines.test.mjs` expects workbench 1.9.7; the operator app (this repository's own) loads one more incident log file, `v32_interface/07_county_and_exit_narrow.js`, because L100's exit list calls `exitCross` from it (`app/lib/engines.js`); the eight stored variant recordings are this build's (they differ from D42's only in exit-list labels, L100); and check 5 of `tests/incident_log/review_fixes.test.js` reads the lanes entry at the start time (L98 no longer adds a second identical one). The project's other test files changed only in comments and paths since 15 Dec, so the repository's versions were kept.
- **Records:** `project_records_2026-12-17/` holds the project's index, ledger, route-data rules and workbench README, the folders of the 15 to 17 Dec tests and reviews, and the skill builds' READMEs, byte for byte (`SHA256SUMS`, run; kept `-text` by `.gitattributes`, `CONTRIBUTING.md`). `project_records/` and `project_records_2026-12-15/` stay as they were.
- **The project's tree-checksum script** for the skill is copied as `scripts/skill_tree_hash.py`.
- **Not taken:** the project's standalone source zip (`downloads/ncdot-detour-workbench-and-incident-log.zip`, now `d0998b69…`, 133 files, building `d3cd320c…` and `3c507bbd…`): this repository replaces it (section 4). Also not taken: changes another project thread had made to the workbench source after 1.9.7 and not installed (for example `12b_answer_questions.js`); only installed work is handed off, so the workbench here is exactly the project's working copy 1.9.7.

Paths, project to repository, added by this handoff (sections 4 and 6 still hold for the rest):

| Project path (under `knowledge/`) | Here |
|---|---|
| `proposed/modular_restructure_2026-11-28/tests/{typed_coordinates,one_record,kept_lanes}.test.js` | `tests/incident_log/` |
| `proposed/modular_restructure_2026-11-28/tests/inputs/austin_screenshot_2026-12-17_cleared_lanes.json` | `tests/fixtures/incident_log/` |
| `proposed/modular_restructure_2026-11-28/tests/inputs/stored_network_expect_1.9.7.json` | `tests/fixtures/stored_network/` |
| `proposed/skill_build_2026-12-16b/for_install/*.skill` (unpacked) | `skill/ncdot-traffic-incident-mapper/` |
| `proposed/skill_build_2026-11-27/scripts/tree_hash.py` | `scripts/skill_tree_hash.py` |
| `proposed/return_route_events_2026-12-15/tests/geometry_map_place.test.js` and the folders it reads | `handoff/project_records_2026-12-17/proposed/` (same paths below it) |
| `claude/index.md`, `claude/ncdot_route_data_ways_of_working.md`, `proposed/LEDGER.md`, `unified/README.md`, the 15 to 17 Dec folders and READMEs | `handoff/project_records_2026-12-17/` |

After this handoff the repository is read-only context again until the user connects a thread or session to it (section 1).
