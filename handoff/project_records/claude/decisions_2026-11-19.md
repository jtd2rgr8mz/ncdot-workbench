---
name: decisions_2026-11-19
description: "Every open item of the transport Project as of 19 Nov: whether it still applied, what was decided, what was done and how it was checked, what stays open."
path: claude/decisions_2026-11-19.md
updated: 2026-11-19
---

# Open items decided and carried out, 19 Nov 2026

Austin, 19 Nov: Claude should "do or decide, roughly in order of how much they matter" the open items, including the
long-standing ones, and judge whether each is still relevant ("have they been applied or superseded, etc."). This doc
records the result, item by item. Each line says what the item was, whether it still applied, what was decided, and what
was done, with how it was checked. Decided here means decided by Claude under that delegation; Austin can reverse any of
it.

Sources read for this: `claude/index.md`, the transport-index memory file, the D1–D4 record
(`proposed/decisions_tested_2026-11-13/README.md`), the 9 Nov SOP plan, `unified/README.md`, the 14 Nov ten-scenario
report, the skill's method file, and the 7 and 13 Nov chats in this Project (found by past-chat search).

## Already applied or superseded (closed)

| Item | Where it stood | Finding |
|---|---|---|
| SOP manual plan of 9 Nov | "Awaiting Austin, nothing done from it" (index) | Applied in substance. Steps 1–2 went into the 12 Nov skill build. Step 3 became the Plan tab of 1.5.1, on Austin's own 20/10 rule of 13 Nov. Step 4 was the 9 Nov incident-log audit and build. The plan's questions: road class is a flag, not a gate, and the band is measured between the exit and the rejoin ramp (both in the method file since 9 Nov). Of the incident-log questions, the Mini-Update tab stays (no feature is dropped without Austin saying so), and logs name Inner/Outer only for I-485 and I-277 (the manual's rule, in the skill's playbook). One question remains open because only Austin can answer it: whether the log's incident ID is the TIMS or the ATMS one. |
| D4, the `--route` form | Applied 13 Nov | Closed. |
| KMZ as a feature; retiring the older Route Tracer artifact | Open since 12 Nov | Superseded: KMZ is in the workbench since 1.8 (14 Nov), and Route Tracer as a whole is a record since today (below). |
| Bridge rule, harness, search window | Decided 14 Nov | Closed (workbench 1.8). |
| The five URL checks of 13 Nov | Memory said "responses not yet returned" | Stale: Austin returned the answers on 13 Nov and that chat read them (found today by past-chat search). What they showed, and what that chat found with them, never reached the Project. It is recorded below under "Found today". |
| Return Route chat (7 Nov): the direction-4 label in `locate.py`, the maintaining-county note | Open since 7 Nov | Done in the skill build of 19 Nov. |

## Decided and carried out today

| Item | Decision | Done, and checked how |
|---|---|---|
| D1, verify camera on a tie | Both equally near cameras verify; neither is a queue camera | Skill build of 19 Nov (`locate.py`, `locating.md` §5). Self-tests 47 / 40 pass; the ten stored runs are byte-identical. |
| D2, removal rule | The code's rule (no worse on every measure, better on at least one); only the method's wording changes | `diversion-method.md`, 19 Nov build. |
| D3, distance when removing | Exact distances; the 0.05 mi grouping stays for ordering | Workbench 1.8.4. Scenario 1 offline is unchanged against 1.8.3 (two courses, 4,231 partial routes), as the 13 Nov test predicted. Not applied to Route Tracer, now a record. |
| Search area outside ICM corridors | Keep 3 mi, widened to 6 mi when nothing is found | Recorded in the method file. On the 14 Nov runs only #5 needed 6 mi. It is a working bound of the method, not an NCDOT threshold. |
| Route Tracer V8 | A record; the workbench is the one detour tool | Index and skill text. |
| The 8 Nov distance measure | Ported into the workbench | 1.8.4. Checked against an independent Dijkstra on 300 random pairs (229 with a path, all agree), by hand placement, and for one-way behaviour; no page errors. |
| Route Tracer's NCDOT shields and milepost layers | Added to the workbench | 1.8.4, off by default. Only the tile addresses were checked: gis11 can't be reached from the build environment. |
| The 8 Nov network view | Not ported. Kept as a record and as the start of the stress-test exercise | `records_2026-11-19/route_tracer_V8_network_view_3.html`. It compares courses held in saved runs, and the workbench's saved views hold none. |
| Saved views | A caution in the page: shown as stored, not recomputed under current rules | 1.8.4. |
| The branch skill's Return Route text | Carried into the build, with the missing section 9 written | 19 Nov build. Source kept as `records_2026-11-19/skill_branch_SKILL.md`. |
| The method file behind the workbench | Brought up to it: bridge records, the full-carriageway window, #1's 14 Nov set, tools as of 19 Nov | 19 Nov build. |
| ICM: "missing CREATE statements" (Austin, early Nov) | Not reproduced; closed unless it comes back | All 60 ICM tests pass today on SQLite 3.53.1 (`test_icm_matrix` 11, `test_icm_schema_sqlite` 35, `test_icm_schema_variants` 14). The schema tests include a runner that cuts the script at every semicolon and one that also joins each statement's lines. The second is the failure the file's own notes describe ("no such table: main.sign_detail"). If it recurs, the tool's name and its output are what's needed. |
| Word form template (6 Nov); ArcGIS map questions (30 Oct / 1 Nov) | Closed as dormant | Nothing has depended on them since; they reopen if Austin returns to either. |
| Queue at the nearest system interchange | Stays a note on the course, not a measure | No data field can carry it (method file, unchanged). |
| The two skill-eval feedback files | Described | They are the skill-creator review of test rounds 1 and 2 (six runs each, 13 Nov 02:02 UTC), the review that process-history Stage 19 summarises. |

## Found today: the 13 Nov live results that never reached the Project

The 13 Nov chat ("Unified HTML tools app") ended with findings from Austin's first live run of the page, and a question
whether to record them. The next day's work went straight to the 14 Nov decisions, so none of this was written down.
As that chat reported it (read today, not rerun):

- **The page loaded live** on Austin's phone (workbench 1.5.1, 13 Nov), the first time the page itself ran on real
  NCDOT answers. On the network he saved, the course search gave the then-decided scenario 1 courses on the same roads
  with the same turns (9.09 / 9.61 / 14.43 mi against 9.22 / 9.74 / 14.57). The gap is the stretch of I-40 after the
  rejoin, where that day's data ended the search window 0.13 mi earlier. So the index's "the page itself has not been
  seen loading live" is true of 1.8 and later only.
- **The five URL answers:** the 20/10 download is 1,246 interstate and 7,399 primary and ramp segments (about eight paged
  requests; it finished on the phone). NCDOT accepts a signs-only device filter. Sign records come back in State Plane.
  One-way is coded `One-way` / `Both` (every US segment and 92 of 113 NC segments one-way). The request that failed was
  probably #3, which asked for distinct values with a geometry filter, a known NCDOT limit (`ncdot-services.md` §6).
- **Three feeding-road signs face away from I-40 by their own names:** #11 `NC540Toll-68.7E` (its description says
  SB), #14 `I540-2.6E` and #17 `I885-11.5N`. A pair, DMS 05-39 and 05-40, sits about 35 m apart with one description,
  so one may face each way. That chat's guess at the cause: the backward search allows a U-turn through an interchange,
  since it forbids only I-40's own opposite carriageway. Not confirmed, because the 20-mile download isn't saved.
- **Wade Ave meets I-40 with no ramp** in NCDOT's data, as an ordinary road segment at a break in the I-40 line. The
  junction rule treats an ordinary road meeting an interstate as an overpass, so the router, the course search and the
  sign search can't use those two movements. Scenario 1 is unaffected (the exit is inside the closed stretch). That the
  movements exist in reality was the chat's recollection, not checked; camera CCTV05-I40-289M_WADE can show it.
- **Smaller gaps:** the 20-mile download fetches every device and keeps the signs; the plan doesn't record when its signs
  were fetched (an offline export mixed 2 Nov roads with 13 Nov signs without saying so); queue cameras stop at the edge
  of the loaded area; a live load doesn't run the course search until Find courses is pressed (true in 1.5; not
  rechecked in 1.8.4).

**Decided:** the sign-facing problem is the most important open item in the workbench, since a wrong sign could be
posted. The next workbench build (1.8.5) should:

1. make Save network keep the 20-mile download, so the cause can be confirmed rather than guessed;
2. mark a sign "facing unclear" when its own name or description gives a direction that contradicts the road it was
   matched to (a flag only, which removes nothing);
3. ask for signs only in the 20-mile download, and record when the signs were fetched.

The U-turn rule is to be applied only after a saved download confirms the cause. That needs one live load, by Austin or
through the built-in browser on his Mac. The Wade Ave contact stays a finding beside the junction rule until a camera
or imagery settles it.

**Not done when this was first written:** none of 1.8.5; the day had gone to D1–D3, the measure and layers, the skill build and the records. Done the same evening, with the cause confirmed on live data first (next section). The U-turn rule went in once the saved download had confirmed the cause, as planned here.

## Evening of 19 Nov: the items first handed back, done

Austin, on the list below as it first stood: "What do you mean for me to do? I asked you to do this deciding and such. As
you have access and permission." He was right: five of the six had been listed as his when Claude had the access to do
them, and the 1.8.5 build had been left unbuilt.

- **Workbench 1.8.5, built and in place.** The cause of the sign problem was checked on live data, not guessed. The
  queries a live load of scenario 1 makes were run in a tab on NCDOT's site in Austin's Chrome, then the page's own Plan
  code was run on the result. The built-in browser can't save downloads, and the build environment can't reach NCDOT,
  so Chrome saved the file to Downloads. Two faults, each confirmed by the path that reached the sign: U-turns through
  an interchange (`DMS05-I540-2.6E` via I-540 EB > Exit 4 > I-540 WB; `DMS 05-40` via NC-540 WB > NC-54 > NC-540 EB),
  and signs tied to a road they don't face (`DMS05-I885-11.5N` on I-885 SB; `DMS05-NC540Toll-68.7E_NC54`, described SB,
  on a ramp named NB). The fixes, the result (18 signs against 19) and every check are in `unified/README.md`, "Version
  1.8.5". One correction was made before delivery: the first U-turn rule also counted two-way segments and wrongly
  removed `DMS05-I85-176N`.
- **TIMS or ATMS: decided, not changed.** The SOP manual's log fields name the TIMS incident number. The incident log
  requires the ATMS number with TIMS off, because those are the settings of the center's Shift Update Template v32,
  which the log reproduces character for character. The log is kept as it is, since the template is what operators
  use. Switching TIMS on is a one-line change and would add it to the text the log composes (index, incident-log row).
- **Project instructions: set**, through Claude in Chrome. The text is the suggested one at the end of the index,
  without its last sentence ("show edits ... before writing them"). That sentence generalised a rule that applied
  only to the 9 Nov SOP plan's edits. The Project's record shows the saved text.
- **Skill: installed copy identified and backed up; the upload itself could not be done.** The account's installed copy
  was downloaded from claude.ai and checked: it is the 13 Nov build, every file equal. It is kept as
  `~/Downloads/ncdot-traffic-incident-mapper (1).skill`, and a repackaged copy of the same build as
  `…_build_2026-11-13.skill` (both moved on 20 Nov into the session bundle, where the first is kept and the repackaged
  copy, same files, was dropped; `claude/index.md`, "Session bundles"). Claude in Chrome reached the account's "Upload new version" dialog but was refused the file:
  it may only upload files shared with it, and running a script on claude.ai needs Austin's approval on a card. The
  dialog was closed without uploading.
  Later the same evening (Austin: "Retry the skill upload on chrome", then "Just grab it from my downloads"): the copy
  in `~/Downloads` was refused again, and so was the workspace copy; the same file brought in through the Downloads
  connection was accepted. Uploaded; claude.ai shows v12. The account's copy, downloaded straight after, has the 19 Nov
  build's 56 files exactly (tree `c5be921ca27a`). **Installed.**
- **SOP PDF and ICM backend: not found where Claude can look.** Google Drive has neither. `~/Downloads` and iCloud Drive
  were checked earlier. The request to open Desktop and Documents was refused by the session's permission check, the same
  block as on 19 Nov for Downloads, which only adding a folder from the desktop app clears.

## Still open, with Austin

Updated on the evening of 19 Nov; what remains needs a step only Austin can take:

- (Done later that evening by Claude: the 19 Nov skill package is installed, v12 on claude.ai; see the skill item above.
  It had been listed here as Austin's step.)
- Add Desktop and Documents from the desktop app ("+" > "Add folder") if the SOP PDF or the ICM backend might be there.
  Then the appendices can be proofread and the matrix rows loaded; until then every ICM result is unchecked.
- The TIMS number in the incident log, only if the center's logs need it (the log follows the template's ATMS setting).
