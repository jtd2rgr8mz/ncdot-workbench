**ADOPTED 15 Dec 2026, 13:30 UTC (ledger L80): installed as the working copy on Austin's "Continue" after the install card; see "Installed" at the end.**

# Detour workbench 1.9.5 on the network stored in the page (15 Dec 2026, ledger L79)

**What it is.** Workbench 1.9.5 carries NCDOT's road network in the page and works from it for any of the ten scenarios, with no connection: courses, quick routes, the router and the 20-mile / 10-mile sign plan. Live NCDOT is kept, now as the check. 1.9.4 (in force, L77) starts from a network of 2 Nov for scenario 1 only. Its other nine scenarios open as saved views, which hold no courses and no sign plan. This is step 1 of "Next" in `../embedded_routing_network_2026-12-15/README.md` (L78), which answers Austin's message of 14 Dec, 10:19 PM ET: "an embedded routing network", not baked live queries.

**This folder** is a full copy of the source tree in force (`../modular_restructure_2026-11-28/`, L29) with the 1.9.5 changes. The tree in force and `unified/ncdot_detour_workbench.html` are unchanged. `source_1.9.4_to_1.9.5.diff` holds every source change. Applied with `patch -p1` to a copy of the tree in force, it reproduces this folder exactly, apart from the data file below (run).

## What changed (read: `source_1.9.4_to_1.9.5.diff`)
- **The stored network.** `workbench/data/network_store.b64` is the full store of 15 Dec (`network_store_2026-12-15.json.gz`, sha256 `9e9340f9…`), cut by `scripts/make_network_embed.py` to the fields the workbench asks NCDOT for. It holds:
  - 324,311 road pieces;
  - the 1,734 cameras and message signs;
  - 14,372 structures;
  - every interstate piece at the two generalisations the workbench's queries use (5 ft and 60 ft).
  
  It is 8,972,146 bytes gzipped and 11,962,864 characters as base64 (sha256 of the gzip `2db93495…`). Decoding it gives exactly the stored features with those fields (run, in the script). Output: `workbench/data/network_store_output.txt`.
- **Graph source 3** (`src/app/07b_stored_network.js`). The page unpacks the store in about a second (DecompressionStream). It then answers the same questions a live load asks, the way NCDOT answers them:
  - a road piece is in the box when any of its segments touches it;
  - a structure is in the box when its point is in it;
  - a device is in the box when its latitude and longitude fall within the box's geographic bounds. NCDOT keeps devices in 4326; this is check 1c of L78.

  `fetchNetwork` and `fetchWide` now take a source, `LIVE` or `STORED`. `LIVE` sends exactly the requests 1.9.4 sends.
- **Loading.**
  - *Start.* The page opens on the stored network for scenario 1, with the course search already run, as the 2 Nov start had it.
  - *Choosing a scenario* loads it from the store, with its sign plan. It no longer opens a saved view.
  - *The status line* reads "Stored network · NCDOT data of 14 Dec 2026". The pull ran at 03:37 UTC on 15 Dec, which is 10:37 PM on 14 Dec in North Carolina, and the page shows the local date. A notice on the panel says the same and invites a live load.
  - *Load live* works as before. It then compares the live answer with the stored answer for the same box and says on the panel whether they are the same. If they differ, it gives the counts and states that the live data is used.
  - *Fallbacks.* If NCDOT cannot be reached, the stored network is shown, not a saved view. If a live sign-area download fails, the sign area is taken from the store.
  - *Kept unchanged:* the 2 Nov network (`graphFromEmbedded`), the saved views and network files. The "Secondary roads" box now applies to stored loads too.
- **Size.** The page is 12,806,620 bytes, up from 833,429. Almost all of that is the network.

## Checks (all run 15 Dec 2026)
- **The stored network against live, all ten scenarios, both search areas** (`tests/stored_network.test.js`, added to `npm test`; 62 checks, ALL PASS).
  - *Input.* The page's stored input is identical to check 4's cut from the full store, in features and order. Against live NCDOT at 05:00 UTC, it differs only where NCDOT itself changed: one box-edge piece in scenario 5, a portable sign moved 3.6 ft, and a test sign removed.
  - *Results.* Courses, quick routes and the carriageway window equal 1.9.4's on the live input in all 20 runs. The only difference is the junction and edge count of scenario 5's 3-mile run (1,273/1,495 against 1,274/1,496). That run finds no course either way.
- **The sign area against live** (`checks/sign_area_2026-12-15/`). For each scenario, fetchWide asks three questions: interstates within 21 mi, primary roads in the padded box, and message signs in the same box. The store's answers and live NCDOT's (browser, 05:19 UTC) were compared:
  - roads: identical, in the same order, in 20 of 20;
  - signs: identical in 8 of 10; the other two are the same two NCDOT device changes.
- **The live path unchanged** (`checks/livepath.js`, `lp194.json`, `lp195.json`). With NCDOT answered from check 4's live answers, 1.9.4 and 1.9.5 send the same 6 requests, byte for byte, and give the same graph, courses and quick routes. 1.9.5 then reports "Live NCDOT data gives exactly the network stored in this page".
- **npm test against 1.9.4** (`checks/test_run_2026-12-15.txt`).
  - Every incident log test passes, and so do the ten 18-Nov networks (compare_192) and the carriageway test.
  - The module tests' fixed checks all pass. The only differing keys are the version and a map-tile request count.
  - The look test differs on every screenshot, because the start screen changed (intended; candidate screenshots reviewed).
  - The list-kit cross-check failed in the suite because tsc lost its working folder on the network mount. Rerun alone, it passes 5 of 5.

## Not yet done / open
- **Installing** means copying this tree's changes into `proposed/modular_restructure_2026-11-28/`, building `unified/ncdot_detour_workbench.html`, and updating the index row. 1.9.4 would go to `tool_versions/`, and a new source zip would be made. That waits for Austin's yes.
- **Scenarios only.** The page still offers the ten scenarios. The store covers any interstate location, so a "pick any interstate milepost" entry is the natural next feature (inferred, not built).
- **Portable signs move.** The stored devices are a fallback. Devices are compared on every live load.
- **The browser needs DecompressionStream** (Chrome 80+, Edge 80+, Safari 16.4+, Firefox 113+; read from general knowledge, not checked here). Without it, the page shows the saved view and says why.

## Way back
Nothing in force changed. Deleting this folder removes the proposal. The undo diffs for the README, ledger and index text are in `../_history/2026-12-15_workbench_1.9.5_proposal.diff`.

## Installed (15 Dec 2026, 13:30 UTC, L80; run)
- `source_1.9.4_to_1.9.5.diff` applied to `proposed/modular_restructure_2026-11-28/` with `network_store.b64` and its output note; `build.json` `built_from` points at `unified/` again. That tree then equals this folder (apart from build.json, the checks and this README), and `node build.mjs workbench` is IDENTICAL to `808ba202…`.
- `unified/ncdot_detour_workbench.html` replaced with `808ba202…`; 1.9.4 kept as `tool_versions/workbench/ncdot_detour_workbench_1.9.4.html`.
- `npm test` in the tree in force: all 22 parts pass (reference = the new working copy).
- Standalone source zip `downloads/ncdot-detour-workbench-and-incident-log.zip` refreshed to `bfbe1c27…` (stored-network test and fixtures added, reference page 1.9.5); from a clean unzip both pages build IDENTICAL and `npm test` passes all 12 parts. The earlier zip is `tool_versions/source_zip/..._2026-12-15_shared_stretches.zip` (`7a2a087b…`).
- Austin's `~/Downloads` convenience copies were not touched (no folder access from this thread).
- **Way back:** copy `tool_versions/workbench/ncdot_detour_workbench_1.9.4.html` over the working copy, follow `rollback_to_1.9.4/README.md` for the source tree (run on a copy: the tree equals the 1.9.4 tree file for file and builds `2504f78d…`), and put the earlier zip back. `patch -R` with `../_history/2026-12-15_workbench_1.9.5_install.diff` restores the index, ledger, tool_versions README and this README (run).
