# Prebuilt routing graph of the stored network (20 Dec 2026)

Part of the embedded routing network proposal (`../README.md`, ledger L78), step 2. Ledger row L120 (L119 is another thread's ERM decision, written at the same time). Asked by Austin, 20 Dec 12:39 UTC (relayed by the coordinator): build the prebuilt graph now.

**What it is.** The routing network the workbench page carries (NCDOT's road pieces pulled 15 Dec 2026, store `9e9340f9…`) joined once into junctions, for the whole stored extent, instead of anew for each search box. It is made by the workbench's own join rules, so it is the same graph a box load builds, only for every road at once:
- road pieces whose ends lie within 6 ft are one junction;
- a ramp whose route goes on through an interstate, or through a road a NCDOT bridge record shows it passes over or under, crosses it and does not join it (1.9.6-1.9.7);
- a road's pieces in two counties are joined at the county line (none needed in the store: every such pair already lies within 6 ft);
- a NCDOT bridge record over a highway splits the junction where the road it carries meets the roads it passes over (1.9.2).

The junction pilot (`../junction_pilot_2026-12-20/`, L118) settled that these rules, not NCDOT's route-junction table, make the junctions: the table lists crossings at any level.

**Files.**
- `prebuilt_graph.json.gz` (sha256 `dcc4457e…`, 4,265,572 bytes): made by `scripts/prebuild_graph.js` in the workbench source tree from workbench 1.9.13 (built as `fdb20cc6…`; the installed page `b91990f7…` differs from it only in the ledger number in two comments, and rebuilding the graph with it gives the same junctions, pieces and lists, run). 322,124 road pieces (store classes 1, 2, 3, 4, 80, 81, 82, the ones a workbench load asks for; 2,187 pieces of classes 6, 7 and 9 are left out, as in every load), 275,119 junctions, 714 ramp crossings, 3,692 bridge splits, and 1,697 of the page's 1,734 cameras and message signs anchored to their nearest piece within 500 ft (median 37 ft) with the measure on that piece's RouteID. Each piece is a row of the store, so attributes and lines stay in the store; the file holds the junction at each piece's start and end, the junction points and tags, and the lists above. Built in 18 s headless.
- `check_prebuilt.js`, `check_prebuilt_out.json`: the check below.
- `graphs_equal.js`, `checks/graphs_equal_1.9.12_vs_1.9.13.sha256`: workbench 1.9.12 against 1.9.13, the whole graph of every stored run.
- `refresh.sh`, `checks/refresh_run_2026-12-20.txt`: the refresh.
- `checks/npm_test_1.9.13_candidate.txt`, `checks/npm_test_source_zip_clean_unzip.txt`: the test runs.

## Workbench 1.9.13 (installed, L120)

To build the graph once for the whole network, the join step had to be callable without a scenario. 1.9.13 moves it out of `graphFromFeatures` into `joinNetwork(segs, bridges)` (`workbench/src/app/07_graph_source_2.js`), unchanged, and gives the ramp-crossing test and the bridge-record step (`05_bridge_records.js`) a grid, so each looks only at records and junctions within 200 ft (the same tests: a record or junction counts only within BRIDGE_REACH, 200 ft; the junctions are visited in the same order). Without the grid the bridge step alone would compare 14,372 bridges with 275,000 junctions.

Checks (run 20 Dec):
- **Every graph identical.** `graphs_equal.js` writes, for all 40 stored inputs of check 4 (ten scenarios x two search areas x live and store input), every junction with its position and tag, every edge's two junctions, the ramp crossings, bridge splits, county joins and the courses and quick routes found. The 1.9.12 and 1.9.13 outputs are byte-identical (sha256 `5141848e…` both; 2,554 bridge splits, 908 ramp crossings, 146 courses).
- `npm test` in the source tree: every part passes except "workbench module tests", whose only difference is the version string, as for every version change.
- The source zip from a clean unzip: `npm run build` IDENTICAL for both pages, `npm test` 24 of 24 parts.
- Rollback: `tool_versions/workbench/ncdot_detour_workbench_1.9.12.html` and the undo diff `_history/2026-12-20_prebuilt_graph.diff`.

## The check: the prebuilt graph against the workbench's own (run)

For each stored run of check 4 (ten scenarios, 3-mile and 6-mile boxes), the junctions workbench 1.9.13 makes from that box's pieces, bridge splits included, are compared with the prebuilt graph's junctions for the same pieces. Every box piece is found in the prebuilt graph (0 unmatched in 20 runs). A box junction agrees when its piece ends are exactly the ends the prebuilt junction has among the box's pieces.

**45,051 of 45,058 junctions agree; 16 of the 20 runs agree completely.** The 7 that differ:

| Run | Where | What | Which is right |
|---|---|---|---|
| 4, 3 mi | I-40 WB and Western Blvd, 366 ft from the box edge | the box joins them; the prebuilt graph does not | Prebuilt (inferred): I-40 passes over Western Blvd; the bridge record or the ramp's continuation that shows it lies outside the box, so the box joins what crosses |
| 4, 3 mi | I-40 WB, Hillsborough St, E Chatham St, 28 ft from the box edge | the box makes one junction of 4 ends, the prebuilt graph two of 2 | Prebuilt (inferred), the same box-edge reason |
| 8, 6 mi | I-42 E and ramp RMP-7333, 318 ft from the edge | joined in the box, apart in the prebuilt graph | Prebuilt (inferred), box edge |
| 10, 6 mi | US-421 and Neelley Rd, 324 ft from the edge; I-85 S and Wiley Lewis Rd, 399 ft | joined in the box, apart in the prebuilt graph | Prebuilt (inferred), box edge |
| 9, 6 mi | NC-55 and E Cornwallis Rd (Durham), 9,660 ft from the edge | the box makes two junctions 6.7 ft apart (5 ends and 3 ends); the prebuilt graph one of 8 | Prebuilt (inferred): an ordinary intersection. The 6-ft snap takes the first junction found within 6 ft, so a chain of ends a little more than 6 ft long becomes one junction or two depending on the order NCDOT lists the pieces, which differs between a box and the whole network. In the 3-mile box of the same scenario the two agree |

So the prebuilt graph removes two weaknesses of building per box: joins at the box edge where the evidence of a grade separation lies just outside, and junctions that depend on the order of the pieces. None of the 7 is on a course found in those runs (the courses and quick routes are the 1.9.12 ones, unchanged). Open: whether the snap should be order-independent (join chains of ends within 6 ft as one junction); a Claude-review question for the next step, not changed here.

## Turns and anchors

- **Turns** are not stored: NCDOT serves no turn restrictions (gis11 has no network-analysis service; memory `ncdot-clearance-turn-data-2026-12-20`). Which turn is allowed at a junction stays the workbench's turn rule (`08_turn_rule.js`: road classes, one-way pieces, angle), applied at search time to the junction's pieces, as now.
- **Milepost anchors** are the pieces themselves: each carries its RouteID and Begin/End measure in the store, so any route and milepost falls on one piece and position.
- **Device anchors**: in the file, as above. Exit anchors (the incident log's exit list) are not yet tied to the graph.

## Refresh (run)

`refresh.sh <knowledge folder> <parts folder> <scratch folder>` rebuilds, in the scratch folder only, the store from the pulled parts, the page's cut of it, the workbench page, the prebuilt graph, and runs the check above. Run 20 Dec on the 15 Dec parts, it reproduced every record exactly: store `9e9340f9…`, the page's network file `e2e9f0ff…`, workbench page `fdb20cc6…` (the build before the ledger number in its comments was corrected to L120), the prebuilt graph's junctions and pieces, and the check (2 min 19 s; `checks/refresh_run_2026-12-20.txt`). The new pull itself is made in the built-in browser (the container proxy blocks gis11) with the full-pull scripts in `../full_pull/`; the live checks 1 to 3 and the junction-table check need live answers of the same day, as the script's header says.

## Workbench 1.9.14: the page loads the prebuilt graph (installed, L121)

Austin, 20 Dec 13:21 UTC: "Make the changes in the 1.9.12 apps now." Workbench 1.9.14 (`467a7f10…`, 15,110,872 bytes) carries the prebuilt graph as `workbench/data/prebuilt_graph.b64` (1,695,046 bytes gzip, `bb4b0a12…`), made by `scripts/make_prebuilt_embed.py <prebuilt_graph.json.gz> <network_store.b64> <out>`. It stores each store row's two junction numbers, the position only of junctions a ramp crossing or a bridge record moved (4,446), and the crossing, county-join and bridge-split lists; every other junction sits at the first piece end that names it, and the script checks that this rebuilds every junction point of the graph exactly (run, True).

In the page (`07c_prebuilt_graph.js`): a scenario loaded from the stored network takes each piece's two junctions from the graph (`prebuiltJoin`), keeps the ramp crossings and bridge splits that fall in the box, and does not join the box itself. Live loads, saved network files and the wide sign area still join their own pieces with `joinNetwork`, since their pieces are not the store's rows. If any piece has no row in the graph, the page falls back to the per-box join.

Checks (run): on all 20 stored runs the courses, quick routes and search window equal 1.9.13's (`checks/results_1.9.13_vs_1.9.14/compare.txt`); node counts differ only at the 7 junctions above, and the crossing and bridge-split lists gain only entries at the box edge. `tests/stored_network.test.js` now also checks the routes against 1.9.14's own expectation (82 of 82). `npm test` differs from 1.9.13 only in the version string and the one-line stored-network note (`checks/npm_test_1.9.14_candidate.txt`, screenshots looked at); the source zip `83ce7cb9…` passes 24 of 24 from a clean unzip (`checks/npm_test_source_zip_1.9.14_clean_unzip.txt`). `refresh.sh` now also remakes the embed and the page. Undo: `tool_versions/workbench/ncdot_detour_workbench_1.9.13.html` and `_history/2026-12-20_prebuilt_graph_in_page.diff`.

## Not yet done

- The incident log has no stored network: it locates by asking NCDOT live, and its page is 0.4 MB. Locating on the graph offline means carrying the graph and the store's pieces (about 9 to 15 MB, APPROXIMATE from the workbench's embed), a change to the log's size and loading that is not made yet.
- The junction-table check runs only in the pilot's script, for one box; the refresh script should run it for all ten scenarios once the table is pulled for their routes.
- The snap that makes junctions is order-dependent for chains of ends more than 6 ft long (the NC-55/Cornwallis case above).
