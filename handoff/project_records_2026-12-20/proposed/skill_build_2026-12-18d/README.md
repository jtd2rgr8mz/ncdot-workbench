# Skill build 18d, 18 Dec 2026 evening ET (19 Dec UTC): SKILL.md made to read as a skill (ledger L109)

**Superseded by the split (L110, `proposed/skill_split_2026-12-19/`):** Austin, 8:48 PM ET, asked for the detour work to be kept apart from the incident identification and logging; the incident skill of the split replaces 18d, and the detour work is a new skill.

**Installed 18 Dec 2026, 8:50 PM ET:** Austin uploaded it; the synced copy read 19 Dec 01:51 UTC has tree `ed25fad886e2`, equal to the package (run).

**Was: awaits upload by Austin:** in claude.ai, upload `for_install/ncdot-traffic-incident-mapper_build_2026-12-18d.skill`
in place of the installed 18c build (`proposed/skill_build_2026-12-18c/`, `e82c363a…`; synced tree `0bbfd871c951`,
read 19 Dec 01:40 UTC, run). After the upload, check that the installed tree is `ed25fad886e2`
(`python3 -I -B proposed/skill_build_2026-11-27/scripts/tree_hash.py <synced skill folder>`).

## Why
Austin, 18 Dec 2026, 8:38 PM ET, on the installed 18c: "The newly installed skill doesn't read as a skill. No trigger
description, etc." Read on the installed copy (run): the frontmatter was valid (`name`, `description`), but the
description opened "End-to-end work with NCDOT's public ArcGIS services ..." and its "Use whenever ..." clause began
after about 520 characters, past the roughly 250 characters that skill lists show (the session's own skill list cut it
at "running long requests through a real browser or scheduled…"). The body opened with how the work was built, then a
100-line catalog of files, half of them in the "transport" Project rather than the skill, before any instruction.

## The package

| | |
|---|---|
| Package `for_install/ncdot-traffic-incident-mapper_build_2026-12-18d.skill` | sha256 `53d07a5cb1ea5bace755b79a6763de22ee254439fd783a97cb4e85b251f16563`, 935,448 bytes, 77 files, tree `ed25fad886e2` (18c: 75 files, `0bbfd871c951`) |
| Built by | `scripts/build_2026_12_18d.py` from the 18c package and `new_files/`; unchanged entries keep their bytes and dates; each text replacement must match once. Two runs gave the same sha256 (run). |
| `SKILL.md` | Rewritten (`new_files/SKILL.md`, 228 lines, was 405). Description starts "Use when a crash, closure or detour on a North Carolina road comes up, or NCDOT's GIS: ..." with the same coverage (844 bytes, was 1,021). Body in the order a skill is used: what it does; when to use it and when not; first, every session (the four self-tests, reaching NCDOT); a job table (job, command, reference); steps per job (L, 7-9, I, 1-3, 2, 4-6); the rules for every job (working rules and stand-ins, kept); reporting; the files; the example. Diff: `checks/SKILL_md_18c_to_18d.diff`. |
| New `references/connections.md` | The old Stage C (junctions and county chains), unchanged in substance. |
| New `references/project-context.md` | The old Files section's Project-only material (SOP manual location, ICM engine and rows, the workbench and `detour_engine/`) and the process-history stage index. The skill needs none of it (rule 8). |
| Other text | `testing-protocol.md` and `diversion-method.md` point to the new job names; `process-history.md` Stage 32. Diff: `checks/references_18c_to_18d.diff`; file list `checks/files_vs_18c.txt`. |

## Checks (run)
- From a clean unzip: `ncdot_tim.py selftest` and `locate.py selftest` SELFTEST PASSED, `fetch.py selftest` ALL PASS,
  `run_scenarios.sh` ALL PASS (ten locations byte-exact, `detour.js selftest`). Scripts and fixtures are 18c's, byte for
  byte.
- The frontmatter parses as YAML with keys `description` and `name`; the description is 844 bytes, and its first 250
  characters hold the triggers.
- Every rule of the old body is in the new one or moved whole to `connections.md` / `project-context.md` (read, line by
  line); dropped only: two dated asides (the fetcher limit "previously said ~260", a 2 Nov hand-copy incident) whose
  lessons stay as rules.
- The Project's reference copy `skill/ncdot-traffic-incident-mapper/` equals the package in every file it holds (25).

## Way back
Reinstall 18c. To restore the records and reference copy, run `patch -R -p1` with
`proposed/_history/2026-12-19_skill_reads_as_skill.diff` from `knowledge/`.
