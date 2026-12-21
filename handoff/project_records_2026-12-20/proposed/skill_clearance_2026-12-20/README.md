# Detour-planner skill build 20a: bridge clearance in the truck question (20 Dec 2026, ledger L116)

Status: built, tested and run live. Awaits upload (Austin). Build 19k (`proposed/skill_code_first_2026-12-19/`) is superseded and was never installed. The incident skill stays at 19k, because it has no truck question (read).

Why: L115 found that NCDOT does serve vertical clearance (`NCDOTApp_PIMSPub/NCDOT_PIMSNetworkSourceUploaded/MapServer/3`, routing source of 2 Mar 2021) and fixed the workbench and the incident log. By rule 26 the same fix applies to this skill, whose truck logic matches the workbench's. Austin's 01:37 UTC note on WZDx added the "work zone limits are not read" wording (`proposed/truck_clearance_2026-12-20/README.md`, "WZDx").

## What changed from 19k (5 files; diff `proposed/_history/2026-12-20_skill_20a_clearance.diff`)
- `scripts/fetch.py`: `questions` (and its `--browser` script) also reads layer 3 for the courses' RouteIDs (`UNDERRTE_I IN (...) AND MIN_VERT_UND_CLR>0 AND MIN_VERT_UND_CLR<13.5`). The rows go under `low`; if the read fails, `low` is null and `low_error` says why.
- `scripts/detour.js`: `truckAnswer` is the workbench 1.9.12 one. A structure over a course piece with less than 13 ft 6 in under it gives a NO that names it. An unread clearance source leaves the question open. Each YES gives the 2021 check and says temporary work zone limits are not read. The question's note, the report's "Question data" line and its closing line are corrected. The self-test adds 3 checks: a 12 ft 3 in structure gives a NO, the source down leaves it open, and the YES wording.
- `scripts/test_jobs.py`: checks that `plan.py` asked layer 3 and saved `low`.
- `references/review.md`, `SKILL.md`: "no NCDOT layer carries vertical clearance" corrected.

## Checks
- In the project and from a clean unzip, `sh scripts/run_detours.sh` passes all 6 (run).
- Package `for_install/ncdot-incident-detour-planner_build_2026-12-20a.skill`: sha256 `a567196fdfb1d85565bc9dc2b9025be51dab412236e3a0b812eda6fe75f23de6`, 759,797 bytes, 34 files, tree `1cf45232361e`. Built by `build_code_first.py` (fixed date 2026-12-20 12:00).
- Live run on Austin's Mac, 19 Dec 8:44 PM ET, from a clean unzip of the package (run):
  - d1: self-tests ALL PASS.
  - d2: `plan.py` I-40 EB MM 289 read the clearances with 0 low rows on the courses. Both truck answers are YES with the 2021 and WZDx wording.
  - d3: `fetch.py questions` for 29000015032 (US 15/501 BUS, Durham) and 40001327032 (Gregson St) returned structures 310081 (12 ft), 310280 (12.3 ft) and 310068 (12.5 ft).
  - Results: `~/Downloads/ncdot_live_test_2026-12-20/live_results_2026-12-20a.zip`. It is not copied into the project, because its logs name the Mac's user folder.
- Not shown live: a live course turning to NO from a low structure. Scenario 1's courses have none, so that case is checked offline only.
