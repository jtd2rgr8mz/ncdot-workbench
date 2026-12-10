# Everything still open, from both records (10 Dec 2026)

One list. Items from the claude.ai project's index ("Open items", `project_records/claude/index.md`) keep their wording's substance and name where the detail is. Items from this repository's `DECISIONS.md` Open list are summarised in section C; that list stays the live one for them. Closed items are not repeated here; the index keeps them with how they closed.

"Whose step" says who can close it: **user** (a decision or something only the user has), **anyone** (work that can be done and proposed in a pull request), or **NCDOT** (data only NCDOT holds).

## A. Decisions and checks waiting (from the project)

| # | Item | Detail | Whose step |
|---|---|---|---|
| P1 | Apply the shared road segments rule (L61) and check each tool against it. Tools that read `Route2` (found by search, read): the geometry map's embedded roads; the incident log's `incident_log/src/log/12_ncdot_lookups.js` and `12b_snapshot_map.js`. Whether each lists or draws a shared segment twice is not yet read | `RULES.md` 10 Dec; ledger L61 | anyone to check; user's yes for a change |
| P2 | Independent check of the workbench's courses for scenarios 2 to 10. Only scenario 1 has had a second program to compare with; which engine is right is settled (the workbench). A candidate checker is the list kit, whose graph library is `tests/graphlib/graph.ts` | `project_records/claude/ncdot_ten_scenario_detours_2026-11-11.md`; L61 | anyone |
| P3 | Reviewer checks on scenario 1: the camera nearest the rejoin ramp (CCTV05-I40-290W_NC54, 701 ft); the Wade Ave movements, which NCDOT's data has as no ramp; two signs flagged "facing unclear" | index "Decided results"; `project_records/claude/decisions_2026-11-19.md` | a person with cameras or imagery |
| P4 | The 20/10 sign rule's live answer has not been compared with anything; seven code questions carried from 1.9 (`capF` 1.4 for scenario 4, sign test against 20/10, OFFLINE DMS, one-vertex turn headings, unmatched bridge records, `qAll` paging, the 40 ft and 60 ft tolerances) | `project_records/claude/decisions_2026-11-21.md`, "Open" | anyone |
| P5 | Turn-by-turn text: L35 says it comes from the finalized detour, but the workbench has no turn-by-turn output (its courses carry roads, turns, cameras and signs). A new feature to scope | 4 Dec apps review (a claude.ai document, not copied); index | user, to scope |
| P6 | The incident log's sign scenario and ICM part are free text ("option list to come"). The ICM backend tables now name every sign scenario per segment, so a pick list could come from `icm_engine/data/` (inferred) | `incident_log/src/log/10_event_forms.js` | user's yes |
| P7 | HighwayExit cross-check for the incident log's exit lookup: add NCDOT's HighwayExit layer as a cross-check that reports a gap, not a replacement | project `proposed/detour_937_impact_2026-12-03/README.md` P1 | user's yes |
| P8 | One NCDOT client for both pages. The workbench uses GET and resends once on an error; the incident log uses POST, a 20 s timeout and 5 tries. Sharing one changes a page's requests: a behaviour decision | project `proposed/modular_restructure_2026-11-28/README.md`; L28 | user |
| P9 | Not covered by any test: map capture and its PNG, the measure tool, Share and KMZ save, the pages' live NCDOT loading (partly covered by `npm run test:live` for the workbench). Never checked: the shift computer, gis11 from its network, a real paste into email, browsers other than Chromium | index; `TOOLS.md` A2 | a person on the shift computer |
| P10 | The incident log's TIMS number is off (`USE_TIMS_NUMBER` in `01_config.js`); turn it on only if the centre's logs need it | index | user |
| P11 | ERM: the logging proposal (`erm_logging_2026-11-20/`) waits for the user's yes and needs the user's ERM export to re-verify; ERM fields, lane order, incident types beyond crash and dismissed report, and whether an ERM response plan is the log's ICM scenario are open in its README | project `proposed/erm_logging_2026-11-20/`, `erm_to_log_2026-11-20/` | user |
| P12 | The site workflow (a point in; road, measure, nearby roads, structures and a map out) is a proposed skill stage that needs a live rerun. This repository's `app/lib/site.js` is the same idea built as modules (D20); whether the skill stage is still wanted is not decided (inferred) | project `proposed/site_workflow_2026-11-26/` | user |
| P13 | The list kit: `build-roadways.ts` and its one-line fix not run (needs the user's "individual roadways" GeoJSON folder); putting the kit in a page is the user's decision | project `proposed/list_kit_crosscheck_2026-11-28/`; `project_records/side_work_review/list_kit_review_2026-11-28.md` | user |
| P14 | SOP appendices A, B, C, E, F and H were transcribed by hand and not proofread; needs the SOP PDF, which was not found on the user's Mac (3 Dec) | project `sop_manual/MANIFEST.md` | user |
| P15 | The user's outside chat's `nc_consolidated_2026-11-30.zip`: a corrected build of the list kit's GeoJSON and a map of 596 turn questions over the ten scenarios. Adoption pending | project memory (read); the zip is in the user's `~/Downloads` | user |
| P16 | Detour record 937 is outside the I-40 ICM limits (answered 3 and 4 Dec). Left open only if the operations map is out of date | index | NCDOT |

## B. Opened by this handoff

| # | Item | Whose step |
|---|---|---|
| H1 | The claude.ai project's index and dashboard still describe the project's files as the record and this repository as "read-only context". A line at the top of the index saying that this repository is the record from 10 Dec would keep the two from contradicting each other | anyone, in the project, on the user's yes |
| H2 | The repository's `README.md` covers the workbench, incident log and app in detail; the ICM engine, the skill and the geometry map have only `handoff/TOOLS.md` and their own files. A README per tool folder would help a reader who arrives at that folder first | anyone |
| H3 | `npm test` now runs the ICM engine's and the skill's tests with Python 3. They were seen passing on SQLite 3.53.1 (run); GitHub's runner has another SQLite version, so the first `test` check on GitHub is the first run there | anyone, watching the check |

## C. This repository's own open list

Kept in `DECISIONS.md`, "Open" (read, 10 Dec): replacing the stored test networks; a live check for the incident log's NCDOT lookups; the GitHub ruleset on `main` (only the user can set it); deleting ten merged branches (decided D30, the user's step on GitHub); turning the push check on automatically in cloud sessions; whether a variant-recording mismatch should fail `npm test`; the decisions in agenda item 1's plan (the bridge check's 300 ft and exact names); hosting, sign-in and storage for the app (D22); return-later items R1 to R5, R7 and R8 (D24); whether the SOP text should be kept here (D23); continuing the Courses question export through all scenarios (D31).
