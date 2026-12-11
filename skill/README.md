# Skill `ncdot-traffic-incident-mapper` (4 Dec build)

A claude.ai skill: instructions and scripts that Claude loads when the user's work touches NCDOT's road data. It covers testing NCDOT's public ArcGIS services (`gis11.services.ncdot.gov`) and making maps from them. It also covers placing an incident on the network from a route, direction and signed mile marker (stage L), and choosing a detour with its cameras and message signs (stages 7 to 9). Stage I asks whether an ICM response applies. Two folders are here:

- `ncdot-traffic-incident-mapper/`: the skill itself, 56 files (counted, run). `SKILL.md` is the entry point, with a stage map. `references/` holds nine method and reference texts. `scripts/` holds two offline Python modules, a browser probe and stored fixtures.
- `ncdot-traffic-incident-mapper-evals/`: `test_cases.md` (test cases and results to 12 Nov) and two review files of 13 Nov (`feedback_iteration1.json`, `feedback_iteration2.json`). These are the skill-creator reviews of test rounds 1 and 2 (project index, read).

This README is outside the skill folder on purpose. A file added inside `ncdot-traffic-incident-mapper/` would change the package's file list and tree checksum. How each claim is known is marked: *run* (done and seen), *read* (read in a file or the user's words) or *inferred* (reasoned, not seen). The full record is `handoff/TOOLS.md` A5 and the project index's "Skill" row (`handoff/project_records/claude/index.md`).

## Which build is current

- **The 4 Dec build** (ledger L41, L42, L43, read). Package sha256 `75bca48a97550fcf…`, 179,074 bytes, 56 files, tree `198e9a97ea1d`. The 56 files here equal the package's (`handoff/TOOLS.md` A5, run on 10 Dec). The project records this build as current, and as the one installed in the user's claude.ai account (L43: installed tree `198e9a97ea1d`, run on 4 Dec). The installed copy can't be measured from this repository. The project stays the record, so a newer build may exist there (`handoff/RECONCILIATION.md` section 1).
- **What the 4 Dec build changed** from the 27 Nov build (L41, read). Stage I covers ICM engine 1.1, its rows, its tests and the scope rule (L33 to L35). NCDOT's HighwayExit table is a third exit anchor. The text notes I-26's exit-number jump, and adds process-history Stage 22. It was text only; the scripts were unchanged.
- **Earlier builds.** The packages of 10, 12, 13, 19 and 27 Nov are in the project's `tool_versions/skill/` and `proposed/skill_build_2026-11-27/`, not here. Their history is the project index's "Skill" row.

## How to use it, and how to run its scripts

**As a skill:** it works only when installed in claude.ai. Then Claude reads `SKILL.md` whenever the user's message fits its description (the `description` field at the top of `SKILL.md`).

**To install a new build** (from `handoff/TOOLS.md` A5, read): zip the `ncdot-traffic-incident-mapper/` folder as a `.skill` package, and the user uploads it in claude.ai. Then check that the installed copy's tree equals the package's. The project's tree-checksum script is `proposed/skill_build_2026-11-27/scripts/tree_hash.py`, which is not copied here. **Not recorded in this repository:** the exact zip command, and the tree-checksum method. Both are in the project's `proposed/skill_build_*` folders.

**The scripts** use only Python 3's standard library and make no network requests. They write request URLs, read responses that were saved elsewhere, and check their own output (read in their headers). Run them from the skill folder, because `locate.py` imports from `ncdot_tim.py`:

```sh
cd skill/ncdot-traffic-incident-mapper
python3 scripts/ncdot_tim.py selftest
python3 scripts/locate.py selftest
python3 scripts/ncdot_tim.py --help      # point, urls, devices, webmap, validate, testplan, check
python3 scripts/locate.py --help         # urls, anchors, locate, chain, decode
```

`scripts/probe_roads_error.js` is pasted into a browser tab on NCDOT's server. It re-measures the roads layer's intermittent `Failed to execute query.` error. It is read-only and takes under a minute (`SKILL.md`, read). It is not run by any test.

## Tests

`npm test` runs both self-tests as its "skill self-tests" step (`tests/run_all.sh`, read). Each prints `SELFTEST PASSED`. On 11 Dec, `ncdot_tim.py selftest` passed 40 checks and `locate.py selftest` passed 47 (run). The project's records give the same 40 and 47 since 19 Nov (index, read). The checks run offline on the stored fixtures in `scripts/fixtures/`.

Not run by `npm test`: the test cases in the evals folder. They need Claude with the skill installed. The index says that three held-out cases are named in `test_cases.md` but kept only in the skill's working copy, so their assertions can't be read here (read). **Not recorded:** where that working copy is now.

## Inputs, and where they live

| Input | Where |
|---|---|
| Stored NCDOT responses for the self-tests | `ncdot-traffic-incident-mapper/scripts/fixtures/`. ITS sample of 31 Oct, the ten training scenarios of 2 Nov with measures of 5 Nov, the roads-error probe of 6 Nov, and returns of 12 Nov. |
| Live NCDOT data | Fetched outside the scripts, by a browser or the cloud fetcher, then saved and passed to the scripts. Which channel to use for which request length is in `references/browser-and-routines.md` and `SKILL.md` stage 2. |
| The SOP manual (the centre's Control Room SOP Manual VER 2-11) | The project's `sop_manual/`, not here (D23). The skill's playbook and method texts summarise rules taken from it. |
| The project documents `SKILL.md` names | It names them by the project's paths. Here: `icm_engine/` is the same path; the workbench is `workbench/`, not `unified/ncdot_detour_workbench.html`; the `claude/*.md` documents it cites are in `handoff/project_records/claude/`. Two are not here: `claude/ncdot_sop_manual_requirements_2026-11-09.md` (it quotes the SOP) and `detour_engine/` (`handoff/TOOLS.md` B). |

## How it connects to the other tools

- **Detour workbench** (`workbench/`). `references/diversion-method.md` states the detour rules in words, and the workbench implements them in code. When a rule changes, both are changed. For example, on 27 Nov: L7 adopted workbench 1.9.2 (the bridge rule for a ramp), and L14 adopted the skill build that put the same rule in the method text. Nothing checks automatically that they agree; the project index's "Diversion method" row records each time the text was brought up to the workbench. `SKILL.md` names the workbench as the one detour tool.
- **ICM engine** (`icm_engine/`). `SKILL.md` stage I uses the engine and its rows, which it says are kept outside the skill. Stage L (`locate.py`) gives the signed mile marker that the engine's `find_segment` needs. The engine refuses an LRS measure.
- **Incident log** (`incident_log/`). `references/log-records.md` maps TMC log fields to NCDOT's keys (county codes, signed mile markers). The log does its own NCDOT lookups in `incident_log/src/log/12_ncdot_lookups.js` and shares no code with the skill (read). The HighwayExit table that the 4 Dec build added as an anchor is the one the log has used for exits since L52 (read, `handoff/TOOLS.md` B).
- **Operator app** (`app/`). `app/lib/site.js` is the project's proposed site workflow built as modules (D20): a point in, and the road, measure, nearby roads, structures and a map out. The site workflow was proposed as a stage of this skill. Whether that stage is still wanted is not decided (`handoff/OPEN_ITEMS.md` P12).
- **The resend rule.** The skill says to resend a `Failed to execute query.` answer up to 5 times (`references/locating.md` §8). The geometry map, the app's client (`app/lib/ncdot.js`) and the incident log also try 5 times. The workbench resends once (`handoff/OPEN_ITEMS.md` P8, read).

## Cautions

- `locate.py` reads Interstate names only. Do not extend it to NC 540 by matching names: a test with NC 540 records renamed to I-540 gave queue cameras downstream of the incident (project index, "Use with the stated caution", read).
- Some sentences in the reference texts describe tools "as of" a date. "Where the tools stand" in `diversion-method.md` is headed "brought to 2026-11-27", with an ICM line added on 4 Dec (L41). Check `handoff/TOOLS.md` for the current state.
