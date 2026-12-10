---
name: proposals_review_2026-11-27
description: "Review of every folder under proposed/ on 27 Nov 2026: still valid, adopted, superseded, or needing an update, each with its evidence and a recommendation for Austin. No proposal moved, deleted or applied."
path: claude/proposals_review_2026-11-27.md
updated: 2026-11-27
---

# Review of the proposals folder, 27 Nov 2026 (checks run 20:40 to 21:10 UTC)

Asked by Austin: read `proposed/` and say which proposals are still valid, deprecated, or need an update or change to be valid. Measured against the working copies `claude/index.md` names at the time of this review. Nothing under `proposed/` was moved, deleted, edited or applied. All reruns used scratch copies outside the Project. Each claim is marked *run* (executed for this review), *read* (taken from a Project file) or *inferred* (my conclusion).

## Working copies measured against (run, sha256 of the files)

| Tool | Path | sha256 |
|---|---|---|
| Detour workbench 1.9.2 | `unified/ncdot_detour_workbench.html` | `3afd100cb4896efb…` |
| TMC incident log | `incident_log/tmc_incident_log.html` | `06d8821a8855ffd6…` (9 Nov build `764737087294bb94…` in `incident_log/superseded/`) |
| Skill reference copy | `skill/ncdot-traffic-incident-mapper/` | `diversion-method.md` `8832fe31c47469d7…`; every file equals the 27 Nov package `737909d6f44ea0d0…` |

The same pages in `~/Downloads` match (run): `ncdot_detour_workbench_1.9.2.html` is `3afd100c…`, `tmc_incident_log.html` and `tmc_incident_log_PROPOSED.html` are both `06d8821a…`, and the skill package is `737909d6…`. `ncdot_detour_workbench_PROPOSED_1.9.2.html` is still the earlier `be6b4fd9…` page.

## The answer in one table

Of 13 folders, **3 are still live proposals**, **7 are adopted** (their change is in a working copy), and **3 are superseded or withdrawn**. None is invalid as a record. Nine have text that is out of date (a README header, a rebuild instruction, an index row or a stated constraint) and need an update so they stop saying something that is no longer true.

| Folder | Verdict | Why (short) | Needs an update? |
|---|---|---|---|
| `bridge_rule_2026-11-12/` | Superseded | In the workbench since 1.8; refined in 1.9.2 | README header still says awaiting confirmation |
| `decisions_tested_2026-11-13/` | Adopted (all four decisions) | D1 to D4 are each in the current tools | README header and index row are stale |
| `verify_tie_2026-11-13/` | Withdrawn, superseded | Replaced by D1, which is in force | No |
| `workbench_1.9.1_2026-11-21/` | Superseded as working copy; still the undo target | 1.9.2 replaced it | No |
| `workbench_1.9.2_2026-11-27/` | Adopted | It is the working copy, with the version comment fixed | README and index row are stale |
| `skill_build_2026-11-27/` | Adopted in the Project; upload to claude.ai not done | Installed skill is still the old tree | Index row's opening clause is stale |
| `incident_log_2026-11-25/` | Adopted | Rebuilds byte for byte to the working copy | One rebuild instruction no longer works |
| `incident_log_validation_2026-11-27/` | Adopted (records); `final_checks/` is the regression gate | 25 of 25 rerun today | README header stale; holds a full copy of the working page; no index row |
| `incident_log_variants_2026-11-27/` | Valid records; they now also cover the working copy | 8 of 8 recordings identical on `06d8821a` | Header says PROPOSED; names `51e968e1` as current |
| `erm_to_log_2026-11-20/` | Adopted (through the incident log) | Its two log changes are in `06d8821a`; its import still merges | README header still says PROPOSED |
| `erm_logging_2026-11-20/` | **Still a live proposal**, awaiting Austin | Nothing has taken it in or replaced it | Can't be re-verified without the ERM export |
| `route_dictionary_2026-11-26/` | **Still a live proposal**, parked | Rebuilds exactly; nothing uses it | No |
| `site_workflow_2026-11-26/` | **Still a live proposal**, waiting for a skill build | The 27 Nov build didn't take it in | One stated constraint is out of date; not rerun live |

## Checks common to all folders (run)

- The six folders with a `MANIFEST.tsv` verify by sha256 and size, with nothing missing or extra: `erm_logging` 21, `erm_to_log` 7, `incident_log_2026-11-25` 57, `incident_log_validation` 35, `incident_log_variants` 60, `skill_build` 8.
- Seven folders have no manifest: `bridge_rule`, `decisions_tested`, `route_dictionary`, `site_workflow`, `verify_tie`, `workbench_1.9.1`, `workbench_1.9.2`. That is how they were filed (read), not a fault found today.

## Folder by folder

### `bridge_rule_2026-11-12/`: superseded

- *read*: the index row says "Superseded: in the working copy since 1.8 (14 Nov)" and lists the three decisions as taken.
- *run*: the working copy has `applyBridgeRecords` (3 occurrences). `bridge_rule.diff` no longer applies to it (6 of 10 hunks fail), because the page has moved on through 1.8 to 1.9.2, and 1.9.2 changed this rule again for ramp RMP-1108.
- Needs: the README still opens "PROPOSED, NOT IN FORCE … awaiting Austin's confirmation" and names 1.5 as the working copy (read).
- **Recommend:** add a one-line "SUPERSEDED 14 Nov (in 1.8; refined in 1.9.2)" note to the top of the README, or archive the folder.

### `decisions_tested_2026-11-13/`: adopted

- D1, both equally near cameras verify (*run*): `d1_both.diff` reverses cleanly on the reference `locate.py` and `patch` reports it as already applied. `locate.py selftest` passes 47 on the 27 Nov package.
- D2, the code's removal rule (*read*): `diversion-method.md` line 120 reads "A course is removed when another course is no worse on all four…".
- D3, exact distances (*read*): workbench line 1537 reads "distances are compared exactly (the 0.05 mi equivalence applies only…".
- D4, `--route` takes 40 or I-40 (*read*: `locate.py` lines 445 and 684; that self-test check passes, *run*).
- Needs: the README header still reads "PROPOSED, NOT IN FORCE" (read). The index row says "The diffs were made on 1.5.1 and would need re-applying on 1.8". That is stale, because all four are now in force (inferred from the runs above).
- **Recommend:** mark the README "ADOPTED 19 Nov", drop the re-applying sentence from the index row, and keep the folder as the record.

### `verify_tie_2026-11-13/`: withdrawn

- *read*: the folder is a 522-byte withdrawal note pointing to `decisions_tested`. Its replacement, D1, is in force (run, above).
- **Recommend:** keep it as is, or remove it. Nothing depends on it except the mention in the `decisions_tested` index row.

### `workbench_1.9.1_2026-11-21/`: superseded, still the undo target

- *read*: it was adopted on 21 Nov and replaced by 1.9.2 on 27 Nov. The index's undo for the workbench is "write 1.9.1 (`5ba8e7ea…`) back".
- *run*: 1.9.1 can be rebuilt from Project files alone. Put the version comment's "PROPOSED" back into the working copy, which gives `be6b4fd986d0f2c8…`. Then reverse `workbench_1.9.1_to_1.9.2.diff`, which gives `5ba8e7eac9e8c894…`. `scripts/patch_192.py` on that output gives `be6b4fd9…` again, byte for byte.
- Its own rebuild script, `carry_185_onto_19.py`, needs the 1.9 bundle, which is not in the Project (read).
- **Recommend:** keep it as the record and the undo source. No change needed.

### `workbench_1.9.2_2026-11-27/`: adopted

- *run*: the rebuild chain above reproduces the adopted page. In the working copy, all 4 code hunks of `workbench_1.9.1_to_1.9.2.diff` are present. Only the version-comment hunk differs, which is the 20:25 change.
- *run*: `method_text.diff` reverses cleanly on the reference `diversion-method.md`, so the method text is in force too.
- Needs (*run*, grep): the README never mentions `3afd100c` and still names `be6b4fd986d0…` as the working copy. It also keeps a "To make it the working copy" section. The index row (Proposed table) still says "Not run: the page loading live for scenarios 2 to 10". The folder's README and the index's Open items both say that was run (read). The Open items row for bridge 910348 cited `be6b4fd9…` as the working copy checked; updated in this pass (below).
- **Recommend:** add a line to the README head: "Working copy since 20:25 UTC: `3afd100c…`, the same page with the version comment's PROPOSED removed". Also strike "Not run: … 2 to 10" in the index row. That row belongs to the workbench thread, so it is left for Austin's yes.

### `skill_build_2026-11-27/`: adopted in the Project; the upload is still open

- *run*: the package in `for_install/` is `737909d6f44ea0d0…`, with tree `85ce568b7463`. Every file of the reference copy equals the package's. The one exception is a stray `scripts/__pycache__/ncdot_tim.cpython-313.pyc`, which `tree_hash.py` ignores. On the unpacked package the self-tests give 47 and 40, and `run_ten_scenarios.sh` output is `437272912fc6c696…`, the stored value.
- *run*: the installed skill, synced into this session at 20:35 UTC, has tree `d1b10728f1b2`, which is still the 19 Nov build plus Stage C. So the claude.ai upload had not happened by 20:35 UTC.
- Needs: the index's Proposed-table row opens "not installed, the reference copy unchanged", and then later says "Adopted 27 Nov … the three files written to the reference copy" (read). The first clause is stale.
- **Recommend:** Austin uploads `~/Downloads/ncdot-traffic-incident-mapper_build_2026-11-27.skill`. Then check the installed tree is `85ce568b7463`, and fix the row's opening clause. Optional: delete the stray `.pyc` from the reference copy.

### `incident_log_2026-11-25/`: adopted

- *run*: `erm_to_log/scripts/patch_log.py` on `incident_log/superseded/tmc_incident_log_2026-11-09.html` gives the 20 Nov log `05a421fa6c8628ad…` (15 edits). Applying `incident_log_changes.diff` gives the same file. `scripts/build.py` with the v32 template and `src/` then gives `06d8821a8855ffd6…`, 282,889 bytes, byte-identical to the working copy.
- *run*, headless Chrome on the working copy: `lane_changes.js` 10 of 10 and `mini_criteria.js` 15 of 15. `test_build_adjusted.js` gives 60 of 62. The 2 failures are the two-minute-window checks the adoption retired, and they match the stored `checks/tb_out_06d8821a.json` check for check.
- Needs (*run*): README line 47 says to rebuild the 20 Nov log with `patch_log.py incident_log/tmc_incident_log.html`. That file is now `06d8821a`, and the script refuses it ("is not the working copy 764737087294bb94; not patched").
- **Recommend:** change that path to `incident_log/superseded/tmc_incident_log_2026-11-09.html`. The folder stays as the build record.

### `incident_log_validation_2026-11-27/`: adopted; holds the regression gate

- *run*: `final_checks/full_trial.js` with the superseded and working pages at their paths gives 25 of 25. Its results are identical to the stored `full_trial_out_in_place.json`, field for field.
- *read*: `option_dismissed_mini/` is the option Austin didn't take. The Mini-Update criteria settled that question.
- Needs:
  - The README's "Subject" paragraph still reads "It is not in force. The working copy … (`764737…`) is unchanged" above a verdict that says adopted (read).
  - `for_trial/tmc_incident_log_PROPOSED.html` is a second full copy of the working page (`06d8821a`, run). The index's rule 3 says a proposal folder holds the change, not a second full copy (read).
  - The folder has no index row of its own. It is reached only through the incident log row and the memory note on the regression gate (read).
- **Recommend:** fix the Subject paragraph, give the folder its own index row naming `final_checks/full_trial.js` as the regression gate, and, on Austin's yes, remove `for_trial/` (276 KB). It can be rebuilt with the chain above.

### `incident_log_variants_2026-11-27/`: valid records, now covering the working copy

- *run*: Austin's unchanged `record.js` on the working copy `06d8821a`, over the folder's 8 variant exports with NCDOT unreachable, gives 8 of 8 recordings byte-identical to `recordings_51e968e1/`. The running thread stated this from the validation thread (read). It is now run.
- Needs: the README header says "PROPOSED, NOT IN FORCE", though the folder proposes no change. The README and the index row name `51e968e1` as "the current proposal". `scripts/run_all.sh` still checks for the pages `32f1fcdc` and `51e968e1`. `32f1fcdc` is not stored in the Project (read; it is in the original chat).
- **Recommend:** relabel it "RECORDS". Add a line that the working copy `06d8821a` records identically to `51e968e1` (this review). Optionally let `run_all.sh` take the working copy as its second page.

### `erm_to_log_2026-11-20/`: adopted through the incident log

- *run*: its log diff is the base of the adopted build (chain above), so its two log changes, dismissed reports and the readable chronology, are in `06d8821a`. Its converter output `erm_import_2026-11-20.json` still merges into the working copy: the check "the 20 Nov ERM import merges" passes.
- *read*: its "Open" items stay open: ERM lane order on the lane diagram, incident types beyond crash and dismissed report, and whether an ERM response plan is the log's ICM scenario.
- Needs: the README header still reads "PROPOSED, NOT IN FORCE". The index row says that was left as written on purpose (read).
- **Recommend:** add "ADOPTED 27 Nov as part of incident log `06d8821a`; the converter is used by Import (merge)" to the README head. Carry the open items in the index's ERM row (already there).

### `erm_logging_2026-11-20/`: still a live proposal

- *run*: its manifest verifies (21 of 21). No working copy uses it, and nothing replaces it.
- *run*: it can't be rebuilt or re-verified here. `scripts/verify.sh` needs Austin's ERM audit-log `.xlsx`, which the Project doesn't hold because it has account values. It was not found in `~/Downloads`: no file named for ERM or an audit log, and no `.xlsx` dated 18 to 22 Nov that fits. Desktop and Documents were not searched.
- *run*: its `inputs/road_names.json` is byte-identical to the route dictionary's source (`1c0c373ff669cefe…`), so both proposals rest on the same file (the identity is run; that it was meant as one source is inferred).
- **Recommend:** it stays valid as proposed, but needs two things before adoption: Austin's yes, and the export at hand so `verify.sh` can rebuild the outputs. Its open questions (field meanings; row 2 cut at 32,765 characters) are his to answer.

### `route_dictionary_2026-11-26/`: still a live proposal, parked

- *run*: with the source and registry from `~/Downloads/transport_session_2026-11-26_bundle/`, `build.py` and `counts.py` from the Project rebuild all 8 outputs byte for byte against the bundle's `expected_outputs.sha256`. `verify.py` gives 11 PASS and 0 FAIL.
- *run*: no working copy refers to it (grep of the workbench, the incident log and the skill).
- *read*: it was parked on 26 Nov under Austin's delegation, with "no further work unless a tool needs it". Its open list (I-277 ramp labels, NC 540, I-295, I-540 at I-40, 118 keys) is unchanged.
- **Recommend:** keep it parked. No change needed.

### `site_workflow_2026-11-26/`: still a live proposal, waiting for a skill build

- *run*: `site_workflow.js` matches the README's checksum (`3f262bdb5f896752…`). The 27 Nov skill build does not contain it: no "site picture" or `site_workflow` text anywhere in the package. The places it would go still exist: `locating.md` §8 and `ncdot-services.md` §1.
- Not rerun live. The cloud gets a 403 from gis11 (read), and the script would have to be loaded into a gis11 tab through the built-in browser.
- Needs:
  - Its README keeps the request log out of the Project because the Project "was at 1.76 of 2.00 million bytes". That limit no longer applies since the upgrade (read: records reconciliation of 27 Nov), so that choice can be revisited.
  - A build taking it in should start from the 27 Nov build, not the 19 Nov one it was written beside (inferred).
- **Recommend:** keep it as the next skill-build candidate. Before that build, rerun it live at its two points through the built-in browser, and add at least one non-interstate point, because its "Not tested" list is all non-interstate.

## Recommendations for Austin, in one list

None of these has been done. Each one changes a file under `proposed/`, an index row owned by another thread, or the account's skill, so each waits for your yes.

1. **Upload the 27 Nov skill package** to claude.ai (`~/Downloads/ncdot-traffic-incident-mapper_build_2026-11-27.skill`). Then the installed tree can be checked against `85ce568b7463`.
2. **Relabel the headers of 6 READMEs** so none says PROPOSED when it isn't: `bridge_rule` (superseded), `decisions_tested` (adopted 19 Nov), `erm_to_log` (adopted with `06d8821a`), `incident_log_variants` (records), `incident_log_validation` (Subject paragraph), `workbench_1.9.2` (working copy `3afd100c`).
3. **Fix the rebuild path** in `incident_log_2026-11-25/README.md` line 47 to the superseded 9 Nov page.
4. **Correct 4 index rows** in "Proposed, not in force":
   - `decisions_tested`: drop "would need re-applying on 1.8".
   - `workbench_1.9.2`: drop "Not run: … 2 to 10"; working copy `3afd100c`.
   - `skill_build`: drop "not installed, the reference copy unchanged".
   - `incident_log_variants`: add that it records identically on `06d8821a`.
   Also add a row for `incident_log_validation_2026-11-27/` that names `final_checks/full_trial.js` as the regression gate.
5. **Remove `incident_log_validation_2026-11-27/for_trial/`**, a full duplicate of the working page that can be rebuilt. Optional: remove `verify_tie_2026-11-13/` and the stray `.pyc` in the skill reference copy.
6. **For the three live proposals:**
   - ERM logging needs your yes and the export file.
   - Site workflow waits for the next skill build, with a live rerun first.
   - Route dictionary stays parked.

## How to rerun these checks

- Manifests: verify each `proposed/*/MANIFEST.tsv` by sha256 and size (columns are named in its header row).
- Workbench chain: put "(2026-11-27, PROPOSED)" back into line 1166 of the working copy, which gives `be6b4fd9…`. Then `patch -R` with `workbench_1.9.1_to_1.9.2.diff`, which gives `5ba8e7ea…`. Then `python3 -I scripts/patch_192.py <1.9.1> <out>`, which gives `be6b4fd9…`.
- Incident log chain: `patch_log.py incident_log/superseded/tmc_incident_log_2026-11-09.html l20.html`, then `build.py inputs/Shift_Update_Template_v32.htm l20.html src out.html`. `out.html` should equal the working copy.
- Regression gate: `TZ=America/New_York node final_checks/full_trial.js incident_log/superseded/tmc_incident_log_2026-11-09.html incident_log/tmc_incident_log.html final_checks/real_entries_fixture.json out.json`.
- Variant recordings on the working copy: `env -u HTTPS_PROXY -u https_proxy -u HTTP_PROXY -u http_proxy TZ=America/New_York node scripts/record.js <page> <variant> <out>` for each `variants/v*.json`. Then compare with `recordings_51e968e1/`.
- Skill: unpack the package and run `locate.py selftest`, `ncdot_tim.py selftest` and `scripts/run_ten_scenarios.sh <unpacked dir>` (sha256 of its output `437272912fc6c696…`). Run `tree_hash.py` on the installed copy.
- Route dictionary: as in the bundle's `verify.sh`, with `DICT_SRC` set for both `build.py` and `counts.py`.
