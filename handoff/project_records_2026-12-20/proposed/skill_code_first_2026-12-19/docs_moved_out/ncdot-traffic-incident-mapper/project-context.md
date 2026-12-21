# Material kept outside this skill, and the history index

Nothing here is needed to run the skill: its scripts and references are complete on their own. These are the
"transport" Project's files that cover the same ground, for when the user works in that Project. Its `claude/index.md`
says which copy of each is current. The ICM decision matrix and the Project's detour tools belong to the separate
detour skill's work and are listed there (split 2026-12-19).

## The NCDOT Control Room SOP manual
The SOP manual itself is saved in the "transport" Project under `sop_manual/` (`MANIFEST.md` lists it); the rules taken
from it are summarized in the Project doc `claude/ncdot_sop_manual_requirements_2026-11-09.md`.

## Process history: which stage is where
- `references/process-history.md`: how the work was built and what broke and why, stage by stage. Stage 13 is
  locating, 14 the diversion method, 15 the bug audit, 16 bringing the method file up to the decided rules, 17
  the roads layer's passing server error, 18 the held-out test returns checked against live data, 19 the review of
  every version and test round, 20 the 19 Nov build (decisions D1 to D3, the Return Route Tool and the NCRoutes
  field codes, and the method text brought up to the workbench), 21 the 27 Nov build (the method text brought up
  to workbench 1.9.2, Stage C carried into the record), 22 the 4 Dec build (the ICM rows, the scope rule, the
  I-26 numbering jump, and NCDOT's HighwayExit table as a third anchor), 23 NCDOT's signs and exit table read live
  (14 Dec), 24 comparing routes on both carriageways (14 Dec), 25 the scenarios placed from the signs and the
  Claude-review rule for gaps in route rules (15 Dec), 26 the Claude review of the scenario questions, which found
  ramps joined to roads they bridge (workbench 1.9.7, 15 Dec), 27 Identify Route Milepost on live event points, 28
  Return Route with it, 29 Return Route's codes read from its job SQL and the geometry map shipped as the
  test page (16 Dec), 30 NCDOT's truck restriction sources, and the skill kept apart from the workbench
  (18 Dec), and 31 the skill made to act: its own requests, its own detour engine, and a manifest of its data (18 Dec), and 32 SKILL.md rewritten
  to read as a skill: trigger-first description, steps per job, this file and `connections.md` split out (19 Dec), and 33 the detour
  work split into its own skill, this skill keeping the incident's identification and logging (19 Dec).
  Skim the stage you are about to repeat.
