# The skill's live-run faults, checked in every other app (19 Dec 2026, ledger L113)

Austin, 19 Dec 2026, 5:50 PM ET (via the coordinator): "Before we pose our roll, are any of these fixes applicable to the other project app(s)". The ten live runs of the code-first skills (L112, `proposed/skill_code_first_2026-12-19/README.md`) found the faults below. Each was checked in the workbench, the TMC incident log, the geometry map and the ICM engine. **Run** means a test or a live query ran, **read** means the code or the data was read, and **inferred** means a conclusion from those, not checked on its own.

## Live NCDOT reads behind this (19 Dec, gis11 roads layer, through Claude in Chrome; run)

- **I-74 in Forsyth (county 034).** It has 66 pieces of its own, `10000074034` and `10600074034`. It also has 13 more miles coded as NC 74: `30000074034` (LRS 0 to 12.959) and `30600074034` (0 to 12.976). No piece in the county carries I-74 in any Route2 to Route6 slot.
- **No exits under NC 74.** NCDOT's exit table (HighwayExitsER) has no rows under NC 74 anywhere. I-74's Forsyth exits 55 to 63 are filed under the I-coded RouteIDs.
- **I-440 on I-87's RouteID.** The pieces of I-87's `10000087092` near LRS 0 to 2.7 carry I-440 in Route2, with Route2Inventory 6. Nine of the ten pieces read do; the tenth carries only US 64 and US 264.
- **Route5 and Route6.** 32 pieces statewide hold a Route5. Every one of them is class 80, a ramp. No piece holds a US, NC or interstate route in Route5 or Route6.

## Per fault

| Fault (skill live run) | Workbench | Incident log | Geometry map | ICM engine |
|---|---|---|---|---|
| Shared pavement: the side comes from the RouteN inventory digit (runs 6, 7) | Already done since 1.9.4: Route2 to Route6 (read) | Already done since L77 for Route2 to Route4. Now Route5 and Route6 are read too. That changes no result, because they hold only ramps (run live; test D) | Already matches Route2 to Route6 (read) | Not applicable: it has no geometry and no RouteIDs (read) |
| Interstate coded under an NC or US number, I-74 as NC 74 (runs 5, 6, 9) | **Not applied.** A same-number fallback would follow real routes of their own: the stored network holds one-way NC 540 pieces beside I-540 (scenario 9) and NC 73 pieces (run). None of the ten scenarios is in Forsyth (read) | **Fixed.** The NC or US pieces of the same number are used only when the interstate's own pieces give no point, and the snapshot says so (test A, run). When the interstate's own pieces answer, the NC query is not even asked (test B, run) | **Fixed.** When the point is not placed on the interstate asked, the page asks NC Route and then US Route with the same number, and a step says why (checks 1 to 5, run) | Not applicable (read) |
| Route continuing under another RouteID, I-440 on I-87 (run 7) | The carriageway follows Route2 to Route6 slots (1.9.4; read) | Covered: the I-87 pieces carry I-440 in Route2 (run live), and the log reads that slot (read) | Return Route matches the slots (read) | Not applicable |
| Walking signed miles past a RouteID's end (run 7) | Not applicable: no app other than the skill locates by signed mile (read) | Not applicable | Not applicable | Not applicable |
| Point placed by a straight line between two devices (run 6) | Not applicable: points come from segment geometry at the LRS (read) | Not applicable: points are projected on the road's own pieces (read) | Not applicable: points are projected on Return Route (read) | Not applicable |
| Direction shown on shared pavement (run 8) | Not applicable: the carriageway comes from the scenario's RouteID (read) | **Fixed** for entries with no direction: the side comes from the slot's inventory digit. The old page said "NB carriageway, measured along I-73" for an I-74 entry (test C, run on both pages) | **Fixed:** step 6c says whose Direction the answer gives and which side the asked route is on (check 7, run) | Not applicable |
| A sign named for the other route of a shared stretch flagged as an error (run 4) | **Fixed in 1.9.10.** A sign named for an interstate the nearest carriageway piece carries is no longer set aside (test, run). On the ten scenarios the sign lists and the set-aside lists are unchanged (run, before against after) | Not applicable: the log lists the nearest signs by distance and chooses none (read) | Not applicable | Not applicable: its signs are matrix rows (read) |
| Sign records named for a route miles away, such as the NCDIV04 I-95 signs in Raleigh (run 3) | Already set aside (read). The run shows both NCDIV04 I-95 signs set aside in scenario 1 | **Not applied.** The log lists the three nearest signs by name, so a misplaced record still shows its own name. A check like the skill's 5 mi test would need a roads query per sign (inferred) | Not applicable | Not applicable |
| Sign at the incident's own mile marker can be past it (run 8) | Not applicable: signs are chosen by their measured position upstream along the carriageway, not by the mile in their name (read) | Not applicable: no sign is chosen (read) | Not applicable | Not applicable: signs are matrix rows (read) |
| MILE or MILES wording, and miles shown only on upstream signs (runs 3, 5) | Not applicable: no app writes sign messages (read) | Not applicable | Not applicable | Not applicable |
| A ramp listed in both directions (run 3) | Inferred not applicable: the graph takes each ramp's one-way direction from NCDOT's TravelDirection and the drawn direction; it does not trace chains by geometry (read) | Not applicable | Not applicable | Not applicable |
| Map labels overlapping markers (runs 3, 5) | Not checked beyond the look tests, which are identical (run) | Not checked beyond the look tests, which are identical (run) | Not checked | Not applicable |
| LRS printed with too many decimals (run 3) | Not applicable: 3 decimals (read) | Not applicable: 2 decimals for the measure and 3 for a placed milepost (read) | Not applicable: 3 decimals (read) | Not applicable |

## Builds

| App | Before | After |
|---|---|---|
| Workbench | 1.9.9 `e4f324b19c8bb8fd…` | 1.9.10 `008c7fc4686d3de1…` |
| Incident log | `d8984f774066c379…` | `cbaa888e702d8a58…` |
| Geometry map | `f6011b417752b921…` | `293cd3d36abc3f07…` |
| Source zip | `9efab989ec341c1f…` | `58b790a3495da2c4…` |

The earlier copies are in `tool_versions/`.

## Tests

- **Full suite (run).** `npm test` passes in `proposed/modular_restructure_2026-11-28/` and in the refreshed zip tree. A clean unzip of the new zip builds both pages IDENTICAL.
- **New offline tests (run).** Each test was also run on the previous page:

| Test | New page | Previous page |
|---|---|---|
| `tests/number_coded_interstate.test.js` (incident log) | 8 of 8 | 6 fail |
| `tests/shared_sign_names.test.js` (workbench) | 5 of 5 | 2 fail |
| `tests/geometry_map_number_coded.test.js` (geometry map) | 9 of 9 | 3 fail |

- **Geometry map regression (run).** `proposed/return_route_events_2026-12-15/tests/geometry_map_place.test.js` still passes all its checks.

## Left open

- **The skill's copy of the map.** The skill's bundled `assets/ncdot_geometry_map_offline.html` (build 19k) is still the L97 page. The skill's own `fetch.py place` already has the NC/US fallback.
- **Not run live.** The app fixes were not run live against NCDOT, because the container cannot reach gis11. The live data they rely on was read through the browser.

## Undo

- **Pages.** Copy back the `tool_versions/` copies named in `claude/index.md` and set each `build.json`'s `expect_sha256` back.
- **Source and records.** `patch -R -p1` with `proposed/_history/2026-12-19_apps_live_run_faults.diff`, run from `knowledge/`.
