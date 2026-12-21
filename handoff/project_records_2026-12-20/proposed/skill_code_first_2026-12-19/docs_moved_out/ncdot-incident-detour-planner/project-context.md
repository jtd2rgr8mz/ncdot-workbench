# Material kept outside this skill

Nothing here is needed to run the skill: its scripts and references are complete on their own. These are the
"transport" Project's files that cover the same ground, for when the user works in that Project. Its `claude/index.md`
says which copy of each is current.

## The NCDOT Control Room SOP manual
The SOP manual itself is saved in the "transport" Project under `sop_manual/` (`MANIFEST.md` lists it); the rules taken
from it are summarized in the Project doc `claude/ncdot_sop_manual_requirements_2026-11-09.md`.

## ICM response (stage I): the decision matrix, kept in the Project
- Project docs: `icm_engine/icm_matrix.py` (decision-matrix engine 1.1; reads CSVs that use the original Access field
  names; `find_segment` takes `mm_system`, default `signed`, and refuses `lrs`), the matrix rows in `icm_engine/data/`
  (extracted 2026-12-04 from the center's ICM Response Database backend, phone numbers removed: 101 segments, each
  direction separate, 14,009 decisions, 256 alternate routes, 3,539 sign rows), `icm_engine/icm_schema.sql` with its
  SQLite and with-forms variants, the tests (72: `test_icm_matrix.py` 11 on invented fixtures,
  `test_icm_schema_sqlite.py` 35, `test_icm_schema_variants.py` 14, `test_icm_real_data.py` 12 on the real rows), and
  `icm_response_database_frontend.md` (what the front end does, and in §12 how the backend was read and checked). If
  working outside that Project, ask the user for these.
- The backend is the operational copy: replaying its 11,361 logged responses through the engine reproduced 2,164 of
  the 2,167 logged in 2026. Coverage: I-26 (exits 1-54), I-40 (259-270 and 298-319), I-85 (10-32), I-95 (10-87).
  Anywhere else the answer is "no ICM segment", not "unchecked".
- Out of scope (decided 2026-12-04): signal timing plans and changeable trailblazers. Their tables were extracted but
  are not read or reported. Turn-by-turn text for a detour comes from the finalized detour (the course chosen),
  not from the backend's alternate-route text.

## The Project's own detour tools (a separate product; the skill does not need, ship or call them)
- The "transport" Project's own detour tool is the workbench, `unified/ncdot_detour_workbench.html` (1.9.9, 18 Dec;
  course search, ranking, reviewer questions looked up before they are asked, truck restrictions from NCDOT's
  ordinances and postings,
  bridge records, router and tracer, incident plan with the 20/10 sign set, live NCDOT loading, saved views, map
  capture, KMZ, distance measure). It is the one detour tool: Route Tracer V8 is a record since 2026-11-19. The
  Project's `claude/index.md` says which copy of each tool is current.
- Project docs under `detour_engine/`: `replay_harness.js` (offline replay of the ten scenarios from the lineage
  archive's captured responses), `build_report.py` (ranking and report), `patch_node.js` / `patch_node_grid.js`
  (ramp-crossing fix) and `junction_check.py` (independent check of that fix). Rerun on 2026-11-11 under the reference
  rules; it produced `claude/ncdot_ten_scenario_detours_2026-11-11.md`. It has been a record since 2026-11-14: it can't
  read bridge records. The report `claude/ncdot_ten_scenario_detours_2026-11-14.md` (the workbench's engine, live
  data) shows how each rule changes the results, at the old positions; the current course lists, on workbench 1.9.6
  with the scenarios placed from NCDOT's mile-marker signs (15 Dec), are in
  `proposed/scenario_positions_from_signs_2026-12-15/`. See "Where the tools stand" in diversion-method.

## Process history: which stage is where
`references/process-history.md` keeps the stages of the original skill's history that concern detours, with their
original numbers: 8 diversion thinking, 9 ITS inventory and device roles, 10 the ITS and detour map, 14 the method for
choosing a detour, 16 the method file brought up to the decided rules, 20 the open decisions taken (19 Nov), 22 the
ICM rows and the scope rule (4 Dec), 25 gaps become Claude-review questions (15 Dec), 26 ramps kept apart from roads
they bridge (15 Dec), 30 NCDOT's truck restriction sources (18 Dec), 31 the engine and requests of its own (18 Dec),
and 33 the detour work split from the incident skill into this one (19 Dec).
