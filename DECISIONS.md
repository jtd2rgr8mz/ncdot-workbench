# Decisions

Every decision about this repository: what was decided, who decided it, and how to return to the state before it.

## How this record works

- **One entry per decision, never edited or removed.** A later decision, or a correction, is a new entry that names the earlier one.
- **Each entry says how it is known.** *Run* means it was done and seen. *Read* means it was read in a file, a page or the user's words. *Inferred* means it was reasoned but not seen.
- **"Way back"** says how to get to the state before the decision, and whether that way back was run, read or inferred. **"Gap"** names anything that is not kept, or not checked.
- **A decision about `main` is made through a pull request**, as `CONTRIBUTING.md` describes. Its entry is added in the same pull request, or in a later one if the decision came afterwards.
- Dates are US Eastern. GitHub shows UTC, so entries made after 7 PM Eastern on 28 Nov appear there as 29 Nov.

## Entries

| # | Date | Decision | Decided by | Way back | Gap |
|---|---|---|---|---|---|
| D1 | 28 Nov 2026 | The repository was filled from the archive `ncdot-detour-workbench-and-incident-log.zip` (sha256 `d1f49de0…`, 1,479,379 bytes, 111 files) as commit `64656b3`. The commit holds the archive's files exactly (run, `diff -r`). Both pages build byte-identical to `tests/reference/` (`3afd100c…`, `06d8821a…`), and `npm test` passes 6 of 6 (run) | The user: "Fill the repo with my work. All of it" (read) | First commit; there is no earlier state | none |
| D2 | 28 Nov 2026 | The cloud environment `ncdot-workbench` was created for this repository: personal, package registries only, no variables, secrets or setup script | The user: "If the safest bet is as proposed then follow that path." (read) | Delete the environment in the claude.ai environment settings (inferred) | none |
| D3 | 28 Nov 2026 | `gis11.services.ncdot.gov` was allowed on that environment, and on no other, so a cloud session can load live NCDOT data. All requests are reads | The user: "I allow it." (read) | Remove the host from the environment's network settings (inferred) | none |
| D4 | 28 Nov 2026 | Branch `main` was created from `64656b3`, unchanged | The user: "Yes, create main from the current commit…" (read) | — | none |
| D5 | 28 Nov 2026 | The live check, pull request #1 (`tests/live/live_check.js`, `npm run test:live`, kept out of `npm test`), was merged as `2144bd3`, pinned to its tested head `a156f28`. Before the merge, `npm test` passed 6 of 6 (run). Its first full run loaded 10 of 10 scenarios live; 8 matched the stored networks, and in `s04` and `s07` one temporary sign's record moved (run) | The user: "I need you and give you permission for fulfilling remaining github actions" (read) | `git revert -m 1 2144bd3`, through a pull request (inferred) | The run's evidence was kept only in the session until D9 |
| D6 | 28 Nov 2026 | The default branch was changed from `claude/amazing-galileo-b5bx3x` to `main` | The user, in GitHub's settings (read: GitHub reports HEAD → `main`) | Settings → General → Default branch (inferred) | none |
| D7 | 28 Nov 2026 | For git, this repository is the source of truth, kept separate from other records | The user: "Keep the repo as the source of truth for now as far as the git is concerned. Do not bleed contexts." (read) | — | none |
| D8 | 28 Nov 2026 | Proposed: the git practices held in git itself, pull request #2 (push check, `test` workflow, pull request template, `.gitattributes`, `CONTRIBUTING.md`, `CLAUDE.md`). Not in force until merged | The user asked: "Make sure these practices hold true for git and its operations." (read); proposal written by Claude | Close the pull request unmerged (inferred) | Its `test` check had not finished when this entry was written |
| D9 | 28 Nov 2026 | The first live-check run's evidence is kept in `tests/live/checks/2026-11-28/`: its report and ten fresh networks, unchanged, with checksums (run: 12 of 12 match). This record is started | The user: "If they are still applicable then 1) Keep the evidence and 2) Add a decision record" (read) | `git revert` of this pull request's merge commit (inferred) | none |
| D10 | 28 Nov 2026 | D8 is now in force: pull request #2 was merged as `a018e88`, pinned to its tested head `6b94009`. Its first `test` run on GitHub found that `tests/record_variant.js` reached NCDOT on GitHub's runners ("stored recordings: 0 of 8 identical"), because it relied on a closed network rather than blocking requests itself. #2 fixed this before merging: the recorder now blocks outside requests with the error a closed network gives. The second run passed with 8 of 8 (run; read in both job logs). #2 also moved the workflow's actions to v7, which run on Node 24 | The user: "Merge #2 then #3" (read) | `git revert -m 1 a018e88`, through a pull request (inferred) | The GitHub ruleset that enforces these practices for everyone is not set (see Open) |
| D11 | 28 Nov 2026 | `main` was merged into #3's branch as `52d0303`, so that #3's `test` check could run before #3 merged, as `CONTRIBUTING.md`'s first practice asks. The check passed, 6 of 6 parts (run) | Claude, carrying out "Merge #2 then #3" under that practice | It is a merge, so no history was rewritten. #3 still changed only its own 15 files (run) | none |
| D12 | 28 Nov 2026 | D9 is now in force: pull request #3 was merged as `10c9c96`, pinned to its tested head `52d0303`. The kept evidence and this record are on `main` | The user: "Merge #2 then #3" (read) | `git revert -m 1 10c9c96`, through a pull request (inferred) | none |

## Open

Not yet decided. Unlike the entries, this list is kept current: when an item is decided, it gets an entry above and leaves this list.

- Replacing the stored networks in `tests/fixtures/networks/` with fresh ones. D9's networks show one changed record, in `s04` and `s07`.
- A live check for the incident log's NCDOT lookups (`incident_log/src/log/12_ncdot_lookups.js`).
- The GitHub ruleset on `main`, which only the user can set (`CONTRIBUTING.md`, "On GitHub"). Since D10, the `test` check has run, so it can be chosen as a required check.
- Removing the merged branches `live-check` (`a156f28…`), `claude/amazing-galileo-b5bx3x` (`64656b3…`), `repo-practices` (`6b94009…`) and `records-2026-11-28` (`52d0303…`). All four commits are in `main`'s history (run, 28 Nov), so each branch can be restored with `git push origin <sha>:refs/heads/<name>` (inferred), and the push check allows deleting them.
- Turning the push check on automatically in cloud sessions, for example with a setup script on the `ncdot-workbench` environment. At present `CLAUDE.md` asks each session to turn it on.
- Whether a mismatch with the stored variant recordings should fail `npm test`. It is reported as a note, as the tests were designed. Since D10 the recordings are the same on any machine.
- README pointers to `DECISIONS.md` and to `tests/live/checks/`.
