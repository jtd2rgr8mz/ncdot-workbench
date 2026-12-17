# Scenario positions from NCDOT's mile-marker signs (15 Dec 2026, ledger L83): workbench 1.9.6

**Status: installed 15 Dec 2026** as the working copy `unified/ncdot_detour_workbench.html`, 1.9.6, sha256 `2d84a6c6183d31e2…`, 12,807,849 bytes. 1.9.5 (`808ba202…`) is kept as `tool_versions/workbench/ncdot_detour_workbench_1.9.5.html`.

## Why
Austin asked (15 Dec) whether the November documents were still current, then what else was stated from stale information. Scenario #5 (I-26 EB, Henderson, MM 44) had been placed at LRS 4.009 and labelled APPROXIMATE, because it was counted 4 signed miles from the Exit 40 camera. NCDOT's mile-marker signs put MM 44 at LRS 3.526: the old position was about signed mile 44.5. Henderson's EB route starts at signed mile 40.48, so a count from the county line runs half a mile long. The other scenarios had been placed on devices named for a mile marker, which are only good to about ±0.5 mi (skill `locating.md` §5). The signs are the mile markers themselves, so the scenarios that give a mile marker now use them (standing rule 9 in `claude/ncdot_route_data_ways_of_working.md`).

## Positions (run)
| # | RouteID | MM | Before (device) | Now | From |
|---|---|---|---|---|---|
| 1 | 10000040092 | 289 | 5.95 | 6.292 | MM 289 sign (a second MM 289 sign at 6.423 is the stacked one; interpolating 288.5 and 289.5 gives 6.358, so this position is good to about 0.07 mi) |
| 2 | 10000095064 | 142 | 16.894 | 17.334 | MM 142 sign |
| 3 | 10400085076 | 111 | 1.002 | 1.100 | MM 111 sign |
| 4 | | (a place) | 3.882 | 3.882 | device anchor: the card names a place |
| 5 | 10000026045 | 44 | 4.009 (APPROXIMATE) | 3.526 | MM 44 sign; no longer approximate |
| 6 | 10400077060 | 18 | 12.239 | 11.932 | MM 18 sign (the 17.8 sign at 11.724 is off-pattern and not used) |
| 7 | 10400095078 | 10 | 28.269 | 28.631 | MM 10 sign |
| 8 | 10600040092 | 303 | 6.772 | 7.244 | interpolated between the MM 302 (8.248) and 304 (6.240) signs; there is no MM 303 sign |
| 9 | | (a place) | 23.675 | 23.675 | device anchor: the card names a place |
| 10 | 10000073041 | 96 | 7.509 | 7.509 | device anchor kept. The only signs are 95 (6.256) and 98 (8.748): 3 signed miles in 2.49 measure miles, too far apart to interpolate (rule 8: 2.5 mi). `signed_milepost.py` returns 7.251 from sign 95 at exactly its 1-mile limit, which assumes one measure mile per signed mile where this stretch shows 0.83. Open as a Claude-review question (below). |

The signs were read live on 15 Dec (`outputs/live_signs_2026-12-15.json`) and are equal to the 14 Dec stored pull; `outputs/inverse_from_stored_signs.txt` is `signed_milepost.py` run backwards on the stored pull (`scripts/inv.py`), giving the same measures within 0.005 mi.

## What changed in the page (source diff `source_1.9.5_to_1.9.6.diff`)
- `00_header.js`: VERSION 1.9.6; the new `lrs` values with a `from` note on each scenario; #5's APPROXIMATE line removed; the comment keeps the device values.
- `13_loading.js`: the position label says where the position came from; a saved view recorded at an earlier position now says so ("This saved view is at LRS …, an earlier position; the scenario is now placed at LRS … (…)"), which replaces the #5 saved view's APPROXIMATE line.
- `06_graph_source_1.js`: the saved 2 Nov network's label names its device anchor.
- `workbench/build.json`: expects the 1.9.6 page.

## Results on the new positions (run, `scripts/rederive.js`, the network stored in the page, network blocked)
`outputs/rederive_1.9.5_positions.json` and `outputs/rederive_1.9.6_positions.json`:
- Same as before: #3, #4, #9, #10. Same courses, small total changes: #1 (normal 7.07 to 7.06 mi), #5 (totals +0.31 mi, same added miles), #6.
- **#2** now leads with the rest-area ramp ("I95 N Rest Area", 7.55 mi, +0.03), then N Halifax (8.11, +0.59); the NC-43/NC-48 course (13.51) drops out.
- **#7**: the ramp-only course (10.38) is gone; it leads with S Chicken Rd / US-301 / Raynham Rd (8.80, +1.09), then 10.94.
- **#8**: the ramp-only course (8.56) is gone; 6 courses, led by Jones Sausage, E Garner, Creech and Rock Quarry (12.19, +3.37), and four Exit 306 / US-70 courses.
Why #7 and #8 lose the ramp-only course (inferred): the incident now lies past the exit-and-reentry pair that course used.

## Checks (run)
- Candidate build, then the tree in force: `node build.mjs workbench` IDENTICAL to the working copy `2d84a6c6…`.
- `sh tests/run_all.sh` against 1.9.5 as reference: everything passed except the module test and the look test, whose differences are the intended ones: the version, the position label, and the saved views at earlier positions (7 of 10, #1, 2, 3, 5, 6, 7, 8, now carry the earlier-position line); the look screenshots differ in the map only, because scenario 1's incident moved 0.34 mi (seen: header, course card and questions identical). The stored-network test (20 runs equal to live), concurrency, list kit, compare_192 and every incident log test passed; the incident log built IDENTICAL (`8adc2d96…`).
- The same suite on the tree in force after install, with 1.9.6 as reference: see ledger L83.

## Claude-review questions this leaves (rule of 15 Dec, L84)
- #2: the rest-area ramp is a valid course only while the rest area is open and the incident lies between its ramps. The SOP says nothing on rest areas. Next sources: NCDOT's rest-area status, imagery.
- #10: whether the device anchor (7.509) or the MM 95 extrapolation (7.251) is nearer MM 96. Next sources: imagery of the MM 96 location, the exit table's Exit 96 measure.

## Way back
Copy `tool_versions/workbench/ncdot_detour_workbench_1.9.5.html` over the working copy, `patch -R -p1` the source diff inside `knowledge/` (or the `_history` diff for the documents too), restore `workbench/build.json`'s expected hash `808ba202…`, and put back the zip kept as `tool_versions/source_zip/ncdot-detour-workbench-and-incident-log_2026-12-15_stored_network.zip`.
