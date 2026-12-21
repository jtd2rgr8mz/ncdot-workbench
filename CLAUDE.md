# Notes for Claude

@CONTRIBUTING.md

- New to this repository? Read `handoff/README.md` first: what every tool is, which copy is current, how the tools connect, the user's standing rules (`handoff/RULES.md`) and every open item (`handoff/OPEN_ITEMS.md`). This repository holds a snapshot of the claude.ai project's work as of 10 Dec 2026, brought up to date by later handoffs (the latest on 21 Dec, with the project's state of 20 Dec, D44); the project stays the record, and this repository is changed only when the user directly connects a thread or session to it (`handoff/RECONCILIATION.md`, D35).
- Follow CONTRIBUTING.md for every git operation. At the start of a session, run `git config core.hooksPath .githooks` so the push check is on.
- Never force-push, and never amend, rebase or reset pushed commits. If a push is rejected because the remote has commits you lack, fetch and merge them.
- Never push to `main`. Changes reach it only through a pull request that the user merges or explicitly asks you to merge.
- Before opening a pull request: `npm run build` (both pages IDENTICAL unless the change is meant to alter them) and `npm test`.
- `npm run test:live` needs `gis11.services.ncdot.gov` to be reachable. It is not part of `npm test`, and its differences are information, not failures.
