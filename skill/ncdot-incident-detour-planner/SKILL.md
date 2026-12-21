---
name: "ncdot-incident-detour-planner"
description: "Use when traffic must be diverted around a closure or crash on a North Carolina road: finding and ranking every real detour course, its turns, the cameras and message signs to run it (the SOP manual's sign set), answering turn, ramp-direction and truck questions from NCDOT data, checking whether the center's ICM response applies, and mapping the plan through NCDOT's Export Web Map. Starts from the affected carriageway's RouteID and LRS, or from a lat/lon it places itself. Also when the user asks how to divert, which detour or alternate route to use, whether trucks can take it, which signs to post, or what the ICM plan says. Not for locating or logging the incident itself (the separate incident skill). One command runs the whole plan: python3 scripts/plan.py."
---

# NCDOT incident detour planner

One command runs the whole plan; each step is also a command of its own. Every command asks NCDOT's public ArcGIS
services (or reads this skill's own data), keeps every file in `--out-dir`, and prints the answer. Run it, then report
what it printed. Python 3.8+ and Node 18+, standard library only, run from this folder. Locating or logging the
incident is the separate `ncdot-traffic-incident-mapper` skill; neither needs the other.

## First
`sh scripts/run_detours.sh` (offline, a few minutes): every command against saved NCDOT replies and a local stand-in for
NCDOT. It must print ALL PASS before live work.

## The whole plan
`python3 scripts/plan.py --rid 10000040092 --lrs 5.95 --route 40 --dir EB --mm 289 --lat 35.803 --lon -78.709 --hours 1 --out-dir run1`
(or `--lat --lon --route --dir --mm` without `--rid/--lrs`: it places the incident first). Add `--lanes-closed 1
--duration ">0.5-2< hours" --queue Yes --when "2026-12-01 08:00"` for the ICM decision. It writes `plan.md` (each step,
its command, exit code and output, and which steps did not run and why), `report.txt` (the ranked courses), `map.png`.

## The steps, one by one
| Step | Run | It prints / writes |
|---|---|---|
| 1 Place a point | `python3 scripts/fetch.py place --lat .. --lon .. --expect-route I-40 --expect-dir EB --out run1/place.json` | the RouteID and LRS; if the point first matches another road or carriageway, it asks Return Route for the named road and the milepost tool at the projected spot; NOT PLACED if the point is over 100 ft from the named road |
| 2 Network | `python3 scripts/fetch.py network --rid <RouteID> --lrs <LRS> --out run1/net.json` (`--box-mi 6 --up 4 --down 5` to widen) | the roads, ramps, cameras, signs and bridges around the incident |
| 3 Courses | `node scripts/detour.js run1/net.json` (`--json` for the file) | every course that passes the rules, ranked, with turns, the sign before the exit and the questions left |
| 4 Questions | `node scripts/detour.js run1/net.json --rids > run1/rids.txt`, `python3 scripts/fetch.py questions --rids run1/rids.txt --out run1/q.json`, `node scripts/detour.js run1/net.json --questions run1/q.json` | turns, ramp direction and trucks answered from NCDOT data; a NO removes the movement and the search runs again (`--no "<question id>"` for a reviewer's NO) |
| 5 ICM | `python3 scripts/icm.py --route I-40 --dir EB --mm 307 [--lanes-closed 1 --duration ">0.5-2< hours" --queue Yes --when "2026-12-01 08:00"]` | the matrix segment and its choices; then the alternate route, turn-by-turn, sign scenario and panels, towing; or "None"; or "no ICM segment" |
| 6 Signs | `python3 scripts/signs.py --lat .. --lon .. --route 40 --dir EB --mm 289 --hours 2 [--decision-mm 287] [--mode ramp or wrongway] --out-dir run1/signs` | the manual's sign set: each DMS, its distance, which item chose it, draft wording, and what was not checked; each sign's named interstate checked on the live roads layer (shared routes and same-number roads count; over 5 mi off = inventory error, never chosen; 2,000 ft-5 mi = kept, flagged); WARNING if the point is over 500 ft from --route |
| 7 Map | `python3 scripts/plan_map.py from-plan run1/net.json run1/result.json --course 1 --alt 2 --out run1/webmap.json --export run1/map.png` | the map checked, exported, the PNG downloaded and its size |

Look at `map.png` before saying what it shows.

## Where NCDOT can't be reached
A proxy that refuses `gis11.services.ncdot.gov` (or `services.arcgis.com`, for the truck ordinances) stops the live
steps. Run the same command on a machine that reaches them (the user's own computer). `fetch.py network` and
`questions` take `--browser out.js`: paste `out.js` into the console of a browser tab on gis11 and it saves the same
file. Never copy data by hand.

## What the commands leave to Claude
- The leading course is checked on imagery before it is used (turn-prohibition signs and turn radii are not in NCDOT's
  data; clearances come from NCDOT's 2021 routing source; temporary work zone limits are not read):
  `references/review.md` says how, and what goes to the reviewer.
- `signs.py` does not compute the manual's "affected area" (not defined there), the end of the queue, a sign's live
  status or current message, or Division and state lines: it says so in its notes; carry them into the report.
- An ICM route that applies must still pass the detour rules on live data. ICM coverage is I-26, I-40, I-85 and I-95
  on the matrix's own segments (`python3 scripts/icm.py --list`); signal timing is out of scope and not shipped.

## Reporting
Say for each claim whether it was run (which command, on which date), read (which file or reply) or inferred. Mark
plans as planning sketches. NOT PLACED, NO COURSE, open questions and "not checked" are answers: report them with the
reason printed, never fill them in. `references/wording.md`: evidence and the SOP manual's wording.

## Files
`scripts/plan.py` (the whole plan), `scripts/fetch.py` (every request to NCDOT: read-only, outSR 2264, resend, paging),
`scripts/detour.js` (the detour engine) with `scripts/data/reviewed_questions.json` (36 questions settled on imagery on
15 Dec 2026), `scripts/icm.py` with `scripts/icm_matrix.py` (the ICM engine) and `scripts/data/icm/` (five tables of the
center's ICM backend, byte-exact, phone numbers removed at extraction; `SHA256SUMS`), `scripts/signs.py`,
`scripts/plan_map.py`, `scripts/test_jobs.py` and `scripts/run_detours.sh` (tests), `scripts/fixtures/` (saved NCDOT
replies; `MANIFEST.md` says what made each). Background documents that script comments name ("the Project's
diversion-method.md" and others) are the user's Project record, in
`knowledge/proposed/skill_code_first_2026-12-19/docs_moved_out/`; no command needs them.
