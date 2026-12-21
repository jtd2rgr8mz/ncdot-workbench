PROPOSED, NOT IN FORCE. Not adopted 20 Dec (ledger L119); kept on file so it can be taken up later.

# ERM audit-log reading, with row 2 read in full (14 Dec 2026)

This is a revision of `proposed/erm_logging_2026-11-20/`, made on Austin's go-ahead on 14 Dec ("Go ahead, but not tied to any specific source that requires said source to be functioning"). It changes one thing: the scripts can take a fuller copy of any DETAILS cell that the export cut short, and this folder supplies one for row 2. Everything else in the 20 Nov proposal stands and is not repeated here. That folder is unchanged. Nothing here changes a working copy.

*Run* means executed here on 14 Dec, *read* means taken from a document, *inferred* means my own conclusion.

## Why

Excel stops a cell at 32,767 characters. In Austin's ERM export, row 2's DETAILS cell stops at 32,765, partway through its last entry, `FlattenedResponseEntries`. So the 20 Nov outputs classed that entry `truncated_source` and listed its six complete old-side objects with no new side, and its README listed "a fuller export" as open.

The export's second sheet (Sheet1) holds the same DETAILS text split across many rows. A session in another chat (shared link `9d24c85d`, 23 to 30 Nov) joined those pieces back into row 2's full text, 46,112 characters. That text is `inputs/details_full/row2.txt` here.

## How it is used, and why it does not depend on any one source

- `scripts/source_rows.py` (new) reads Table 1 as before. If the environment variable `ERM_DETAILS_FULL` names a folder, each file in it named `row<N>.txt` is offered as row N's full DETAILS text.
- A text is used only if it **begins with that row's cell exactly and is longer**. Anything else is refused and the run stops, so a text from another export or an edited one cannot slip in. Tested: a 30,000-character prefix with one changed character is refused (run).
- `scripts/run_all.sh` takes the folder as an optional fourth argument. Leave it out and the export is read exactly as it is.
- **Without the folder, the outputs are the 20 Nov outputs byte for byte** (all 7 files, run). So nothing needs the extra text, the other chat, its bundle, or Sheet1 to be present. A fuller text from any source works the same way, for any row.
- `build_base.py`, `inventory.py`, `validate.py`, `validate_schema.py` and `omit_accounts.py` now read rows through `source_rows.py`. No other logic changed. The script changes are in `checks/scripts_vs_2026-11-20.diff`.

## Where row 2's full text came from, and what was checked

- Source: `deliverables/row2_DETAILS_full.txt` in `claude_session_fjhfg_details_bundle.zip` (sha256 `91054e89…`), which Austin uploaded to the project chat on 14 Dec. All 25 of that bundle's checksums pass (run). This file is a byte copy (sha256 in `MANIFEST.tsv`).
- That bundle's `uploads/fjhfg.xlsx` is the export the 20 Nov proposal was built from: the 20 Nov scripts on it reproduce all 7 of the 20 Nov outputs byte for byte (run). It is not stored here because it holds operator account values.
- The full text begins with the export's 32,765-character cell exactly (run).
- The proposal's own parser reads it as 7 complete entries with no problems, and joining them back gives the text exactly (run).
- It holds no account values: none of the export's USERNAME, Owner or …User values, and no e-mail-shaped text (run).
- How the other session joined the Sheet1 pieces is *read* from its chat, not rerun here. The prefix match and the clean parse are what this proposal relies on.

## What changes in the outputs (run; full diff in `checks/outputs_vs_2026-11-20.diff`)

Only row 2's last entry changes, from cut-off to complete:

- `details_entries.csv`: row 2 entry 7 (`FlattenedResponseEntries`) goes from `truncated_source` (6 old objects, no new side) to `json_seq_changed` (7 objects each side). No entry is classed `truncated_source` any more. 196 entries, as before.
- `details_json_elements.csv`: 26 rows to 27. That entry's six "old only, new side not supplied" rows become 5 unchanged and 2 modified, matched on ComponentType and DeviceId.
- `details_json_field_changes.csv`: 13 rows to 15. Both new rows are `IsAccepted` false to true, on sign devices 1066 and 1076. That matches the same change in row 2's `ResponseEntries - Sign` entry.
- `details_schema.json`, `schema_field_inventory.csv`, `event_timeline.csv`: updated from the complete entry. The schema still validates all observed data (392 change sides, 0 errors, was 391), and its 7 broken copies are still rejected (run).
- `record_types_by_event.json`: unchanged. Event U26112000272 stays `unclassified`.

## Files

| Path | What it is |
|---|---|
| `scripts/` | The 20 Nov scripts plus `source_rows.py`, with the changes above |
| `inputs/road_names.json` | Unchanged copy from the 20 Nov folder |
| `inputs/details_full/row2.txt` | Row 2's full DETAILS text (optional input) |
| `outputs/` | The 7 logging copies with row 2 read in full (accounts omitted, as before) |
| `checks/outputs_vs_2026-11-20.diff` | Unified diff of `outputs/` against the 20 Nov outputs |
| `checks/scripts_vs_2026-11-20.diff` | Unified diff of `scripts/` against the 20 Nov scripts |
| `MANIFEST.tsv` | sha256 and size of every file here |

Check with the export: `sh scripts/verify.sh <ERM export .xlsx>` from this folder (passed, run). To get the 20 Nov outputs instead, run `run_all.sh` without the fourth argument.

## Left open

- Whether to adopt this in place of the 20 Nov proposal is Austin's decision. Both folders stay until then.
- The 20 Nov proposal's other open questions (what some ERM fields mean, record types beyond `dismissed_report`) are unchanged.
- Whether ERM itself can give an export without Excel's cell limit is unknown (inferred).
