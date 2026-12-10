# How the project's records and this repository's records were joined (10 Dec 2026)

Until 10 Dec 2026 the work had two records that each said the other was not authoritative. This file names each conflict, how it is resolved, and why, so that a later reader does not have to rediscover it.

## 1. Which record is authoritative

| Before | Said | Source |
|---|---|---|
| The claude.ai project's index, rule 7 (4 Dec, L44) | "Austin's repo `jtd2rgr8mz/ncdot-workbench` is read-only context and is not counted." Copies outside the project are convenience copies, "safe to use only while its checksum matches a row here" | `project_records/claude/index.md` (read) |
| This repository's D7 (28 Nov) | "For git, this repository is the source of truth, kept separate from other records." The user: "Keep the repo as the source of truth for now as far as the git is concerned. Do not bleed contexts." | `DECISIONS.md` (read) |

The two did not contradict each other in practice: the project ran the tools, and this repository ran git. They did mean that neither described the other's work. The project's index has no row for the app prototype, the live check or the agenda (read), and this repository had the incident log of 27 Nov while the project's was ten builds later (run, `diff -r`).

**Resolved by the user's message of 10 Dec, 1:26 PM ET:** "Remember the repo now. We need to pass off our work to it." This is read as follows (Claude's reading of the message, not the user's words):

- From this handoff on, **this repository is the record** for every tool and document it holds (`TOOLS.md` section A). A change to one of them is made here, through a pull request.
- The **claude.ai project's files are the archive** for what this repository leaves out (`TOOLS.md` section B). Its index stays as written on 10 Dec and is copied here as `project_records/claude/index.md`.
- "Do not bleed contexts" (D7) is kept in its sense of not mixing unrelated work: the handoff brings in only this project's work, and nothing from the user's other projects.
- Index rule 7's "repo excluded" is superseded for what this repository holds. For what stays in the project (rollback copies, lineage, session bundles), rule 7 still describes where they are.

## 2. Two decision records, one from now on

- **The project's ledger** (`project_records/proposed/LEDGER.md`): rows L1 to L61, 27 Nov to 10 Dec, every decision on a proposal and how to return to it. Its reverse diffs are in the project's `proposed/_history/`.
- **This repository's `DECISIONS.md`**: D1 onward, every decision about the repository.

From this handoff on, **new decisions go in `DECISIONS.md` only**; the ledger is closed at L61. The ledger's rows are referred to as "L<n>" and this repository's as "D<n>", so the two never collide.

Where they overlap:

| Project | Repository | Relation |
|---|---|---|
| L29 (28 Nov): the workbench and incident log built from the source tree `proposed/modular_restructure_2026-11-28/` | D1 (28 Nov): this repository filled from that tree's standalone zip `d1f49de0…` | The same source, same day. From then the two copies diverged: the project changed the incident log (L37 to L60), the repository added the git practices, the live check, the agenda and the app (D5 to D32) |
| L7 (27 Nov): workbench 1.9.2 adopted | D1, and every reference page since | The same page, `3afd100c…` (run, 10 Dec) |
| L37 to L60: incident log builds `cb11ee66…` to `47298adc…` | (none until this handoff) | Brought in by this handoff; the D entry for it is added with this pull request |
| L24, L27, L30: the list kit's graph library as a cross-check of the workbench graph | `tests/graph_crosscheck.js` with `tests/graphlib/graph.ts` | The same cross-check, renamed for the repository (read: both headers describe it) |
| The project's ten 18 Nov live networks (`tests/inputs/net_2026-11-18_s01-s10.zip`) | `tests/fixtures/networks/s01.json` to `s10.json` | The same files (run, 10 Dec: `cmp` on s01, s05 and s10) |
| `proposed/` folders with a "PROPOSED, NOT IN FORCE" README | a pull request, or a folder under `agenda/` while the decision is open | The same role |

## 3. What was brought in, and what was left out

Brought in by this handoff (each checked by checksum or by its tests, run 10 Dec):

- The incident log source at build `47298adc…`, its reference page, its eight variant recordings, and nine regression test files (ten steps of `npm test`) with their inputs (`tests/incident_log/`, `tests/fixtures/incident_log/`). Paths in the tests were changed only where the repository's layout differs (`ncdot_stub.js` reads `tests/fixtures/incident_log/`).
- `icm_engine/` with its six backend tables, `skill/` (the 4 Dec build, all 56 files), `geometry_map/`.
- `handoff/project_records/`: 21 of the project's documents, byte for byte (run: every sha256 equal to the project file's). Left out of them on purpose: `claude/ncdot_sop_manual_requirements_2026-11-09.md`, because it quotes the SOP (D23).

Left out, with where each is: `TOOLS.md` section B.

## 4. Paths: project to repository

| Project path (under `knowledge/` unless marked) | Here |
|---|---|
| `unified/ncdot_detour_workbench.html` (working copy) | built from `workbench/`; reference `tests/reference/ncdot_detour_workbench.html` |
| `incident_log/tmc_incident_log.html` (working copy) | built from `incident_log/`; reference `tests/reference/tmc_incident_log.html` |
| `incident_log/superseded/tmc_incident_log_2026-11-09.html` | `tests/reference/earlier_tmc_incident_log.html` (the same 9 Nov page, the trial's "old" page; read in `README.md`) |
| `proposed/modular_restructure_2026-11-28/{workbench,incident_log,build.mjs}` | `workbench/`, `incident_log/`, `build.mjs` |
| `proposed/modular_restructure_2026-11-28/tests/*.test.js` (the ten added 4 to 10 Dec) | `tests/incident_log/` |
| `proposed/modular_restructure_2026-11-28/tests/inputs/` | `tests/fixtures/incident_log/` (the 18 Nov network zip is `tests/fixtures/networks/`) |
| `proposed/incident_log_validation_2026-11-27/final_checks/full_trial.js` | `tests/full_trial.js` |
| `icm_engine/` | `icm_engine/` |
| `skill/ncdot-traffic-incident-mapper/`, `…-evals/` | `skill/` |
| `geometry_map/ncdot_geometry_map_offline.html` | `geometry_map/` |
| `downloads/ncdot-detour-workbench-and-incident-log.zip` | the repository itself; a zip of `main` replaces it |
| `claude/*.md`, `proposed/LEDGER.md`, `unified/README.md` | `handoff/project_records/` (frozen copies) |

## 5. Convenience copies on the user's Mac

The user's `~/Downloads` holds convenience copies of the current tools (the incident log page and the source zip were last replaced on 4 to 5 Dec, L53; later builds may or may not have been copied there, not checked in this handoff). They are not the record. Built pages from this repository's `main` replace them; superseded copies go to `~/Downloads/_deprecated_tool_copies/<tool>/` (`RULES.md`).
