# How changes are made here

This repository is the source of truth for the workbench and incident log source and, from the 10 Dec 2026 handoff (D33, D35), it holds a snapshot of the claude.ai project's other tools and records, which the project keeps as the record (`handoff/README.md`). These practices keep `main` trustworthy: every state of it can be returned to, and nothing is lost by accident.

## The practices

1. **`main` changes only through a pull request.** Work on a branch, open a pull request into `main`, and merge it only after the decision is made and the checks pass. Nothing is pushed to `main` directly.
2. **History is never rewritten.** No force-push, and no amend, rebase or reset of commits that are already pushed. To bring in other changes, merge them.
3. **Undo by reverting, not by deleting.** `git revert` adds a commit that undoes an earlier one, so both the change and its undoing stay in the history. To undo a merged pull request: `git revert -m 1 <merge commit>`, on a branch, through a pull request like any other change.
4. **Remove only what can be restored.** A branch is deleted only after its commits are in `main`. A file removed from the source is still in the history and can be brought back with `git checkout <commit> -- <path>`.
5. **Every pull request records its decision and its checks.** The pull request template asks for what changed and why, who decided it, what was checked (run, read or inferred), the way back, and what is left open.
6. **The tests are offline and byte-exact.** `npm test` must pass, and both pages must build IDENTICAL unless the change to them is intended and described (README, "Making a change"). The live check (`npm run test:live`) is separate and reports differences in NCDOT's data, not failures.

## Setting up a clone

Turn on the repository's push check once per clone:

```sh
git config core.hooksPath .githooks
```

`.githooks/pre-push` then refuses, before anything is sent: a push to `main`, a push that would rewrite a branch's history, and deleting a branch whose commit is not in `origin/main` (run `git fetch` first so it can check).

Line endings are fixed to LF for every file by `.gitattributes`, because the build refuses carriage returns. No editor or system setting can change that in a commit.

Three folders are the exception. The first: `icm_engine/data` is marked `-text`, so git keeps its files byte for byte and never changes their line endings. These are the ICM backend tables as extracted from the Access database: `icm_engine/data/SHA256SUMS` checks them byte for byte, and some fields hold carriage returns from that database (`tblDMRoutes.csv` has two). A tool or test that reads these tables must not assume LF-only lines. The second: `handoff/project_records_2026-12-17` (the project's records copied by the third handoff, D43) is marked `-text` too, because its `SHA256SUMS` checks every file byte for byte and two of its `results.csv` files have CRLF line endings as the project holds them. The third: `skill/ncdot-incident-detour-planner/scripts/data/icm` (the detour-planner skill's own copy of five of the ICM tables, added by the fourth handoff, D44) is marked `-text` for the same reason as `icm_engine/data`: `tblDMRoutes.csv` holds carriage returns from the Access database.

## Making a change, step by step

```sh
git checkout main
git pull --ff-only                 # bring main up to date; refuses if it would need anything but a fast-forward
git checkout -b <short-name>       # a new branch for this change
# ... edit, then:
npm run build
npm test
git add <files>
git commit
git push -u origin <short-name>
```

Then open a pull request into `main` on GitHub and fill in the template. The "test" check runs `npm test` on it, and its outputs are kept with the run for 90 days. Merge when the check passes and the decision is made. GitHub then offers "Delete branch": safe at that point, because the branch's commits are in `main`.

## On GitHub (repository settings)

The push check only covers clones where it is turned on. GitHub enforces the same rules for everyone through a ruleset on `main` (Settings → Rules → Rulesets → New branch ruleset, target the default branch):

- Restrict deletions
- Block force pushes
- Require a pull request before merging
- Require status checks to pass: `test` (it can be chosen once the check has run at least once)
