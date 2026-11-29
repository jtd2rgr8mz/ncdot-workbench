# Notes for Claude

@CONTRIBUTING.md

- Follow CONTRIBUTING.md for every git operation. At the start of a session, run `git config core.hooksPath .githooks` so the push check is on.
- Never force-push, and never amend, rebase or reset pushed commits. If a push is rejected because the remote has commits you lack, fetch and merge them.
- Never push to `main`. Changes reach it only through a pull request that the user merges or explicitly asks you to merge.
- Before opening a pull request: `npm run build` (both pages IDENTICAL unless the change is meant to alter them) and `npm test`.
- `npm run test:live` needs `gis11.services.ncdot.gov` to be reachable. It is not part of `npm test`, and its differences are information, not failures.
