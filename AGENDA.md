# Agenda

The work decided as next, in order. Each item has its own folder with its plan, its inputs and the checks behind it. When an item is decided or finished, `DECISIONS.md` records it. Undecided questions are kept in `DECISIONS.md`'s Open list, not here.

| # | Item | Status | Plan |
|---|---|---|---|
| 1 | **Answer the Courses tab's questions from road data.** The workbench answers each deciding question itself when the roadway runs settle it (`patch_193.py`, workbench 1.9.3, and the individual roadway maps). It shows the junction as the evidence, and leaves the question open, saying why, when the runs don't settle it | Next. A preview answers 85 of 86 deciding questions on the ten stored networks (D17). The first pull request is roadway runs in the source (1.9.3), then the answers (1.9.4) | [`agenda/01_courses_questions/`](agenda/01_courses_questions/README.md) |
| 2 | **The operator app prototype, for supervisors.** One incident carried through one app, as one HTML file that opens with no install. The SOP's operator duties are the guide (D22–D24) | In progress. On `main`: prototype 1 (D25), the rule-based drafts (#11), and since 11 Dec one interface in place of four: one map and one panel for one incident (D39, D40). What is left is in the plan, under "Next" | [`agenda/02_application/`](agenda/02_application/README.md) |
