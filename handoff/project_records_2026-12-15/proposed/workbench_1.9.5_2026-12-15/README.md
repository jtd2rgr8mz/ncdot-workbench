# ADOPTED 28 Nov 2026 (ledger L29): the workbench and the incident log are built from this source

Austin chose "Adopt the source tree" (2:57 PM ET). Both working copies keep their paths and bytes and are now built from `workbench/` and `incident_log/` here by `npm run build`; every change goes: edit the source, `npm run build`, `npm test`, Austin's yes, replace the page, set `build.json`'s `expect_sha256`, ledger row. Until then:

## (was) PROPOSED, NOT IN FORCE: modular source for the project's apps (plan, source and tests, 28 Nov 2026; adoption waits for Austin)

Asked by Austin, 28 Nov 2:27 PM ET: "break all apps' code down in a way like the 13 provided do. I want it to look and feel the same. Just optimizing and adding the proposals. Don't blindly agree though, push back if you disagree."

This folder holds the plan (ledger L25) and, since later on 28 Nov, **Phase 1 done: the exact split** (ledger L26). No tool, working copy, skill file or tool row of the index was changed.

## Where this stands (28 Nov 2026, evening): ready for the adoption decision

Austin, 2:42 PM ET: "Plan the remaining steps and execute." The remaining steps, as planned and as done:

| Step | What | Result | Ledger |
|---|---|---|---|
| 1 | Exact split of both pages (Phase 1) | Done: both rebuild byte for byte (section below) | L26 |
| 2 | Module tests, look tests, the incident log's own checks, the ten live networks, all behind `npm test` | Done: all pass, built page against working copy (section "Phase 2") | L27 |
| 3 | The list kit into the test suite, as an independent cross-check of the workbench's graph | Done: 5 of 5 (section "Phase 2") | L27 |
| 4 | Optimizations, one at a time, each compared with the build before it | Measured; **none made**: no change to either page was found worth its risk (section "Phase 3") | L28 |
| 5 | Proposals that are verified | **None ready to fold in**; all three wait (section "Phase 4") | L28 |
| 6 | Replace the working copies | **Not done. Austin's decision** (section "Adoption") | — |

## Phase 2 result: tests (28 Nov 2026, run)

`npm test` (= `sh tests/run_all.sh [out dir]`) builds both pages from this source and compares each with the working copy at its index path. Final run: `checks/test_run_2026-11-28/summary.txt`.

| Test | What it covers | Result on the built pages |
|---|---|---|
| `tests/workbench.test.js` (with `workbench_probe.js`) | Offline, network blocked, clock fixed. Per module: saved network and graph finishing (nodes, edges, feet per road, bridge splits), turn rule and course search (scenario 1: 8.70 mi with 4 turns, 2 without camera, then 9.22 mi with 3 and 1), quick routes (7.46 / 8.70 / 10.41 mi), router (RMP-1108 to I-40 WB, 974 ft), incident plan (sign DMS05-I40-286E, verify camera CCTV05-I40-289M_WADE), text summary, JSON export, KML, all ten saved views. Then every recorded output compared with the working copy's | 11 of 11; every output equal |
| ten live networks (`compare_192.js`, unchanged, from the 1.9.2 proposal) | Graph source 2 (NCDOT features), the course search and the plan on the ten network files of 18 Nov (`tests/inputs/net_2026-11-18_s01-s10.zip`, from the 1.9 bundle `9d6d10b63d4f…`) | identical output to the working copy; scenario 1 live 8.30 and 8.82 mi, as recorded 27 Nov |
| `tests/look.test.js` | Screenshots at 1920×1080, 1366×768 and 1024×768: workbench as loaded and on each of its four tabs; incident log empty and with a four-entry fixture | workbench 15 of 15, incident log 6 of 6 byte-identical; no page errors |
| `tests/incident_log.test.sh` | `final_checks/full_trial.js` (the regression gate, 25 checks); the 8 variant recordings of 27 Nov, recorder unchanged | 25 of 25; 8 of 8 identical to the working copy and to the stored `recordings_51e968e1/` |
| `tests/listkit_crosscheck.js` | The list kit's graph library (unchanged, compiled at test time) as a second implementation: A every one of the 863 edges equals the GeoJSON segment (length, class, route, street); B every node maps onto one GeoJSON node, the only extra nodes being the junction rule's 3 crossings and the bridge records' 36 splits; C connected pieces equal (4 and 4); D the kit's own shortest paths agree with the workbench's normal route (39,396 ft) and router (974 ft); E all 184 walked runs stay connected in the workbench's graph | 5 of 5 |

**Do the tests catch a change? (negative controls, run on scratch copies, nothing kept):**
- A 1 px change to the header's padding in `css/workbench.css`: the behavior tests pass (correct), the look test fails on 15 of 15 screenshots (caught).
- "Incident Duration of" changed to "Incident duration of" in `src/log/07_composing.js`: `full_trial.js` fails and variant v1 differs (caught).
- The turn rule's U-turn angle changed from 150° to 140° in `src/app/08_turn_rule.js`: **not caught offline**: scenario 1's saved network has no turn between 140° and 150°, and the ten saved views are stored results, not searches. Caught by the ten live networks (scenarios 1 and 9 change). That is why the ten networks are now stored in `tests/inputs/` and always run. Lesson recorded: offline scenario 1 alone does not cover the search rules.
- Not covered by any test (inferred from a coverage run): what needs a click or the network, such as the map capture and its PNG export, the measure tool, Share and saving the KMZ file, and live loading from NCDOT. These still need a person, as on 27 Nov.

## Phase 3: optimizations considered (28 Nov 2026)

Measured first (run, this container, three loads each, network blocked): the workbench loads in about 0.2 s (0.4 s cold) and scenario 1's course search takes about 20 ms. The incident log loads in about 0.05 s (0.15 s cold). APPROXIMATE for a shift machine, which may be slower; nothing here suggests a problem a user would notice.

Considered, and why none was made:
- **Smaller or faster pages:** nothing measured is slow, and the bytes are mostly the two libraries and the saved data, which users would notice if changed. Not worth the risk.
- **Removing unused code:** the coverage run shows that the functions not run offline (78 of 220 in the app script, 51 of 58 in the capture control) belong to features reached by clicks or the network. None is dead. Removing any would change behavior.
- **One NCDOT client shared by both pages:** it would change one page's requests and retries (plan, section 2). That is a behavior decision for Austin, not an optimization.
- **Shared helpers between the pages:** not looked at function by function. The one shared job found, talking to NCDOT, is done differently in each page (read), so any shared module would change one of them (inferred). Not done.
- **What was optimized instead:** the way the pages are changed. A change is now an edit to one small file, `npm run build`, and `npm test`, in place of string-patch scripts run on an 830 KB file (as `patch_192.py` and the 25 Nov `build.py` were). This changes no page.

## Phase 4: proposals (28 Nov 2026)

None was folded in. Waiting, each for the reason in section 5: ERM audit-log reading (needs Austin's ERM export), the site workflow (a skill stage; needs a live rerun), the route dictionary (parked; no tool uses it). The list kit went into the test suite (Phase 2), not into a page.

## Adoption: what Austin decides

**Recommendation: adopt the source tree as the way both tools are built and changed.** The working copies would not change: they are byte-identical to what this source builds. Adoption means:
1. `unified/ncdot_detour_workbench.html` and `incident_log/tmc_incident_log.html` stay where they are, with the same bytes and checksums.
2. Their index rows add "built from `proposed/modular_restructure_2026-11-28/` (or its adopted path) by `npm run build`; checked by `npm test`".
3. From then on, a change to either tool is made in the source and checked by `npm test` before the page is replaced. No more direct edits to the HTML.
Way back: nothing to undo in the pages. Drop the index rows' "built from" note, and the pages become the source again.

Evidence that look and feel are unchanged: identical bytes (sha256 and `cmp`); 21 of 21 screenshots identical at three sizes; every recorded workbench output identical, offline and on the ten live networks; the incident log's 25-check trial and 8 variant recordings identical.

Not checked (unchanged from 27 Nov): the shift computer, its network (gis11 there), browsers other than Chromium, a whole real shift.

## Phase 1 result (28 Nov 2026, run)

Austin passed the decision to Claude "under the terms you've identified and set" (2:32 PM ET), so Phase 1 was carried out as written in section 4, with no proposal folded in.

- **Both pages rebuild byte for byte from the source files.** `npm run build` (or `node build.mjs workbench` / `node build.mjs incident_log`) writes `dist/` in each app folder and compares it with the working copy: workbench 830,111 bytes, sha256 `3afd100cb4896efbd0ddd5e0a23a211669bebaab9b299f05774af530c9c81f0c`; incident log 282,889 bytes, sha256 `06d8821a8855ffd63b5ace493b4db408f660df0cc4e4054db583579a9bc8866e`. Both IDENTICAL, and `cmp` against the working copies finds no difference (run, `checks/build_out.txt`). So nothing a user sees or does can have changed.
- **The checks pass on the built copies too** (run, redundant with identical bytes but done anyway): the incident log's regression gate `final_checks/full_trial.js`, old = the 9 Nov page, new = the built page: 25 of 25 (`checks/full_trial_out_built_06d8821a.json`). The workbench's `compare_192.js` on the saved scenario 1 network, network blocked: the same output as the working copy, byte for byte: shortest routes 7.46 / 8.70 / 10.41 mi, courses 8.70 mi (4 turns, 2 without camera) and 9.22 mi (3, 1), RMP-1108 to I-40 WB 974 ft, 2,437 search labels, no page errors (`checks/compare_192_saved_net_*.json`). The ten live network files of 18 Nov were not rerun: they are in a bundle in `~/Downloads` that this session was not granted.
- **The incident log's 25 Nov source falls out unchanged.** `snap.js`, `lanes.js`, `ui.js`, `added.css` and `help_intro.html` from `proposed/incident_log_2026-11-25/src/` are each equal to the file (or the joined files) the split produced (run, `checks/split_log_out.txt`). So the new tree is the 25 Nov source plus the rest of the page, not a rewrite.
- **`dist/` is not kept** in this folder: the built page would be a second full copy of a working tool (index rule 2). Run the build to get it.
- Not done in Phase 1 (by design): no code was reformatted, renamed or moved between files; the cuts follow the code's own section comments. Minified lines stay as they are.

### How the source is laid out

| Folder | Workbench (28 files) | Incident log (37 files) |
|---|---|---|
| `page.template.html` | the HTML shell, with one `@@include(path)@@` per piece | the same |
| `css/` | `leaflet-1.9.4.css`, `workbench.css` | `shift_update_v32.css` (the template's styles), `added.css` (25 Nov) |
| `vendor/` | `leaflet-1.9.4.min.js`, `html2canvas-1.4.1.min.js`, as embedded in the page | (none) |
| `data/` | `net_data.json` (saved scenario 1 network), `snap_data.json` | `exit_index.json` (the exit lists) |
| `src/` | `capture.js` (map capture control); `app/00_header.js` to `app/18_start.js`, one per marked section: helpers, state, devices, graph finishing step, bridge records, saved network, NCDOT loading, turn rule, course search, quick routes, router, incident plan, loading, map, results out, KMZ, side panel, start | `help_intro.html`; `log/00_opening.js` to `log/16_public_api.js` (config, helpers, time, state, chronology folding, exit lookup, composing, event text, carried from the 9 Nov log, event forms, Mini-Update, NCDOT lookups, lane impact, v32 interface, page wiring, public API); `log/14_v32_interface.js` lists the 14 files of `log/v32_interface/` |
| `build.json` | template, output name, expected sha256 and size, the working copy it was cut from | the same |

Include rules (`build.mjs` header): a marker alone on its line is replaced by the whole file; a marker inside a line is replaced by the file without its final newline. Every source file ends with one newline, so ordinary editors keep the build exact. Includes may nest.

### How to edit from now on (once a change is approved)

Edit the file under `workbench/` or `incident_log/`, run `npm run build`, and the build reports DIFFERS: that is expected for a change. Then compare the new `dist/` page with the working copy by the checks of section 6, and only on Austin's yes copy it to the working path and set `build.json`'s `expect_sha256` to the new page. Until this source tree is adopted, the working copies remain the only source of truth, and any change made to them directly must be followed by a fresh split (`scripts/split.py`).

### Files of Phase 1

- `build.mjs`: the build, Node standard library only. `package.json`: `npm run build`.
- `scripts/split.py`: the one-time split; refuses any input that is not the working copy by sha256. Rerunning it on the working copies gives these folders again.
- `workbench/`, `incident_log/`: the source.
- `checks/`: `build_out.txt`, `split_log_out.txt`, `full_trial_out_built_06d8821a.json`, `compare_192_saved_net_working.json`, `compare_192_saved_net_built.json`.
- `MANIFEST.tsv`: sha256 and size of every file in this folder except itself.

Each claim is marked **run** (a command was run and gave this), **read** (read in a file) or **inferred** (reasoned, not checked).

---

## 1. Recommendation in one paragraph

Do it for **two apps only, the detour workbench and the incident log**, and do it in an order that proves nothing changed: first split each page into source files that a build script joins back into **the same single HTML file, byte for byte** (sha256 `3afd100c…` and `06d8821a…`). Only after that is true does any optimization or proposal go in, **one change at a time**, each with its own ledger row and the comparison the project already uses. Copy the list kit's *shape* (a `src/` of small modules, `test/`, `scripts/`, a `package.json` that runs build and tests), not its *stack* (React and compiled TypeScript). Leave the other tools alone. Most of the live proposals are not ready to fold in, and two of them don't belong in an app at all (section 5).

## 2. Where I disagree, plainly

1. **"All apps" is too broad.** Only two of the project's tools are big single files of hand-written code. The skill's scripts, the ICM engine and the dashboard builder are already separate files with tests; the detour engine, lineage and `artifacts_ref_2026-11-11/` are records and must never change. Splitting those buys nothing and risks checks that pass today (skill self-tests 47/40, ICM 60/60, detour engine byte-identical report).
2. **"Optimizing and adding the proposals" in the same step would make "looks and feels the same" impossible to prove.** If the restructured page differs from the current one, there is no way to tell which difference came from the restructure and which from a proposal. The restructure must first rebuild the current page exactly. Proposals then go in one by one, each compared against the build before it.
3. **The list kit's stack doesn't fit these pages.** Its library is React hooks (search, virtualized lists, selection) plus a graph module (read: `src/*.ts` import React). Neither page uses React. Bringing React in would change how the pages render and feel, which is what you asked not to change. Compiling TypeScript would also change every byte of the code, so the byte-identical proof would be lost. My proposal: plain JavaScript modules joined in a fixed order, with type checking run as a check only (`tsc --checkJs --noEmit`), which changes no output. TypeScript stays fine for scripts and tests, as in the kit.
4. **There is no measured performance problem to optimize.** Of the workbench's 830,111 bytes, about 344 KB is two libraries (Leaflet 1.9.4 and html2canvas 1.4.1) and about 297 KB is the saved scenario 1 network; the app's own code is about 130 KB in one script (run, section 3). Making the page smaller or faster means touching the libraries or the data, which the users would notice. So "optimize" here should mean: easier, safer edits (no more string-patch scripts on an 830 KB file, as `patch_192.py` does), tests per module, and shared code where the two apps do the same job. Speed work only where something is measured as slow.
5. **The one obvious "share code" win is not free.** Both pages talk to the same NCDOT server, but differently: the workbench sends GET requests and resends on one kind of error; the log sends POST with a 20 s timeout and up to 5 tries (read, both pages). One shared client means one of them changes behavior. That is a decision for you, as its own proposal, not part of the restructure.

## 3. Inventory and verdict per app

| App | What it is now (run unless marked) | Verdict |
|---|---|---|
| Detour workbench `unified/ncdot_detour_workbench.html` 1.9.2 | One file, 830,111 bytes. Two style blocks (22 KB). Script 1: Leaflet 1.9.4 (147 KB, minified). Script 2: html2canvas 1.4.1 (198 KB). Script 3: map capture control (32 KB, 11 functions). Script 4: the app, 427 KB, of which `NET_DATA` 74 KB and `SNAP_DATA` 223 KB are data and about 130 KB is code in 18 marked sections (helpers, state, devices, graph finishing, bridge records, saved network, NCDOT loading, turn rule, course search, quick routes, router, incident plan, loading, map, results out, KMZ, side panel, start). No outside links: it works offline | **Modularize.** The section markers already give the module boundaries. Build emits one file. |
| Incident log `incident_log/tmc_incident_log.html` | One file, 282,889 bytes. Exit-list JSON 90 KB; one script of 174 KB, 235 named functions. Already built by `proposed/incident_log_2026-11-25/scripts/build.py` from three inputs: the Shift Update Template v32, the 20 Nov log (itself the 9 Nov page plus the `erm_to_log` diff) and `src/` (ui.js, snap.js, lanes.js, added.css, help_intro.html) | **Modularize, and simplify the chain.** Today's source is "old page + patch + new modules". Flatten it into one source tree that rebuilds `06d8821a` exactly, so the 9 Nov page stops being a build input. |
| Skill `skill/ncdot-traffic-incident-mapper/` | Text, references and scripts already in separate files; two big Python scripts (`ncdot_tim.py` 50 KB, `locate.py` 53 KB); installed on claude.ai as tree `85ce568b7463` | **Leave for now.** Splitting the two scripts into packages would change the uploaded skill and its self-tests for little gain. Revisit in a later skill build if those scripts keep growing. |
| ICM engine `icm_engine/` | Already modules plus 3 test files, 60/60 pass (index, read) | **Leave.** Already in this shape. |
| Dashboard `proposed/dashboard_2026-11-27/` | One 12 KB builder script plus an artifact | **Leave.** Too small to split. |
| Detour engine, lineage, artifacts_ref | Records | **Never change.** |
| SOP manual | Documents | Not code. |
| Route Tracer, geometry map | Not in the project (index, read) | Out of scope. |

## 4. The plan, in phases

Each phase ends with a check you can rerun, and nothing becomes current without your yes.

**Phase 1. Exact split (no change at all).** About one working session per app (inferred).
- Workbench: `workbench/src/` with one file per marked section (18), `capture.js`, two CSS files; `workbench/vendor/` with Leaflet and html2canvas, each pinned by sha256; `workbench/data/` with `NET_DATA` and `SNAP_DATA` as JSON; `build.mjs` joins them in a fixed order.
- Incident log: `incident_log/src/` holding the full page source (template parts, the engine, today's five modules); `build.mjs` or the existing `build.py` style.
- **Pass mark:** the build output's sha256 equals the working copy's (`3afd100c…`, `06d8821a…`). If it does, the source is proven to be the page, and no behavior can have changed. Built under `proposed/`; the working copies stay as they are.

**Phase 2. Tests and checks around the modules (still no change to the page).**
- Workbench: Node tests on the pure modules: turn rule, course search on the saved network (scenario 1 gives 8.70 and 9.22 mi offline), bridge rule (RMP-1108 reaches I-40 WB at 974 ft), the ten course lists in `proposed/workbench_1.9.2_2026-11-27/checks/`.
- The list kit as an **independent cross-check** of the workbench's graph: its `routes-check` already runs on the scenario 1 runs (run today, section 5). Wire it to compare its connected pieces and junction count with the graph the workbench builds from the same network.
- Incident log: `final_checks/full_trial.js` (25/25) and the 8 variant recordings become `npm test`.
- One command, `npm test`, runs everything in a folder.

**Phase 3. Optimizations, one proposal each.** Candidates, each measured first and each with its own ledger row: remove code no test or scenario reaches (coverage run first); share small helpers between the two pages where they are already identical in behavior; the NCDOT client question (section 2, item 5) as its own decision; replace the string-patch build scripts with ordinary edits to `src/`.

**Phase 4. Proposals that are ready** (section 5), one at a time, same gate.

## 5. The live proposals: ready or not

| Proposal | Belongs in | Ready? |
|---|---|---|
| List kit `list_kit_crosscheck_2026-11-28/` (L24) | Test harness for the workbench, not inside the page | **Tests now run and pass** (run 28 Nov: `npm test`, all three suites, `checks/list_kit_npm_test.txt`). `routes-check` runs on `inputs/ndjson.min.json`: 198 records, 184 walks reproduced, 571 nodes, 629 edges, exit 0 (run, `checks/list_kit_routes_check_out.json`). `build-roadways` not run: no "individual roadways" folder exists (review, read). Its EB/WB check compares drawing order, not travel direction (review, read), so don't rely on that line. Ready as a Phase 2 cross-check. Its React modules stay out. |
| ERM audit-log reading `erm_logging_2026-11-20/` (L18) | Incident log, or a separate reader | **Not ready.** Rebuilding and re-verifying needs your ERM export, which is only with you (index, read). Some ERM fields' meanings are still open. |
| Site workflow `site_workflow_2026-11-26/` (L17) | The skill (a stage beside L), not either page | **Not ready.** Run live at two points only; needs a live rerun, and the roads layer answered empty or partial at times on 26 Nov (index, read). It goes in a skill build, not this restructure. |
| Route dictionary `route_dictionary_2026-11-26/` (L16) | Nothing yet | **Should stay parked.** It is "not a source of route directions", has open mismatches (118 keys) and stand-in classification values, and no tool uses it (index, read). Folding it in would put unverified data in a working tool. |
| Dashboard `dashboard_2026-11-27/` | Records | Not app code. |

So, honestly: of "adding the proposals", only the list kit is ready, and it belongs in the test suite rather than in what users see.

## 6. How "looks and feels the same" is proven

For Phase 1 one check is enough: **identical sha256**. For every later change, all of these, comparing the new build with the build before it:
- **Behavior:** workbench offline scenario 1 (8.70 / 9.22 mi, same courses), the ten live course lists equal to `proposed/workbench_1.9.2_2026-11-27/checks/`, the text summary, JSON and KMZ exports byte-identical on a fixed input; incident log `full_trial.js` 25/25 and the 8 recordings byte-identical.
- **Look:** headless Chromium screenshots at three window sizes, after the same clicks, compared pixel by pixel; any changed pixel is listed and explained.
- **Code:** a function-by-function diff, as `final_checks/function_diff_764737_to_06d8821a.json` did, with every changed function mapped to the change that explains it.
- **Offline:** the built file opened from disk with the network blocked loads and runs the saved scenario.

Not checkable from here (inferred): the shift computer itself, its network, other browsers. Those stay a trial step for you, as they were for the incident log.

## 7. What comes next

Phases 1 to 4 are done or settled (top of this file). The next step is Austin's adoption decision. Any later change to either page goes through the source and `npm test`, with its own ledger row.

## Files of the plan

- `README.md`: this plan, with the results of each phase at the top.
- `tests/`: `run_all.sh` (`npm test`), `workbench_probe.js`, `workbench.test.js`, `look.test.js`, `incident_log.test.sh`, `listkit_crosscheck.js`, `inputs/net_2026-11-18_s01-s10.zip` (sha256 `6d8ec124315412d3…`; the ten network files of 18 Nov, each checked by sha256 against the 1.9 bundle `9d6d10b63d4f…` inside `~/Downloads/claude_session_0162wqjz_bundle.zip`; a copy of the same zip was written to `~/Downloads/transport_net_files_2026-11-18_s01-s10.zip` to bring it here).
- `checks/test_run_2026-11-28/`: the final `npm test` run (summary and outputs).
- `checks/list_kit_npm_test.txt`: the kit's three test suites, run 28 Nov on an unchanged copy.
- `checks/list_kit_routes_check_out.json`: `routes-check` output on `list_kit_crosscheck_2026-11-28/inputs/ndjson.min.json`.
