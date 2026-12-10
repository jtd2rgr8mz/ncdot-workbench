# Ten scenarios on workbench 1.8, live NCDOT data of 14 Nov 2026

Run in a browser tab on gis11 at 18:42 UTC on 14 Nov, with the 1.8 page's own engine (sha256 of the bundle sent to the tab `db497fea5db9…`, 24,714 characters, checked in the tab before it ran). Each scenario was downloaded once, bridge records included, and searched three ways on that same download:

- **A**: as 1.5.1 searches: no bridge records, search window 2 mi up / 1.5 mi down (4 / 5 in the 6-mile area).
- **B**: bridge records, same window as A.
- **C**: 1.8: bridge records, search window running to the ends of the affected carriageway in the loaded area.

Results returned with a SHA-256 and checked against the saved files (`34_res_1to5.jsonl` `9c4af052…`, `34_res_6to10.jsonl` `3ed960ae…`, both equal). Every run finished well inside the search limit (no scenario hit the 2,000,000 cap; the largest, #5 in the 6-mile area, took 1.9 s including its downloads).

Totals depend on where the window ends, so 1.8's totals are longer than 1.5.1's for the same roads. Compare courses by roads and **added miles** (course minus the normal route over the same window).

## Leading course per scenario

| # | Incident | 1.8 leader (added mi, turns, turns without camera) | Same as 1.5.1? |
|---|---|---|---|
| 1 | I-40 EB MM 289 | +1.23, 4 t, 2 nc, sign: N Harrison Ave > NE Maynard Rd / Chapel Hill Rd, back on at the Chapel Hill Rd ramp. Second: +1.75, 3 t, 1 nc, N Harrison Ave > Chapel Hill Rd | **No.** 1.5.1's leader (+4.87 today, the decided 9.22 mi course) turns from Trenton Rd onto Wade Ave where Trenton Rd passes over Wade Ave (bridge 910142). With bridge records alone (B) the leader becomes +6.54 via Edwards Mill Rd; with the 1.8 window (C) the course back on at Exit 290 becomes possible and leads. |
| 2 | I-95 NB MM 142 | +0.59, 5 t, 4 nc, no sign: Dortches Blvd > N Halifax Rd | Same roads as 1.5.1's leader of 12 Nov, which needed the 6-mile area; 1.8 finds it in the 3-mile area. |
| 3 | I-85 SB MM 111 | +0.00, ramps only | Unchanged. The "course" equals the normal route; this was so in 1.5.1 too and is not touched by 1.8 (open item, below). |
| 4 | I-440 EB near Wade Ave | +1.66, 6 t, 1 nc, no sign: Jones Franklin Rd > Western Blvd / Hillsborough St > … > Glenwood Ave | Same leader as 1.5.1 (12 Nov, 6-mile area); 1.8 finds it in the 3-mile area. |
| 5 | I-26 EB MM 44 | +1.16, 6 t, 5 nc, no sign: Asheville Hwy > Berkeley Rd / Signal Hill Rd | **New leader**, reachable only with the longer window. 1.5.1's leader (+1.58, Naples Rd > Howard Gap Rd) is second. |
| 6 | I-77 SB MM 18 | +0.61, 4 t, 3 nc, no sign: Statesville Rd > Lakeview Rd > Reames Rd | Same as 1.5.1 with bridge records (12 Nov). |
| 7 | I-95 SB MM 10 | +0.03, ramps only | Unchanged; a second course (+0.08, 2 t) is added. |
| 8 | I-40 WB MM 303 | +0.03, ramps only, sign | Unchanged; a second course (+0.15, I-40 WB / US-64) is added. |
| 9 | I-540 WB near Aviation Pkwy | +0.10, ramps only, sign | Unchanged; bridge records change the second course (as on 12 Nov) and the window adds a fourth (+0.93, Glenwood Ave > Brier Creek Pkwy, no sign). |
| 10 | I-73 NB MM 96 | +0.27, 4 t, 4 nc, no sign: Old Randleman Rd > Harris Dr / S Holden Rd | **New leader**, via Exit 94, reachable only with the longer window. 1.5.1's leader (+0.68, ramps only) is third. |

## What changed and why

- **Bridge records** change scenario 1 (the decided leader's Trenton Rd → Wade Ave turn is a bridge) and the lower courses of 9 and 10, as the 12 Nov run found.
- **The window** lets a course leave or rejoin beyond 2 mi up / 1.5 mi down. In 1.5.1, scenarios 2, 4 and 6 found nothing in the 3-mile area and fell back to the 6-mile area; 1.8 finds the same leaders in the 3-mile area. The cost: it then stops there, so it lists fewer lower courses than the 6-mile search did (#2: 2 against 3; #4: 3 against 5). Scenarios 1, 5 and 10 get new leaders.

## Caveats

- Variant A here is not 1.5.1 in full: it reuses the area 1.8 chose, so for #2, #4 and #6 it shows "no course" where 1.5.1 would have widened to 6 miles. The faithful 1.5.1 runs for those are the 12 Nov runs (`proposed/bridge_rule_2026-11-12/`).
- Offline (2 Nov network) 1.8 gives scenario 1 as 8.70 and 9.22 mi, added +1.24 and +1.76; live today +1.23 and +1.75. The new 9.22 coincides with the old leader's total and is a different course.
- Ramps-only leaders (#3, #7, #8, #9) leave at an exit and come straight back on. For #3 the course equals the normal route, which suggests the closure does not sit on the route the normal path takes; unchanged since 1.5.1 and not investigated here.
- Device read, turn rule, ranking and the 0.05 mi rounding are unchanged (D1–D3 still await Austin).
- Inventory only: no live device status; at-grade versus overpass is now read from bridge records, other movements remain reviewer questions.
