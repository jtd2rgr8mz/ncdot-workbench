# The two claude.ai skills: `ncdot-traffic-incident-mapper` (build 19k) and `ncdot-incident-detour-planner` (build 20a)

A claude.ai skill is a folder of instructions (`SKILL.md`) and scripts that Claude loads when the user's work fits the skill's description. Since 19 Dec 2026 the project's one skill is two (project ledger L110, the user's rule "one skill per job", `handoff/RULES.md`, 18 to 19 Dec):

- `ncdot-traffic-incident-mapper/`, **the incident skill**: identify, locate and log an incident on a North Carolina road (route, direction and mile marker, or a lat/lon, to county, RouteID and LRS measure), read the cameras and message signs near it, find where two roads connect, and test or map NCDOT's GIS tools on `gis11.services.ncdot.gov`. Not for choosing a detour.
- `ncdot-incident-detour-planner/`, **the detour-planner skill**: from a located incident (the affected carriageway's RouteID and LRS, or a lat/lon it places itself), find and rank detour courses, answer turn, ramp-direction and truck questions from NCDOT data, check the centre's ICM response, pick the SOP's sign set and map the plan. Not for locating or logging the incident.
- `ncdot-traffic-incident-mapper-evals/`: `test_cases.md` (test cases and results to 12 Nov) and two review files of 13 Nov. Unchanged since the 10 Dec handoff; they were written for the one skill of November.

This README is outside the skill folders on purpose: a file added inside one would change its package's file list and tree checksum. How each claim is known is marked: *run* (done and seen), *read* (read in a file or the user's words) or *inferred* (reasoned, not seen).

## Which builds are here

| Skill | Build | Package (project path under `knowledge/`) | sha256 | Files, tree | Installed in claude.ai |
|---|---|---|---|---|---|
| incident | 19k, 19 Dec (L112) | `proposed/skill_code_first_2026-12-19/for_install/ncdot-traffic-incident-mapper_build_2026-12-19k.skill` | `9345abf9cc7c5cf8…` | 57, `c31b0b9015ae` | not yet: the 19 Dec split package `45262c43…` (tree `29b87cc830e2`) was installed on 19 Dec; since then a build made outside the project is (read 23 Dec: 73 files, tree `83c6edae8847`, the split package plus a job that checks a drawn detour course). 19k lacks that job, so join the two before uploading (`handoff/OPEN_ITEMS.md` N19, N35) |
| detour planner | 20a, 20 Dec (L116) | `proposed/skill_clearance_2026-12-20/for_install/ncdot-incident-detour-planner_build_2026-12-20a.skill` | `a567196fdfb1d855…` | 34, `1cf45232361e` | not yet; none of its builds has been installed (N19) |

Both folders here are their packages, unpacked (run, 21 Dec: `python3 scripts/skill_tree_hash.py skill/<folder>` prints the files and tree above). Both builds were run live from the package on the user's Mac against NCDOT (ten runs of 19k, L112; one run of 20a, 20 Dec 8:44 PM ET, L116; read in the builds' READMEs).

How the skill got here, build by build (each build's README is in `handoff/project_records_2026-12-17/proposed/skill_build_*` to 16b and `handoff/project_records_2026-12-20/proposed/skill_*` after it):

- To 16b (16 Dec, L97, the third handoff, D43): one skill of 59 files with long method texts; history in `handoff/TOOLS.md` A5.
- 18 Dec (L104): truck sources, and the workbench page put inside the skill. Withdrawn the same evening: the user ruled that the skill and the workbench are separate products (L105).
- 18b (L105): no workbench page; stages 7 to 9 run from the skill's own method with NCDOT's live services.
- 18c (L108): the skill's own scripts: `fetch.py` (NCDOT's read-only requests with the resend, paging and spatial-reference rules) and `detour.js` (the course search, generated from the workbench's source modules but calling nothing of the workbench), each saved reply with the command that made it.
- 18d (L109): `SKILL.md` rewritten so its description starts with the trigger ("Use when ...").
- The split (L110): the incident skill and the detour-planner skill.
- 19k (L112): code first: `SKILL.md` in each is a table of jobs with one command each, and the longer texts left the packages (the project keeps them; copied in `handoff/project_records_2026-12-20/proposed/skill_code_first_2026-12-19/docs_moved_out/`, among them `diversion-method.md`, the detour rules in words).
- 20a (L116, detour planner only): the truck question reads bridge vertical clearance (NCDOT PIMS layer 3, 2021) and every truck YES says work zone limits are not read.

## How to run them

**As skills:** they work only when installed in claude.ai. To install a build, zip the skill's folder as a `.skill` package (or use the project's package above) and the user uploads it; then check the installed copy with `python3 scripts/skill_tree_hash.py <installed folder>` against the tree above.

**The scripts** need Python 3 (standard library) and, for `detour.js`, Node. Each job is one command, listed in the skill's `SKILL.md`. Live jobs ask NCDOT's servers directly; this repository's cloud sessions cannot reach `gis11.services.ncdot.gov` (the project's live runs went through the user's Mac). Offline self-tests:

```sh
sh skill/ncdot-traffic-incident-mapper/scripts/selftest.sh       # ncdot_tim.py, locate.py, fetch.py (every job against a local stand-in for NCDOT), run_scenarios.sh
sh skill/ncdot-incident-detour-planner/scripts/run_detours.sh    # fetch.py, plan_map.py, detour.js (ten saved networks), icm.py, signs.py, test_jobs.py (plan.py end to end)
```

`npm test` runs both (`tests/run_all.sh`, the two "skill" steps); both printed ALL PASS on 21 Dec (run). The evals in `ncdot-traffic-incident-mapper-evals/` are not run by `npm test`: they need Claude with the skill installed.

## How they connect to the other tools

- **Detour workbench** (`workbench/`): a separate product covering the same content (the user's rule of 18 Dec). Neither ships, calls or needs the other; a rule change is applied to each in its own code. `detour.js` was generated from the workbench's source modules (L108), so a change to the workbench's search is not in the skill until the skill is rebuilt. The ramp wording of workbench 1.9.20 (L134) is such a change (`handoff/OPEN_ITEMS.md` N30).
- **ICM engine** (`icm_engine/`): the detour planner carries its own copy of the engine (`scripts/icm_matrix.py`) and of five of the six backend tables (`scripts/data/icm/`, byte-identical to `icm_engine/data/`, run; kept `-text` by `.gitattributes`).
- **Incident log** (`incident_log/`): shares no code with either skill; the incident skill's `logrow` job writes a log row in the log's fields.
- **Geometry map** (`geometry_map/`): the incident skill ships its own copy as `assets/ncdot_geometry_map_offline.html`, sha256 `2f5e7a02b2b61e76…`, 613,258 bytes. It is not the current page (`66633e57…` since 23 Dec, whose GeoJSON download also carries drawing styles, L133): compared line by line with the 19 Dec page `293cd3d3…` (run, 21 Dec), it lacks L113's step that says, on shared pavement, whose direction NCDOT's `Direction` field gives and which side the asked route is on, and one comment differs (`handoff/OPEN_ITEMS.md` N29).

## Cautions

- `locate.py` reads Interstate names only. Do not extend it to NC 540 by matching names (project index, "Use with the stated caution", read).
- Sentences in the moved-out texts describe tools "as of" a date; check `handoff/TOOLS.md` for the current state.
