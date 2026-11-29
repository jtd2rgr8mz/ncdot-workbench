# Agenda item 1: answer the Courses tab's questions from the roadway runs

**Status: next.** It was put first on the agenda on 28 Nov 2026 (`DECISIONS.md`, D14). Later that day the questions were answered from road data in a preview, and the preview was built and checked outside the source (D17; `preview/` and `checks/2026-11-28-answers/`). Nothing in `workbench/` has been changed yet.

**Question export checkpoint, 29 Nov:** the user's `export_questions.js` listed 825 deciding questions from live networks for scenarios 2 to 10, with every answer left null. The list is partial: every scenario stopped at the script's time limit. To continue through all of them, see `checks/2026-11-29-questions/` (D31).

## Why this comes first

The workbench's Courses tab lists the detour courses around a closed carriageway. Each course comes with questions that NCDOT's data can't settle. Two kinds of question decide whether a course stands at all, because a "no" removes the course:

| Question | Kind | Decides the course? |
|---|---|---|
| "Can traffic on X turn left / right / continue straight onto Y here?" | `m:` turn movement (at grade, or allowed at a ramp terminal) | yes |
| "Does the ramp (…) carry traffic from X toward Y?" | `e:` ramp direction (taken from how NCDOT drew it) | yes |
| "No message sign was found upstream … another way to warn traffic?" | `c:sign` | no |
| "Is this course suitable for trucks?" | `c:truck` | no |
| "Should the local signal owner retime signals …?" | `c:signal` | no |

They are generated in `workbench/src/app/09_course_search.js` (`describe`). Today a reviewer answers them from what they know, and the workbench keeps the answers, but nothing in it shows the road evidence behind an answer. The aim is that every deciding answer rests on evidence the reviewer has seen, and that the evidence is kept with the answer.

## What the two inputs give

The inputs, kept unchanged in `inputs/` (with `SHA256SUMS`):

- **`patch_193.py`** turns workbench 1.9.2 into 1.9.3 by adding **roadway runs** to the Data tab. A run is a connected stretch of road segments with one route name and one street name. The Data tab gets a picker for runs; it can step through a run's segments and pick a run by pressing a road line, and the map capture names each image by the run and segment on screen. The patch edits the built page, not the source files.
- **`wake_i40_roadway_maps.html`** is a page that shows each of the 198 roadway runs of the Wake I-40 EB MM 289 network on its own, with a capture button.

What was checked on 28 Nov (results in `checks/2026-11-28/`):

- **The patch applies cleanly** to the page this repo builds (`3afd100c…`). Each of its 8 edits is anchored in exactly one source file: `00_header.js` (the version), `14_map.js` (drawing and pressing a line), `16_kmz.js` (runs and capture names) and `17_side_panel.js` (the Data tab). So it can be carried into the source edit by edit (run).
- **The patched page builds the same 198 runs as the maps page**, row for row: the same ids, route names, street names, segment counts, lengths and shapes. That is 184 chains, 13 branched runs and 1 loop. The page reported no errors (run, offline).
- **The maps page holds the same network as the repo's scenario 1 fixtures.** It has the same 863 segments with the same lengths as `tests/fixtures/scenario1_network.geojson`, and the same 198 runs in the same order as `tests/fixtures/scenario1_walked_runs.json` (run).

## What the runs already say about scenario 1

Every deciding question on scenario 1's two courses sits between exactly two runs: the road being left and the road being joined. Each run also shows whether the road **ends** at that junction or **passes through** it (run: `checks/2026-11-28/questions_and_runs.json`).

| Course | Question | Road left (run) | Road joined (run) | Runs at the junction |
|---|---|---|---|---|
| 1, 2 | The ramp continues straight onto N Harrison Ave | `roadway_028` RMP-1222 (no street name), ends here | `roadway_101` N Harrison Ave, passes through | 2 |
| 1 | N Harrison Ave turns left onto NE Maynard Rd | `roadway_101` N Harrison Ave, passes through | `roadway_007` NE Maynard Rd, ends here | 3 |
| 1 | NE Maynard Rd turns left onto Chapel Hill Rd | `roadway_007` NE Maynard Rd, passes through | `roadway_005` Chapel Hill Rd (NC-54), ends here | 4 |
| 2 | N Harrison Ave turns left onto Chapel Hill Rd | `roadway_101` N Harrison Ave, ends here | `roadway_174` Chapel Hill Rd (SR-3081), passes through | 2 |
| 1, 2 | Chapel Hill Rd continues straight onto the ramp | `roadway_005` Chapel Hill Rd (NC-54), passes through | `roadway_020` **Chapel Hill Rd To I 40 Ramp EB**, ends here | 2 |

How to read this:

- **The ramp's own name can answer its question.** `roadway_020` is named "Chapel Hill Rd To I 40 Ramp EB". NCDOT's street name says it carries traffic from Chapel Hill Rd to I-40 EB, which supports a "yes" to the question about entering it from Chapel Hill Rd. The workbench already relies on names in this form, for ramp RMP-1108 in 1.9.2. A ramp without a street name, like `roadway_028`, gives no name to check. Its question was still answered from the other checks: the ramp's only end is this junction, and it is drawn toward it.
- **"Ends here" against "passes through"** separates a ramp's end or a T-junction from a crossing. It tells the reviewer which kind of junction they are judging before they look at the map.
- Scenario 1 has no ramp-direction (`e:`) questions. The ten stored networks have 2, and both were answered from road data.

## What the preview showed (28 Nov)

The pictures of each junction answer the questions; they don't just illustrate them. The preview page (`preview/`) answers a deciding question Yes when every check passes, and leaves it open, with the failed check, when one doesn't. A turn question has four checks:

- the two roads meet at the junction;
- no bridge record within 300 ft carries one of them over the other;
- each one-way segment is drawn in the direction of the movement;
- a ramp named "A To B" names the road on the other side.

Results (`checks/2026-11-28-answers/`, run):

- **Scenario 1:** all 5 deciding questions answered Yes, each with its junction picture. Course 1 is confirmed, and both courses stay.
- **All ten stored networks:** 85 of 86 deciding questions answered, and the top course confirmed on 9 of 10.
- **The one left open** is in s06, where bridge record 590972, 59 ft away, carries a road named "I-485 Ra" over Statesville Rd. That is the doubt the check is for.
- **The first version of the bridge check** left open every question with any bridge within 300 ft, and answered 74 of 86. In 11 of the 12 it left open, the bridge carried the freeway over the crossroad, or the crossroad over the freeway, not one of the question's roads over the other. So the check now names the two roads.

## The plan

1. **Carry roadway runs into the source, as workbench 1.9.3.** Make the patch's 8 edits in the 4 source files above. The page changes on purpose, so the build reports DIFFERS, and the change follows the README's "Making a change": new reference page, `build.json` checksum, and test outputs updated. New checks:
   - scenario 1 gives the 198 runs of `scenario1_walked_runs.json`, row for row;
   - the ten stored networks each give their runs with no page errors;
   - capture names carry the run and segment.
2. **Answer the deciding questions from road data, as workbench 1.9.4.** Carry `preview/patch_answers.py` into the source. That brings:
   - the checks above, with each answer labelled "Answered from road data" or "Left open", and its checks listed;
   - "Show evidence" on the Courses tab, with captures named by the evidence;
   - a reviewer's own Yes or No replacing an answer from road data;
   - exports that record who answered and on what evidence.

   This was decided on 28 Nov (D17). It replaces the earlier step 3, which would have shown the evidence and left every answer to the reviewer.
3. **Keep the coverage as a test.** Add the ten-network run to `npm test`: 85 of 86 answered, with s06's question open for its bridge record. Then any change to the checks, or to the stored data, shows up as a difference.

## What runs don't answer

- **Signals, trucks and signs.** Runs give a road's class and length, not signal ownership, truck restrictions, clearances or temporary signs.
- **A posted turn ban.** Signs aren't in NCDOT's road data, so neither the pictures nor the checks can show one. A reviewer who knows of one answers No, and that replaces the answer from road data.

## Decisions to make along the way

- **The bridge check's settings:** 300 ft, and names compared exactly apart from case and spacing. These are the preview's choices; confirm or change them before step 2.
- **Small things in the preview:**
  - the map legend cuts off long road names;
  - stepping to one segment zooms very close (a 100 ft scale);
  - the run view's segment details sit below the fold of the side panel.
- **Basemap.** The maps page uses OpenStreetMap tiles; the workbench uses Esri street and imagery tiles. The plan keeps the workbench's basemaps.
- **`roadway_runs.csv` and `route_runs.jq`**, which the inputs name, are not in this repo. They are not needed for step 1, since the patched page already reproduces all 198 runs, but they would let a test check the run ids against their source.

## Way back

Each step is its own pull request, undone with `git revert -m 1 <merge commit>` (`CONTRIBUTING.md`). The inputs and checks in this folder stay as the record.
