# Review of `list-kit.zip` (Austin's side work), 28 Nov 2026

**Status, 28 Nov 2026, 20:10 UTC (records update).** Every open point below has since moved on:
- The JSON comparison is done: `ndjson.min.json` is a byte-exact JSON copy of `runs_with_walk.jsonl` (section 4, run).
- Austin said yes to filing it ("Yes, for now", 2:21 PM ET). All 13 kit files, with the one-line fix to `build-roadways.ts`, are the proposal `knowledge/proposed/list_kit_crosscheck_2026-11-28/` (ledger L24). Not in force.
- **The kit's tests were run later on 28 Nov, in another session** (`knowledge/proposed/modular_restructure_2026-11-28/checks/list_kit_npm_test.txt`, read): all three suites pass (pure functions, graph, shortest paths), and `routes-check` on `ndjson.min.json` reproduces all 184 walks, with the same 14 unwalked runs (`checks/list_kit_routes_check_out.json`, read). So section 3 is no longer read-only for the library and `routes-check`.
- The kit's graph library now runs inside the workbench's `npm test` as an independent cross-check of the workbench's network (`tests/listkit_crosscheck.js`, ledger L27). It passes 5 of 5: 863 edges equal the GeoJSON segments; the 739 nodes map onto the GeoJSON's, the only extras being 3 from the junction rule and 36 bridge splits; 4 connected pieces in each; shortest routes agree at 39,396 ft and 974 ft; and all 184 walks stay connected (`checks/test_run_2026-11-28/listkit_crosscheck.json`, read). The kit is used as a test, not inlined in any page.
- **Still not run:** `build-roadways.ts`, so the fix (section 3, item 1) is also untested. It needs the "individual roadways" GeoJSON folder, which is not in the Project or `~/Downloads`. Findings 2 to 5 of section 3 stand as read.

Until then: Status: **review only. Nothing has been placed in the project's tools, sources or `proposed/`.** The JSON comparison is still open because neither data file has been found yet.

Each claim is marked **run** (I ran a command and got this result), **read** (I read it in a file) or **inferred** (I reasoned it out and did not check it).

## 1. What the kit is

- The zip is 26,619 bytes and holds 16 entries: 13 files (1,077 lines of TypeScript in `src/` and `test/`, plus 2 scripts and 2 config files) and 3 folders. It was unpacked into an empty scratch folder. **Run.**
- **It contains no data**: no `.json`, `.jsonl` or `.geojson` file. The JSON copy of `runs_with_walk.jsonl` is not in it. **Run.**
- `src/` is a general-purpose library with no knowledge of roads. Its header says it was "first extracted from the Job-Skill Matrix app". It has five parts: search, virtualized lists, selection, many-to-many mapping, and a graph module (breadth-first search, forests, reachability, shared nodes, and Dijkstra shortest paths with `pathTo`). The library itself imports only React. **Read.**
- The parts that touch transport are the two scripts:
  - `scripts/routes-check.ts` reads "a JSON array of route records, each with an optional `walk` of {node, edge?, seg_ft?, cum_ft}". This is the script that uses the JSON copy of `runs_with_walk.jsonl`. It checks that each walk is a chain the graph code reproduces exactly. It then reports the network's connected pieces, its junction count (computed two independent ways), the nodes shared by I-40 EB and WB, the reach from the start of I-40 EB, and a search for "hillsborough". **Read.**
  - `scripts/build-roadways.ts` reads a folder of "individual roadways" GeoJSON files, one per run, each carrying `source_segments`. For each run it writes a trunk (the longest shortest path), branches, cycle edges and self-loops. It can also take an earlier export to compare against. **Read.**
- Safety scan: the only file access is reading the input path given on the command line and writing to the chosen output folder. There is no network access, no `child_process`, no environment variables, and no logins, device addresses or phone numbers. **Run** (searched with grep).

## 2. What in the project it relates to

- `claude/index.md` does not mention `runs_with_walk`, and neither does any other file under `knowledge/`. **Run.**
- On the Mac, a search of `~/Downloads` (folders 6 deep, including the contents of every zip) found no `runs_with_walk*` file, no JSON copy of it, and no "individual roadways" folder. **Run.**
- The data source the scripts expect does exist: `~/Downloads/wake_i40_mm289_translated.geojson` (saved 28 Nov 03:43, sha256 `bc739a34ca23a932…`). It is the **scenario 1 network** (I-40 EB MM 289, Wake), "translated from application_restructured.json (EPSG:2264 → WGS84)". It uses the same field names the scripts expect (`route_class_code_INFERRED`, `ref_INFERRED`, `street_INFERRED`, `node_a`/`node_b`). **Run.**
- Measured from that file: 855 drawn segments plus 8 skipped segments, which makes 863 segments with 863 distinct edge IDs. It also has 700 nodes, 691,189 ft in total, 52 ITS devices, and 192 distinct (class, ref, street) groups. **Run.** The segment and device counts match the project's record of the scenario 1 prototype network (863 segments, 52 devices). **Read.** These numbers are the reference that `runs_with_walk` should add up to.
- Project tools it sits beside: the detour workbench (1.9.2, `3afd100c…`) does the project's routing on this same network. `route_tracer/` is now only a record. **Read** (index). **Inferred:** the kit does not replace any of them, because it describes and checks the network rather than choosing detours. Its closest use would be an independent cross-check of run structure and junctions.

## 3. Code review (read, not run)

Running the kit's tests was blocked in this session, so these findings come from reading the code.

1. **`build-roadways.ts` does not enforce what its header promises.** The header says the script "throws … when a run is in more than one connected piece". It does not. Segments in a second piece are never reached from the trunk, so they are labelled `cycleEdges`. The placement check still passes, because every segment has a label. As a result, a run split into pieces reports false cycle edges without any error. The fix is one line: throw when `pieces > 1`. **Read; inferred effect.**
2. **The direction check tests the source's drawing order, not the direction of travel.** `compassCheck` compares an EB/WB label with a trunk that was oriented by the majority `node_a→node_b` order, and the header itself calls that order unreliable as a travel direction. A result of "agrees" therefore says nothing about which way traffic moves. **Read.**
3. **`routes-check.ts` assumes every walk is a whole chain.** It asserts `order.length === r.nodes`. Any record whose `walk` is only a trunk with branches will fail that assertion. The test is also tied to scenario 1, through the hard-coded `I-40 EB/WB` and `hillsborough`. **Read.**
4. **The prior-export comparison takes the first match only.** It matches on ref + street + segment count + feet, and if two records match on all four it silently uses the first. **Read.**
5. **The graph core looks sound.** Dijkstra is tested against Bellman-Ford on 400 random graphs, and it agrees with BFS at unit weights, including one-way edges and edge filters. A comment says distance ties "go to the source listed first". In fact a tie goes to whichever node was settled first, which is close to that but not exactly the same. **Read.**

## 4. The JSON copy of `runs_with_walk.jsonl`: exact match (run, 28 Nov 1:3x PM ET)

Files sent in chat: `runs_with_walk.jsonl` (60,321 bytes, sha256 `e42da86795cbadc8…`) and `ndjson.min.json` (60,322 bytes, sha256 `e8482a8735a4234d…`).

- **Byte-exact conversion.** The JSON file equals `[` + the 198 JSONL lines joined by `,` + `]`, byte for byte. The one-byte size difference is accounted for: the JSONL has 198 newlines, and the JSON replaces them with 197 commas plus the two brackets. **Run.**
- Both files hold 198 records in the same order. All 198 records are equal in value and also equal when re-serialized, which covers key order and how numbers are written. The JSONL lines were already minified. **Run.**
- 184 records have a `walk`. 14 have none, the same 14 in both files: 13 `branched` and 1 `loop`. All 184 walked records are `chain`. **Run.** This matches what `routes-check.ts` assumes (section 3, item 3).
- **Checked against the scenario 1 network** (`wake_i40_mm289_translated.geojson`, `bc739a34…`). All 629 walked edges exist and are distinct. Every step's two nodes are the edge's endpoints, every `seg_ft` equals the segment's length, every `cum_ft` adds up, and every run's class/ref/street equals its segments' labels. Each walk's last `cum_ft` equals the run's `ft`, and its edge count equals `segs`. The runs add up to 863 segments and 691,189 ft. Each of the network's 192 class/ref/street groups is matched exactly by the runs' segments and feet. 6 of those groups are split across more than one run. **Run.**
- Not checked: whether the 14 unwalked runs and the walks' direction of travel are right. The file gives no travel direction, so the direction can't be checked from this data. **Inferred.**

## 5. Recommendation so far

Place nothing yet. After the comparison, the most that looks worth proposing is the two scripts with fix 1, as a cross-check kit under `proposed/` with a ledger row. The library itself would ride along as their dependency. It would not be adopted as a project tool.
