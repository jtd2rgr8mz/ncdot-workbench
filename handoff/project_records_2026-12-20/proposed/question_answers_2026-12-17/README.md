# Workbench 1.9.8: the reviewer's questions are looked up before they are asked (17 Dec 2026, ledger L103)

**Status: ADOPTED 17 Dec 2026 (L103); superseded as the working copy by 1.9.9 on 18 Dec (L104, `proposed/truck_restrictions_2026-12-18/`), which answers the truck questions this build left open.** Working copy `unified/ncdot_detour_workbench.html` = 1.9.8, sha256
`3435840c9b449840…`, 12,834,766 bytes. 1.9.7 (`d3cd320c…`) is kept in `tool_versions/workbench/` as the undo.

Austin, 17 Dec 2026, 9:54 AM ET (thread "Review interstate route segmentation file"): "The detour workbench still asks
questions when it should use the something like questions script for querying the API/database for these answers, if not
already answered elsewhere that is".

Each claim says whether it was **run**, **read** or **inferred**.

## What the workbench asked before (read, source `09_course_search.js`)

Five kinds of question per course: a turn ("Can traffic on X turn left onto Y here?", deciding), a ramp's direction
(deciding), a message sign when none is found upstream of the exit, trucks, and signal retiming. In 1.9.7 none was looked
up: on the ten scenarios of the stored network that is 179 questions, all left to the reviewer (inferred: the 145 below
plus one signal question for each of the 34 courses).

## What 1.9.8 does (run, `workbench/src/app/12b_answer_questions.js`)

For every question of every course, in this order; the reviewer's own Yes or No still wins over all of it.

1. **Answers already given.** The 36 deciding questions of the 1.9.7 leading courses that Claude settled on aerial imagery
   on 15 Dec (L89, `proposed/claude_review_2026-12-15/`) are kept in the page (`workbench/data/reviewed_questions.json`, made
   by `scripts/make_reviewed_questions.py` from `lead_questions_1.9.7.json`), keyed by RouteID and measures so any network
   source finds them.
2. **The incident plan.** A message sign the plan lists upstream of the course's exit (20 mi on the route, 10 mi on feeding
   roads, facing clear) answers the sign question.
3. **NCDOT's data, read live** from gis11 for the RouteIDs of all courses (RoadNC_RoadData 16, 22, 23, 27; NCDOT_Structures):
   - ramp direction: one-way in the roads layer and driven from its first vertex, RoadData 16 agreeing (rule 11);
     answered offline too, from the stored roads layer;
   - turn: NO for a left turn or U-turn across a positive barrier median (RPB, SRPB, FPB) running 50 ft or more past the
     junction on both sides; open for a "No Peak" turn lane; otherwise YES, saying turn-prohibition signs are not in
     NCDOT's data, and naming any turn lane;
   - trucks: NO for a bridge on the course's own road pieces posted under 40 tons for a tractor-trailer, or posted 0; YES
     with no secondary road; otherwise open with what was checked (turn radii and clearances are not in NCDOT's data).
4. The signal-retiming question is no longer asked: signal plans and timing are out of the project's scope (Austin, 4 Dec,
   L35).

A NO from data on a deciding question bans the movement, as a reviewer's NO does, and the search runs again (at most 5
times in a row). The Courses panel says how many questions were answered, by what, and how many are left; each answered
question shows its evidence; the JSON export carries `answer`, `answeredBy`, `evidence` and `questionsLookedUp`; the KMZ
says who answered.

## Results on the ten scenarios (run, `scripts/question_census.js`, `outputs/`)

| | questions | from NCDOT data | from the 15 Dec review | by the incident plan | left | deciding left |
|---|---|---|---|---|---|---|
| offline (network blocked) | 145 | 5 | 36 | 11 | 93 | 57 |
| with NCDOT's answers recorded live 17 Dec 15:05 UTC | 145 | 67 | 36 | 11 | 31 | 0 |

- Left with NCDOT reachable: 29 truck questions on courses that use secondary roads, and 2 sign questions in scenario 10
  where the plan has no sign upstream of the exit.
- No NO came from data in the ten scenarios: no barrier runs through a turn and no posted bridge is on a course, so the
  courses are those of 1.9.7 (run).
- With the 15 Dec answers set aside, the data rule answers all 36 imagery-checked questions, and the same way (yes) (run).
- The NO path was run on a barrier row added to the recording through a left turn of scenario 1 (N Harrison Ave onto
  Chapel Hill Rd): the question became NO and no course made the movement after the search ran again.

Recording (run, built-in browser on a gis11 page, 17 Dec 15:05 UTC): the page's own queries for the 119 RouteIDs of the
ten scenarios' courses, rows kept within 0.06 mi of each question's spot, `tests/inputs/roaddata_questions_2026-12-17.json`
(sha256 `137ad9e4…`, 10,810 bytes, checked against the browser's own hash).

## What was not done, and why

- **No embedded copy of the question data.** Statewide, the rows the rules use are about 61 KB compressed (4,541 barrier
  rows off interstates, 19 "No Peak" rows, 737 truck-network rows, 1,692 posted bridges; run). Moving them from the
  browser into the page needs either a download from the browser pane (blocked by auto mode) or copying about 82 KB of
  text by hand (against the project's rule). Offline, the turn and truck questions therefore wait for NCDOT; the page
  says so. Embedding it is a possible next step if Austin allows a way to move the file.
- RoadData 13 (Truck Network) holds only code 5 (designated truck route) statewide (run): it marks designated routes and
  forbids nothing, so the truck rule does not use it.
- Facility layer 41 (grade-separated or not) was not used: the bridge rule of 1.9.7 already keeps grade separations apart.

## Checks (run)

- New test `tests/question_answers.test.js` (in `npm test`): ALL PASS.
- `npm test` against 1.9.7: every part passes except the two that compare with 1.9.7, which differ only as intended: the
  module comparison at `version`, `courses` (questions: answers, who answered, evidence; no signal question),
  `questionsLookedUp` and `blockedRequests` (the look-up asks gis11, blocked in the test); the look test's screenshots
  (the look-up line, answered tags, map labels coloured by answer). The stored-network and ten-network tests pass, so no
  course changed.
- Source zip: see the index row.

## Way back

- Workbench: restore `tool_versions/workbench/ncdot_detour_workbench_1.9.7.html` to `unified/`.
- Source and records: `patch -R -p1` with `proposed/_history/2026-12-17_question_lookup.diff` from `knowledge/`, then delete
  the new files it lists.
