---
name: running_thread_2026-11-28
description: "Shared state of the 28 Nov threads (list-kit review and proposal; modular source tree for the workbench and incident log, adopted): handoff of open work, one entry per thread, and the principles the day's corrections show. As of 20:15 UTC."
path: claude/running_thread_2026-11-28.md
updated: 2026-11-28
---

# Running thread, 28 Nov 2026 (state as of 20:15 UTC)

Shared record for sessions working on this project in parallel. Follows `claude/running_thread_2026-11-27.md`, whose open items carry over unless an entry here closes them. `claude/index.md` stays the authority on working copies; where this file and the index disagree, the index wins. Each claim is marked *run* (executed while writing this file), *read* (taken from a thread or a Project file) or *inferred*. Times are UTC unless marked ET.

Working copies as of now (*run*, sha256 of the files and a fresh `npm run build` into a scratch folder, compared with `cmp`):

| Tool | Path | Build | Source |
|---|---|---|---|
| Detour workbench | `unified/ncdot_detour_workbench.html` | 1.9.2, `3afd100cb4896efb…`, 830,111 bytes | built from `proposed/modular_restructure_2026-11-28/workbench/`; rebuild identical |
| TMC incident log | `incident_log/tmc_incident_log.html` | `06d8821a8855ffd6…`, 282,889 bytes | built from `proposed/modular_restructure_2026-11-28/incident_log/`; rebuild identical |
| Skill reference copy | `skill/ncdot-traffic-incident-mapper/` | 27 Nov build (index Skill row); not touched on 28 Nov (*read*) | its own files |

All eight `MANIFEST.tsv` files under `proposed/` verify: every listed file matches, none missing, none extra (*run*).

## 1. Handoff: how a tool changes now, and what is open

**Changing the workbench or the incident log.** The HTML pages are build outputs and are never edited directly. A change is: edit the file under `proposed/modular_restructure_2026-11-28/workbench/` or `incident_log/`, then `npm run build`, then `npm test` (about 10 min; `tests/run_all.sh`), then Austin's yes, then copy the built page to its working path, set that app's `build.json` `expect_sha256`, update the index row and add a ledger row (*read*, README and ledger L29). The folder stays at its `proposed/` path because the tests use relative paths. `npm test` has six parts: workbench module tests, workbench look (three window sizes), list kit cross-check, incident log trial and variants (`full_trial.js` is the gate), incident log look, and the ten live networks of 18 Nov through `compare_192.js` from `tests/inputs/net_2026-11-18_s01-s10.zip` (*read*, `checks/test_run_2026-11-28/summary.txt`). A change to a search rule must be checked on the ten networks: offline scenario 1 does not exercise them (see entry 2.2).

**Open:**
- **`build-roadways.ts` and its one-line fix are not run.** They need Austin's "individual roadways" GeoJSON folder, which is not in the Project or `~/Downloads` (*read*). Whether any real run is in two pieces is unknown (*read*, kit README section 3).
- **List kit into a page.** It is a proposal (L24) used only as a test (L27). Putting it in the workbench as an in-page network check (kit README section 5: compile `src/graph.ts` and `src/mapping.ts` to plain JS, an adapter to `{node, edge, seg_ft, cum_ft}` walks, live scenarios 1 to 10 unchanged) is Austin's decision (*read*).
- **Not covered by `npm test`:** map capture and its PNG export, the measure tool, Share and KMZ save, live NCDOT loading. These need a person (*read*, L27, from a coverage run).
- **One NCDOT client for both pages** would change one page's requests and retries (workbench GET with a resend on one error; log POST, 20 s timeout, 5 tries). That is a behaviour decision for Austin, not an optimization (*read*, README Phase 3).
- **Live proposals waiting:** ERM logging needs Austin's ERM export (L18); the site workflow is a skill stage that needs a live rerun (L17); the route dictionary stays parked (L16) (*read*, L28).
- Carried from 27 Nov, unchanged (*read*, index Open items): scenario 1 reviewer checks (CCTV05-I40-290W_NC54 at 701 ft, the Wade Ave movements, the two signs flagged facing unclear); the 20/10 sign rule's live answer; seven code questions from 1.9; the incident log on the shift computer and gis11 from its network; SOP appendices and ICM rows; TIMS number.

**Constraints on the next step** (*read* unless marked):
- `claude/index.md` and `proposed/LEDGER.md` are shared. The index takes small in-place replacements on a fresh read. The ledger takes new rows only; a correction is a new row that names the old one. Each change set leaves a reverse diff in `proposed/_history/`, undone newest first.
- The 32 MB 18 Nov session bundle times out when staged whole. The ten network files are extracted on the device into `~/Downloads/transport_net_files_2026-11-18_s01-s10.zip`, and a copy is in `tests/inputs/`.
- Copy the list kit's layout, not its stack: the pages use plain JavaScript modules with no React, and TypeScript is compiled only at test time for the kit itself. Compiling the pages from TypeScript would change every byte and lose the byte-identity proof (*read*, README section 2).
- `npm run build` writes `dist/` in each app folder (*read*, README); none is kept in the Project (*run*: no `dist/` present). A built page left beside the working copy would be a second copy of the tool (index practice 2, *inferred*).

## 2. Entries by thread

### 2.1 Review side work before adding to project (18:19–19:23; done)

Austin's `list-kit.zip` (26,619 bytes, 13 files: 6 library files in `src/`, 3 tests, `scripts/routes-check.ts`, `scripts/build-roadways.ts`, `package.json`, `tsconfig.json`) is a general TypeScript list and graph library from his Job-Skill Matrix app, plus two scripts that apply it to the scenario 1 network. It has no network access and no logins, device addresses or phone numbers (*read*, from the thread's grep). Source network: `~/Downloads/wake_i40_mm289_translated.geojson` (`bc739a34ca23a932…`; 863 segments, 700 nodes, 691,189 ft, 52 devices, 192 class/ref/street groups).

`ndjson.min.json` (`e8482a8735a4…`, 60,322 bytes) is `[` + the 198 lines of `runs_with_walk.jsonl` (`e42da86795cb…`, 60,321 bytes) joined by `,` + `]`, byte for byte. 184 runs are walked chains and 14 have no walk (13 `branched`, 1 `loop`). All 629 walked edges agree with the network in endpoints, lengths, labels and running feet; the runs total 863 segments and 691,189 ft (*read*, run in that thread).

Code findings, by reading: `build-roadways.ts` claims to throw on a run in more than one piece but labels the stray segments `cycleEdges` instead (fixed by one line, `if (pieces !== 1) throw …`, in `fix.diff`); `compassCheck` tests drawing order, not travel direction; `routes-check.ts` requires whole chains and hard-codes scenario 1 names; the earlier-export comparison takes the first match only.

On Austin's "Yes, for now" (2:21 PM ET) all 13 files are the proposal `proposed/list_kit_crosscheck_2026-11-28/` (ledger L24, 20-file MANIFEST), not in force. Austin wants proposals moved into the live apps soon; README section 5 is the adoption path. Review note: `side_work_review/list_kit_review_2026-11-28.md` (outside `knowledge/`).

### 2.2 Plan modular restructure of all apps (19:27–19:58; done)

Scope is the workbench and the incident log only. The skill, the ICM engine and the dashboard are already split with passing tests; the detour engine, lineage and `artifacts_ref_2026-11-11/` are records and never change (*read*, README section 3). Austin delegated the open questions ("Only you can answer these under the terms you've identified and set", 2:32 PM ET) and then asked to "Plan the remaining steps and execute" (2:42 PM ET).

- **Source tree** (L26): `workbench/` (28 files: shell, CSS, Leaflet, html2canvas, capture, saved network data, 19 app sections) and `incident_log/` (37 files; the 25 Nov `src/` files unchanged, the v32 interface cut into 14), joined by `build.mjs` (`@@include(path)@@`). Both rebuild `3afd100c…` and `06d8821a…` byte for byte (*run* again here).
- **Tests** (L27): every part of `npm test` passes on the built pages against the working copies: module tests 11 of 11 with every output equal (scenario 1 offline 8.70 mi / 9.22 mi, quick routes 7.46 / 8.70 / 10.41 mi, RMP-1108 974 ft, sign DMS05-I40-286E, camera CCTV05-I40-289M_WADE); the ten 18 Nov networks identical (scenario 1 live 8.30 / 8.82 mi); look 15 of 15 and 6 of 6 screenshots identical; `full_trial.js` 25 of 25; 8 of 8 variant recordings identical; list kit cross-check 5 of 5 (*read*).
- **Negative controls** (L27): a 1 px padding change fails the look test on 15 of 15; "Incident Duration of" → "Incident duration of" fails `full_trial.js` and variant v1; the U-turn angle 150° → 140° passes offline and is caught only by the ten networks (scenarios 1 and 9 change), so the ten networks always run (*read*).
- **No optimization and no proposal folded in** (L28): workbench load about 0.2 s (0.4 s cold), scenario 1 search about 20 ms, incident log load about 0.05 s; APPROXIMATE for a shift machine. The functions not run offline (78 of 220 in the app script, 51 of 58 in the capture control) belong to click and network features, not dead code (*read*).
- **Adopted** (L29) on Austin's card "Adopt the source tree" (2:57 PM ET). The 25 Nov `build.py` / `patch_log.py` chain and `patch_192.py` are records.

### 2.3 Bring records and running thread up to date (20:05–20:15)

The list-kit review note and the kit's README carry status lines of 20:10 UTC: tests and `routes-check` run (L25, L27), `build-roadways` not. The ledger's L24 Gap ("kit's tests and scripts not run in this session") is corrected by L30. Index: three Open items added (list kit, what `npm test` doesn't cover and the shared client, waiting proposals), rows for this file and the review note, the list kit row brought up to L27. Reverse diffs: `proposed/_history/2026-11-28_records_update.diff` and `…_side_work.diff`. Log: 28 Nov entry of `claude/workspace_maintenance.md`.

## 3. Principles drawn from today's corrections

1. **Name the count when a subset label could be read as the whole.** "The two scripts" meant the two road-specific files of a 13-file kit; Austin read it as dropping eleven ("Only two? I provided 13 files"). Condition: when the reader handed over more items than the label names. No exception stated.
2. **Prove a restructure by identical bytes before any change rides on it.** The split counted as unchanged only because the build reproduced both sha256 values and `cmp` found no difference. Condition: holds while no proposal is mixed into the same step; once one is, a difference can't be attributed. No exception stated.
3. **Keep a restructure and a proposal in separate steps, each compared with the build before it.** No condition stated beyond the attribution problem in principle 2.
4. **Copy a model's shape, not its stack, when the stack would change the output.** The kit's React/TypeScript layout was taken as plain JS modules. Condition: when compiling would change the shipped bytes.
5. **Show that a test catches a change before trusting it to.** The turn-rule control passed offline and was caught only by the ten networks. Condition: for search rules, offline scenario 1 is not enough; no exception stated.
6. **Measure before optimizing, and name a target.** Load 0.2 s and search 20 ms gave nothing worth a page change. No condition stated.
7. **When a later session closes a gap an earlier record states, update every record that states it.** The review note, the README, the index row and L24 all said "not run" after the tests had run elsewhere. Condition: the ledger is never edited, so its correction is a new row naming the old one.
8. **Move only what's needed when a transfer is too large.** The 32 MB bundle timed out; the ten needed files went across as a small zip. No condition stated.

---

*Notes, deletable.*

- The project dashboard (`proposed/dashboard_2026-11-27/build_dashboard_data.py`) reads the index, ledger and running thread; it was not rebuilt for 28 Nov.
- The memory note for the list kit still said running the kit's tests was the next step; it is updated with this file.
