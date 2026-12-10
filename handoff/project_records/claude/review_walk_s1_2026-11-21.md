---
name: review_walk_s1_2026-11-21
description: "Scenario 1 reviewer walk on workbench 1.9.1: every chain of 'no' answers followed to its end, the leading-course graph, the traversed roads with geometry, and the exact walk to 7 answers it was checked against."
path: claude/review_walk_s1_2026-11-21.md
updated: 2026-11-21
---

# Scenario 1 reviewer walk, every path to its end (workbench 1.9.1, 21 Nov 2026)

Workbench 1.9.1 (`5ba8e7eac9e8…`) was run headless in Chrome on its offline scenario 1 network (2 Nov data, bridge records of 12 Nov). Nothing was live. Everything below was run unless it is marked as a reading.

## What was walked

The workbench's review works as the method states it (`diversion-method.md`): questions go out for the leading course, and a "no" removes that movement (`m:junction|arriving piece|leaving piece`) or road piece (`e:piece:junction`) from every course. The search then runs again, and a new course leads with its own questions. The search sees the set of "no" answers, not the order they were given in. A state is therefore a set of answers.

From no answers, every deciding question of the leader was answered "no", and the walk repeated on each new state until it ended. Course-wide questions (trucks, signals, sign warnings) remove nothing, so they were not followed.

**The exact walk can't be completed.** It grows about 4.5 times per added answer. A first run was stopped after 6 minutes with about 70,000 states done, more than 300,000 queued, and 38 MB written before depth 9 was finished. It was therefore run exactly only to 7 answers: 6,362 states, all expanded.

**To reach every end, states were merged.** At Austin's choice the merge is "by leading course", tightened to the whole list of courses shown:
- a state whose list was already expanded is recorded, but not expanded again;
- it is taken to continue as that list's first expansion did.

The merge leans on the Project's rule that every "no" stays in force for all later searches. Two states showing the same courses usually differ only in answers about movements those courses no longer use. That is a reading, and the check below measures how often it fails.

**Merging by the leader alone was tried first and rejected.** Against the exact walk:
- **Next leader:** of the "no" answers given from a leader both walks reach, 666 of 1,945 led to a different next leader.
- **Missed leaders:** 148 of 245 exact leaders never led in it.

## What the merged walk gives

| | |
|---|---|
| States | 67,628, every path to its end; longest path 34 answers |
| Path ends | 18,536 states with no course left (the shallowest after 2 answers; median 21); 42,752 states merged into an expanded list; none where a leader ran out of questions |
| Leading courses | 1,611. All carry a sign upstream of the exit. 8.70 to 20.35 mi, up to 17 turns. 439 ask a U-turn question |
| Questions | 149 deciding questions, with locations |
| Roads traversed | 377 road pieces and 331 junctions, in both walks together; inside 35.772 to 35.850 N, 78.691 to 78.799 W |

Every path ends with no course in the loaded area. No path ends at a course the reviewer can't question further.

## How far the merged walk can be relied on

Checked against the exact walk, state by state, up to 7 answers:

| Answers | Exact states | Same course list in merged | Leaders first reached | Of them, leading in merged |
|---|---|---|---|---|
| 0–2 | 16 | 16 (100%) | 10 | 10 |
| 3 | 29 | 28 (96.6%) | 12 | 11 |
| 4 | 86 | 81 (94.2%) | 21 | 19 |
| 5 | 286 | 266 (93.0%) | 37 | 34 |
| 6 | 1,109 | 995 (89.7%) | 62 | 54 |
| 7 | 4,836 | 4,156 (85.9%) | 102 | 81 |

- **Roads:** 2 of the exact walk's 340 road pieces are missing from the merged walk, and the merged walk adds 37 from deeper states.
- **Exact through 2 answers.** Past that the merge drops a growing share of states, about 14% at 7 answers.
- **Past 7 answers the loss isn't measured.** It is likely larger, since it grows with depth (inferred).
- **The leader graph is a lower bound.** A course or transition missing from it may still exist.
- **The road graph is close to complete for what both walks reached.** The roads used past the merge's losses are not known.

## Files

These are in `review_walk_s1_2026-11-21.zip`, sent in chat on 21 Nov. They are not in the Project, whose store is full (1,933,850 of 2,000,000 bytes).
- `traversed_roads.geojson`: every road piece used by any listed course in either walk, as a WGS84 line. Each carries:
  - road, route, RouteID, class, mileposts, feet, one-way, and whether it is the affected carriageway;
  - how many courses use it in each walk.

  Junctions are points. Each deciding question is a point at its junction, with its text, the camera the page names, the movement it asks about, and how many merged states answered it "no".
- `leader_graph.json`: 1,612 nodes (1,611 leading courses and "no course") and 39,707 edges (leader, question, next leader, times seen), with question texts.
- `summary.json`: the counts above.
- `walks/mergedlist.on_all.json`: the merged walk in full. It has:
  - every state (answers, courses shown, leader, whether expanded);
  - every answer given;
  - every course (road pieces in order, miles, turns, turns without a camera, U-turn questions, sign, roads);
  - every question;
  - the roads.
- `walks/exact7.on_all.json`: the exact walk to 7 answers, in the same form.
- `walks/merged.on_all.json`: the rejected merge by leader alone, kept as the record of that comparison.
- `scripts/`:
  - `review_walk.js`: the walks. The `merged` or `exact` mode is set by argument, and `MERGEKEY=list` gives the merge used here.
  - `compare_walks.py` and `coverage_by_depth.py`: the checks.
  - `build_traversed_graph.py`: the GeoJSON, leader graph and summary.
  - `SHA256SUMS`.

To rebuild from the Project's working copy, in a folder holding it as `on_all.html`:
```
MERGEKEY=list node review_walk.js merged 0 walk/mergedlist on_all.html
node review_walk.js exact 7 walk/exact7 on_all.html
python3 coverage_by_depth.py walk/exact7.on_all.json walk/mergedlist.on_all.json
python3 build_traversed_graph.py walk/mergedlist.on_all.json walk/exact7.on_all.json out
```
The merged walk takes about 5 minutes and the exact one about 35 seconds. The walk is deterministic on the same page.

## Not done

- **Other versions.** Not run on the four rule-variant pages (the earlier three-deep chain was). Not run on scenarios 2 to 10, which need a live load or network file.
- **No KMZ.** The GeoJSON opens in a GIS tool; a KMZ in the workbench's style would take a converter run.
- **Reversal points not inspected.** The reversal point of each U-turn course wasn't checked junction by junction.
