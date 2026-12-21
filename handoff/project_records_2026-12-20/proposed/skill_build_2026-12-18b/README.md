# Skill build 18b, 18 Dec 2026: the skill standing apart from the workbench (ledger L105)

**Installed, now superseded by 18c (19 Dec):** Austin uploaded 18b; the synced copy read 19 Dec about 00:30 UTC has tree `f6070759bf08` (run). Build 18c (`proposed/skill_build_2026-12-18c/`, L108) adds the skill's own scripts, fetch code and detour engine and replaces it.

**Was: awaits upload by Austin:** in claude.ai, upload `for_install/ncdot-traffic-incident-mapper_build_2026-12-18b.skill` in
place of the installed 16 Dec build (`proposed/skill_build_2026-12-16/`, `fffc3c46…`; synced tree `29a58608a036`, read
18 Dec 23:15 UTC, run). It replaces both packages that were never uploaded: 16b (`93db7288…`, L97) and the first 18 Dec
build (`aaf742bf…`, L104, now in `proposed/skill_build_2026-12-18/superseded_do_not_install/`). After the upload, check
that the installed tree is `f6070759bf08`
(`python3 -I -B proposed/skill_build_2026-11-27/scripts/tree_hash.py <synced skill folder>`).

## Why
Austin, 18 Dec 2026, 6:10-6:14 PM ET (replacing his 9:46 AM "The skill must include it"):
"The skill and workbench are two separate products. That happen to address the same content. They should not be
dependent or intertwined with one another." Then: parts that complete either one are not removed; both may use a
resource, but neither may depend on the other; and the skill is a skill, not a build or a bundle. Standing rule:
`claude/index.md` rule 8 and ways-of-working rule 19.

## The package

| | |
|---|---|
| Package `for_install/ncdot-traffic-incident-mapper_build_2026-12-18b.skill` | sha256 `00407acc64e6bb190876e1e14f71a342736bea2e6e3705071477f3a40c88c436`, 380,378 bytes, 59 files, tree `f6070759bf08` |
| Built from | The 16b package, entry order and dates kept for unchanged entries, by `scripts/build_2026_12_18b.py` (each text replacement must match once). A second run gave the same sha256 (run). |
| Kept from the 18 Dec build | Everything that makes the skill complete: NCDOT's truck restriction sources (`references/ncdot-services.md`, "Truck restrictions"), the *Trucks* method (`references/diversion-method.md`), the truck step (`references/incident-playbook.md`), Stage 30, every script, fixture and the geometry map (`f6011b41…`, as in 16b). `incident-playbook.md` and `ncdot-services.md` are byte-equal to the 18 Dec build's. |
| Removed | `assets/ncdot_detour_workbench.html` (the workbench 1.9.9 page, 12,839,630 bytes). |
| Dependencies on the workbench taken out (text) | `SKILL.md`: the detour section was "Detour engine (stages 7-9) - also kept in the Project" with "The working copy is the workbench"; it now says stages 7-9 run from this skill alone (`diversion-method.md` with NCDOT's live services) and that the skill does not need, ship or call the workbench, nor the workbench the skill. ICM turn-by-turn now comes from "the course chosen", not "the workbench's course". The bridge-records line says `NCDOT_Structures`, read live, not "the workbench reads them". `diversion-method.md`: "Where the tools stand" says none of the tools is part of the skill and the skill needs none of them; the *Trucks* label is "sources read 2026-12-18" (was "workbench 1.9.9"); the at-grade check reads `NCDOT_Structures` live (was "already in the workbench's bridge rule"). `process-history.md`: Stage 30 retitled "and the skill kept apart from the workbench", with a "Then (build 18b)" note and the lesson. |
| Left as they are | Mentions of workbench versions as the date or origin of a rule (for example "workbench 1.9, decided 2026-11-21") and the record of past stages: they say where a rule came from, not something the skill needs. No script names the workbench (grep, run). |

## Checks (run)
- `checks/package_2026-12-18_to_2026-12-18b.diff`: against the 18 Dec build `aaf742bf…`, three text files differ
  (`SKILL.md`, `diversion-method.md`, `process-history.md`) and the workbench page is gone; nothing else differs.
- `checks/package_2026-12-16b_to_2026-12-18b.diff`: against 16b, the five text files of the 18 Dec work.
- `checks/installed_2026-12-16_vs_2026-12-18b.txt`: against the installed copy, the same five text files and the
  geometry map (16b's choice-list form, L97).
- `ncdot_tim.py selftest` and `locate.py selftest`: SELFTEST PASSED in the unpacked package.
- The Project's reference copy `skill/ncdot-traffic-incident-mapper/` equals the package in every file it holds; its
  `assets/ncdot_detour_workbench.html` is deleted.
- The workbench does not depend on the skill: its source names no skill file (grep of
  `proposed/modular_restructure_2026-11-28/workbench/src`, run 18 Dec). It was not changed.

## Way back
Reinstall the 16 Dec package (or upload 16b). To restore the Project's records and reference copy to the first 18 Dec
build, run `patch -R -p1` with `proposed/_history/2026-12-18_skill_apart_from_workbench.diff` from `knowledge/`, copy
`assets/ncdot_detour_workbench.html` back from the 18 Dec package, and move its `superseded_do_not_install/` folder back
to `for_install/`.
