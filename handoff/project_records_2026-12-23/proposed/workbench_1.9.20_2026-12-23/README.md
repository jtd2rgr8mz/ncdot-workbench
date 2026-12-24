# Workbench 1.9.20: ramp wording, failed look-ups, detours that share a road (23 Dec 2026, ledger L134)

Status: installed in the workbench. The incident log and the geometry map did not need a change.

## Where it came from

Austin attached a handoff from another chat with five findings about a GeoJSON file exported by the workbench, and asked for each to be tested against the three tools before anything was changed. Four needed a change in the workbench, which Austin approved on 23 Dec ("Think it though yourself, the answers and proceed"). The fifth, that the workbench cannot open a GeoJSON file it exported, stays as it is: GeoJSON is an export, and the workbench's own network file is the one it reads back.

## What changed

1. **Ramp wording.** Of 92 turn questions on the ten scenarios, 18 said "continue straight". For 16 of them the ramp leaves or joins at the right side of the road, and they now say "bear right", in the question, the directions, the KMZ and the exports. Two are truly straight and stay: Reames Rd to the I-77 ramp, across Sunset Rd, and Brier Creek Pkwy to Globe Rd. "Bear right" also makes the answer look at NCDOT's right-turn lane records. A ramp entered from a road still says "Merge onto" in the directions.
2. **Failed look-ups are asked for again** on the next search, when the browser says the connection is back, and by a new "Try again" button beside the message. Before, if only the truck ordinances or the bridge clearances failed, they stayed failed until the incident was opened again.
3. **Failures are apart from evidence.** Each question in the GeoJSON has `lookup_status`: `answered`; `not settled` (read, but it does not decide the question); `failed`; `in progress`; or `not available` (nothing to look up by). `lookup_error` gives the reason when it failed. `evidence` is empty unless something was read. The workbench's JSON has the same as `lookupStatus` and `lookupError`.
4. **`also_in_detours`** on each `detour_road` lists the numbers of the other detours that drive all or part of that road piece, for example "2, 3". The road is still drawn once in each detour, and `shares_road_with` still lists other route numbers on the same pavement.

## Checks (run 23 Dec unless marked)

- 17 of the 18 junctions looked at on Google aerial imagery: all but Brier Creek Pkwy to Globe Rd, which has no ramp and keeps its wording. At US-29 to the I-85 S ramp the picture shows only lanes side by side, so the side there rests on NCDOT's lines.
- 1.9.20 against 1.9.19 on the ten scenarios, with NCDOT's recorded answers: same courses, miles, turn counts, question ids, answers and evidence; the only differences are the wording above and the new fields.
- `tests/ramp_and_lookup.test.js` (new): the wording of all 92 movements, the same 16 as "bear left" with the map mirrored, the three ways of asking again for each kind of failure, no failure in any evidence, and `also_in_detours` against the drawn lines on 288 road pieces.
- Other workbench tests pass. Those that compare the page with 1.9.19 (module tests and screenshots) report only the version and the reworded lines in the side panel. Two tests were updated: `operator_flow.test.js` expects the new words, and `shared_sign_names.test.js` accepted only versions up to 1.9.19.
- NCDOT's servers were not reachable from where this was built, so a live failure and retry on them was not run.

## Undo

Copy `tool_versions/workbench/ncdot_detour_workbench_1.9.19.html` and `tool_versions/source_zip/ncdot-detour-workbench-and-incident-log_2026-12-22_geojson_styles.zip` back, then `patch -R -p1` with `proposed/_history/2026-12-23_ramp_and_lookup.diff` from `knowledge/`.
