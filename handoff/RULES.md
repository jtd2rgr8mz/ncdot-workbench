# The user's standing rules

These apply to every change, in this repository and wherever the work goes next. Each gives its source and date. Quotes are the user's words (read). Where a rule was written for the claude.ai project, the line "Here:" says how it applies in this repository.

## 1. The project instructions (set 19 Nov 2026)

The claude.ai project's instructions, as the user keeps them (read, 10 Dec):

> Read claude/index.md first: it says which copy of each tool is current. Change a tool only at its listed path and update its row in the same step; put proposals under proposed/. Live NCDOT data wins over the operations map and KMZs. State the verified location only. Measure rather than assume, and label a guess APPROXIMATE. Say for each claim whether it was run, read, or inferred. Never copy large data by hand. Keep logins, device addresses and phone numbers out of every file. Compare a new version of a tool against the previous one before delivering it.

Here:
- "Which copy is current" is answered by `handoff/TOOLS.md` and by each app's `build.json` (`expect_sha256`), and the project's index is a record (`RECONCILIATION.md`).
- "Change a tool only at its listed path" means: change its source in this repository on a branch, `npm run build`, `npm test`, a pull request (`CONTRIBUTING.md`). Never edit a built HTML page.
- "Put proposals under proposed/" means: a proposal is a pull request, or a folder under `agenda/` while its decision is open. It is not in force until merged.
- "Compare a new version against the previous one" is what `npm test` does: every page is built and compared with its reference page; differences are the evidence for the change (`README.md`, "Making a change").
- "Never copy large data by hand": data moves by script or file copy and is checked by checksum, as this handoff did.

## 2. Rules the user added later (from the project's memory and ledger)

| Date | Rule | Source |
|---|---|---|
| 27 Nov | Track the denials and deprecations of proposals instead of wiping them, so a decision that later needs returning to isn't missing. One row per decision, never edited or removed; a way back for each | "track the denials and deprecations of the proposal instead of merely wiping clean…" (ledger header). Here: `DECISIONS.md` works the same way |
| 4 Dec | ICM signal plans and trailblazers are out of scope project-wide. Turn-by-turn text comes from the finalized detour, not from the ICM backend | "drop the signal fields. It's preset configurations, nothing on the operators end and is now out of scope" (L35, L37) |
| 4 Dec | A flaw like the I-26 segment-numbering flaw (a tool giving wrong results) is fixed, not just logged; no need to ask first | "Any flaw like this should be fixed. So ye fix it." (L42). Here: still through a pull request, which the user merges |
| 4 Dec | The project must hold every kind of tool copy (current copies, rollback versions, distribution zip); repo excluded | L44. Still in force: on 10 Dec the user kept it ("not reversing the read only part", L62); this repository is a snapshot changed only on a direct connection (`RECONCILIATION.md` section 1) |
| 4 Dec | Nothing deprecated should look current. The user's `~/Downloads` keeps only current tool copies; superseded ones go to `~/Downloads/_deprecated_tool_copies/<tool>/` | "Replace everything that might confuse me as current later on, when in fact it's deprecated" (L53) |
| 4 Dec | The quality bar: "Would I present this as a finished product to the supervisors?" If not, the work still needs doing | Said after the incident log bug sweep (L56) |
| 7 Dec | If the user supplies incident log versions v1 to v31, the goal is to find the progressive refinements across them and plan future ones (guesses labelled, filed as proposals), not only lineage or regression | project memory, 7 Dec |
| 4 Dec | New data sources are read for what they enable, not just their rows | project memory, 4 Dec (TIMS incidents service) |
| 10 Dec | Shared road segments (one carriageway carrying two or more routes, NCDOT `Route2` to `Route6`) are shown once, under the higher-order route (I > US > NC > SR; same class, lowest number), with the other routes as labels | the user's decision card (L61). Not yet applied in any tool (`OPEN_ITEMS.md`) |
| 10 Dec | The repository receives the project's work, written for a reader with only what it contains: be specific, never assume a connection is obvious | "Remember the repo now. We need to pass off our work to it…" (this handoff) |
| 10 Dec | The project stays the record and the repository stays read-only context, changed only when the user directly connects a thread or session to it | "not reversing the read only part. Keep it in the project until a direct reconnecting to the repo. Like I did so here." (L62, D35) |

## 3. This repository's own rules (unchanged)

`CONTRIBUTING.md` and `CLAUDE.md`: `main` changes only through a pull request; history is never rewritten; undo by reverting; remove only what can be restored; every pull request records its decision and checks; the tests are offline and byte-exact; the live check (`npm run test:live`) is separate and reports differences, not failures. Run `git config core.hooksPath .githooks` once per clone.

## 4. What never goes in a file

Logins, passwords, device network addresses, phone numbers, and the names or account values of operators. The ICM tables had phone numbers replaced (`[phone removed]`) and their tests fail if one appears. The ERM export and the ICM operator log stay with the user for this reason. The SOP text stays out (D23).
