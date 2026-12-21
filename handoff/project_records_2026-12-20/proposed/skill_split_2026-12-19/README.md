# The skill split in two, 19 Dec 2026 (18 Dec evening ET): incident base and detour add-on (ledger L110)

**Awaits upload by Austin, both packages:**
1. `for_install/ncdot-traffic-incident-mapper_build_2026-12-19.skill` in place of the installed 18d
   (`proposed/skill_build_2026-12-18d/`, tree `ed25fad886e2`). It keeps the name, so it replaces 18d.
2. `for_install/ncdot-incident-detour-planner_build_2026-12-19.skill`, a new skill.

After the upload, check the synced trees (`python3 -I -B proposed/skill_build_2026-11-27/scripts/tree_hash.py <folder>`):
base `29b87cc830e2` (64 files), detour `0209bb0a7e39` (23 files).

## Why
Austin, 18 Dec 2026, 8:48 PM ET, on the installed 18d: "I think the operations got blended together as one when they
should function properly alone. The detour additional feature should be kept separate from the base incident
identification and logging functionality. Think of how the server organizes the endpoints used, maybe that'll help
you". On a card he chose "Two: incident base, detour add-on" (8:51 PM ET).

How the server is organized (read, `references/ncdot-services.md` §1): one service per job. The data services are the
roads layer, the ITS devices, the mileposts and shields, RoadData, Structures and, on ArcGIS Online, the truck
ordinances. The tools are in `NCDOT_Tools` (Identify Route Milepost, Return Route) and `Utilities` (GeometryServer,
PrintingTools). The split follows that: each skill holds the jobs whose endpoints belong together, and passes on to
the other only a result (a RouteID and an LRS measure), never code.

## The packages

| | Base: `ncdot-traffic-incident-mapper` | Detour: `ncdot-incident-detour-planner` (new) |
|---|---|---|
| Package | sha256 `45262c43ae5e67548af3262e9155e159a57608c9698c26f487d42dc20ca07083`, 376,925 bytes, 64 files, tree `29b87cc830e2` | sha256 `3bb0fc7439a2cec13bf2fc07a5ab68f90af85f8c11239eb20fcae6fa1acebdd0`, 605,312 bytes, 23 files, tree `0209bb0a7e39` |
| Jobs | Locate a mile marker or log row (L), place a point on the named road (P), cameras and signs at the incident with the device read (D), counties and connections (C), test NCDOT's tools and grade replies (T), long requests (B), maps (M) | Place a point (only to start), the network, the courses ranked, the questions answered from NCDOT data, ICM, the plan (cameras, signs, scenario table), the plan's map |
| Endpoints | roads layer, ITS devices, milepost hatching and shields, `NCDOT_Tools` (Identify Route Milepost, Return Route), `Utilities` (GeometryServer, PrintingTools) | roads layer, ITS devices, Structures, RoadData 9, 13, 16, 22, 23, 27, NCTN ordinances (ArcGIS Online), GeometryServer `project`, Identify Route Milepost, PrintingTools |
| Scripts | `fetch.py` (`get`, `gpjob`, `devices`, `chain`, `roads`, `locate`, `selftest`), `locate.py`, `ncdot_tim.py`, `run_scenarios.sh`, `probe_roads_error.js` | `fetch.py` (`place` new, `network`, `questions`, `get`, `gpjob`, `selftest`), `detour.js`, `plan_map.py` (new), `run_detours.sh` (new) |
| References | ncdot-services, locating, log-records, `incident-record.md` (new: playbook §1, §5, §6), `devices.md` (new: the device read), testing-protocol, browser-and-routines, connections, scenario-check, project-context (SOP manual, history index), process-history (all stages, 33 added) | diversion-method, incident-playbook (§1 now starts from the located incident), `ncdot-data.md` (new: services notes §1-6, 8, 10), project-context (SOP manual, ICM, the Project's detour tools), process-history (stages 8-10, 14, 16, 20, 22, 25, 26, 30, 31, 33) |
| Fixtures | the scenario replies, returns, roads error, its sample, milepost and Return Route events | the ten scenario networks and expected results, the reviewed questions |

Where each file of 18d went: `checks/where_18d_files_went.txt` (every 18d file is in one or both).

## How it was built (`scripts/`)
- `build_split.py <18d .skill> <this folder> <base out> <detour out>` makes both packages; two runs gave the same sha256s
  (run). Unchanged entries keep their bytes and dates; each text replacement must match once.
- `make_fetch_variants.py` makes both `fetch.py` from 18d's: the base loses `network`, `questions` and their browser
  scripts and gains a selftest of `locate` end to end; the detour skill loses `devices`, `chain`, `roads`, `locate` and
  every call to `locate.py`, and gains `place`.
- `make_plan_map.py` makes the detour skill's `plan_map.py`: the projection, scale tiers, `build_webmap` and
  `validate` cut unchanged from 18d's `ncdot_tim.py`, plus `from-plan` (new), which turns `detour.js --json` and the
  network file into the map config.
- `base_new/` and `detour_new/`: the new SKILL.md files and references, written for this split.

## Found and fixed on the way (run)
`fetch.py locate --route 40 ...`, the first command of SKILL.md "Run it" in 18c and 18d, passed the route to
`locate.py` as text, so it failed (a `TypeError`, or no anchors) whatever NCDOT returned. Neither selftest ran
`locate` end to end, so it was not caught. The base `fetch.py` now reads the route as `locate.py` does (40, I-40, I40),
and its selftest runs `locate` end to end against the stand-in server.

## Checks (run)
- Each package alone, from its own clean unzip in a separate folder:
  - base: `ncdot_tim.py selftest` and `locate.py selftest` PASSED; `fetch.py selftest` ALL PASS (7 checks: locate end to
    end with the resend, roads asked with `returnM=true` and never 4326, devices, the browser script, a GP job);
    `run_scenarios.sh` ALL PASS (ten locations byte for byte);
  - detour: `run_detours.sh` ALL PASS: `fetch.py selftest` (9 checks: network paging, the resend, 2264 only, detour.js
    on the fetched network equals the saved result, `place` on the named road, `place` refusing another road and the
    other carriageway, the browser script, a GP job), `plan_map.py selftest` (7 checks), `detour.js selftest` (ten
    networks and the question data).
- Neither names the other's scripts: the build stops if the base's scripts name `detour.js`, `diversion-method.md` or
  `incident-playbook`, or the detour skill's scripts name `locate.py` or `ncdot_tim.py` (only `plan_map.py`'s note
  that its builder was copied from it).
- Both frontmatters parse as YAML (`name`, `description`): base 901 bytes, detour 830 bytes, each with its triggers
  in the first 250 characters (rule 22).
- Not run: `fetch.py place` against NCDOT (the container's proxy refuses gis11); its requests are the ones the
  incident skill's tool tests send (T1 project, T3 Identify Route Milepost).
- The Project's reference copies equal the packages in every file they hold: `skill/ncdot-traffic-incident-mapper/`
  (23 files), `skill/ncdot-incident-detour-planner/` (12 files, not the network fixtures).

## Way back
Reinstall 18d and remove the detour skill in claude.ai. To restore the records and the base reference copy, run
`patch -R -p1` with `proposed/_history/2026-12-19_skill_split.diff` from `knowledge/`.
