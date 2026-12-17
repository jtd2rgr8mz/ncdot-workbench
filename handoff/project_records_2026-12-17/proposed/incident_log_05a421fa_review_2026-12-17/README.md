---
name: incident_log_05a421fa_review_2026-12-17
description: Review of the incident log copy Austin sent on 17 Dec (sha 179ced6e). Two of its parts were taken into the one-record build; two were left out.
---

# The incident log copy Austin sent on 17 Dec 2026: what was taken, what was left out (ledger L99)

On 17 Dec 2026 at 8:00 AM ET, Austin sent `tmc_incident_log (1).html` with this message: "This one has some issue too, but it may address our current issue. check it out and dont adopt incorrect code". The copy is kept here as `tmc_incident_log_05a421fa.html`.

- Size and hash: 356,179 bytes, sha256 `179ced6e1781b566…`. It matches no build in the project.
- The folder name: "05a421fa" is only the template comment every build carries (the 20 Nov log, `05a421fa6c86`). It does not tell where this copy came from.
- How it was built (read): it is the named-road placement build `12b683b8…` (L96) plus one change. That change appears as 10 hunks in `vs_12b683b8.diff`. It does not contain L98's merge of duplicate entries.

## What its change does (read)

All lane, reopened and cleared entries now go through three new functions: `logLanes`, `logReopened` and `logCleared`. Each one checks what the chronology already records before writing:

- **Unchanged:** nothing is written when the entry would not change the situation at its time.
- **Merged:** the entry fills empty fields of the lanes entry before it.
- **Moved:** the time of the reopened or cleared entry already on record is changed instead of a second one being added.

## Tested (run, 17 Dec)

Its own tests and this project's tests were run on it in the container, with NCDOT stubbed:

- These pass: `lane_view`, `shoulder_to_lane`, `new_line_lanes`, `two_tabs`, `random_actions` (seeds 31 and 42) and `shift_flows`.
- Austin's screenshot workflow (the same diagram twice at 07:53, then shoulder only and all open at 07:56, then reopened and cleared): it records each thing once. So does L98.
- `tests/kept_lanes.test.js` fails 3 of 10 on it:
  1. The line still drops the lane counts to 0 after the incident clears. This copy does not address Austin's issue of 17 Dec.
  2. A lane count filled in hours later is moved back onto the start entry. Example: a closure typed at 13:05 into an entry whose count was empty since 06:00 is recorded at 06:00. The page's own two-minute window for completing an entry is bypassed.
  3. A reopened time typed in the line moves the time of an observed lanes entry instead of recording a reopening. Example: an "all open, checked on camera" diagram at 07:58 becomes 07:55, and no reopened entry is kept.

## Decision (Claude, under Austin's instruction "dont adopt incorrect code")

Taken into the build that keeps lane counts (L99), rewritten in the project's source:

- A lanes entry without a note that leaves the situation at its time unchanged records nothing. The form says "Nothing changed: the chronology already records this."
- "Cleared" on an entry that is already cleared does not ask for a reopened time. It only corrects the one cleared time.

Left out:

- Moving a later lane count back onto an earlier entry (failure 2).
- Moving an observed lanes entry's time to a typed reopened time (failure 3).

`tests/kept_lanes.test.js` checks both of these, so a later change that brings them back fails `npm test`.
