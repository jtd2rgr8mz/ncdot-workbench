# Question export, scenarios 2 to 10: checkpoint of 29 Nov 2026 (partial), with the networks and the one-way check

The user's `export_questions.js` was run once, unchanged, on the workbench page (`workbench/dist/ncdot_detour_workbench.html`, the page built from `main` at `d889657`, byte-identical to `tests/reference/`). The page was opened from disk in Chromium, with live NCDOT data.

For each scenario, the script loads the live network. It then answers No to each deciding question in turn, breadth-first, and records every deciding question that appears. Each record carries the roads or ramp it names and the bridge records within 300 ft. **It answers nothing**: every `answer` is `null`.

## Files

| File | What it is | sha256 |
|---|---|---|
| `questions_all_scenarios.json` | The download, byte for byte: `report` (one line per scenario) and `questions` (825) | `12d89852…557ed699` |
| `export_questions.js` | The user's script, unchanged | `7f7e9103…b6021cce` |
| `run_export.cjs` | The runner used here (Playwright). It opens the page from disk, lets only `gis11.services.ncdot.gov` through, runs the script, and saves the download | `ffafa1be…d5d4c8fb` |
| `run.log` | The runner's output: the script's return value, then 17.7 min, 115 NCDOT requests, only map tiles blocked, 0 page errors | `d43916f9…cdf95a8d` |
| `networks_all_scenarios.json` | The user's `export_networks.js` download, byte for byte. It holds each scenario's live network: nodes `[key, x, y]` and edges `{i, u, v, L, c, rn, sn, one, rf}`, where `one = 1` means drawn one-way from `u` to `v` | `6a5029f8…4d842fc3` |
| `export_networks.js` | The user's script, unchanged, run with the same runner | `1e4cd3a4…b06d7c50` |
| `run_networks.log` | Its run: 0.2 min, 92 NCDOT requests, only map tiles blocked, 0 page errors | `aa36eade…577d246c` |
| `oneway_check.mjs` | The one-way direction check (below). Node, standard library only; run with `node oneway_check.mjs` | `6bbded20…38f15447` |
| `oneway_check.json` | Its result for every question: each piece's drawing and the question's result | `5b655b01…2aa66cac` |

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

In the single-file app as it was on 29 Nov (before D38, 11 Dec, when the app stopped holding the workbench page), the workbench ran in a frame. Open its tab, then in DevTools choose the workbench frame in the Console's context menu (it normally says "top") before pasting. Otherwise `window.__t` doesn't exist, which is what happened in the first attempt.

**How to run it in a cloud session.** This needs a network that allows `gis11.services.ncdot.gov`. The runner passes the whole script file to the page, so make a copy with the last line changed as above. Then:

```sh
NODE_USE_ENV_PROXY=1 node run_export.cjs <workbench page> <script copy> <output folder>
```

## The networks, and the one-way direction check (29 Nov)

`export_networks.js` loaded the same nine scenarios live, about 50 minutes after the question export:

| Scenario | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|
| Nodes | 676 | 1,027 | 1,287 | 4,709 | 878 | 459 | 1,076 | 1,148 | 1,256 |
| Edges | 807 | 1,168 | 1,525 | 5,708 | 1,009 | 534 | 1,270 | 1,417 | 1,525 |
| One-way edges | 365 | 307 | 1,006 | 413 | 474 | 173 | 409 | 959 | 706 |

All 825 questions' edges and junctions exist in these networks, with the same road names (run). So NCDOT's data had not changed between the two loads in any way that touches the questions.

**The check** is the third of D17's checks: each one-way piece the movement uses must be drawn in the direction of the movement.
- A turn leaves on one edge into the junction and joins another out of it.
- A ramp question travels its edge from the junction it names.

**Result** (`oneway_check.json`):
- **365 questions** use one or more one-way pieces, and **every one is drawn with the movement**.
- **460** use only pieces not drawn one-way, so the check has nothing to say about them.
- **No question** has a piece drawn against the movement, none is unclear, and none is missing from the networks.

| Scenario | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | All |
|---|---|---|---|---|---|---|---|---|---|---|
| With | 42 | 30 | 54 | 22 | 52 | 24 | 40 | 35 | 66 | 365 |
| Two-way only | 70 | 100 | 19 | 107 | 24 | 66 | 30 | 5 | 39 | 460 |
| Against | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

**What this does and doesn't mean:**
- **This check fails nothing.** The workbench's course search already follows NCDOT's one-way drawing, so no question asks about a movement against it.
- **It settles no question on its own.** The other D17 checks still decide each one: the roads meet at the junction, no bridge carries one road over the other, and an "A To B" ramp names the other road.
- **The answers stay null.**

**Negative control (run):** with every one-way edge reversed in a copy of the networks (4,812 edges), the same 365 questions all came out "against", and the result file differed. So the check does see the direction.
