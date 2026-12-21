# Workbench 1.9.9: the truck question answered from NCDOT's truck records (18 Dec 2026, ledger L104)

**Status: ADOPTED 18 Dec 2026 (L104).** Working copy `unified/ncdot_detour_workbench.html` = 1.9.9, sha256
`e4f324b19c8bb8fd0484a3ca0f0a77b71a77db7b32751685b8e17e996dcb6fff`, 12,839,630 bytes. 1.9.8 (`3435840c…`) is kept in
`tool_versions/workbench/` as the undo. The skill does not carry this page: the first 18 Dec skill build did, and was superseded the same day by build 18b (`proposed/skill_build_2026-12-18b/`, L105), under Austin's rule that the skill and the workbench are separate products (index rule 8). The truck sources are in the skill's own text.

Austin, 18 Dec 2026, 9:46 AM ET (thread "Close truck questions and rebuild skill"): "The skill must include it. Also, Does
any of those servers have a 'Truck Route' or an alike named server directory? To close those types of questions as they
occur?" "Those types of questions" are the ones workbench 1.9.8 left open (L103): 31 of 145 on the ten scenarios, 29 of
them "Is this course suitable for trucks?" on courses that use secondary roads.

Each claim says whether it was **run**, **read** or **inferred**.

## What NCDOT has (read, 18 Dec, from a browser at gis11's REST root)

Searched: the names and fields of every layer of gis11's 118 map and feature services (17 folders, 554 layers), and the
names of the 1,103 services in NCDOT's ArcGIS Online folder (`services.arcgis.com/NuWFvHYDMVmmxMeM`), for truck, STAA,
oversize, weight, posted, restrict, clearance, height, hazmat, freight, commercial, permit and tonnage (run).

| Source | What it holds | Fields used | Use |
|---|---|---|---|
| ArcGIS Online `NCTN_Truck_Restricted_Routes_View/FeatureServer/0` ("NCTN") | 378 polylines, last edited 2026-04-20: NCDOT's truck restriction ordinances. By their text: 111 weight limits (13,000 to 26,000 lb GVW), 130 trailer length limits (30 or 48 ft), 90 no through trucks, 3 lane restrictions, 44 other (run) | `GIS_Rte_Cd` (11-digit RouteID of the highest-order route), `HO_MP_BGN`/`HO_MP_END`, `RID`/`FMEAS`/`TMEAS`, `ORDINANCE`, `Effective_`, `DESCRIPTIO`, `FTR_TXT`, `LOC_ERROR` | NO for trucks; a lane-only restriction is named, not a ban |
| gis11 `NCDOT_RoadNC/RoadNC_RoadData/MapServer/9` Posted Routes (also `NCDOT_PostedRoads_LightTrafficQtr`, 1,290 features) | 1,058 rows: light-traffic roads, secondary roads where axle weights over 13,000 lb are prohibited by ordinance (`PostedRoute` = ordinance number such as `77-001`; NCDOT's metadata `RoadPostedRoute.pdf`, read through a fetch; G.S. 20-118(b)(4)) | `RouteID`, `FromMeasure`, `ToMeasure`, `PostedRoute` | NO for trucks |
| gis11 `RoadNC_RoadData/MapServer/13` Truck Network | Domain: 2 Parkway, trucks prohibited; 3 prohibited during specific periods; 4 prohibited; 5 designated truck route (federally approved). Only code 5 occurs, 739 rows (run) | `TruckRoute` | 2, 4: NO; 3: open; 5: named |
| gis11 `NCDOT_Structures/MapServer` 0 to 7 | Bridges, pipes, culverts, railroad bridges, tunnels, pedestrian, signs, other; `POSTED_SV`, `POSTED_TTST` in tons, 99 not posted, 0 closed. 1.9.8 read layer 0 only; pipes posted under 99: 3 statewide (run) | as 1.9.8 | layers 0, 1, 2, 4, 7: NO under 40 tons for a tractor-trailer, or 0 |
| Not truck data | `D3_TimeRestrictions` (Division 3 lane-closure work hours), `NCDOT_NHSQtr` (NHS routes), `NCDOT_Bridges` on ArcGIS Online (same postings as gis11). No layer carries vertical clearance (read: bridge fields on gis11 and ArcGIS Online) | | |

### How NCTN is placed (run)
`MP_BGN`/`MP_END` are mileposts on the ordinance's own route (`ROUTE`), which can differ from `GIS_Rte_Cd`: the US 74A
rows sit on US 64's RouteID `20000064045` with US 74A mileposts 0 to 6.799, while their `HO_MP_BGN`/`HO_MP_END`
are 25.15 to 25.779 on US 64. Measured against the roads layer (`NCDOT_StateMaintainedRoadsQtr/0`, outSR 2264): every NCTN
segment's end lay 0 to 4 ft from the roads layer's point at `HO_MP_BGN`/`HO_MP_END` on `GIS_Rte_Cd` (US 64 0 to 12.629,
14.394 to 25.15, SR 1508 0.697 to 1.697). So the workbench places NCTN by `GIS_Rte_Cd` + `HO_MP_*`, and by `RID` +
`FMEAS`/`TMEAS` where `RID` is given (the other carriageway). `DESCRIPTIO` is cut at 255 characters by NCDOT; the
workbench says so when the text stops mid-sentence.

## What 1.9.9 does (run, `workbench/src/app/12b_answer_questions.js`)

For each truck question, on the course's own road pieces (RouteID and measures): NO for a posted structure (as 1.9.8, now
layers 0, 1, 2, 4, 7), an NCTN ordinance that is not lane-only, a light-traffic road, or Truck Network code 2 or 4, with
each named (ordinance number, effective date, the ordinance's text, the measures). A linear record counts when it covers
0.01 mi or more of a piece (a course that only reaches the start of a posted stretch is not caught). Code 3 leaves it
open. With none of these: YES, listing what was checked and saying turn radii and clearances are not in NCDOT's data,
the same way a turn is YES when no record forbids it (L103). If NCTN cannot be reached, the question stays open and
says so. The truck question is not deciding, so a NO does not re-run the search: the course stays for other traffic and
says trucks need another.

## Results on the ten scenarios (run, `outputs/`)

| | questions | from NCDOT data | from the 15 Dec review | by the incident plan | left | deciding left |
|---|---|---|---|---|---|---|
| 1.9.8, NCDOT recorded 17 Dec | 145 | 67 | 36 | 11 | 31 | 0 |
| 1.9.9, NCDOT recorded 17 and 18 Dec | 145 | 96 | 36 | 11 | 2 | 0 |
| 1.9.9 offline | 145 | 5 | 36 | 11 | 93 | 57 |

- All 34 truck questions are answered: 29 YES, 5 NO. Left: scenario 10's 2 sign questions (no sign in the plan upstream
  of the exit).
- The 5 NO: scenario 5 (I-26) course 1 (Berkeley Rd, ordinance 1080858, no trucks over 26,000 lb; and US 64), courses 3
  and 4 (US 64 / 6th Ave, Martin Luther King Jr Blvd, Four Seasons Blvd in Hendersonville, ordinance 1079826, no trucks
  over 20,000 lb between I-26 and the Transylvania County line); scenario 8 (I-40 Wake) courses 3 and 4 (Jones Sausage
  Rd, light-traffic road 77-001).
- Two of these corrected 1.9.8: its scenario 5 courses 3 and 4 were YES ("Ramps and US or NC routes only"), because it
  checked only bridges.
- Scenario 8's courses 1 and 2 reach Jones Sausage Rd at measure 2.919, where the light-traffic stretch begins (2.9188);
  they stay YES (overlap about 1 ft).
- The courses are those of 1.9.8 (the truck question is not deciding; run).

Recording (run, the browser's own SHA-256 checked against the file): `tests/inputs/truck_questions_2026-12-18.json`
(sha256 `14cdf28f…`, 4,369 bytes): RoadData 9 and 13 and Structures 0, 1, 2, 4, 7 for the 119 RouteIDs of the ten
scenarios' courses (`taken`, 14:52:57 UTC), NCTN for the same (`taken2`, 14:54:19 UTC). Pieces of each truck question,
from 1.9.8 with the 17 Dec recording: `outputs/truck_question_pieces_1.9.8.json` (`scripts/truck_pieces.js`).

## Checks (run)

- `tests/question_answers.test.js` (in `npm test`): ALL PASS, with the new part 7: the five NOs and their ordinances,
  scenario 8's course 1 YES, NCTN unreachable leaves the question open, a lane-only ordinance is not a ban, a posted
  structure added to a course is a NO.
- `npm test` against 1.9.8: every part passes but "workbench module tests", which differs only at `version` and at the
  truck question's waiting text ("Looking up NCDOT's truck restrictions and weight postings…"; the module test runs
  offline). The stored-network and ten-network tests pass, so no course changed.
- Build of the Project's source = this page (IDENTICAL after install).

## Not done, and why

- **Turn radii and vertical clearance** are in no NCDOT layer found; a YES says so. Imagery remains the way to check a
  tight turn.
- **Offline**, truck questions still wait for NCDOT (the statewide truck rows are small, about 2,500 rows, but the 17 Dec
  limit on moving data out of the browser stands; L103).
- **Through trucks**: "no through trucks" ordinances are read as a NO, since detoured trucks are through traffic.
- Temporary ordinances (for example "for the duration of TIP project B-5109") count while NCDOT lists them.

## Way back

- Workbench: restore `tool_versions/workbench/ncdot_detour_workbench_1.9.8.html` to `unified/`.
- Source and records: `patch -R -p1` with `proposed/_history/2026-12-18_truck_restrictions.diff` from `knowledge/`, then
  delete the new files it lists.
