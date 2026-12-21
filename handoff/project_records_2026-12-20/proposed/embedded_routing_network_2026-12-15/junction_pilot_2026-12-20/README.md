# Junction pilot: NCDOT's route-junction table against the workbench's joins (20 Dec 2026)

Part of the embedded routing network proposal (`../README.md`, ledger L78). Ledger row L118.

**Why.** The next step of the proposal is a prebuilt graph: one set of junctions, directed edges and turns that the workbench and the incident log route on offline. A graph is only as good as its junctions. Until now the workbench made its own: two road pieces join where their ends lie within 6 ft, except where its ramp-crossing rule or a NCDOT bridge record shows the two are at different levels (1.9.7, ledger L88). On 20 Dec another thread found that NCDOT publishes a route-junction table (`NCDOTApp_GeometricsRpt/NCDOT_GeometricsReportQtr/MapServer/49`, "GeometricRteBndryIntersections", 2,529,686 rows statewide; memory `ncdot-clearance-turn-data-2026-12-20`). This pilot asks whether that table should be the source of the graph's junctions, or a check on them.

**What was run (all run on 20 Dec, scenario 1's 3-mile box, the stored input `1_15840` from `../full_pull/check4_inputs.json.gz`).**
1. `pull_j49_browser.js`, in the built-in browser on a gis11 page (the container proxy blocks gis11): every table row for the 176 RouteIDs of the input (`s1_rids.json`). 4,497 rows, taken 03:08 UTC (browser clock), in `j49_s1.json.gz` (sha256 `fce2c049…`, checked after read-out). The table is read only; the service offers no editing.
2. `dump_graph.js`: the workbench in force (1.9.12, `unified/ncdot_detour_workbench.html`, sha256 `5a197954…`), headless with the network blocked, builds its graph from the same input and writes every junction (node) with the RouteIDs that meet there, and every edge (`g1.json`: 1,087 nodes, 1,308 edges, 4 ramp crossings, no page errors).
3. `compare_junctions.py`: each table row group (one route, one measure) lists the routes that meet there. The script places the junction on the route by its measure (BeginMp1/EndMp1 of the stored pieces) and asks whether a graph node within 30 ft joins the two routes (`cmp1.json`).
4. `classify.py`, `reach.py`, `classify2.py`: sort every junction the graph does not join at that spot, and find the way between the two roads in the graph (`cls1.json`, `review1.json`, `cls2.json`). Summary: `summary_scenario1_3mi.json`.

Rerun: `node dump_graph.js <workbench page> <check4_inputs.json.gz> 1_15840 g1.json`, then `python3 compare_junctions.py <check4_inputs.json.gz> 1_15840 j49_s1.json.gz g1.json cmp1.json`, `python3 classify.py <inputs> 1_15840 cmp1.json g1.json cls1.json`, `python3 reach.py g1.json cls1.json review1.json`, `python3 classify2.py g1.json cls1.json review1.json cls2.json`.

## Results (run)

Of the 2,107 junction groups in the table for these routes, 867 junction points fall on stored pieces with the other road also in the input (the rest lie on parts of the routes outside the box). **597 are joined by a graph node at the same spot.** The other 249 distinct points sort as follows:

| Kind | Count | What it means for the graph |
|---|---|---|
| Two carriageways of the same road listed at one cross street (e.g. SR-1664 and its other inventory) | 119 | Not a junction between the two; nothing to join |
| Grade separated: a NCDOT bridge record within 250 ft, or the workbench's ramp-crossing rule | 60 | **The table lists crossings whatever their level** (I-40 over NC-54, Western Blvd, Trinity Rd, Wade Ave...). The graph is right not to join them |
| Joined in the graph under the other carriageway's RouteID (same class and number, other inventory digit), within 60 ft | 35 | Joined; the table and the roads layer name different carriageways (ways-of-working: inventory sides don't align across routes) |
| Ramp junction placed away from the ramp | 23 | Two ramps share their first stretch, which the roads layer records under one of them (e.g. RMP-1221 0-0.16 mi carries RMP-1222 too; RMP-790 0-0.113 carries RMP-791). The table puts both at the start; the graph joins them where they part. Checked for RMP-1221/1222 and RMP-790/791 (read) |
| Joined in the graph at the other carriageway's node; the graph's way between the two equals the gap (10-237 ft) | 8 | Joined |
| NCDOT junction with no direct join at that spot | 3 | All the RMP-790/791 shared stretch above, and NC-54 / N Harrison Ave, joined 46 ft away at the other carriageway's node (graph way 46 ft). Settled |
| Table measure places the junction off the other road | 1 | I-40 / Aviation Pkwy, at x 2,059,680, outside the box's west edge (2,060,350); the box cut, not the graph |

**No junction the graph is missing was found.** The other way round, the graph joins three pairs of different roads the table never lists: Blue Ridge Rd with the ramp RMP-1101 from Wade Ave (the ramp ends 3 ft from a break in Blue Ridge Rd's pieces), Azalea Dr with Mullens Dr (both begin within 4 ft) and Electra Dr with Su John Rd (2 ft, at a break in Electra Dr). These rest on NCDOT's own roads-layer geometry (read); the table's omission is inferred to be the table's gap. Open as Claude-review questions for an imagery look; none is on a scenario 1 course.

## What this decides (inferred from the results above)

- **NCDOT's junction table cannot be the source of the graph's junctions.** It lists every route crossing, at grade or not (60 grade-separated crossings in one 3-mile box), and it ties junctions to the carriageway or ramp that its own records name, which the roads layer often records differently. Joining on it would put turns at overpasses, the flaw the bridge rules fixed.
- **It is a good independent check.** Everything it lists inside the box is accounted for by the workbench's joins, its bridge and ramp-crossing rules, or a recorded naming difference. So the prebuilt graph should be built by the workbench's own join rules from the store (the same `graphFromFeatures` the pages run), and the table check should run in the refresh script, reporting any table junction not accounted for as a Claude-review question.
- Scope: one 3-mile box, Wake County, urban. Other scenarios (rural, county lines, interstate-to-interstate) are not yet checked; the refresh script should run this check for all ten scenarios at both search areas.

## Not done here

The prebuilt graph itself, the incident log on it, and the refresh script (`../README.md`, Next).
