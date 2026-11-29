# Agenda item 1: answer the Courses tab's questions from the roadway runs

**Status: next.** It was put first on the agenda on 28 Nov 2026 (`DECISIONS.md`, D14). Nothing in the workbench has been changed for it yet.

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

- **The ramp's own name can answer its question.** `roadway_020` is named "Chapel Hill Rd To I 40 Ramp EB". NCDOT's street name says it carries traffic from Chapel Hill Rd to I-40 EB, which supports a "yes" to the question about entering it from Chapel Hill Rd. The workbench already relies on names in this form, for ramp RMP-1108 in 1.9.2. A ramp without a street name, like `roadway_028`, gives no such evidence; that's a gap to show the reviewer, not fill in.
- **"Ends here" against "passes through"** separates a ramp's end or a T-junction from a crossing. It tells the reviewer which kind of junction they are judging before they look at the map.
- Scenario 1 has no ramp-direction (`e:`) questions; the ten stored networks will show how often those occur (step 4).

## The plan

1. **Carry roadway runs into the source, as workbench 1.9.3.** Make the patch's 8 edits in the 4 source files above. The page changes on purpose, so the build reports DIFFERS, and the change follows the README's "Making a change": new reference page, `build.json` checksum, and test outputs updated. New checks:
   - scenario 1 gives the 198 runs of `scenario1_walked_runs.json`, row for row;
   - the ten stored networks each give their runs with no page errors;
   - capture names carry the run and segment.
2. **Show each question's evidence on the Courses tab.** Next to each deciding question, list its two runs (and any other runs at the junction), each with whether it ends or passes through. One button shows them on the map in the run view, so a capture from there is named by the runs and becomes the kept evidence for the answer.
3. **Offer what the data supports, and never answer for the reviewer.** Where a ramp's name is in the "A To B" form, show what it says beside the question, marked as read from NCDOT's street name. The reviewer still answers yes or no: an answer removes or keeps a course, so it stays the reviewer's.
4. **Measure the coverage on all ten stored networks.** For each network, count:
   - the deciding questions;
   - how many sit between two runs;
   - how many have a name that speaks to them;
   - how many ramps have no street name.

   The result says how far runs go as a beginning, and what has to come from somewhere else.

## What runs don't answer

- **Signals, trucks and signs.** Runs give a road's class and length, not signal ownership, truck restrictions, clearances or temporary signs.
- **Whether a movement is legal or physically possible at the junction.** Runs show which roads meet there and how; the reviewer still judges the movement, with the map and the captured evidence.

## Decisions to make along the way

- **Suggestions never set an answer.** That is the recommendation in step 3; confirm or change it before step 3.
- **Basemap.** The maps page uses OpenStreetMap tiles; the workbench uses Esri street and imagery tiles. The plan keeps the workbench's basemaps.
- **`roadway_runs.csv` and `route_runs.jq`**, which the inputs name, are not in this repo. They are not needed for step 1, since the patched page already reproduces all 198 runs, but they would let a test check the run ids against their source.

## Way back

Each step is its own pull request, undone with `git revert -m 1 <merge commit>` (`CONTRIBUTING.md`). The inputs and checks in this folder stay as the record.
