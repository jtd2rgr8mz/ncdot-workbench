# Both skills rebuilt code-first, 19 Dec 2026 (ledger L112): PROMOTED as build 19k

## Why
Austin, 19 Dec 2026 (via the coordinator, 13:31 UTC): "Those skills are still documentation heavy instead of holding the actual code to execute. Bigger issue is that you keep resolving these without actually fixing them as i've lead you to and requested from you".

The coordinator's instruction: "every documented action is a runnable script with a command, documentation only says what to run. Don't report it done until each action has been run from the package and shown working (live NCDOT calls included); say per item whether it was run, read or inferred."

## What is here
- `src/ncdot-traffic-incident-mapper/` and `src/ncdot-incident-detour-planner/`: the two skill trees, as built.
- `for_install/*_build_2026-12-19k.skill`: the promoted packages.
- `for_install/earlier_test_builds/`: the 19c to 19j test packages. Each one failed a live run, or was replaced after one.
- `docs_moved_out/`: documentation that was moved out of the skills (the Project keeps it).
- `scripts/build_code_first.py`: zips `src/` deterministically (sorted entries, fixed date). Two runs give the same sha256.

| Package | sha256 | Bytes | Files | Tree |
|---|---|---|---|---|
| ncdot-traffic-incident-mapper_build_2026-12-19k.skill | 9345abf9cc7c5cf88d8e9fb3f01a7a1fe4b833a19b42a6a55b20fbb88b63feec | 337,405 | 57 | c31b0b9015ae |
| ncdot-incident-detour-planner_build_2026-12-19k.skill | 1939950cd9d96077c1349c9d7aa58bae13e5bfccdfc5fc42befd6fb012a0aaf8 | 758,028 | 34 | 69b789c318a3 |

Both are in Austin's ~/Downloads (promoted by the delivery thread at 5:25 PM ET). The copies they replaced, the split packages 45262c43 and 3bb0fc74, are in `_deprecated_tool_copies/`. Neither 19k package is uploaded to claude.ai yet. The installed incident skill is the split package 45262c43 (tree 29b87cc830e2, read by the delivery thread). No detour planner is installed.

## Each skill: SKILL.md is a table of jobs, one command each
- **Incident skill:** `fetch.py` jobs `locate`, `logrow`, `place`, `devices-at`, `connect`, `county-chain`, `test` and `map`, plus `run_scenarios.sh` and `selftest.sh`. References kept: `devices.md` and `incident-record.md`.
- **Detour planner:** `plan.py` runs every step in order: place, network, courses, questions, ICM, signs and map. Each step is also its own script: `fetch.py`, `detour.js`, `icm.py`, `signs.py` and `plan_map.py`. `run_detours.sh` runs every self-test.
- **Offline tests:** `test_jobs.py` in each skill runs every job against a local stand-in for NCDOT, built from NCDOT's saved replies. Synthetic cases are labelled as such in the code.

## Live runs (on Austin's Mac through Remote Control; gis11 is blocked from the container)
Each run used the test packages from a clean unzip, with live NCDOT calls. The results zips are in `~/Downloads/ncdot_live_test_2026-12-19/`.

| Run | Build | Result | What it found (each fixed with an offline test before the next run) | Results zip sha256 |
|---|---|---|---|---|
| 1 | 19b | 15 of 16 exited 0 | planner place had no fallback; `--county` hid the Durham interchange; repeated ramp pieces; empty 400 ft box; `--live` always exited 0; a camera cut off the map | not recorded |
| 2 | 19c | all as expected | plan.md cut course 1; overlapping labels; repeated from/to pairs; distance measured from the projected spot; wrong-way flag text; too many LRS decimals | not recorded |
| 3 | 19d | 17 of 18 exited 0; b7 exited 1 as expected | 3 ambiguous ramp chains not marked; signs list cut at 12; LRS 5.95070987580101; I-95-named signs in Raleigh were chosen; turn cameras missing from the map; MILES AHEAD on downstream signs | f80834f91e2d579d7d7255c3854571838a75ee7a54a9aa62d17714aab4aae00d |
| 4 | 19e | base passed every check | detour sign check flagged good signs (shared I-440/I-87 and I-85/I-40 pavement, toll-road sign, US-64 description) | eb88a2d0fc44ebb9e824a85722e754eb7cecdcdbc1c4b93547be8e6023c7443e |
| 5 | detour 19f | 7 of 7 exited 0 | I-74 signs on road coded NC-74 or PRJ-67 flagged; a camera dot hidden by a label; "1 MILES" | b218c2cbd7894657cdbb76f7c73fdc0c2d936498499f0328567b640dac067eb7 |
| 6 | detour 19g | sign, map and wording fixes held | base `locate` could not place I-85 on I-40's pavement or I-74 coded NC-74; its points cut across curves (1,155 ft off) | eea8ffe349514bcda7e0f524365c174cdd1de228047825bd95c7eacf3313cc80 |
| 7 | 19h | I-85 and I-74 located | I-440 WB MM 15 on I-87's RouteID given a measure on no road; `place` refused shared and NC-coded pieces; a false point warning; a false sign flag | 0d7c264f03662425d18adfcf59025ad0b9de0d5062d6361f7cfec99a14be7442 |
| 8 | 19i | every check passed | a sign at the incident's own mile marker was taken as upstream (0.69 mi past it); the PLACED line on shared pavement printed the other route's direction | 277a194eb10617e139eaabf1f746cc81b8d501f2f7b1c23cd614d473eaa19f1d |
| 9 | 19j | every check passed | `place` refused an I-74 point 50 ft off the road (Return Route asked only for Interstate 74) | 462106c898375dfebe28d9b28fddf54846376feaae6d3d2be89cb3bb3b918b67 |
| 10 | 19k | every check passed; promoted | nothing blocking | 383bdd7825a93badcf0d7745c6b5e33c916ef6a1faf778199a347fc638bdbad5 |

## Per job, final state (run 10 unless said)
Labels: **run** = executed live from the package; **read** = checked in code or output; **inferred** = reasoned, not shown.

| Job | Status |
|---|---|
| `locate` I-40 EB 289 | run: RouteID 10000040092, LRS 5.95 |
| `locate` I-85 NB 158 | run: 10000040068 at 2.997, with a shared-pavement warning |
| `locate` I-440 WB 15 | run: 10000087092 at 2.091, 0 ft from the expected point |
| `locate` I-74 EB 49 | run: 30000074034 (NC-74) at 8.544 |
| `logrow` | run in run 8: county and cross street agree |
| `place` | run: 92.7 ft (I-77 SB), 43.0 ft (I-40 EB); I-85 NB, I-440 WB and I-74 E/W placed on shared or NC-coded pieces |
| `devices-at` | run in run 8: 2 cameras count |
| `connect` | run in run 8: NONE IN WAKE (exit 1, names Durham); Durham movements, with AMBIGUOUS chains marked |
| `county-chain` I-26 | run in run 8: Madison, Buncombe, Henderson, Polk |
| `test` T0-T8 | run in run 8: 15 of 15 pass |
| `map` | run in run 8: exported (a passing NCDOT HTTP 400 on the first try in run 7) |
| `run_scenarios.sh --live` | run: 10 of 10 located, all points on the road |
| `plan.py` | run: 2 courses, ICM, 25 signs, map exported; map read by eye in runs 6-7 |
| `icm.py` | run in run 4: DMI40E306-309, alternate route I40E283-328/298-309 |
| `signs.py` | run: same-mile signs placed by position; only the two I-95-named Raleigh signs are inventory errors; "1 MILE AHEAD" |
| US Route fallback in `place` | read only: no live point has needed it yet |

## Left as is (said to Austin)
- When an interstate is coded under an NC number, the incident skill's `place` prints an interim "NOT PLACED" for the Interstate search before it places the point. The last PLACED line is the answer.
- The detour planner's `place` does not say how far the Interstate pieces were before it went on to the NC coding.

## Undo
- Reinstall the split packages (45262c43, 3bb0fc74) from `_deprecated_tool_copies/`.
- Reverse the reference copies: in `knowledge/skill/`, run `patch -R -p1 < ../proposed/_history/2026-12-19_skill_code_first.diff` (the diff runs from `old/<skill>` to `new/<skill>`; `-p1` strips that first level).
