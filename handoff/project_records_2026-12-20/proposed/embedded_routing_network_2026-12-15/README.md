# PROPOSED, NOT IN FORCE: an embedded routing network for the apps (15 Dec 2026)

Asked by Austin, 14 Dec 2026, 10:19 PM ET: "What these apps and the project really needs instead of baked live queries is an embedded routing network, the GIS server serves as a foundational data layer for custom navigation and traffic management solutions but what we need as we've seen is more than what currently exists."

This builds on two earlier pieces of work:
- `proposed/live_data_review_2026-12-14/` (ledger L70, L71): what each app embeds today, what it fetches live, and the corridor sizes measured live.
- `proposed/interstate_route_segments_2026-12-14/` (ledger L72 to L76): the 170-feature interstate backbone in NAD83 (4269) with M, its junctions, county handoffs and signed-milepost anchors. The rules for using it are in `claude/ncdot_route_data_ways_of_working.md`.

Every claim below is marked **run** (done and seen), **read** (read in a file or record) or **inferred** (reasoned, not checked). A guess is labelled APPROXIMATE.

## What the apps do now (read, source tree `proposed/modular_restructure_2026-11-28/`)

- **Workbench:** for each incident, it asks NCDOT for every road in a 3-mile box, then a 6-mile box if no diversion is found (`fetchNetwork`, `07_graph_source_2.js`). It builds a graph from those roads (`graphFromFeatures`). Its rules are bridge splits, ramp crossings kept apart, county-line joins, one-way pieces and the 150° turn rule. It then searches that graph. With no network it falls back to scenario 1 of 2 Nov, or to the ten saved views of 19 Nov.
- **Incident log:** places a point by sending live queries for the route, ramps named for the exit, cross roads, the HighwayExit table and cameras (`12_ncdot_lookups.js`). There is no graph and nothing offline beyond the exit list.

So the routing network is rebuilt from scratch on every load, it covers only one box, and it exists only while NCDOT answers.

## What NCDOT's GIS server gives, and what it lacks for routing

Given (run 14 to 15 Dec, built-in browser):
- Road centrelines of every state-maintained road, with RouteID, class, one-way flag, LRS measures, up to six concurrent routes per piece, and county.
- `BeginFeatureID` and `EndFeatureID` on each piece. In the scenario 1 box: 1,352 pieces, 1,174 distinct end points, 473 distinct feature ids. They look like the id of the road that bounds the piece at each end (inferred from three samples, still to be checked).
- Structures (bridges), ITS devices, signed mile markers, the 2022 exit table, and RoadNC attribute layers: lanes, speed limit, access control, travel direction, truck network, toll, HOV and others (`NCDOT_RoadNC/RoadNC_RoadData`, 44 layers).
- Routing tools: `NCDOTReturnRouteTool` returns a route between measures, and `IdentifyRouteMilepost` returns a milepost for a point.

Lacking for a routing network (read: the workbench's own rules exist because of these gaps):
1. **No node table.** Connectivity has to be inferred from shared coordinates. Where two roads cross on a bridge, they share coordinates but do not connect, and NCDOT does not mark this. The workbench splits them using structure records and ramp names (bridge rule, 1.7 to 1.9.2).
2. **No turn permissions** at interchanges or junctions.
3. **Exits are not tied to the network.** The exit table is from 2022 and misses six interstates (run, L70). Ramp names carry the exit number only some of the time.
4. **Mileposts on the signs are not the LRS measure.** The signed-milepost anchors of L75 bridge the two.
5. **The attribute layers are separate** and keyed by RouteID and measure. Nothing joins them to the pieces a router uses.

## Proposal: one prebuilt, embedded routing network

A directed graph covering the interstate corridors (the extent is Austin's choice on the open card; 6 miles is recommended). It is built once from NCDOT's data with the workbench's own rules, and stored in the apps.

- **Nodes:** real junctions only. A bridge crossing is never a node. Each node keeps its coordinates and, where known, the exit it belongs to.
- **Edges:** one per direction of travel allowed (one-way pieces get one, two-way pieces get two). Each carries RouteID and measures, route name and street name, class, length, geometry (delta-encoded, as `NET_DATA` is now) and every concurrent route. Speed limit, through lanes and access control are joined from RoadNC by RouteID and measure.
- **Turns:** the 150° rule and the ramp rules applied once, at build time, and stored as allowed movements at each node, so every app follows the same turns.
- **Anchors:** signed mileposts from L75 on every interstate carriageway; exits tied to the ramp edges (exit list, then ramp names, then the 2022 table, each source recorded); ITS devices (message signs, cameras) and structures snapped to their edge with the offset.
- **Provenance:** the date of each source pull and its checksum, shown in the apps ("network of <date>").

How the apps use it (inferred design, to be built and tested):
- **Workbench:** the course search runs on the embedded graph directly, anywhere in its extent, with no box and no retry. "Load live" becomes "check this area against NCDOT now". It re-reads the box live, compares it with the embedded network, and lists any differences (live wins, as the project rules say).
- **Incident log:** route, exit or cross street to point becomes a lookup on the graph, offline. The snapshot map draws from it. Live lookups stay as the check.
- **Refresh:** NCDOT publishes the roads layer quarterly (`…Qtr`). A rebuild script pulls the data again through the built-in browser, rebuilds the graph, and reports what changed against the previous build.

## Size (measured counts run 14 Dec; bytes APPROXIMATE)

| Extent | Road pieces | Devices | Structures | Raw JSON (about 250 B a piece) | gzip (about 30 B a piece) |
|---|---|---|---|---|---|
| 3 mi around every interstate | 155,317 | 5,484 | 4,929 | about 39 MB | about 4.7 MB |
| 6 mi around every interstate | 230,938 | 6,192 | 6,704 | about 58 MB | about 7 MB |

The byte figures come from the stored 18 Nov networks (254 and 29 B a piece for s01, run). A built graph with joined attributes will differ, and will be measured exactly once built. Two packaging choices: embed it in each page as gzip in base64 (adds about 9 MB a page, APPROXIMATE; Chrome's `DecompressionStream`), or ship one shared data file that each app loads once and keeps in browser storage. Recommended: embedded, so a page copied anywhere still works on its own, as the pages do today.

## How it will be checked before anything is installed

1. **Same results as today:** rebuilt from the stored ten 18 Nov networks, the graph must give the same bridge splits, quick routes and courses as workbench 1.9.3 (`compare_192.js`, the existing ten-network test). Scenario 1 must still give 8.70 mi then 9.22 mi, and quick routes of 7.46, 8.70 and 10.41 mi.
2. **Same results as a live load:** at a sample of places on every interstate, a course from the embedded graph must equal one from a live 3-mile or 6-mile load done at the same time.
3. **Measures:** routes along a single RouteID are checked against NCDOT's Return Route tool, and points against Identify Route Milepost.
4. **Exits and mileposts:** each exit node is checked against the exit list and the L75 anchors. Disagreements are listed, never hidden.
5. **Both pages:** `npm test` in full, and a before-and-after comparison with the previous version.

## Steps (each its own ledger row; nothing installed without Austin's yes)

1. **Pilot:** the scenario 1 corridor (I-40 and I-440 in Wake). Pull, build, run checks 1 and 2, measure bytes. Small and fully undoable.
2. **Full pull:** the extent settled and measured below (roads to 8.5 mi of every interstate plus the ICM routes, every device and bridge), moved out of the browser as checksummed gzip chunks, never copied by hand.
3. **Graph build and checks:** checks 1 to 4.
4. **Workbench on the graph**, then **incident log on the graph**, each as its own version through the source tree.
5. **Refresh script and a "network of <date>" notice** in both apps.

## Open

- Packaging: embedded (recommended) or a shared data file.
- What `BeginFeatureID` and `EndFeatureID` mean exactly, and whether they settle at-grade junctions on their own.
- Shields Rd (Kernersville) and Frontage St (I-40 exit 195), named in four ICM detours, are in no NCDOT layer under those names (check 3).
- Spelling errors in the ICM rows (check 3): who corrects the ICM backend.

## Settled from the project's own rules (read, 15 Dec 2026)

Austin pointed out (14 Dec, 10:30 PM ET) that the extent and the search window were already settled by the project's method and the SOP, so no decision was needed:
- **Search window.** `skill/ncdot-traffic-incident-mapper/references/diversion-method.md`, decided 19 Nov: load 3 mi around the incident, widen to 6 mi only when nothing is found; inside an ICM corridor reach that corridor's ICM routes; the search runs to the ends of the carriageway within that area. Courses are ranked by added distance, not total length. The stored network applies the same 3-then-6 area, so results stay as they are today (step 2 showed the 3- and 6-mile cuts give identical results).
- **Roads.** 6 mi around every interstate (the widest search area), plus the ICM corridor routes that run beyond it (extrapolated from the same rule). The full pull later widened this to 8.5 mi so that every corner of a 6-mile search box is covered (see "Full pull").
- **Message signs.** 10 mi: the incident plan takes signs up to 20 mi before the incident on the affected route (inside any interstate corridor) and 10 mi out on roads feeding it; SOP 6.3 grades sign messages by a 10-mile radius (extrapolated). Measured afterwards, taking every device costs little more, so the store holds all of them (see "Extent, measured").

## Pilot, step 1: a stored network gives exactly what a live load gives (run, 15 Dec 2026, 03:21 UTC)

The question tested: if the apps carry a stored copy of NCDOT's roads and cut out the box they need, do they get exactly the same input as a live load?

**Method.** In the built-in browser (`pilot/pull_browser.js`), one pull fetched a 9-mile box around scenario 1. That box covers both of the workbench's areas with margin. It holds every road class, with the same fields and generalisation the workbench asks for, plus BeginFeatureID, EndFeatureID and county. The workbench's own 3-mile and 6-mile live queries were sent in the same pull. The result came out of the browser as gzip in three base64 chunks, and its SHA-256 matched on both sides: `pilot/pilot_2026-12-15.json.gz`, `36f8d864…`, 772,993 bytes. `pilot/clip_check.py` then cut both boxes out of the stored pull, using the same intersection test NCDOT applies to an envelope, and compared the result with the live answers feature by feature.

**Result** (`pilot/clip_check_output.txt`). For both boxes, the road pieces (1,309 and 5,499), devices (131 and 237) and bridge records (40 and 159) are identical to the live answers: the same features, the same geometry to the foot, in the same order. The workbench builds its graph from these lists, so with a stored network it builds the same graph and gives the same results as with a live load of the same day (inferred from the identical input; the workbench run on it comes in step 2).

**Size, measured.** The stored pull holds 12,573 road pieces, all classes present (1, 2, 3, 4, 6, 80, 82): 755 bytes a piece as JSON and 42 bytes gzipped. At that rate the 6-mile interstate corridors (230,938 pieces) come to about 9.7 MB gzipped, about 13 MB as base64 in a page (APPROXIMATE, scaled from this box). A compact encoding like the one `NET_DATA` already uses (a dictionary of names and delta-encoded coordinates) should cut this well below that. It will be measured, not assumed.

**Found on the way.** NCDOT's device layer repeats some devices: 131 device records in the 3-mile box are 112 distinct ones (run). The workbench already loads them as they come, and the stored copy keeps them the same way.

## Pilot, step 2: the workbench builds the same graph and routes from the stored copy (run, 15 Dec 2026)

**Method.** `pilot/step2.js` loads the workbench in force (1.9.4, `unified/ncdot_detour_workbench.html`) headless with the network blocked, and feeds its own `graphFromFeatures` and course search five inputs: the live 3-mile and 6-mile answers, the same two boxes cut from the stored pull, and the whole 9-mile store with no box. Scenario 1 (I-40 EB). Output `pilot/step2_out.json`, log `pilot/step2_console.txt`; a second run gave identical output.

**Result 1: stored equals live** (run). For the 3-mile box and the 6-mile box, the graph from the stored copy equals the graph from the live answer: 1,088 and 4,643 junctions, 1,309 and 5,499 edges, 36 and 151 bridge splits, the same courses and the same quick routes. Step 1 showed the input is identical; step 2 shows the workbench's output is too.

**Result 2: the data embedded today is stale** (run). The 3-mile live run today gives 2 courses, 8.30 then 8.82 mi, both via exit 287 and N Harrison Ave, and quick routes of 7.07 / 8.30 / 11.86 mi. The 2 Nov data the workbench starts with gives 8.70 / 9.22 and 7.46 / 8.70 / 10.41 for the same scenario. The roads moved under it; a stored network needs a refresh date and a refresh step.

**Result 3: a graph with no box changes what is found** (run). On the whole 9-mile store the workbench finds 7 courses, the first 26.7 mi, leaving at S Miami Blvd exit 281 and returning by I-440. This is not a better detour: a course's length runs from where the closed carriageway is entered to where it is rejoined, and with no box that window grows to 11.79 mi upstream and 14.56 mi downstream (3.76 and 3.31 in the 3-mile box). Today the box sets the search window without saying so. A prebuilt graph has no box, so the window has to be stated.

**What follows.** The window is already settled (see "Settled from the project's own rules" above): the stored network uses the same 3-mile area, widened to 6 mi when nothing is found, so it reproduces today's results exactly. The no-box run is kept only as the evidence that the area must be stated. Its 26.7 mi is total length from the window start, not added distance, which is what courses are ranked by.

## Pilot, step 3: a compact, lossless storage format (run, 15 Dec 2026)

**Method.** `pilot/compact.py` stores the 9-mile pull as columns: each attribute is one list, every text value is kept once in a shared dictionary, and each road piece's geometry is its first point followed by the foot-by-foot steps to the next points (NCDOT returns whole feet in 2264, so nothing is rounded). Devices and bridges keep their coordinates exactly as NCDOT sent them. The script decodes the result again and compares it with the original pull.

**Result** (`pilot/compact_output.txt`, `pilot/store_compact.json.gz`, run):
- The decoded copy is identical to the original pull, so the workbench gets the same input and, by step 2, the same graph and detours (inferred from the identical input).
- 12,573 road pieces: plain JSON 755 bytes a piece, 42.2 gzipped; compact 178 bytes a piece, 29.5 gzipped. The gzipped file is 370,460 bytes, 493,948 as base64 in a page.
- At that rate the 6-mile interstate corridors (230,938 pieces) come to about 6.8 MB gzipped, about 9 MB inside a page; the 3-mile corridors (155,317) to about 4.6 MB and 6 MB (APPROXIMATE, scaled from this one box; Wake is denser than most of the state, so this is likely high).

## Extent, measured (run, 15 Dec 2026)

`checks/extent_measure_2026-12-15.txt` holds the counts. Two findings turn the extrapolated extent above into a simpler one:
- **Signs: take all of them.** Within 10 mi of an interstate there are 6,787 devices (384 message signs); statewide there are 7,666 (421 message signs). Taking every device costs about 900 records more and removes any distance rule from the sign layer.
- **ICM routes: take them whole.** The ICM detours name 42 US and NC routes (besides interstates). Their pieces statewide number 40,875; 21,410 are already inside the 6-mile corridors, so taking them whole adds 19,465 pieces (about 8%). That needs no guessed distance; a 25-mile limit around the ICM interstates would add 11,574 instead, but would rest on a guess.
- **Roads in total:** about 250,400 pieces (230,938 plus 19,465), about 7.4 MB gzipped in the compact format (APPROXIMATE, scaled from the pilot).
- **Check to come:** every ICM detour (256 rows of turn-by-turn text) must be traceable on the stored graph; a detour that uses an unnumbered street outside the corridors will show up there and its street will be added.

## Full pull (run, 15 Dec 2026, 03:37 and 03:42 UTC)

**What was pulled** (`full_pull/`): every road piece within 8.5 mi of an interstate, the 42 US and NC routes named in ICM detours in full, every ITS device and every structure record. That comes to 290,632 road pieces, 7,666 devices and 14,372 bridges. All 9,224 interstate pieces in the state are included. The fields and generalisation are the workbench's own, plus OBJECTID, BeginFeatureID, EndFeatureID and county.
- **Why 8.5 mi, not 6.** The first pull went to 6 mi. Check 1a then found 10 pieces in scenario 1's 6-mile box that were missing. A 6-mile *box* reaches 6 × √2 ≈ 8.49 mi from its centre at the corners. The 37,665 pieces between 6 and 8.5 mi were pulled as an increment, five minutes after the base. The base was recomputed at that time and had not changed (252,967 pieces).
- **Moved out of the browser.** The data came out in 32 chunks. Each of the 11 gzip parts matched its SHA-256 (`full_pull/parts/SHA256SUMS`, `reassemble.py`). Nothing was copied by hand.
- **Stored as** `full_pull/network_store_2026-12-15.json.gz`. After the ICM freeway increment below, it holds 295,062 road pieces: 10,367,831 bytes gzipped, 13.8 MB as base64 (sha256 `bde05b41…`). The first build, 290,632 pieces at 10,218,702 bytes, was replaced. It uses the compact format from step 3. Decoding it gives exactly the pulled features (run). The size is 35.2 bytes a road piece, more than the pilot's 29.5, because route and feature IDs are still stored as text. Coding them as numbers is a later saving.

**Checks run.**
- *1a, against the pilot's live boxes* (`check_vs_pilot_output.txt`). Scenario 1's 3-mile and 6-mile boxes: roads, devices and bridges are all identical.
- *1b, against fresh live boxes for all ten scenarios* (`live_boxes_browser.js`, `check_vs_live_output.txt`, taken 03:45 UTC). Road pieces and bridges are identical in all 20 boxes except 2 road pieces in scenario 5. Both lie within 61 ft of a box edge. One touches the edge at a vertex. The other crosses it only in NCDOT's full-detail line, not in the generalised line the workbench receives. Neither the live load nor the store can be "more right" there. These are boundary cases of the box itself (inferred).
- *1c, devices* (`check_devices_geographic.py`, output beside it). NCDOT stores devices in 4326. It tests a box drawn in 2264 against the box's geographic bounds, which are slightly larger than the square. Some live answers therefore include devices up to about 850 ft outside the square. Cutting the store's devices by the same geographic bounds reproduces all 20 live device answers exactly (run). The app has to do the same: project the box corners to latitude and longitude before cutting devices. This follows the project rule that 4326 and 2264 must not be mixed.

**Check 3, ICM detours** (`check_icm_detours.py`, output beside it, run). For each of the 256 ICM alternate routes, the check locates the detour's first exit and then looks for every road its turn-by-turn text names near that exit: numbered routes within 60 mi, streets within 20 mi.
- *A gap found and fixed.* The first run found Westinghouse Rd missing near US-52 exit 118. The ICM corridors include the US-52 and US-421 freeways in Forsyth, Yadkin and Stokes, which are not interstates. Roads within 8.5 mi of those freeways were added: 4,430 pieces, taken 04:47 UTC, sha256 `4439e8d3…`. The base was recomputed at that time and had not changed (290,632). After this, 234 of the 256 rows find every road they name.
- *Streets NCDOT's road layer does not hold.* Six rows use Masten Dr, N Research Pkwy and Sheraton St in Winston-Salem, plus Shields Rd and Frontage St (rows I40E201-203, I40W195-193, US421N222-224, US421S224-222, US52S108B-107B, US52S110B-108B; US52N112-113 also uses Sheraton St). The first three are not in `NCDOT_StateMaintainedRoadsQtr` anywhere. NCDOT does hold them as **non-system roads**: `NCDOT_RoadNC/RoadNC_CenterlinesColor/4` has 300,835 pieces, with names in `RoadNC_RoadNameLabels/2` by RouteID and measure (run, e.g. `50095554034 Masten Dr`). Shields Rd and Frontage St were not found under Forsyth there yet. This is the gap Austin described: the layer the apps use is not the whole network. The ICM detours are NCDOT's own approved routes, so the network has to carry non-system roads at least where those detours run. Per the class band (SOP §7.3.1), the computed search must still not choose them on its own (inferred from the same rules, not asked).
- *Exits not located (16 rows).* These are I-26 exit 1B (the known numbering jump), the US-421 and US-52 exits, and I-40 206, I-74 65 and I-95 52. The 2022 HighwayExitsER list lacks them or numbers them differently. That is a limit of the check, not a gap in the store.
- *Spelling in the ICM text (7 rows).* Thomsaville, Clemmonnsville and Sheilds; "right on Use Cox Rd"; Hanes **Mill** Blvd where the store has only Hanes **Mall** Blvd near I-40 exit 189. These are worth correcting in the ICM rows; the check matched them by close spelling and lists each one.

**Non-system streets added (run, 04:55 UTC).** The design keeps them in their own list (`nonsystem` in the store, `parts/nonsystem_icm_streets.json.gz`), apart from the state roads. The workbench's state-road input therefore stays exactly as checked above, and the search cannot pick these streets unprompted. The list holds the 8 NCDOT non-system routes (with M) that carry Masten Dr, N Research Pkwy (both carriageways), Sheraton St and Whicker Rd in Forsyth, plus their 21 name records. With them, **236 of 256 ICM rows find every road they name**. The store is now 10,370,342 bytes gzipped (sha256 `9b94470f…`).
- *Still not found in any NCDOT layer:* Shields Rd (rows I40E201-203, US421N222-224, US421S224-222, near NC 66 in Kernersville) and Frontage St (row I40W195-193, I-40 exit 195). Neither the state road layer (statewide) nor the non-system name layer (Forsyth, Guilford, Davidson) has them under those names. Either the ICM text uses a local name NCDOT records differently, or NCDOT does not hold the street. This needs a person who knows the area or another source; it is listed under Open.
- *Why only these streets and not all non-system roads.* All non-system roads within the corridors would add 191,066 routes (counted, run), about 7 MB more gzipped (APPROXIMATE, at the state-road rate), for roads the search may not choose. Adding only what NCDOT's own approved detours use keeps the page size near 14 MB. Taking all of them stays a measured option.

**Check 4, the workbench on the store for all ten scenarios (run, 05:00 UTC).** `live_fetchnetwork_browser.js` sent the workbench 1.9.4 `fetchNetwork` queries exactly, for each scenario and both search areas (20 runs). That is the carriageway ("main") query with its own generalisation (5 ft), the incident point, the box, the road classes in order, the devices filtered to cameras and signs, and the bridges. To answer the carriageway query offline, the store now also holds every interstate piece at that generalisation: 9,224 pieces, the `main5` list. The store is now 10,715,317 bytes gzipped (sha256 `7b54c2df…`).
- *Inputs* (`check4_build_inputs.py`, output beside it). The incident point is identical in all 20 runs, and so are the carriageway pieces and the bridges. Road pieces are identical in 19 runs; scenario 5's 3-mile box has 1,495 against 1,496, the box-edge piece already noted. Devices match in 17 runs, except that the store lists them in a different order. In the other 3, NCDOT changed devices between the pull (03:37) and this run (05:00): a portable message sign near Henderson (PCMS14-IM30) moved 3.6 ft, and a "Metrolina Test Sign" was removed (run). **Portable signs move, so devices stay live-checked;** the stored copy is the fallback.
- *Results* (`check4_graphs.js`, `check4_graphs_output.txt`). The workbench, headless with the network blocked, gives identical courses, quick routes, carriageway window and labels on the live input and the store input in **all 20 runs**. The device order does not change any result. The only difference is scenario 5's 3-mile run: 1,273 junctions and 1,495 edges against 1,274 and 1,496. That run finds no course either way, and its quick route is 7.9 mi either way.

**For the sign plan (run, 05:06 UTC).** The workbench's 20-mile / 10-mile sign plan asks two more questions: every interstate within 21 mi (at 60 ft generalisation), then every primary-class road in a box padded 10.3 mi around the 20-mile carriageway. To answer them anywhere, the store now also holds every primary-class piece in the state (29,249 not already in it) and every interstate at 60 ft (the `ist60` list, 9,224 pieces). Both were pulled at 05:06 UTC; `parts/segs_inc_primary_statewide.json.gz` and `parts/ist60_interstates.json.gz`, raw pull sha256 `94ae3e0d…`. The store is now 324,311 road pieces, 11,916,763 bytes gzipped (sha256 `9e9340f9…`, `build_store_output.txt`). The sign-area answers from the store equal live NCDOT's for all ten scenarios (roads 20/20 in the same order; signs 8/10, the other two being the device changes above; `../workbench_1.9.5_2026-12-15/checks/sign_area_2026-12-15/`).

**Still to check:** Return Route and Identify Milepost against the store.

## Next

1. ~~Workbench 1.9.5 on the store.~~ Built and checked 15 Dec as a proposal: `../workbench_1.9.5_2026-12-15/README_1.9.5.md` (ledger L79). The page carries the store cut to the workbench's fields (9.0 MB gzipped, 12.8 MB page) and loads any of the ten scenarios from it with the sign plan; a live load is checked against it. Installed 15 Dec as ledger L80 (Austin, "Continue"); the stored network is still in the workbench in force (1.9.14 on 20 Dec).
2. Prebuilt graph (junctions, directed edges, turns, anchors) from the store, then the incident log on it; a refresh script that reruns the pull and checks 1 to 4. **Junction pilot done 20 Dec** (`junction_pilot_2026-12-20/README.md`, ledger L118): NCDOT's route-junction table (GeometricsReportQtr layer 49) lists crossings at any level, so it cannot be the source of the junctions; against workbench 1.9.12's joins in scenario 1's 3-mile box it found no missing junction. The graph is to be built by the workbench's own join rules, and the table check goes into the refresh script for all ten scenarios. **Prebuilt graph built 20 Dec** (`prebuilt_graph_2026-12-20/README.md`, ledger L120): workbench 1.9.13 (`joinNetwork`, same results as 1.9.12) joins the whole stored network once: 322,124 pieces, 275,119 junctions, devices anchored; it agrees with the per-box graphs at 45,051 of 45,058 junctions in the 20 runs, the 7 others being box-edge and snap-order cases where the prebuilt one is the better (inferred). `prebuilt_graph_2026-12-20/refresh.sh` rebuilds store, page and graph from the parts and checks them (reproduced every record, run). **Workbench loads it 20 Dec** (ledger L121, Austin: "Make the changes in the 1.9.12 apps now"): workbench 1.9.14 takes the junctions of every stored scenario from the prebuilt graph; routes equal 1.9.13's on all 20 runs (run). **Any place, 20 Dec** (ledger L122, `../operator_app_2026-12-20/README.md`): workbench 1.9.15 loads an incident at any interstate route, direction and mile marker, or a map click, from the stored network, not only the ten scenarios. Still to do: the incident log, which has no stored network yet, locating on the graph offline (Austin, 20 Dec: the incident log stays a separate app).
