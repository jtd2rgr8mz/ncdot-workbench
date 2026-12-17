# Everything still open, from both records (10 Dec 2026; section D added 15 Dec, section E 17 Dec)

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
| H1 | Closed 10 Dec (D35): the project's index now has a dated note of the handoff under its rule 7, which stands as the user asked (project ledger L62) | none |
| H2 | Closed 11 Dec (D36): `icm_engine/README.md`, `skill/README.md` and `geometry_map/README.md` say what each tool is, which build is current, how to run it and its tests, its inputs and where they live, how it connects to the other tools, and what is not recorded. The project's ledger row and index note for it are drafted in D36, to be entered in the project | none in this repository; the project's entry is the user's step |
| H3 | Closed 10 Dec (D34): the ICM engine's and the skill's tests passed in the first `test` check on GitHub, on its Python and SQLite (read in the check run of pull request #14). Before that they had been seen passing only on SQLite 3.53.1 | none |

## D. Opened 11 to 15 Dec (the project's ledger L63 to L80, and the second handoff, D42)

From the project's index, "Open items", and its ledger as of 15 Dec (`project_records_2026-12-15/`), and from bringing that work here. Sections A to C above still stand; P1 and P5 are partly answered (N1 and N2 below). Items here are numbered N1 on, so they are not confused with decisions D1 on.

| # | Item | Detail | Whose step |
|---|---|---|---|
| N1 | The shared-segment rule (P1) is now applied in the app (D39) and, for which carriageway a piece is, in workbench 1.9.4 and the incident log (L77). Still not checked: whether the geometry map and the incident log's lists and snapshot map show a shared stretch twice | `RULES.md` 10 Dec and 14 Dec; L61, L77, D39 | anyone to check; user's yes for a change |
| N2 | Turn-by-turn text (P5): the app writes one turn per sentence from the path, as a draft (D39); the workbench page itself still has none | D39 | user, to scope |
| N3 | Updated 17 Dec (D43): the joined incident log is now `c077c23c7f95e535…` (the project's source to L100 with D37), and it is in neither record's working copy. The project's working copy `3c507bbd…` still lacks D37's eight review fixes. Adopting D37 in the project is the user's call | D42, D43; `TOOLS.md` A2 | user's yes, then a project ledger row |
| N4 | Closed 15 Dec: the 14 Dec build was never uploaded; it was superseded by the 15 Dec build, which the user installed (L83, L85), and later builds (N12) | L85 | none |
| N5 | The embedded routing network's next steps: a prebuilt graph (real junctions, directed edges, stored turns), the incident log on the same network, a script to refresh the store from NCDOT, and entering an incident at any milepost (the store covers every interstate). Device positions stay checked live: NCDOT moved one sign and removed another between pulls | `project_records_2026-12-15/proposed/embedded_routing_network_2026-12-15/README.md`; L78 to L80 | anyone, in the order the plan gives |
| N6 | The operator app carries the stored network (its workbench header includes it, so its page is 14.3 MB) but its Demo and Live modes do not use it yet: Demo runs on the embedded scenario 1 network | `app/lib/engines.js`; D42 | anyone |
| N7 | Exit mile markers left as they were in L75: I-87 (NCDOT's signs disagree with the exit numbers by about 0.9 mi, so the signs are in doubt), I-295 exits 1 to 12, I-485, concurrencies, I-785 and I-795 | `project_records_2026-12-15/proposed/interstate_route_segments_2026-12-14/README.md`; L75 | NCDOT data, then anyone |
| N8 | Exit-list movements NCDOT could not confirm: of 61 movement clauses, 14 have ramps named by exit in NCDOT's data (13 agree, 1 corrected); 47 stay as the list says, unverified. A second source (HighwayExitsER, P7, or imagery) could check them | `project_records_2026-12-15/proposed/route_movement_evidence_2026-12-14/README.md`, sections 4 and 5; L68 | anyone with the second source |
| N9 | The ERM full-row proposal (row 2's DETAILS read in full) is not in force and optional; it needs the user's yes and their ERM export, which names operators and stays with them | `project_records_2026-12-15/proposed/erm_logging_fullrow_2026-12-14/README.md`; L69 | user |
| N10 | The embedded-versus-live recommendation for each dataset is a proposal, not in force; its Surry and Yadkin finding was applied (L71) | `project_records_2026-12-15/proposed/live_data_review_2026-12-14/README.md`; L70 | user |
| N11 | Closed 15 Dec: entered in the project's ledger as L81 and L82 | L81, L82 | none |

## C. This repository's own open list

Kept in `DECISIONS.md`, "Open" (read, 10 Dec): replacing the stored test networks; a live check for the incident log's NCDOT lookups; the GitHub ruleset on `main` (only the user can set it); deleting ten merged branches (decided D30, the user's step on GitHub); turning the push check on automatically in cloud sessions; whether a variant-recording mismatch should fail `npm test`; the decisions in agenda item 1's plan (the bridge check's 300 ft and exact names); hosting, sign-in and storage for the app (D22); return-later items R1 to R5, R7 and R8 (D24); whether the SOP text should be kept here (D23); continuing the Courses question export through all scenarios (D31).

## E. Opened 15 to 17 Dec (the project's ledger L83 to L100, and the third handoff, D43)

From the project's index, "Open items", and its ledger as of 17 Dec (`project_records_2026-12-17/`), and from bringing that work here. Sections A to D still stand, with N3, N4 and N11 updated above.

| # | Item | Detail | Whose step |
|---|---|---|---|
| N12 | The skill's 16b build (`ncdot-traffic-incident-mapper_build_2026-12-16b.skill`, `93db7288…`, tree `230770dd030d`) waits for the user to upload it in claude.ai; the 16 Dec build is installed. This repository's `skill/` already holds 16b's files. After the upload, the installed tree is checked with `scripts/skill_tree_hash.py` | `project_records_2026-12-17/proposed/skill_build_2026-12-16b/README.md`; L97 | user |
| N13 | The workbench does not mark a course's turn questions as Claude-review questions or record what Claude checked for each (the rule, route-data rule 10, is followed by hand; the 15 Dec review's records are in `project_records_2026-12-17/proposed/claude_review_2026-12-15/`) | L84, L89 | anyone, then the user's yes |
| N14 | The workbench does not check whether a rest area on a course is open; the reviewer checks DriveNC (route-data rule 13). An automatic check was offered, not requested | L91 | user, if wanted |
| N15 | From the Identify Route Milepost and Return Route tests: where I-587 ends (an event pin 2,190 ft past the route's recorded end), and where the "I-85 MM 87" DriveNC event is; the sign of the tool's `Distance` field rests on one road | `project_records_2026-12-17/proposed/identify_route_milepost_events_2026-12-15/README.md`; L92, L96 | NCDOT data, then anyone |
| N16 | The geometry map has not been run end to end live (its requests were run live in the tests of 15 and 16 Dec, but the browser used cannot open a local file). Where the map belongs among the apps was answered only as a recommendation | `geometry_map/README.md`; L94, L95 | a person with a browser |
| N17 | The full location snapshot of the incident log has not been run end to end live (injecting its code by hand would break the no-hand-copy rule) | project memory; L60 | a person with a browser |
| N18 | The project's record of this third handoff (D43) is a row in the project's ledger after L100, entered by the session of this handoff; the project's working copies do not change | the project's ledger | Claude in the project |

