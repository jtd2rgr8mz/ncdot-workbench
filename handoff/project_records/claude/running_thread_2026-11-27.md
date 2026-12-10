---
name: running_thread_2026-11-27
description: "Shared state of the six 27 Nov threads: handoff of open work, one entry per thread, and the working principles their corrections show. As of 21:10 UTC."
path: claude/running_thread_2026-11-27.md
updated: 2026-11-27
---

# Running thread, 27 Nov 2026 (state as of 21:10 UTC)

Shared record for sessions working on this project in parallel. `claude/index.md` stays the authority on working copies; where this file and the index disagree, the index wins. Each claim is marked *run* (executed while writing this file), *read* (taken from a thread or a Project file) or *inferred*. Times are UTC unless marked ET.

Working copies as of now (*run*, sha256 of the files):

| Tool | Path | Build |
|---|---|---|
| Detour workbench | `unified/ncdot_detour_workbench.html` | 1.9.2, `3afd100cb4896efb…` (20:25: version comment no longer says PROPOSED; before it `be6b4fd986d0f2c8…`) |
| TMC incident log | `incident_log/tmc_incident_log.html` | `06d8821a8855ffd6…` (9 Nov build `764737087294bb94…` in `incident_log/superseded/`) |
| Skill reference copy | `skill/ncdot-traffic-incident-mapper/` | 27 Nov build, tree `85ce568b7463` (20:27, *run*). Installed copy: the 27 Nov build, uploaded by Austin 4:05 PM ET; installed tree `85ce568b7463`, 56 files (21:06, again 21:10 and 21:25, *run*). Reference copy's `process-history.md` now `f3b65f71…` (Stage 21 install line), so it differs from the package in that file only |

**Skill build of 27 Nov: installed, nothing open.** The reference copy `skill/ncdot-traffic-incident-mapper/` was written from the package on Austin's yes (20:24), tree `85ce568b7463` (*run*). Austin uploaded the package `ncdot-traffic-incident-mapper_build_2026-11-27.skill` (`737909d6f44ea0d0…`) to claude.ai at 4:05 PM ET; the installed copy's tree is `85ce568b7463`, 56 files, equal to the package (*run* 21:06 UTC by the session that recorded it, and again 21:10 UTC on this session's synced copy). Recorded in the index Skill row, the closed "Open items" row and `proposed/LEDGER.md` L23, whose undo is reinstalling the 19 Nov package `e3ea97af…`. Still not compared (a development question, not a blocker): Stage C's 8 m join and its lack of bridge records against the workbench's rules (*read*). At 21:25 UTC, 15 minutes after Austin's request, the installed tree was checked again (still `85ce568b7463`, *run*), and then Stage 21 of the reference copy's `references/process-history.md` gained an "Installed" line (sha256 `f3b65f71b01ee678…`); that copy now differs from the installed package in that one file, by design (index Skill row).

**Workbench version comment: done.** On the same yes the comment at line 1166 now reads `// 1.9.2 (2026-11-27): …` (no PROPOSED). New working copy `3afd100cb4896efb…`, 830,111 bytes; against `be6b4fd9…` that line is the only difference, the script blocks parse and offline scenario 1 is unchanged, with no page error (*run*). Index workbench row and `unified/README.md` updated. The new page is also `~/Downloads/ncdot_detour_workbench_1.9.2.html` (sha256 checked there, 20:37, *run*); `~/Downloads/ncdot_detour_workbench_PROPOSED_1.9.2.html` is still the earlier `be6b4fd9…` page.

**Incident log, after adoption.** Not checked: the location snapshot reaching NCDOT from the shift network (gis11 there), and a real paste into email (*read*). Austin's 19:50 message "Those two things are not really concerns" most likely refers to these two (*inferred*: they are the two items the adoption report left open); treat them as non-blocking first-shift checks unless he says otherwise. The Shift Update's "Updates:" sentence shows one lane state per minute; the chronology keeps every entry (*read*, a stated behaviour, not a defect). Settings unchanged: ATMS required, `USE_TIMS_NUMBER` off.

**Austin's Mac Chrome log.** The accidental Import (replace) left that browser holding only test incidents A and B, plus #3 typed by hand on I-40 E at Exit 300 (*read*). No real shift entries were found lost; anything typed in that Chrome after 5:25 PM ET on 26 Nov was saved nowhere found (*inferred*). The 26 Nov test incident comes back with Import (merge) of `tmc_incident_log_2026-11-26 (1).json`. The shift computer's log was not touched.

**Workbench and detour items still open** (*read*, index "Open items"):
- Scenario 1 reviewer checks: the camera nearest the rejoin ramp, CCTV05-I40-290W_NC54 at 701 ft; the Wade Ave movements, which NCDOT's data has as no ramp; the two signs flagged facing unclear.
- The 20/10 sign rule's live answer has not been compared against anything.
- Seven code questions carried from 1.9: `capF` 1.4 for #4, sign test against 20/10, OFFLINE DMS, one-vertex turn headings, unmatched bridge records, `qAll` paging, the 40 ft and 60 ft tolerances.
- The 14 Nov ten-scenario report predates 1.9.1's three search rules; for course lists use `proposed/workbench_1.9.2_2026-11-27/checks/`.

**Other open items** (*read*, unchanged today): ERM fields, lane order, incident types and ICM mapping (ERM READMEs); SOP appendices A, B, C, E, F, H not proofread and the ICM matrix rows missing (need the SOP PDF and the ICM backend; Desktop and Documents on the Mac not searched); the TIMS number only if the center's logs need it (one config line).

**Constraints on the next step** (*read* unless marked):
- Several sessions write `claude/index.md`. Edit it by small in-place replacements on a fresh read, never a whole-file rewrite, and edit only rows your thread owns; tell the owning thread when its item changes.
- The cloud gets a 403 from gis11. Live NCDOT data comes through the built-in browser on Austin's Mac, relayed to the page's own load code, with each reply checksummed on arrival.
- Neither the built-in browser nor Claude in Chrome acts on `file://` pages, even with "Allow access to file URLs" on. Headless Chrome in the cloud opens pages from disk.
- The project file store re-encodes JPEGs on write. The lineage archive is 199 of 201 byte-exact in the Project; the exact `returns/T21_32_screenshot_scenario3.jpg` and `returns/T21_39_screenshot_scenario10.jpg` exist only in Austin's `lineage_2026-11-06_fixed.zip` (`d161a61ce632eb72…`). No replay needs them.
- Scenario 1 totals depend on the loaded network: 8.70 / 9.22 mi offline (2 Nov network, 863 road pieces), 8.30 / 8.82 mi live (1,308 pieces). Added miles are the comparable figure: +1.24 / +1.76 offline, +1.23 / +1.75 live.
- The old and new incident log pages share Chrome's saved data. Import (replace) wipes existing entries; trials use Import (merge) and Export first.
- Don't drive Chrome tabs another thread is using for a trial.

## 2. Entries by thread

### Gather recent chats and their referents (01:20–01:24)

The five original-project chats of 22–26 Nov are consolidated in the doc "Recent chats and their referents (22–26 Nov)". Every file those chats wrote is in the Project and the tool checksums match the index. The proposed incident log rebuilt in a scratch folder is byte-identical to `51e968e1…` (run there). Items it raised were then open and are now all settled by the other threads: the incident log trial and adoption; the unanswered 25 Nov question on bridge record 910348 cutting the NC-54 loop ramp off I-40 WB; missing index rows for the two ERM proposals and the Chromium findings note.

### Record variant incident log baselines (01:29–02:12)

Austin's recorder `record.js`, unchanged, on page `32f1fcdc…` (from the 17:13 ET message in "NCDOT ArcGIS REST endpoints") over `~/Downloads/tmc_incident_log_2026-11-26.json`, with NCDOT unreachable, reproduces his golden byte for byte (run there). The proposal `51e968e1…` does not match the golden because it adds the snapshot line.

Keys changed against the golden, per variant (run there):

| Variant | Keys changed | Keys added | Note |
|---|---|---|---|
| Cleared at 14:30 | 9 | 2 | "Cleared at 2:30 PM, Duration of 45 minutes" |
| Concurrent route as dual route (US 64 East on #1) | 6 | not stated | wording test only: US 64 joins I-40 East about 90 ft east of #1's snapshot point (live NCDOT) |
| Concurrent route as second incident (I-540 East, Exit 16) | 4 | 17 | |
| Dismissed report (I-40 West, Exit 290) | `dom.entries` only | not stated | stays out of the Shift Update |
| I-485 Inner Loop, Exit 23 | 4 | 17 | new METRO section; lookup also returns 23C; Mecklenburg from the page's I-77 rows |
| US 1 South near I-40 | 4 | 17 | |
| ICM entry (I-40 East, Exit 301) | 3 | 19 | new I-40 Monitoring Zone section, "ICM Database Queried" |

On `51e968e1` every variant differs from its `32f1fcdc` counterpart only by #1's "Location snapshot · 35.766608, -78.735853 · Wake County · taken 14:03 · no map image kept" line in `dom.entries`. 84 named checks pass on each build, and copies broken on purpose fail them. A field probe records every input box and the snapshot view, since the recorder reads entries as plain text only. A location check types each added location into the page and reads it back; it caught the I-485 variant showing exit "23 (not in list)", which was fixed and re-recorded with unchanged key counts. APPROXIMATE: lane counts at the added locations. All times are test values. Folder: `proposed/incident_log_variants_2026-11-27/`. Later builds `715e8a77` and `06d8821a` leave the variant recordings unchanged (read, validation thread).

### Reconcile project records and index (02:00–18:35; resolved)

Every path in the index exists, or is a removed doc, a file inside a zip, or a file on Austin's Mac (run there). Workbench, incident log and diversion method checksums match their rows; all proposal manifests verify; no file holds an IP address, phone number or email address. Index additions: rows for `proposed/erm_logging_2026-11-20/` and `proposed/erm_to_log_2026-11-20/` (the latter not adoptable on its own: its diff is the base of the 25 Nov incident log proposal); a row for `claude/chromium_tests_2026-11-25.md`, with the identical root duplicate removed; the "Open items (27 Nov)" section, which also supplies the "reviewer checks" list `claude/decisions_2026-11-21.md` points to; a caution on the 14 Nov ten-scenario report; a lineage row. Six READMEs gained a "Files not named above" section (two ERM proposals, route dictionary, workbench 1.9.1, decisions_tested, artifacts_ref, unified); the incident log proposal's README was completed by its own thread (47-row MANIFEST, README `c35f18bc…`). M-12 (workspace baseline) is closed with no new baseline. Lineage: Austin's `lineage_2026-11-06_fixed.zip` holds the complete archive; all 201 files matched `SHA256SUMS`, the 168 missing files were restored, and the item is closed. The read-back correction to 199 of 201 came later, from the tool check.

### Validate Detour Workbench 1.9.1 (02:00–18:42; resolved)

1.9.2 is the working copy, on Austin's conditional yes ("Accept 1.9.2 after running scenarios 2-10 successfully with incidents logged"). The fix: a one-way ramp named "A To B" whose end sits at a junction a bridge record splits goes with the road it meets. Ramp RMP-1108 at bridge 910348 now routes 974 ft, against 12,798 ft in 1.9.1. On the saved scenario 1 network, the ten live networks of 18 Nov and the 19 Nov live capture, courses, shortest routes, verify cameras and signs are identical to 1.9.1. Nine ramps in scenarios 1, 4, 8 and 9 attach below their bridge; live NCDOT data (27 Nov) puts all nine ends exactly at the bridge point, and satellite imagery shows each leaving or joining the road 1.9.2 attaches it to (Airport Blvd EB the least clear). A first draft broke the Aviation Pkwy ramp in scenario 9, which runs through a bridge point; that was fixed before filing. Live through the page, with replies relayed from the built-in browser: scenario 1 at NCDOT data of 11:14 AM ET gives 8.30 and 8.82 mi on both 1.9.1 and 1.9.2; scenarios 2 to 10 (11:30–11:50 AM ET) load with no errors, bridge records and sign area loaded, the same courses on both versions and equal to the 18 Nov networks. "With incidents logged" is read as entering each closure in the incident log: nine TEST ENTRY incidents in page `715e8a77`, stored under `proposed/workbench_1.9.2_2026-11-27/checks/incident_log_2026-11-27/`; each composed line shows `*-ERROR-*` for exit, lane counts, detection source and ATMS number, which the scenarios don't supply. The version comment still reads PROPOSED, left as built. Proposed method wording for four road-connection rules is `method_text.diff`; the installed skill's Stage C agrees with 1.9.2 on this ramp. The lineage zip named here as the full archive is `lineage_2026-11-03.zip` (201 files, including the 65 captured NCDOT responses and `tab_bundle.json`).

### Validate incident log proposal (02:00–19:44; resolved)

Build `06d8821a` is the working copy, adopted on Austin's "Adopt", with the shift-computer run waived. The build chain today: `51e968e1` (rebuilt byte for byte from the working copy; tests pass apart from 3 checks needing two never-saved old builds) → `715e8a77` (Mini-Update gated by SOP criteria, Austin's choice of the SOP over his own stated rule) → `06d8821a` (every lane closing or reopening typed in the entry line is a new change, no 2-minute merge).

Mini-Update gate (SOP §14.3.1, §14.3.3, §15.12.2): a draft is offered, with the criterion named, for a toll road, NC 12, HazMat, an overturned commercial vehicle, ICM, a fatality, or a full closure on a multilane Interstate or US route. A fatality alone doesn't count on NC or SR routes. A full closure asks to confirm the 2-hour roadway or 4-hour incident clearance. Otherwise the page says no criterion is met, lists what the log doesn't record (Special Alert, responders involved, media coverage and so on) and offers "Draft anyway". A dismissed report gets a note, no draft. 15 new checks pass and fail on the old build. A further fix the build carries: the 9 Nov log's Mini-Update said "Maximum observed queue" but gave the latest queue.

Lane rule in `06d8821a`: filling an empty value or changing only the total lane count still merges; the queue and other fields keep the 2-minute window; lane corrections go through the chronology's edit and delete actions (stated in Help). 10 new checks pass; 5 of them fail on `715e8a77`; other suites pass apart from the 3 checks written for the old window.

Trial: Austin's stage 1 run on his Mac passed steps 1, 2, 3 (a map), 5, 6, 9 and 10; step 8 was partial (Copied shown, paste not checked); steps 4 and 7 failed on checklist errors, both since fixed (step 4 waits for the next minute; step 7 asks for a reopened time before the cleared time). Review: `proposed/incident_log_validation_2026-11-27/trial_stage1_review.md`. Import file `trial_test_incidents.json` adds test incidents A (I-40 East near Exit 290, still open) and B (I-40 West near Exit 293A, overturned CV, reopened 11:15 AM, cleared 11:30), covering steps 4, 5, 6, 7 and 9; 11 of 11 import checks pass. Adoption harness, headless Chrome with both pages opened from disk and NCDOT stubbed: 25 of 25 pass, steps 1–10 and Afterwards (`final_checks/`). Against the 9 Nov build: 89 of 107 functions identical, 17 changed, 1 removed (`bad`), 116 added, each mapped to a documented edit (`final_checks/function_diff_764737_to_06d8821a.json`). In `~/Downloads`, `tmc_incident_log.html` is the new page and `tmc_incident_log_2026-11-09.html` the old one. `patch_log.py` on `764737…` gives `05a421fa6c86…` (15 edits), and `patch` with `outputs/incident_log_changes.diff` gives the same file.

### Check status of the other project tools (19:50–20:18; open at reading)

Every tool other than the incident log is intact and passes its checks (run there). Workbench 1.9.2: checksum matches; loads offline with no errors; scenario 1 offline 8.70 and 9.22 mi; the undo to 1.9.1 rebuilds exactly from Project files. Skill: reference copy equals the 19 Nov package (`e3ea97af9cec…`, tree `c5be921ca27a`); self-tests 47 and 40; the ten stored runs byte-identical (`437272912fc6c696…`); the installed copy (tree `d1b10728f1b2`, 56 files) differs only in `SKILL.md` (+51 lines, Stage C and its row). ICM engine 60 of 60 (11, 35, 14) on SQLite 3.53.1. SOP manual 33 of 33 match the MANIFEST. Geometry map in Downloads matches its checksum. Detour engine: runs from the Project on the restored lineage and reproduces `claude/ncdot_ten_scenario_detours_2026-11-11.md` byte for byte (`bb76d29c5f837921…`); `replay_test.js` gives `same` true for all ten. Lineage corrected to 199 of 201 exact (the two JPEGs, re-encoded on write: 82,924 and 78,921 bytes against 77,153 and 73,150, same 800×609 images). Three stale index rows updated (RMP-1108 open, ERM-to-log not in force, detour engine can't run); the ERM converter's output still merges into `06d8821a`. The 8.70 / 8.30 difference is the loaded network, not a change (see constraints above). On "Build it now" (decision card, 20:15) the skill build of 27 Nov is filed under `proposed/skill_build_2026-11-27/`. On Austin's yes (20:24) it became the reference copy and the workbench's PROPOSED comment was removed (`3afd100c…`); the claude.ai upload is left to Austin (see handoff).

## 3. Principles drawn from today's corrections

These come from the corrections, slips and settled disagreements recorded in the six threads. Each states the condition the source gives, or says none is stated.

1. **Quote the network with every course length, and compare added miles across runs.** Totals include the main road out to the edge of the loaded area, so they change with the area loaded; added distance against the normal route doesn't. Condition: applies when runs load different areas (offline 2 Nov network against live). No exception stated.
2. **Verify a restore by reading the stored copy back, not by checking the source before writing.** The lineage restore checked all 201 source files, and only a later read-back found two that the store had changed. Condition: the store re-encodes JPEGs; no other file type was seen to change. No exception stated.
3. **Test a checklist's expected results against the tool's rules before a person runs it.** Two of Austin's trial steps failed because the checklist's expectations were wrong, not the page. No condition stated.
4. **Check what a page stores, not only what it shows.** The plain-text recorder couldn't see field values, so a wrong exit in one variant passed until a probe typed each location in and read it back. Condition: when the recorder reads only rendered text. No exception stated.
5. **When comparing builds, separate the change that was expected from any other change, and require the remainder to be empty.** Each variant on the new build differed only by the snapshot line, which made "no behavioural change" a checked claim. No condition stated.
6. **Treat a file several sessions write as shared: claim your rows, edit in place on a fresh read, and tell the owner when its item changes.** No condition stated beyond the index being written by several threads at once.
7. **Don't act in a browser session, or on saved data, another thread is using.** Two sessions on the same tabs could corrupt the saved log. Condition: holds while a trial is running in those tabs.
8. **Where an approval carries an ambiguous condition, proceed on the most likely reading, ask once with that reading recommended, and record the reading with the result.** "With incidents logged" was read as entries in the incident log. Condition: the reading must not make an irreversible step depend on it; here promotion waited on all nine runs.
9. **When the user's stated rule and the governing document differ, show where each is wider and narrower and let the user choose.** Austin's Mini-Update rule was narrower than SOP §14.3 on routes and wider on fatalities; he chose the SOP. Condition: the choice is the user's.
10. **Before a trial that writes to saved data, export first and use the non-destructive import.** The accidental Import (replace) on the Mac lost no real entries only because the browser held none. Condition: the old and new pages share the browser's saved data.
11. **When the available tools can't reach the test target, build a harness that can, and list what it doesn't cover.** Neither browser opens `file://` pages; headless Chrome ran the full checklist from disk, and the shift network and a real email paste stayed listed as unchecked. Condition: Austin waived the shift-computer run; without a waiver, the real-environment run stays the gate.
12. **Keep a promoted file byte-identical to the one tested, and leave cosmetic fixes to a separate, recorded change.** The workbench's PROPOSED comment was left so the working copy matches the tested file. Condition: competes with the version text being accurate; fixing it is a tool change for Austin.
13. **When a step needs something the session's tools can't do, hand it to the person with the exact check that closes it, and run that check on their word.** The skill upload needed a file attachment the browser tools couldn't make; Austin uploaded it, and the installed tree was then hashed against the package before the item closed. Condition: the check must be runnable from the session (here, the synced installed copy). No exception stated.

---

*Notes, deletable.*

- The coordinator's brief listed "a decision on the skill road-connection wording" as open. That decision was taken at 20:15 ("Build it now"), the build adopted at 20:24 and installed at 4:05 PM ET; nothing about it is open.
- The tool-check thread was read again after this file was written: its last message is still the 20:18:53 skill build report.
- Principle 12 carries a tension with the index's own rule that a working copy's version goes in its row: the row already says 1.9.2, so only the in-file comment is inaccurate. No principle here was drawn from an edit that changed meaning against its own rationale.
