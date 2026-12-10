# The claude.ai project's records, frozen on 10 Dec 2026

Byte-for-byte copies of 21 documents from the claude.ai project "transport", taken on 10 Dec 2026 for the handoff (`../README.md`). `SHA256SUMS` lists each file's checksum, which equalled the project file's when copied (run). These are records: they are not edited here, and a later change goes in the repository's own files and `DECISIONS.md`.

**Read them with three things in mind:**

1. **Paths inside them are the project's paths**, relative to its `knowledge/` folder (for example `incident_log/tmc_incident_log.html`, `proposed/modular_restructure_2026-11-28/`). `../RECONCILIATION.md` section 4 maps each tool's project path to its place in this repository. Paths that start `~/Downloads` are on the user's Mac.
2. **"Working copy", "current" and "in force" mean the state on 10 Dec in the project.** From the handoff on, this repository is the record for what it holds (`../RECONCILIATION.md` section 1). In particular, the index's rule 7 ("the repo … is read-only context") is superseded for what this repository holds.
3. **"Austin" is the user**, and "L<n>" is a row of the project's ledger (`proposed/LEDGER.md`, closed at L61). This repository's own decisions are "D<n>" in `DECISIONS.md`.

| File | What it is |
|---|---|
| `claude/index.md` | The project's index: which copy of each tool was current (path, version, checksum, full history), proposals, findings, open items, workspace records. The most complete single record; read the row of a tool for its history |
| `proposed/LEDGER.md` | Every decision on a proposal, L1 to L61, with who decided, what replaced it and the way back |
| `unified/README.md` | Workbench builds 1.8.4 to 1.9.2: what each changed, how it was checked, how to undo it |
| `claude/decisions_2026-11-19.md`, `claude/decisions_2026-11-21.md` | The open items of 19 Nov decided; 1.9.1 and its three search rules decided |
| `claude/incident_log_progression_2026-12-07.md` | The incident log's line from the Shift Update Template v32 to `f23897d0`, 45 steps with each request and need |
| `claude/icm_response_database_frontend.md` | The ICM Response Database and the engine: tables, matching, the 4 Dec real rows (section 12) |
| `claude/ncdot_ten_scenario_detours_2026-11-14.md` (current), `…-11-11.md` and `…-11-03.md` (superseded) | The ten test scenarios and their detour courses, with how each rule changed them |
| `claude/ncdot_tool_definitions_from_responses_2026-11-05.md` | NCDOT's Return Route and Identify Route Milepost tools, defined from their live replies (the skill's `ncdot-services.md` section 9 cites it) |
| `claude/skill_test_returns_2026-11-12.md` | The skill's held-out test round of 12 Nov |
| `claude/review_walk_s1_2026-11-21.md` | Scenario 1's reviewer walk on 1.9.1 |
| `claude/chromium_tests_2026-11-25.md` | The 25 Nov finding (bridge 910348 cutting ramp RMP-1108) that led to 1.9.2 |
| `claude/proposals_review_2026-11-27.md`, `claude/cleanup_rules_2026-11-27.md` | The 27 Nov review of every proposal folder, and the cleanup it led to |
| `claude/running_thread_2026-11-27.md`, `claude/running_thread_2026-11-28.md` | Shared state across that day's parallel threads; where they disagree with the index, the index wins |
| `claude/workspace_maintenance.md` | How the project's files were kept in order, and its maintenance log |
| `side_work_review/list_kit_review_2026-11-28.md` | Review of the user's list kit (the source of `tests/graphlib/graph.ts`) |
| `side_work_review/outside_chat_f8c6df8e_incident_log_2026-12-07.md` | Review of an outside chat that edited the incident log directly; led to L57 |

Left out on purpose: `claude/ncdot_sop_manual_requirements_2026-11-09.md`, which quotes the SOP (D23).
