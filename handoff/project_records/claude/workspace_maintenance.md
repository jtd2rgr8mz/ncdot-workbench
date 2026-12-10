---
name: workspace_maintenance
description: "How the transport Project's docs are placed, named, described, checked and removed, the log of maintenance passes, and open maintenance items."
path: claude/workspace_maintenance.md
updated: 2026-12-04
---

# Workspace maintenance: transport Project

How the Project's docs are kept in order, what was done to them, and what is still open. This covers the workspace itself (where docs live, what they are called, how they are described, checked and removed). Development work (the tools, the skill, the method, the scenarios, decisions waiting on Austin) is tracked in `claude/index.md` and in the transport-index memory file, not here.

## Two kinds of work, kept apart

- **Maintenance** changes where a doc lives, what it is called, how the index describes it, or whether a copy of it is kept. Its first priority is that the working copies stay reachable at their index paths and correctly described; its second is that nothing is lost. It never edits a tool, a record (dated folders, lineage, the SOP extract) or a proposal's content, except to mark a reference to a removed doc (practice 8).
- **Development** changes what a tool, the skill or a report says or does. It follows the index's rules (working copy at its path, proposals under `proposed/`, compare with the previous version, show edits first).
- **Where they meet:** a development step that adds or replaces a doc does the maintenance steps below in the same step (index row, checksum, folder README). A maintenance pass that finds a development problem records it in the index or memory as an open item and leaves the fix to development.

## Practices

1. **Placement.** Working copies stay at the paths the index gives. Proposals go under `proposed/<name>_<date>/`. Records go under a dated folder. Claude's notes and reports go under `claude/`. No new docs at the root. Since 21 Nov the root holds none: the Route Tracer copy and the three 11 Nov reports that sat there were removed (log, 21 Nov). The Project can't add to the root in any case: a new file name with no folder is written under `claude/`. A tool's working copy that has to be written afresh therefore goes into a folder of its own, as the incident log did on 19 Nov (`incident_log/`), and its index row changes in the same step.
2. **One doc per path.** Replace a doc by writing to its path. Never upload a file whose name is already in the Project: the Project then holds two docs at that path and reading it returns only the newest. Before writing or uploading, check the listing for the path. If two docs do end up at one path, record it in the index and remove one in the Project's own interface, where a doc can be picked individually; a delete by path can't say which copy goes (on 19 Nov, at `route_tracer_V8.html`, it removed the newer one). Delete by path only when either copy may go: both are shown identical, a copy of the content is kept elsewhere, or Austin has said to remove both.
3. **Names.** Lower case with underscores. Dated notes and records end in `_YYYY-MM-DD`. A working copy's version goes in its index row, not its file name.
4. **Description.** Every new doc gets an index row, or falls under a folder row, in the same step it is written. A proposal's README names every file in its folder, subfolders included.
5. **Identification.** Record the SHA-256 wherever the Project gives one: on every write (the version token it returns is the SHA-256 of what was stored; checked 19 Nov against local files) and on reads of docs of roughly 200 KB or more. For smaller docs the Project gives no checksum on read, so say a doc was "read", not "checked". Found late on 19 Nov: sessions may also see the Project as files under `/mnt/project`, one file per doc with each `/` in its path turned into `_` (`claude/index.md` is `claude_index.md`). There any doc can be checksummed. Checked that day: five docs' files matched their Project versions (the workbench, `locate.py`, the network-view record, the index, this doc). The folder is a copy taken when the session starts or resumes (its file times were the resume time), so a doc written later in the session may not be in it, or may be in it as an older version. Compare a file's checksum with the last write's version before relying on it, and read through the Projects tool otherwise.
6. **Before removing anything.** Either Austin said to remove it, or an identical copy stays in the Project: shown by checksum, or by reading both copies in full and comparing. Record which, per doc, in the log below. Copies with a duplicated path can't be compared (only the newest reads), so they are left for Austin.
7. **Before replacing a tool.** As the index already requires: compare the new version with the previous one, every function, id and feature, and record what was compared.
8. **Records stay as they are.** A superseded doc is marked in the index ("use with the stated caution"), not edited or removed. One exception, for docs that are removed: wherever a record, a proposal or a note points a reader to a removed doc, the reference is marked in place in the same step as the removal, by adding ` (removed <date>; see `claude/index.md`, "Removed <date>")` straight after it. Nothing else in the doc changes, and each doc marked is named in the log with its new version. Not marked:
    - log entries, here and in the index, which say what was true when they were written;
    - a file name that a script reads or writes as part of what it does (a comment naming it may be marked);
    - a match on a different file that only shares part of the name (a package or zip of the same name, for example);
    - the skill's reference copy under `skill/`, which has to stay equal to the installed build; a reference there is marked in the next skill build, and the index's Skill row lists it until then.
9. **Memory follows the index.** When the index changes the state of something, the transport-index memory file changes in the same step. Where the two disagree on working copies, the index wins.
10. **Review.** At the start of a maintenance pass, compare the Project's listing with `claude/index.md`: anything new must be described, anything gone must be accounted for, and the store's size noted. The 19 Nov baselines (v1, v2) were removed on 21 Nov, so there is no baseline listing to compare against (M-12).

11. **Session bundles.** At the end of a session, everything it used or made that has no other durable home goes into one zip, `transport_session_<date>_bundle.zip` in Austin's `~/Downloads`. That means data too large for the store (about 2 MB in all), binary packages, inputs kept nowhere else, and check outputs not stored here. Inside the zip:
    - one folder per piece of work, `<work>_<version or date>/`, with only the subfolders it needs: `inputs/`, `scripts/`, `outputs/`, `checks/`;
    - at the top, `README.md` (what the session did, where everything lives, state at the end, a contents table saying how far to rely on each file, what was set aside and why), `MANIFEST.tsv` (every Project doc the session wrote, pinned by checksum, plus files on the Mac and claude.ai state), `verify.sh` (reruns the session's checks against the Project and reports PASS/FAIL) and `SHA256SUMS`.

    Rules for what goes in:
    - **No copies of Project docs.** The Project is their home and the manifest pins them.
    - **Nothing derivable.** A build output that `verify.sh` rebuilds byte for byte, an unpacked package, or a repackaged copy with the same files stays out.
    - **No scratch, and no intermediate drafts of docs.** The docs keep their own history in their text.

    Before delivery:
    - `verify.sh` runs in a clean copy;
    - it is fed one wrong input to show it fails;
    - the zip is unpacked and its checksums confirmed.

    After the zip is confirmed on the Mac, the session's loose files in `~/Downloads` that it holds, or that are shown redundant, are removed with Austin's approval. The index's "Session bundles" table gets a row, and every doc that pointed to a loose file is changed to point into the bundle. To refresh a bundle, rezip under the same name and update its row. A later session gets its own dated name. The session transcript is not kept on disk in these sessions, so a bundle can't include it; the docs and memory are the record.

12. **The dashboard follows the index.** The project dashboard ("Transport project status", https://claude.ai/artifact/T3DrBWHvTSF8AicDNCDUue, built by `proposed/dashboard_2026-11-27/`) shows the index's Working copies and Open items, the ledger and the latest running thread. Any step that changes one of those also, in the same step: runs `python3 -I proposed/dashboard_2026-11-27/build_dashboard_data.py` from `knowledge/`; compares the new `data/*.json` rows with the published ones and checks that only the intended rows changed; uploads the seven files to the artifact and points each `datasets/<id>` record at its new file with `updated.at`; and says in its ledger row or log entry that it did, with the open count. If the comparison shows a change nobody made, stop and report it instead of publishing. Write an Open item's closing so the builder reads it: begin the State with "Closed", "Done" or "Answered", mark the Item **closed**, or start a sentence "Closed <day> <month>" with no "open" after it. Rule added 4 Dec on Austin's "First make sure the dashboard is kept up to date" (L39). No scheduled task runs it; that is Austin's choice. Since 4 Dec (L44) the builder also reads the index's "Tool copies held in the Project" and re-measures every copy listed there (dataset `tool_copies`), so a step that changes that table, or any copy it lists, rebuilds and republishes too.

## Log

### 2026-11-19 (Claude, on Austin's instruction to baseline, correct, clean up and re-baseline the workspace)

Before: 200 docs, 197 paths, store 1,937,243 of 2,000,000 bytes. Baseline: `claude/workspace_baseline_v1_2026-11-19.md` (sha256 `abc924a81e472aef…`).

Corrections (nothing removed):
- `claude/index.md` rewritten (version `3e1260412356351b…`): rule 6 (one doc per path); checks of 19 Nov added to the workbench, Route Tracer and SOP rows; the duplicate paths recorded in the Route Tracer and incident-log rows; descriptions added for `ncdot_operating_context_consolidated.md`, `ncdot_principles_context_report.md`, `reconcile_scenario1_2026-11-11.md`, `proposed/decisions_tested_2026-11-13/live_2026-11-13/`, `detour_engine/replay_harness_edges.js` and the two skill-eval feedback files; a "Workspace records" section. The text was typed from the 19 Nov read; unchanged sections were reproduced, not byte-compared with the previous version.
- Transport-index memory: the line saying the index "does not list unified/ yet" corrected.

Cleanup:
- Removed on Austin's instruction: the 24 docs of `ncdot_workbench_1.9_bundle_2026-11-18/` (20) and `proposed/engine_county_2026-11-18/` (4), the workbench 1.9 proposal. Read as every doc in those two folders; a search for 1.9 terms found no doc outside them. Austin holds the 1.9 bundle zip, as the folder's README said when the folder was identified.
- Removed, each after reading both copies in full and finding them identical (no checksum available for docs this small): root `route_tracer_V8_2026-11-07.md` (copy kept: `claude/…`), `d1_both.diff` and `d2d3_workbench_variants.diff` (kept: `proposed/decisions_tested_2026-11-13/…`), `browser-and-routines.md` (kept: `skill/ncdot-traffic-incident-mapper/references/…`), `kmz_export.js` (kept: `proposed/capture_and_kmz_2026-11-12/…`), `bridge_rule.diff` (kept: `proposed/bridge_rule_2026-11-12/…`), `build.diff` (kept: `proposed/build_2026-11-13/…`).
- Tried and refused: deleting one of the two docs at `route_tracer_V8.html`. The session's permission check refused it, since a delete by path can't say which copy goes and one is the working copy. Not tried for the same reason: `tmc_incident_log.html`, root `skill_version_drift_2026-11-13.md`.
- `claude/index.md` updated for the cleanup (version `c5c1af6ddd23e17b…`).

After: 170 docs, 167 paths, store 1,550,469 bytes, before the reports. Working copies re-read: workbench `78728433db52…`, Route Tracer `4880cc7cb981…`, both unchanged. Baseline: `claude/workspace_baseline_v2_2026-11-19.md` (sha256 `0a98b8b2f3d58b8b…`). Then this doc. Listing taken after this doc was first saved: 172 docs (v2's 170 plus v2 and this doc), the same three duplicated paths, store 1,566,074 of 2,000,000 bytes (78.3%).

### 2026-11-19, later (on Austin's request)

- Read `detour_engine/replay_harness_edges.js` and `reconcile_scenario1_2026-11-11.md`, and replaced their "not read" entries in `claude/index.md` with descriptions (detour engine row; "use with the stated caution" table). Neither doc changed.
- Google Drive (newly connected) searched for this work's files: none there.

### 2026-11-19, later still (Austin connected `~/Downloads` and iCloud Drive at about 17:04 UTC)

- Checksummed this work's files where they are, in the Mac's shell; one cloud-only iCloud file (`ncdot-traffic-incident-mapper.skill`) was downloaded to checksum it (the 12 Nov build). The other iCloud files couldn't be read without downloading them first and weren't needed. What was found and not found is in `claude/index.md` (Route Tracer, geometry map and incident-log rows; "Not in the Project").
- **Correction.** The cleanup entry above says Austin holds the 1.9 bundle zip, taken from the 1.9 folder's README and used as the reason the 1.9 removal lost nothing. Neither the zip nor the proposed 1.9 page is in `~/Downloads` or iCloud Drive; Desktop and Documents weren't checked. The removal is undone only if a copy turns up elsewhere (the 18 Nov chat may still hold it as an attachment). The entry above is left as it was written; this line corrects it. v2's C-3 result for the 1.9 removal and the matching transport-index memory line were corrected the same way.
- Also found: Route Tracer rev 5.1 inside `workbench_1.8_2026-11-14.zip`, so deleting a Project copy of it no longer risks the only copy; the 9 Nov incident-log build as `~/Downloads/tmc_incident_log.html`.

### 2026-11-19, last (Austin: "remove both `tmc_incident_log.html` and the older `route_tracer_V8.html` and both root `skill_version_drift` copies", and supplied the 1.9 bundle)

Before: 172 docs, 169 paths, store 1,566,074 bytes (as recorded above; not re-listed before this pass).

- **1.9 bundle.** Austin attached `ncdot_workbench_1.9_bundle_2026-11-18.zip` (sha256 `9d6d10b63d4f9eb0…`, 913,868 bytes, 31 files). Checked here: every file matches the zip's own SHA256SUMS, none missing or extra. Its names cover all 20 deleted bundle docs and three of the four `proposed/engine_county_2026-11-18/` docs; the fourth, that folder's `README.md`, can't be matched by name, since the zip's `README.md` may be the bundle's. Contents weren't compared, because no copy or checksum of the deleted docs was kept. The zip was not analysed and not put back in the Project (1.9 stays excluded). This answers M-9 and the correction above as far as names go.
- **Incident log.** Before removal, the readable 15 Nov copy was compared with `~/Downloads/tmc_incident_log.html` (`764737087294bb94…`, checked in the Mac's shell) by eleven distinctive strings from across the file: all found. That shows agreement at those points, not byte identity. Both root docs were removed on Austin's instruction. The 9 Nov build was staged from the Mac (same checksum in the workspace) and written. The first write, to the bare name, landed at `claude/tmc_incident_log.html` (version `764737087294bb94…`). It was written again to `incident_log/tmc_incident_log.html` (version `764737087294bb94…`, equal to the Mac file), and the `claude/` copy, written minutes earlier, was removed. Nothing in the Project depends on the old root path to run; the docs that mention it describe it (a search for the path found the index, the baselines and `claude/nc_interstate_exit_lists_connections.md`, which describes the log by name and is left as a record).
- **Route Tracer.** One doc removed by path, on Austin's instruction to remove the older one. It removed the 15 Nov upload. The doc left, the 12 Nov upload, now reads `4880cc7cb9816f0f…`, 361,741 bytes, the checksum the 15 Nov copy gave earlier on 19 Nov: the two were identical (shown by checksum), so which one went changes nothing.
- **Skill drift copies.** Both root `skill_version_drift_2026-11-13.md` docs removed on Austin's instruction, not compared first. `claude/skill_version_drift_2026-11-13.md` is untouched.
- `claude/index.md` updated (Route Tracer and incident-log rows, rule 6, the duplicates and 1.9 paragraphs, the Mac findings).

After: 168 docs, 168 paths (derived from the changes; the listing shows each of the three formerly duplicated names at most once), store 1,343,130 of 2,000,000 bytes (67.2%), before this doc and the index were rewritten.

### 2026-11-19, after the last pass (Austin: the unidentified Mac files are "the obvious next step"; and the docs need YAML front matter)

- **Mac files identified** (diffed, hashed and self-tested in the Mac's shell; scratch copies only, nothing on the Mac changed). Results are in `claude/index.md` (Route Tracer, geometry map and Skill rows; "Not in the Project"). In short:
  - The five Route Tracer V8 files and two geometry-map files of 8 Nov are rev 5 and the delivered geometry map plus two additions, with nothing removed: a distance measure and a network view. Neither addition is in rev 5.1 or workbench 1.8.3.
  - The three skill packages are one 53-file set. It is the 6 Nov build except for `SKILL.md`, which carries Return Route Tool guidance that no recorded build has and that points to a section 9 and a Stage 18 the package lacks. This was found by reproducing the drift report's tree hash (method confirmed on the 12 Nov build), which ruled out an exact 6 Nov match that the file and self-test counts alone suggested.
  - iCloud Drive's `ncdot-traffic-incident-mapper.zip` (downloaded to checksum it) is the 12 Nov package.
  - `route_tracer_V7_2.html` is described by the V8 note.
- Two development questions were found and left to development, recorded in the index rows: whether the 8 Nov distance measure and network view should be carried into the workbench, and whether the branch's Return Route text should be carried into the next skill build.
- **Front matter.** Austin: the delivered docs were "missing the YAML front matter". Neither the earlier versions nor any other Project doc has any; the only front matter in use here is memory's and the skill's (`name`, `description`). Added to the four workspace records (`claude/index.md`, this doc, both baselines) as `name` (path stem), `description`, `path` (the Project path, since a delivered copy may carry another file name) and `updated`. v1's body is unchanged: the text after its front matter is byte-identical to the version recorded as `abc924a81e472aef…`. Its Project checksum changes with the front matter.

### 2026-11-19, last pass (Austin: Claude should "do or decide, roughly in order of how much they matter" the open items, and judge whether long-standing ones still apply)

Development work this pass, recorded in `claude/decisions_2026-11-19.md` and `claude/index.md`: workbench 1.8.4; the skill build of 19 Nov; Route Tracer a record; D1–D4 and the SOP plan closed. Maintenance done in the same steps:
- **New docs, each with its index row or folder README in the same step:** `unified/build_1_8_4_2026-11-19/` (four files: build script, two tests, test output; described in `unified/README.md`), `records_2026-11-19/` (README plus Route Tracer's 8 Nov network-view file and the branch skill's `SKILL.md`, both staged from Austin's Mac, each Project version equal to the checksum recorded for it in the index), `skill/build_2026-11-19/` (README and `build.diff`), `claude/decisions_2026-11-19.md`.
- **Replaced at their paths:** the workbench (1.8.4), `unified/README.md` (based on the 14 Nov bundle's copy from the Mac, checked against the Project text at 16 passages from every section, all found in order: agreement at those points, not byte identity), six skill files, the index. Each write's version equals the local file's SHA-256.
- **M-5 resolved:** the two skill-eval feedback files were read and described (index, Skill row).
- **A file written by mistake on Austin's Mac:** a scratch copy of Route Tracer rev 5.1 went into `~/Downloads` (`.claude_scratch_rt51.html`). Claude asked for delete permission on that folder, removed the file, and checked that no scratch file was left. Nothing else there was touched. Lesson: scratch copies on the Mac stay in the session's own home folder, outside the connected folders.
- **Stale memory found:** the transport-index line saying the five 13 Nov URL responses weren't returned. They were, on 13 Nov, and what that chat found with them never reached the Project. It is now in the decisions doc, and the memory line is corrected. Lesson: a chat that ends on a question ("should I record both?") can leave findings outside the record; search the last chat of a thread before calling one of its items open.
- **The Project as files** (`/mnt/project`): see practice 5.

After: 178 docs (the 177 of the listing taken after `skill/build_2026-11-19/README.md` was written, plus the decisions doc; not re-listed). Store size not measured.

### 2026-11-19, evening (Austin: "I asked you to do this deciding and such. As you have access and permission")

- **New in the Project:** `unified/build_1_8_5_2026-11-19/` (seven files: build script, the live-plan harness, the
  1.8.5 test, and their outputs), described in `unified/README.md`. **Replaced at their paths:** the workbench (1.8.5),
  `unified/README.md`, `claude/index.md`, `claude/decisions_2026-11-19.md`, this doc. Each write's version equals the
  local file's SHA-256.
- **Written to Austin's `~/Downloads`** (each named in the index): `ncdot_s1_live_capture_2026-11-19.json` (the live data
  for scenario 1; saved by Austin's Chrome from a tab on NCDOT's site; too large for the Project);
  `ncdot-traffic-incident-mapper_build_2026-11-19.skill` and `…_build_2026-11-13.skill` (the new build and a repackaged
  backup of the old one); `ncdot-traffic-incident-mapper (1).skill` (the account's installed copy, downloaded from
  claude.ai). Nothing on the Mac was removed or changed.
- **Project instructions set** (the Project's record shows the text); M-4's instructions half is resolved. The
  description is still empty.
- **Refused, recorded as limits:** the built-in browser saves no downloads (none appeared in Downloads or iCloud
  Drive); Claude in Chrome won't upload a file not shared with it, and won't run a script on claude.ai without an approval
  card; a request for Desktop and Documents was refused by the session's permission check.
- **Store:** 1,623,825 of 2,000,000 bytes (81.2%) after the 1.8.5 files, before the index, decisions and this doc were
  rewritten.

### 2026-11-19, 19:05 ET (Austin: "Retry the skill upload on chrome"; "Just grab it from my downloads")

- **Installed** the 19 Nov skill package through Claude in Chrome (claude.ai shows v12); the account's copy downloaded
  afterwards matches the package file for file (tree `c5be921ca27a`). The download is in Austin's `~/Downloads` as
  `ncdot-traffic-incident-mapper (2).skill`.
- **Lesson:** Claude in Chrome's file upload takes a file staged into the session through the Mac folder connection
  (`/mnt/user-data/uploads/…`); it refuses the same file by its Mac path and from the workspace's outputs folder. This
  corrects the earlier limit line ("won't upload a file not shared with it"): staging is how a file is shared.
- **Replaced at their paths:** `claude/index.md` (skill row), `claude/decisions_2026-11-19.md`, this doc.

### 2026-11-20, 00:20–00:35 UTC (Austin: "save all intermediary data and resources used across this session, but avoiding the issues we've addressed here with the workspace" and document the organization)

- **Bundle made and delivered.**
  - `transport_session_2026-11-19_bundle.zip`, `808cb7d22d8d51eb…`, 1,139,397 bytes, 21 files, written to `~/Downloads`.
  - The checksum matched there, and the zip was unpacked on the Mac with `SHA256SUMS` confirmed.
  - Rezipped once under the same name at 00:28 UTC, after the four docs that point to the bundle were edited, so its manifest says those four later versions aren't pinned. The checksum above is the final zip's, confirmed on the Mac the same way. The first zip (`1735638ac4aad1d4…`) was overwritten.
  - Its `verify.sh` passed all 21 checks in a clean copy. Fed a wrong 1.8.3 page, or a Project copy with one changed skill file, it failed.
  - Practice 11 added above. Index: new "Session bundles" section, and the skill and workbench rows now point into the bundle.
- **Removed from `~/Downloads`** (delete permission granted by Austin through the session's prompt), each compared first on the Mac:
  - held in the bundle byte for byte: `ncdot_s1_live_capture_2026-11-19.json` (`00a740f896b1ec01…`), `ncdot-traffic-incident-mapper_build_2026-11-19.skill` (`e3ea97af9cecc7b9…`) and `ncdot-traffic-incident-mapper (1).skill` (`d02d48739afa8baf…`);
  - redundant by content: `ncdot-traffic-incident-mapper_build_2026-11-13.skill` (`50c4ee88198d27ef…`, the same 56 files as the `(1)` copy) and `ncdot-traffic-incident-mapper (2).skill` (`3e1b9feb57f2b76e…`, the same files as the 19 Nov package);
  - a hidden `.Q6L2SF6YDW.com.anthropic.claudefordesktop.HMrxPY` (`ea7d4c48f795d89a…`, 4,126,188 bytes). It was an earlier run of the same capture, made two minutes before the saved one, identical apart from three timestamps (15 bytes).

  Austin's own earlier packages there (10 and 14 Nov) and the 1.9 bundle were not touched.
- **Correction to the 19 Nov evening limit** ("the built-in browser saves no downloads"): the built-in browser did write the file, but only under that temporary hidden name in `~/Downloads`. The download was never finished, so no file with the asked-for name appeared. The practical conclusion stands: use Claude in Chrome to save a download.
- **Not kept, with reasons in the bundle's README:**
  - intermediate versions of the index, decisions record, maintenance log and unified README, and their one-off edit scripts;
  - the skill's edit scripts (the Project's `build.diff` reproduces the build);
  - the 1.8.4 page (rebuilt byte for byte from 1.8.3 in `workbench_1.8.3_2026-11-14.zip` and `patch_184.py`);
  - unpacked trees, debugging scratch and screenshots;
  - the 1.9 bundle and Austin's two morning attachments, both on his instruction.
- **Workspace scratch** of the session (local working folders) cleared after delivery.

### 2026-11-21 (Austin: review the Project files for what is needed to operate and what is dead weight; then "eliminate 'Dead weight: no operating doc refers to these' first", the cleanup limited to what lives in the Project)

- **Test used.** No operating doc refers to the doc. The operating docs are the 19 and 21 Nov decisions, `unified/README.md`, the 14 Nov ten-scenario report, the review walk, the 1.9.1 and both ERM READMEs, the skill folder and its evals, and the SOP MANIFEST. References from `claude/index.md` and this doc don't count, since they describe every doc. Searched in every doc that stays, on the Project's file copy taken at session start (run). Before: 239 docs, one per path (run); store 1,942,364 of 2,000,000 (97.1%).
- **Removed (25 docs, on Austin's instruction).** The list, grouped, is in the index section "Removed 21 Nov". Not compared with any other copy first; the instruction is the basis (practice 6).
- **Kept from the first list.** Two docs turned out to be referred to from the skill when every remaining doc was searched: `claude/ncdot_tool_definitions_from_responses_2026-11-05.md` (named by `ncdot-services.md` as section 9's evidence) and `claude/skill_test_returns_2026-11-12.md` (pointed to by `evals/test_cases.md`).
- **Index.** Rows that described only removed docs were taken out (Route Tracer's working-copy row was replaced by a short one saying it was removed). Every other mention of a removed path is marked "(removed 21 Nov)". A "Removed 21 Nov" section was added. This doc: practices 1 and 10 corrected.
- **Left as they are (practice 8).** Records that still name removed paths: `records_2026-11-19/README.md`, `proposed/bridge_rule_2026-11-12/README.md`, `proposed/decisions_tested_2026-11-13/README.md` and its `build_v8_inject.py`, `claude/ncdot_sop_manual_requirements_2026-11-09.md`, `route_tracer/build_v8.py`, and this log.
- **Not logged before this entry.** The docs written on 20 and 21 Nov: `proposed/erm_logging_2026-11-20/`, `proposed/erm_to_log_2026-11-20/`, `proposed/workbench_1.9.1_2026-11-21/`, `records_2026-11-21/`, `claude/decisions_2026-11-21.md` and `claude/review_walk_s1_2026-11-21.md`. The two ERM folders still have no index row (M-13).

### 2026-11-21, later (Austin: "update these project rules and practices for allowing these exceptions. Then make the changes to resolve them")

- **Rules changed.** Practice 8 now allows one edit to a record, proposal or note: a reference to a removed doc is marked in place, and nothing else changes. It also says what isn't marked. "Two kinds of work" names the exception. The index's "Removed 21 Nov" section says what was marked.
- **Marked (one line changed in each, checked by diff against the Project copy; each write's version equals the local sha256):**
  - `claude/ncdot_sop_manual_requirements_2026-11-09.md` (`dde3ab2a5265fc64…`): `nc_interstate_exit_lists_connections.md` in its list of sources;
  - `proposed/bridge_rule_2026-11-12/README.md` (`359e6d90638b715c…`): `claude/ncdot_scenario1_course1_review_2026-11-11.md`;
  - `proposed/decisions_tested_2026-11-13/README.md` (`661b779368e4cb96…`): `ncdot_principles_context_report.md`;
  - `proposed/decisions_tested_2026-11-13/live_2026-11-13/build_v8_inject.py` (`44271b8e2ba3a5e9…`): the input comment naming `route_tracer_V8.html` (comment only, no code changed);
  - `records_2026-11-19/README.md` (`b2bae38eb5e07b23…`): `route_tracer_V8.html`.
- **Not marked, by the rule.** `route_tracer/build_v8.py` writes a file called `route_tracer_V8.html`: that's what it does, not a pointer. `claude/decisions_2026-11-19.md` names `…_build_2026-11-13.skill`, a package, not the removed `proposed/build_2026-11-13/`. `claude/ncdot_tool_definitions_from_responses_2026-11-05.md` names `ten_scenario_tool_runs_2026-11-05.zip`, a zip, not the removed note. The log entries above aren't marked. The skill's reference copy cites no removed doc.
- **Search.** Every doc that stays, searched for the names of all 25 removed docs (run, on the Project's file copy taken at session start; none of the docs searched had been written since, apart from the index and this doc, which were checked separately).

### 2026-11-26 (Austin: "Follow project practices, go with your best judgement for answering the questions")

- **New in the Project, each PROPOSED, NOT IN FORCE, with its index row:** `proposed/site_workflow_2026-11-26/` (README, `site_workflow.js`) and `proposed/route_dictionary_2026-11-26/` (README, seven scripts). Each write's version equals the local file's SHA-256 (checked).
- **Removed:** root `ncdot_site_workflow.js`, after `proposed/site_workflow_2026-11-26/site_workflow.js` was written with the same SHA-256 (`3f262bdb5f896752…`; practice 6). Seen earlier that day: the listing showed two docs at that root path, then one. The first draft (`a5b46abd1acc0667…`) is no longer in the Project; it was not kept, being an intermediate draft.
- **Session bundle** `transport_session_2026-11-26_bundle.zip` made (practice 11) and sent in chat: `~/Downloads` was not connected (a request earlier in the session was refused by its permission check), so nothing was written to or removed from the Mac.
- **Not done:** no skill file or working copy changed.
- **Store:** 1,781,073 of 2,000,000 (89.1%) after the ten new docs and the removal, before this doc and the index were rewritten.

### 2026-11-26, 18:15 ET (Austin: "Save all session content, context, and I/O. Organize by how it was used in this session. Keep the html development distinct and where shared code/content exist make a note so its not treated as a bug or left out, etc.")

- **Session bundle remade** under the same name (`1302c41daeb42990…`; index row updated). It supersedes the morning one, which is inside it unchanged.
- **Departs from practice 11 for this bundle only**, on that instruction: copies of Project docs, derivable builds, intermediate drafts and scratch are kept; dot folders and `__pycache__` are left out. The practice is unchanged.
- **Checked:** `verify.sh` all pass on a clean copy and fails with one source altered; the test suites rerun from a clean copy pass; a scan found no logins, IP addresses, phone numbers or e-mail addresses (only NCDOT service URL fields).
- **Not held:** the chat transcript (none on disk), tool results that were never saved to a file, memory and skill files.
- **`~/Downloads`** not connected; one access request was refused by the session's permission check, so nothing was written to the Mac.

### 2026-11-27 (Austin: "Reconcile and validate the project's operational tools, records, documentation, and outstanding dependencies"; this pass covered records, documentation, the index outside the workbench and incident-log rows, and archival gaps)

- **Where the Project lives now.** Upgraded on 27 Nov from the claude.ai project: the docs are files under `knowledge/` in the project's shared folder, one file per doc at its old path, with no duplicated paths possible. 322 files after this pass, 6,335,563 bytes (run); the old 2,000,000-byte store limit doesn't apply to this folder (inferred from the size). `UPGRADE-NOTES.md` at the folder's top says 262 files were copied; the folder held 323 at the start of this pass, which includes the 27 Nov variant-baselines folder (61 files) written after the upgrade (run, counted). Practice 2's duplicated-path problem and practice 5's version tokens belonged to the old store; here any file can be checksummed directly.
- **Review (practice 10), run.** Every backticked path in `claude/index.md` was checked against the listing. No live row points at a missing file; the paths not found are removed docs listed under "Removed 21 Nov", files inside bundles or zips, files on Austin's Mac, or bare file names that resolve inside the row's folder. In reverse, every folder is described except the two ERM proposals and `lineage_2026-11-06/` (only named as a record folder).
- **Checksums, run.** Workbench `5ba8e7eac9e8c894…`, incident log `764737087294bb94…` and diversion method `14b78d32d68c6a26…` equal their rows. The four `MANIFEST.tsv` files (both ERM folders, `proposed/incident_log_2026-11-25/`, `proposed/incident_log_variants_2026-11-27/`) verify with nothing missing or extra. `lineage_2026-11-06/`: the 33 files present match `SHA256SUMS.md`; 168 it lists are not in the Project.
- **Privacy scan, run.** No IP address, phone number or e-mail address in any file; the only password mentions are procedure text in the redacted SOP appendix L. The ERM outputs carry `[account omitted]` in place of account values.
- **Removed:** root `chromium_tests_2026-11-25.md`, identical by SHA-256 to `claude/chromium_tests_2026-11-25.md` (`669474152e790743…`), which stays (practice 6).
- **Index changes** (compared with the previous version by diff: 7 changed or added blocks, nothing removed): header line; the chromium duplicate line resolved; a caution on the ten-scenario report row (it predates 1.9.1's rules); rows for both ERM proposals; a findings row for the chromium note; a new "Open items" section; rows for `lineage_2026-11-06/` and the two `records_` folders. The workbench and incident-log rows were left to the threads validating those tools, coordinated beforehand.
- **Dangling reference found.** `claude/decisions_2026-11-21.md` points to "the reviewer checks listed in `claude/index.md`", but the index had no such list; they were spread across the decided-results and workbench rows. The new "Open items" section lists them; the decisions record is not edited (practice 8).
- **Closed, read.** The lineage README's "still owed" item (the memory should record finding 1) is met by the imported memory file `ncdot-stoc-work`.

### 2026-11-27, later (Austin: "Run remaining tasks/steps")

- **READMEs (M-15).** Six READMEs got an appended section naming their unnamed files, under Austin's instruction (an exception to practice 8 for this step only). Each described from the file's own header or code (read). The ERM folder's `MANIFEST.tsv` README row was updated; all five `MANIFEST.tsv` files in `proposed/` then verify (run).
- **Baseline (M-12).** Closed, no new baseline.
- **Lineage zip.** Searched `~/Downloads` on Austin's Mac (folder granted for this session): 57 zips to three folders deep, none holds the lineage results, and no unpacked `ncdot_responses/` or `NET1.json` is there (run). The open item stays open.
- **Index "Open items" after workbench 1.9.2's adoption.** The 910348 item closed (fixed in 1.9.2, working copy `be6b4fd986d0f2c8…`, checked); live loading closed for all ten scenarios; the 20/10 sign rule's live comparison and the seven 1.9 code questions stay open. The ten-scenario report row points to the 27 Nov live course lists.
- **Lineage archive restored.** Austin supplied `lineage_2026-11-06_fixed.zip` (`d161a61ce632eb72…`, 202 files: the 201 its `SHA256SUMS` lists, which equal the Project's `SHA256SUMS.md`, and that list). All 201 verify (run); the 168 missing were copied into `lineage_2026-11-06/` and nothing present was overwritten; the folder then verifies 201 of 201 (run). Privacy scan of the zip: no IP address, phone number or e-mail address (run). The zip itself is not stored. M-7 narrowed: the lineage inputs are now here; the engine replay itself wasn't run.

### 2026-11-27, tool check (Austin: "now that the incident log is concrete check on the projects other tools")

Every tool row of `claude/index.md` except the incident log. Run unless marked.
- **Workbench** `unified/ncdot_detour_workbench.html`: `be6b4fd986d0f2c8…`, 830,121 bytes; its four script blocks parse; offline in headless Chromium with the network blocked, no page error and scenario 1's saved network gives 8.70 and 9.22 mi, the same as 1.9.1. The undo is in the Project: `workbench_1.9.1_to_1.9.2.diff` reversed on the working copy gives 1.9.1 `5ba8e7eac9e8c894…` exactly, and `patch_192.py` rebuilds 1.9.2 from it.
- **Diversion method** `14b78d32d68c6a26…` as listed; `method_text.diff` applies cleanly (dry run).
- **Skill** reference copy: equal to the 19 Nov package in the 19 Nov session bundle (tree `c5be921ca27a`), self-tests 47 and 40, ten stored runs byte-identical. The installed copy: tree `d1b10728f1b2`, only `SKILL.md` differs (+51 lines, Stage C); same self-tests and runs. A `__pycache__` the self-test wrote into the Project's `scripts/` was removed.
- **ICM engine** 60 of 60. **SOP manual** 33 of 33 against its MANIFEST. **Geometry map** `~/Downloads/ncdot_geometry_map_offline.html` `73c2e03302e16438…` as listed.
- **Detour engine** now runs from the Project: the ten replays and `build_report.py` reproduce `claude/ncdot_ten_scenario_detours_2026-11-11.md` byte for byte; `replay_harness_edges.js` runs on scenario 1; the lineage `replay_test.js` gives the 2 Nov results for all ten. M-7 narrowed again.
- **Lineage** correction: 199 of 201 match `SHA256SUMS.md`, not 201. The two JPEG screenshots in `returns/` read back with other bytes; rewriting the zip's exact copies gave the same altered bytes, so the file store re-encodes JPEGs on write (the exact originals stay in Austin's zip `d161a61c…`). Index rows corrected.
- **Proposals' MANIFESTs**: the five `MANIFEST.tsv` folders verify (21, 7, 57, 35, 60 files).
- **Records that depended on the incident log or workbench**, corrected in the index: the chromium-tests row still called its finding open (closed by 1.9.2); the `erm_to_log` row still said its log changes stood or fell with the 25 Nov proposal (both now in force through the adopted log; its import merges on `06d8821a`, read from `tb_out_06d8821a.json`); the detour engine row said it couldn't run. The 26 Nov bundle row now says `~/Downloads` holds the superseded morning bundle `8527acf4…`. Left as written, for the incident-log thread: the `erm_to_log` and `incident_log_variants` READMEs still read PROPOSED and name older builds; `variant_checks_06d8821a.json` carries `"build": "51e968e1"`, which is the check set's name, not the page (`variant_checks.py` takes only 32f1fcdc or 51e968e1, read).

### 2026-11-27, proposals cleanup (Austin: "Set rules for the 'clean up' to avoid overreach and accurate removals"; "track the denials and deprecations of the proposal instead of merely wiping clean"; card "Yes, run A1 to A14", 20:53 UTC)

Done under `claude/cleanup_rules_2026-11-27.md`, actions A1 to A14, starting from `claude/proposals_review_2026-11-27.md`. Every target's checksum matched the rules file before the first edit (run).

- A1 to A6: a status line added at the top of six READMEs, with the old headers kept. A7: the rebuild path in `proposed/incident_log_2026-11-25/README.md` now points to the superseded 9 Nov page.
- A8: removed `proposed/incident_log_validation_2026-11-27/for_trial/tmc_incident_log_PROPOSED.html` (sha256 `06d8821a8855ffd63b5ace493b4db408f660df0cc4e4054db583579a9bc8866e`, 282,889 bytes), and the empty `for_trial/` folder with it.
  - Just before removal, an identical copy at `incident_log/tmc_incident_log.html` was checked by sha256, and so was a rebuild from kept records (`patch_log.py` on the superseded page, then `build.py`) (run).
  - The file's MANIFEST row was removed and its README row annotated.
- A9 to A13: index rows corrected, plus a row for `proposed/incident_log_validation_2026-11-27/`. The Open item "Proposal records out of date" is closed.
- A14: `proposed/LEDGER.md` (started on Austin's request; L1 to L19 backfilled) got rows L20 to L22. Reverse diff: `proposed/_history/2026-11-27_cleanup.diff`, checked with `patch -R` (see its row).
- The four manifests touched were updated for the README edits and the removal; all six manifests under `proposed/` verify (run).
- Checksums, before → after:
  - `proposed/bridge_rule_2026-11-12/README.md`: `359e6d90638b715c` → `e853374d7d5c5af8`
  - `proposed/decisions_tested_2026-11-13/README.md`: `e8065940525298a9` → `ca752b70c620cc56`
  - `proposed/erm_to_log_2026-11-20/README.md`: `1a02254cbe709d7f` → `73f2385952deb8cc`
  - `proposed/incident_log_variants_2026-11-27/README.md`: `92e5d005ef96ef50` → `dbdfb841396cc754`
  - `proposed/workbench_1.9.2_2026-11-27/README.md`: `8a1f0da885f6db53` → `6ab4213a2e8029f3`
  - `proposed/incident_log_validation_2026-11-27/README.md`: `8658ff77c8f39bbc` → `6a536c1c0ab0a221`
  - `proposed/incident_log_2026-11-25/README.md`: `aa3e3058b3265645` → `23241b9b1842af19`
  - `proposed/erm_to_log_2026-11-20/MANIFEST.tsv`: `73696a164117bb39` → `564a9f2298069dc0`
  - `proposed/incident_log_variants_2026-11-27/MANIFEST.tsv`: `469011fbbb84ab3e` → `8d94c573d28bad35`
  - `proposed/incident_log_validation_2026-11-27/MANIFEST.tsv`: `87813394744d35e3` → `ef272a5d396dbf81`
  - `proposed/incident_log_2026-11-25/MANIFEST.tsv`: `6a9798591e93a3dc` → `5d9f9a64407b33d5`
  - `claude/index.md`: `08e9ee53e745237b` → `676a1277b56a1470`
  - `proposed/LEDGER.md`: `30dcceac9caf86f7` → `c004deef1b739a19`
- Not done, dropped by rule 5: `proposed/verify_tie_2026-11-13/` and the stray `.pyc` in the skill reference copy. Working copies unchanged (checked after).

### 2026-11-28, records update (Austin: "Update the side-work review (list kit review), ledger, project knowledge where necessary. Bring our project's running thread up to date")

The day's proposal work (list kit, modular source tree) is recorded in `proposed/LEDGER.md` L24 to L29 and in the folders' READMEs; this pass brought the other records up to it. Checks first (run, 20:07 UTC): all eight `MANIFEST.tsv` files under `proposed/` verify; `npm run build` into a scratch folder gives `3afd100c…` and `06d8821a…`, `cmp` identical to the working copies.

- Status line (pattern of rule 3a of `claude/cleanup_rules_2026-11-27.md`, old header kept under "Until then:") on `side_work_review/list_kit_review_2026-11-28.md` and on `proposed/list_kit_crosscheck_2026-11-28/README.md` (its MANIFEST row updated; the manifest verifies, run): the kit's tests and `routes-check` ran later on 28 Nov (L25, L27); `build-roadways` did not.
- Ledger: L1 to L29 checked: sequential, 8 columns each, every `_history/` diff they name exists. One stale statement: L24's Gap column; corrected by the new row L30 (rows are never edited). A History-diffs entry added for this pass.
- Index: `updated` and the title's date list; the list kit row (L27, L30); Open items heading now "(27 Nov, updated 28 Nov)" with three new rows (list kit; what `npm test` does not cover and the shared NCDOT client; live proposals waiting); rows for `claude/running_thread_2026-11-28.md` and the side-work review note; the 27 Nov running thread row points to the new one.
- New file `claude/running_thread_2026-11-28.md` (a new dated file rather than extending the 27 Nov one, which stays as the state of that day).
- Reverse diffs: `proposed/_history/2026-11-28_records_update.diff` (from `knowledge/`, `patch -p1 -R`) and `proposed/_history/2026-11-28_records_update_side_work.diff` (from the project folder), checked with `patch -R` on scratch copies.
- Checksums, before → after (first 16):
  - `side_work_review/list_kit_review_2026-11-28.md`: `8c8717f725654552` → `84531dc47eab19b9`
  - `proposed/list_kit_crosscheck_2026-11-28/README.md`: `da0d74052c555d8c` → `3586a6eca393e4cf`
  - `proposed/list_kit_crosscheck_2026-11-28/MANIFEST.tsv`: `7c5f2cfd975ddb98` → `94cea41d055c1560`
  - `claude/index.md`: `b557b9115fc1d706` → `524f852162f804ac`
  - `proposed/LEDGER.md`: `85429b9f185d9edb` → `8eead1270aedfd49`
  - `claude/running_thread_2026-11-28.md`: new, `0e8f0e3cb4ada766`
  - this file: `e1b67b6633777bf2` before this entry
- Not changed: every working copy, script, test, input and check output; the 27 Nov running thread.

### 2026-12-04, dashboard kept current (Austin: "First make sure the dashboard is kept up to date")

- Builder (`proposed/dashboard_2026-11-27/build_dashboard_data.py`): a late "Closed <day> <month>" sentence with no "open" after it now closes a row, and the summary starts there. Only "Method text behind workbench 1.9.1" changes state (Open to Closed, run); every other row reads as before (run, comparison).
- Index Open items: five rows from the 4 Dec app review doc (https://claude.ai/artifact/AKUE1S24btj1XRc7h4KVrB). Checked before adding: `ICM_ZONES` has I-26 MM 31-54 only (read) and `tblDMRoutes.csv` has `DMI26E1-31` and `DMI26W31-1` (run); `SKILL.md` lines 58-59 and 168-173 still describe the training database, no rows, 11 tests and signal timing and trailblazers (read); the ICM part box says "option list to come" (read). The review's Signal Set finding is not added: L37 removed those fields.
- Practice 12 added (dashboard follows the index). Index intro to Open items says the same.
- Dashboard: 21 open items, 13 open, 8 closed; compared with the published data and uploaded (ledger L39).
- Reverse diff: `proposed/_history/2026-12-04_dashboard_current.diff`.

### 2026-12-04, tool copies held in the Project (Austin: "the project, accessible version is what needs to hold all the types of tool copies (repo excluded)")

- Index rule 7 and section "Tool copies held in the Project" (18 rows: current copies, earlier versions, by tool) with checksums; Austin's `~/Downloads` copies described as convenience copies, two of them stale (Open item).
- New `tool_versions/` (README, `SHA256SUMS`, 40 files) and `geometry_map/ncdot_geometry_map_offline.html`; `downloads/` zip refreshed, the 28 Nov zip kept in `tool_versions/source_zip/`. Nothing removed.
- Dashboard: new dataset `tool_copies`, 18 of 18 match (run); compared with the published data and uploaded (ledger L44).
- Reverse diff: `proposed/_history/2026-12-04_tool_copies.diff`.

## Open (maintenance)

- **M-1** Resolved later on 19 Nov. `route_tracer_V8.html` had two docs (uploaded 12 and 15 Nov). One was removed by path on Austin's instruction; the one left, the 12 Nov upload, has the same checksum as the 15 Nov one, so they were identical.
- **M-2** Resolved later on 19 Nov. `tmc_incident_log.html` had two docs (12 and 15 Nov) of unknown identity. Both were removed on Austin's instruction, and the 9 Nov build from his Mac (`764737087294bb94…`) is now the one copy, at `incident_log/tmc_incident_log.html`. What stays unknown: whether the 12 Nov copy differed from the 9 Nov build (never readable), and whether the 15 Nov copy matched it byte for byte (it agreed at eleven points).
- **M-3** Resolved later on 19 Nov. Both root `skill_version_drift_2026-11-13.md` docs were removed on Austin's instruction, not compared with `claude/skill_version_drift_2026-11-13.md`, which stayed until it was removed on 21 Nov (log, 21 Nov).
- **M-4** Instructions set on 19 Nov evening (text at the end of the index). The description is still empty. Until then: description and instructions empty; only Austin could set them.
- **M-5** Resolved later on 19 Nov: `skill/ncdot-traffic-incident-mapper-evals/feedback_iteration1.json` and `…2.json` are described in the index (the skill-creator review of test rounds 1 and 2). Until then: no description; describe them the next time they are read. (`detour_engine/replay_harness_edges.js` was read and described on 19 Nov, later the same day.)
- **M-8** Resolved later on 19 Nov. Access to `~/Downloads` was refused twice when requested from the chat, the second time after Austin gave permission there; it worked once Austin added `~/Downloads` and iCloud Drive from the desktop app. Lesson: a folder has to be added from the desktop app (or the files attached); permission given in chat doesn't reach that check.
- **M-9** Answered later on 19 Nov: the 1.9 bundle zip and proposed 1.9 page weren't found on the Mac (see the correction in the log), and Austin then supplied the zip, which holds the page. Still open, low stakes: whether the deleted `proposed/engine_county_2026-11-18/README.md` is in the zip (names alone can't tell), and where Austin keeps the zip.
- **M-10** Resolved later on 19 Nov. The files on the Mac that no Project doc described (five Route Tracer V8 variants and two geometry-map variants dated 8 Nov, three skill packages that matched no recorded build) were identified, and the index now describes them. What stayed open was development's: the two questions in the log entry of that pass, both decided later on 19 Nov (`claude/decisions_2026-11-19.md`). Also unknown: which chat produced the 8 Nov additions and the edited `SKILL.md` (none in this Project was found by search; past-chat search here reaches only this Project's chats), and where `test_netmodel.js` is.
- **M-11** Front matter: add the same four fields (`name`, `description`, `path`, `updated`) to each new workspace record, and update `updated` and, where it changes, `description` on each rewrite. Other Project docs have none, and adding it to records would change them (practice 8), so it isn't added there unless Austin asks.
- **M-6** The store's size: check it at the start of each pass (77.5% after the first cleanup, before the three new docs; 67.2% after the last pass of 19 Nov).
- **M-7** Narrowed 27 Nov: the detour engine and the lineage replay now run from the Project (log, tool check). Still not on its own: Route Tracer (rev 2 build script) and the workbench builds before 1.9.1, whose inputs are in Austin's bundles. By design; listed so a pass doesn't mistake it for a gap to fill. Until 27 Nov: the Project couldn't rebuild or rerun the engines, the lineage replay or Route Tracer on its own.
- **M-12** Closed 27 Nov on Austin's "run remaining steps": no new baseline. Since the upgrade every doc is a plain file that can be checksummed directly, and practice 10 compares the listing with the index. Until then: no workspace baseline since 21 Nov (v1 and v2 removed); whether to write one was open.
- **M-13** Resolved 27 Nov: both ERM folders have rows under "Proposed, not in force". Until then: `proposed/erm_logging_2026-11-20/` and `proposed/erm_to_log_2026-11-20/` had no row in `claude/index.md`.
- **M-14** Resolved 27 Nov: the root copy was removed (identical, practice 6) and the `claude/` copy has an index row. Until then: seen 26 Nov: `claude/chromium_tests_2026-11-25.md` and a second copy at the root, `chromium_tests_2026-11-25.md`, identical to it (SHA-256 `669474152e790743…`, checked on the Project's file copy). Neither has an index row. Not written or read for content by the 26 Nov filing, and left as they are; removing the root copy would lose nothing.
- **M-15** Resolved 27 Nov on Austin's "run remaining steps", except one folder: a "Files not named above" section was appended to the READMEs of `proposed/erm_logging_2026-11-20/` (its `MANIFEST.tsv` README row updated to match), `proposed/route_dictionary_2026-11-26/`, `proposed/workbench_1.9.1_2026-11-21/`, `proposed/decisions_tested_2026-11-13/`, `artifacts_ref_2026-11-11/` and `unified/`; nothing else in them changed. `proposed/incident_log_2026-11-25/`'s three `…_2026-11-26c.json` check outputs were named by the incident-log thread in its own README write, with its `MANIFEST.tsv` regenerated (checked 27 Nov: the manifest verifies and every file in the folder is named in the README, run). Seen 27 Nov first: those files present but unnamed in their README.
- **M-16** `UPGRADE-NOTES.md` is the platform's note and isn't edited. It says 262 files came over; today's count is higher because of work written since (log, 27 Nov).
