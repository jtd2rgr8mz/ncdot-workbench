---
name: cleanup_rules_2026-11-27
description: "Rules for the 27 Nov proposals cleanup (scope, allowed edits, when a file may be removed, checks, logging, stop conditions) and the exact list of actions they allow. Nothing here is carried out until Austin says yes."
path: claude/cleanup_rules_2026-11-27.md
updated: 2026-11-27
---

# Proposals cleanup, 27 Nov 2026: rules and action list

Austin asked for these rules ("Set rules for the 'clean up' to avoid overreach and accurate removals. Do this before executing"). The cleanup carries out the recommendations in `claude/proposals_review_2026-11-27.md`. **Status: carried out 27 Nov on Austin's yes (card "Yes, run A1 to A14", 20:53 UTC); see the log entry in `claude/workspace_maintenance.md`. Before that: waiting for Austin's yes.** Revised 27 Nov, 3:50 PM ET, on Austin's request to track denials and deprecations instead of wiping clean: rules 12 to 14 were added, rule 5 was tightened, and A14 was added. The ledger is `proposed/LEDGER.md`.

## Rules

1. **Scope.** Do only the actions numbered below (A1 to A13). Nothing else is in scope. That includes anything the review called optional or that fails a rule here. Any other change needs a new list and a new yes.
2. **Where.** Edit only README files under `proposed/`, the `MANIFEST.tsv` rows those edits require, `claude/index.md`, and the log `claude/workspace_maintenance.md`. Do not touch:
   - any working copy, under `unified/`, `incident_log/` or `skill/`;
   - any script, test, input, check output or diff;
   - anything outside `proposed/` and `claude/`.
3. **Kinds of edit.** Three kinds are allowed:
   - (a) Add a dated status line at the top of a README. Keep the old header beneath it, introduced by "Until then:", so nothing is lost. This follows the pattern `proposed/skill_build_2026-11-27/README.md` already uses.
   - (b) Replace an instruction that no longer works (A7 only).
   - (c) Replace or add the exact index text given below.

   No rewording, reformatting or "while I'm here" fixes.
4. **Exact text.** Each edit replaces one exact string, and that string must occur exactly once in a fresh read of the file. If the count isn't 1, stop and ask.
5. **Removals.** Remove a file only if all of these hold:
   - (a) the action lists it by path;
   - (b) its sha256 is recorded here and matches it just before removal;
   - (c) a byte-identical copy remains at a listed path, by sha256, checked just before removal;
   - (d) the path, sha256, size and the surviving copy are written to the log before the file is deleted;
   - (e) the file can also be rebuilt from kept records (proposal folders, `incident_log/superseded/`, a named session bundle), not only from a working copy, which will change later; the rebuild is run and matches by sha256 just before removal (rule 13).

   A file that fails any of these stays. Under this rule two optional removals from the review are dropped:
   - the stray `.pyc` in the skill reference copy: it has no identical copy, and it is outside `proposed/`;
   - `proposed/verify_tie_2026-11-13/`: it has no copy.
6. **Manifests.** A folder with a `MANIFEST.tsv` must still verify after the change. For an edited file, update only that file's sha256 and size. For a removed file, delete only its row. Then verify the whole manifest (every listed file matches, none missing, none extra).
7. **Check after each change.** Read the file back, about 10 s after writing (the folder is a network mount). Check that:
   - the new text is there exactly once;
   - the file differs from its earlier copy only by that edit (by diff);
   - any manifest verifies.
8. **Index.** Edit `claude/index.md` only by small in-place replacements on a fresh read, never by rewriting the whole file. Several threads write it.
9. **Log.** Add one entry to `claude/workspace_maintenance.md` listing every action: before and after sha256 of each changed file, and anything removed (rule 5).
10. **Stop and ask** if anything is not as this list describes:
    - a file's checksum before an edit differs from the one recorded here;
    - an anchor count isn't 1;
    - a check fails;
    - another thread changed a target since this list was written.

    In each case, do not work around it.
11. **Undo.** Keep a copy of every file before it changes, in the session's scratch folder, until the log entry is written and checked. The removed page can also be rebuilt (`claude/proposals_review_2026-11-27.md`, "How to rerun").
12. **Ledger.** Every decision the cleanup records gets a new row in `proposed/LEDGER.md` (A14). Earlier rows are never edited or removed.
13. **Reverse diffs.** Before the first edit, copy each target. After the last check, write one unified diff, before to after, of every changed text file, including only this cleanup's hunks of `claude/index.md`, to `proposed/_history/2026-11-27_cleanup.diff`. Then check that `patch -R` on scratch copies of the after-files gives the before-files byte for byte. That diff file is never edited.
14. **No proposal folder is deleted, ever.** Deprecation is a status line plus a ledger row.

## Action list

Checksums are of the files as of 21:15 UTC, 27 Nov (run).

### README status lines (rule 3a)

| # | File | Add at the top |
|---|---|---|
| A1 | `proposed/bridge_rule_2026-11-12/README.md` (no manifest) | `SUPERSEDED 14 Nov 2026: in the workbench since 1.8; the rule was refined in 1.9.2 (bridge 910348, ramp RMP-1108). Kept as the record. Until then:` |
| A2 | `proposed/decisions_tested_2026-11-13/README.md` (no manifest) | `ADOPTED 19 Nov 2026 (Claude under Austin's delegation): D1 to D4 are each in the current tools; see claude/proposals_review_2026-11-27.md. Kept as the record. Until then:` |
| A3 | `proposed/erm_to_log_2026-11-20/README.md` (manifest row updated) | `ADOPTED 27 Nov 2026 as part of incident log build 06d8821a (both log changes are in force; the converter's import merges into it). The open items below still stand. Until then:` |
| A4 | `proposed/incident_log_variants_2026-11-27/README.md` (manifest row updated) | `RECORDS (no change proposed). 27 Nov: the working copy 06d8821a records all 8 variants byte-identically to recordings_51e968e1/ (claude/proposals_review_2026-11-27.md). Until then:` |
| A5 | `proposed/workbench_1.9.2_2026-11-27/README.md` (no manifest) | `Working copy since 20:25 UTC 27 Nov: 3afd100cb4896efb…, the adopted page with the version comment's "PROPOSED" removed. The section "To make it the working copy" below is history.` |
| A6 | `proposed/incident_log_validation_2026-11-27/README.md` (manifest row updated) | `Adopted 27 Nov: the working copy is now 06d8821a; the Subject paragraph below describes the state before adoption. final_checks/full_trial.js is the regression gate (25 of 25 rerun 27 Nov).` |

### Broken instruction (rule 3b)

**A7.** `proposed/incident_log_2026-11-25/README.md` line 47 (manifest row updated). In `patch_log.py incident_log/tmc_incident_log.html <out>`, replace the path with `incident_log/superseded/tmc_incident_log_2026-11-09.html`. Add one sentence: "(Changed 27 Nov: the working copy is now 06d8821a, which the script refuses.)"

### Removal (rule 5)

**A8.** Remove `proposed/incident_log_validation_2026-11-27/for_trial/tmc_incident_log_PROPOSED.html`.
- File: sha256 `06d8821a8855ffd63b5ace493b4db408f660df0cc4e4054db583579a9bc8866e`, 282,889 bytes.
- Surviving copy: `incident_log/tmc_incident_log.html`, with the same sha256.
- Way back (rule 5e): `patch_log.py` on `incident_log/superseded/tmc_incident_log_2026-11-09.html`, then `build.py` with `proposed/incident_log_2026-11-25/inputs/` and `src/`, gives `06d8821a…` (run 27 Nov; rerun just before removal).
- Also remove its `MANIFEST.tsv` row, and the empty `for_trial/` folder.
- In that README, the file-table row at line 95 gets "(removed 27 Nov; identical to `incident_log/tmc_incident_log.html`, sha256 `06d8821a…`)". Line 61 is left as history.

### Index rows (rule 3c, `claude/index.md`)

| # | Row | Change |
|---|---|---|
| A9 | `decisions_tested` | Delete the sentence "The diffs were made on 1.5.1 and would need re-applying on 1.8. " |
| A10 | `workbench_1.9.2` | Replace "Not run: the page loading live for scenarios 2 to 10. " with "Later 27 Nov: the page loading live run for scenarios 2 to 10 as well; working copy since 20:25 UTC `3afd100c…` (Detour workbench row). " |
| A11 | `skill_build_2026-11-27` | Replace "not installed, the reference copy unchanged." with "until Austin's yes, not installed and the reference copy unchanged." |
| A12 | `incident_log_variants` | After "Details in its README." add " 27 Nov proposals review: the working copy `06d8821a` records all 8 variants byte-identically to `recordings_51e968e1/` (run)." |
| A13 | Incident log row, plus a new row | In the incident log row, replace "in `~/Downloads` and the validation folder's `for_trial/` for the trial" with "in `~/Downloads` (and until 27 Nov the validation folder's `for_trial/`) for the trial". Below it, add the row `proposed/incident_log_validation_2026-11-27/`: "Records of the 27 Nov validation and adoption; `final_checks/full_trial.js` is the regression gate for the incident log (25 of 25, rerun 27 Nov)". Then mark the "Proposal records out of date" Open item closed, and the Skill upload item stays open. |

### Ledger and history (rules 12 and 13)

**A14.** Add these rows to `proposed/LEDGER.md`:
- L20: the six status lines (A1 to A6), as recorded deprecations or adoptions;
- L21: the `for_trial/` removal, with path, sha256 `06d8821a…`, 282,889 bytes, and the way back above;
- L22: the rebuild-path fix (A7).

Each row names `proposed/_history/2026-11-27_cleanup.diff`. Then write and check that diff file (rule 13).

### Finally

The log entry (rule 9), then a final check:
- every manifest under `proposed/` verifies;
- the working copies' checksums are unchanged (`3afd100c…`, `06d8821a…`, `8832fe31…`).

## Not in this cleanup

- The skill upload to claude.ai: that is Austin's step.
- The three live proposals: ERM logging, route dictionary and site workflow.
- `verify_tie_2026-11-13/` and the `.pyc`: dropped by rule 5.
- Every working copy, script and data file.

## Target checksums before the cleanup (run, 27 Nov)

| File | sha256 (first 16) |
|---|---|
| `proposed/bridge_rule_2026-11-12/README.md` | `359e6d90638b715c` |
| `proposed/decisions_tested_2026-11-13/README.md` | `e8065940525298a9` |
| `proposed/erm_to_log_2026-11-20/README.md` | `1a02254cbe709d7f` |
| `proposed/incident_log_variants_2026-11-27/README.md` | `92e5d005ef96ef50` |
| `proposed/workbench_1.9.2_2026-11-27/README.md` | `8a1f0da885f6db53` |
| `proposed/incident_log_validation_2026-11-27/README.md` | `8658ff77c8f39bbc` |
| `proposed/incident_log_2026-11-25/README.md` | `aa3e3058b3265645` |
| `proposed/erm_to_log_2026-11-20/MANIFEST.tsv` | `73696a164117bb39` |
| `proposed/incident_log_variants_2026-11-27/MANIFEST.tsv` | `469011fbbb84ab3e` |
| `proposed/incident_log_validation_2026-11-27/MANIFEST.tsv` | `87813394744d35e3` |
| `proposed/incident_log_2026-11-25/MANIFEST.tsv` | `6a9798591e93a3dc` |

`claude/index.md` changes often (several threads), so it is checked by anchor counts (rule 4), not by checksum.
