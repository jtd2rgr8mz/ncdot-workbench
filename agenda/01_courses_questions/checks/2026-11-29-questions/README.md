# Question export, scenarios 2 to 10: checkpoint of 29 Nov 2026 (partial)

The user's `export_questions.js` was run once, unchanged, on the workbench page (`workbench/dist/ncdot_detour_workbench.html`, the page built from `main` at `d889657`, byte-identical to `tests/reference/`). The page was opened from disk in Chromium, with live NCDOT data.

For each scenario, the script loads the live network. It then answers No to each deciding question in turn, breadth-first, and records every deciding question that appears. Each record carries the roads or ramp it names and the bridge records within 300 ft. **It answers nothing**: every `answer` is `null`.

## Files

| File | What it is | sha256 |
|---|---|---|
| `questions_all_scenarios.json` | The download, byte for byte: `report` (one line per scenario) and `questions` (825) | `12d89852…557ed699` |
| `export_questions.js` | The user's script, unchanged | `7f7e9103…b6021cce` |
| `run_export.cjs` | The runner used here (Playwright). It opens the page from disk, lets only `gis11.services.ncdot.gov` through, runs the script, and saves the download | `ffafa1be…d5d4c8fb` |
| `run.log` | The runner's output: the script's return value, then 17.7 min, 115 NCDOT requests, only map tiles blocked, 0 page errors | `d43916f9…cdf95a8d` |

## Result: not complete

Every scenario stopped at the script's limits (`MAX_MS = 120000`, 2 minutes each; scenario 7 also at `MAX_STATES = 30000`). Every one was still finding new questions at the deepest level it reached, so the list is partial.

| Scenario | States tried | Questions | Deepest level reached (No answers before) | New questions at that level |
|---|---|---|---|---|
| 2 | 26,597 | 112 | 7 | 13 |
| 3 | 11,575 | 130 | 6 | 12 |
| 4 | 12,558 | 73 | 5 | 2 |
| 5 | 1,106 | 129 | 4 | 19 |
| 6 | 20,661 | 76 | 8 | 9 |
| 7 | 30,000 (the cap) | 90 | 7 | 1 |
| 8 | 7,884 | 70 | 5 | 2 |
| 9 | 8,307 | 40 | 5 | 2 |
| 10 | 6,116 | 105 | 5 | 9 |
| **All** | | **825** | | |

71 of the 825 questions have a bridge record within 300 ft. The "level" is the script's `appears_after_prior_Nos`.

## To continue through all of them

**When a scenario is complete.** No fixed limit can be known in advance, because the number of No-combinations grows very fast with each level. So the goal is a stop rule. A scenario is complete when either:
- a whole level of the search finishes and adds no new question; or
- the search runs out of combinations (the script's `timeboxed` is then `false`).

**Next setting.** These are the script's own arguments; its logic is unchanged:
- `MAX_MS = 900000` (15 min per scenario) and `MAX_STATES = 300000`, which is 7.5× the time and 10× the states of this run.
- That is about 2¼ hours for all nine.
- Scenario 5 is the slowest, at about 0.1 s per state. Scenarios 2 and 6 are the fastest, at about 5 ms per state.

**Where a scenario still doesn't finish:**
- **Raise its limits again,** or run it alone, for example `SCENARIOS = [5]`.
- **Watch memory:** the queue of combinations still to try can reach millions at deep levels. If the tab's memory grows, run fewer scenarios at a time.
- **The script can't apply the stop rule itself.** As written, it starts from nothing each run and stops only on time or states. Check each new run's report against the rule above. A version that resumes from this checkpoint and stops on the rule would need an edit to the script, which is the user's decision.

**How to run it in Chrome.** Open `workbench/dist/ncdot_detour_workbench.html`, paste the script into the Console, and call it with the new limits, for example:

```js
// paste the script with its last line changed from })(); to:
})([2,3,4,5,6,7,8,9,10], null, 900000, 300000);
```

In the single-file app (`app/dist/ncdot_operator_app.html`), the workbench runs in a frame. Open its tab, then in DevTools choose the workbench frame in the Console's context menu (it normally says "top") before pasting. Otherwise `window.__t` doesn't exist, which is what happened in the first attempt.

**How to run it in a cloud session.** This needs a network that allows `gis11.services.ncdot.gov`. The runner passes the whole script file to the page, so make a copy with the last line changed as above. Then:

```sh
NODE_USE_ENV_PROXY=1 node run_export.cjs <workbench page> <script copy> <output folder>
```
