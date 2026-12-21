# Skill build 18c, 19 Dec 2026: the skill's own scripts, fetch code and detour engine (ledger L108)

**Installed 18 Dec evening, now superseded by 18d:** the synced copy read 19 Dec 01:40 UTC has tree `0bbfd871c951` (run). Austin, 8:38 PM ET: "The newly installed skill doesn't read as a skill. No trigger description, etc." Build 18d (`proposed/skill_build_2026-12-18d/`, L109) rewrites SKILL.md and replaces it.

**Was: awaits upload by Austin:** in claude.ai, upload `for_install/ncdot-traffic-incident-mapper_build_2026-12-18c.skill`
in place of the installed 18b build (`proposed/skill_build_2026-12-18b/`, `00407acc…`; synced tree `f6070759bf08`,
read 19 Dec about 00:30 UTC, run). After the upload, check that the installed tree is `0bbfd871c951`
(`python3 -I -B proposed/skill_build_2026-11-27/scripts/tree_hash.py <synced skill folder>`).

## Why
Austin, 18 Dec 2026, 6:31 PM ET, about build 18b: "Where are the full script/code fixtures, you know? What produced the
fixture outputs. Kind of seems important. The data alone in the skill seems inoperable and lacks instructions. All in
all, its documentation, not functionality and direct action focused". Read on 18b (run, grep): its scripts were
offline helpers only; its fixtures came from browser fetches whose code was not in the skill; stages 7-9 (find, rank
and check detours) had a written method and no engine. The coordinator's reading, confirmed on a decision card ("Yes,
its own engine"): the skill holds the code that produced its fixtures and runs each stage itself, with run steps.
It stays apart from the workbench (index rule 8, ways-of-working rule 19): it ships, calls and needs no workbench file.

## The package

| | |
|---|---|
| Package `for_install/ncdot-traffic-incident-mapper_build_2026-12-18c.skill` | sha256 `e82c363ab06360e8f9f7a2e82e74fd74665df999580caefd291f122dec7f7675`, 935,361 bytes, 75 files, tree `0bbfd871c951` (18b: 59 files, `f6070759bf08`) |
| New `scripts/fetch.py` | Python standard library. Asks NCDOT read-only (gis11 and NCDOT's ArcGIS Online; `NCDOT_HOST` / `NCDOT_AGOL` override them), with the rules learnt so far built in: outSR 2264 or 4269, never 4326 for measuring; resend up to 5 times on "Failed to execute query."; paging (NCTN pages by `FID`); GP jobs submitted, polled every 2 s up to 3 min, results read with `outSR=2264&returnM=true`. Subcommands `get`, `gpjob`, `devices`, `chain`, `roads` (the same URLs `locate.py urls` prints), `locate` (devices, chain and roads at the anchor, then the location report and the next command), `network` (the detour network file), `questions` (NCDOT rows that answer the reviewer's questions on a course), `selftest`. `--browser FILE.js` writes a console script that saves the same file where a proxy refuses NCDOT. |
| New `scripts/detour.js` | The detour engine for stages 7-9 (Node 18+, no packages): every course that passes the method's rules, ranked, with turns, cameras, signs, bridges and the reviewer's questions; `--questions` answers questions from NCDOT rows (a NO bans the movement and the search runs again, up to 5 rounds); `--no` for a reviewer's NO; `--json`, `--digest`, `selftest`. Generated, not hand-copied: `scripts/make_engine.py` (this folder) takes the route, graph, search, ranking, incident-plan and question modules of the workbench source (`proposed/modular_restructure_2026-11-28/workbench/src/app`, read only) and wraps them with `scripts/detour_cli.js` (this folder). The skill holds its own copy: nothing in it calls the workbench, and the workbench is unchanged. |
| New `scripts/run_scenarios.sh` | The ten training scenarios: `locate` from the saved replies compared byte for byte with `scenario_runs_measured.txt`, then `node detour.js selftest`; `--live` fetches again. |
| New `scripts/data/reviewed_questions.json` | Claude's 15 Dec imagery answers (L89), as the engine's recorded answers. |
| New fixtures | `scripts/fixtures/network_2026-11-18/` (the ten scenario networks `s01`-`s10.json.gz` and `expected.json`, the engine's results on them) and `scripts/fixtures/MANIFEST.md`: for every saved reply, what produced it, when, its sha256 and the command that makes it again (text from `scripts/MANIFEST_body.md`). |
| Changed text | `SKILL.md`: new "Run it" section (commands per job), Files section lists the four scripts, Stage L and stages 7-9 say how to run them; the description is unchanged (1,021 bytes, at its limit). `references/diversion-method.md`: "Where the tools stand" names the skill's own engine. `references/process-history.md`: Stage 31. Full text diff: `checks/text_diff_vs_18b.diff`; file list: `checks/files_vs_18b.txt`. |

## Checks
- Run: the engine against the workbench page's own results on all ten stored networks: the same courses, labels,
  quick routes and bridges in every scenario.
- Run, from a clean unzip of the package: `ncdot_tim.py selftest` and `locate.py selftest` PASSED; `fetch.py selftest`
  (7 checks against a local mock server, GP job included) ALL PASS; `run_scenarios.sh` ALL PASS (ten locate runs
  byte-exact, `detour.js selftest` 10 networks plus 4 question-data checks); the `--browser` script passes
  `node --check`.
- Run, live in a browser tab on gis11 (Claude in Chrome), with the requests `fetch.py` makes: the network for
  RouteID 10000040092 at LRS 6.292 (20 main, 1,266 road pieces, 56 devices, 41 bridges); the question rows for
  scenario 1's course RouteIDs (RoadData 16: 21, 22: 37, 23: 63, 27: 23, 9: 0, 13: 0; structures 0; NCTN 0).
- Not run: `fetch.py` against NCDOT from this container (its proxy refuses gis11 and ArcGIS Online; the refusal is
  reported plainly). That scenario 1's questions would all come back YES from those rows is inferred, not run.
- The Project's reference copy `skill/ncdot-traffic-incident-mapper/` equals the package in every file it holds
  (23 files; it holds the new scripts and `fixtures/MANIFEST.md`, not the network fixtures).

## Way back
Reinstall 18b (`proposed/skill_build_2026-12-18b/for_install/`). To restore the Project's records and reference copy,
run `patch -R -p1` with `proposed/_history/2026-12-19_skill_own_engine.diff` from `knowledge/`, and delete the files it
lists as added to the reference copy.
