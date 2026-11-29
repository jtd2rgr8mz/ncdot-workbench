# Preview: workbench 1.9.4 answering the Courses questions

`patch_answers.py` was written on 28 Nov 2026 to show the change before it goes into the source. It goes on top of 1.9.3 (`inputs/patch_193.py`) and edits the built page, as `patch_193.py` does. Every edit is anchored on exact text of 1.9.3 and fails loudly if the anchor is missing or not unique. Nothing in `workbench/` has been changed for it.

## What it adds

- **Answers from road data.** Each deciding question is answered Yes when every check passes. A turn question (`m:`) has four checks:
  - the two roads meet at the junction;
  - no bridge record within 300 ft carries one of the two roads over the other;
  - each one-way segment is drawn in the direction of the movement;
  - a ramp named "A To B" names the road on the other side of the turn.

  A ramp-direction question (`e:`) passes when the ramp is one-way and drawn in the direction of the course. The answer is labelled "Answered from road data", with every check listed.
- **Open questions show why.** A question that fails any check stays open, labelled "Left open", with the failed check marked ✗.
- **The reviewer has the last word.** A reviewer's own Yes or No replaces an answer from road data; a No removes the course as before.
- **Evidence on the map.** "Show evidence" draws the two roads' runs, their segments at the junction, and the junction itself. A capture taken then is named by the evidence, for example `S1 evidence junction 86 roadway_005 roadway_020`.
- **Exports record the source.** The JSON export gives each question `answeredBy` ("road data" or "reviewer") and its checks; the text summary marks "(answered from road data)".

## Rebuilding it

From the repository root:

```sh
npm run build
python3 agenda/01_courses_questions/inputs/patch_193.py workbench/dist/ncdot_detour_workbench.html out_193.html
python3 agenda/01_courses_questions/preview/patch_answers.py out_193.html out_194_preview.html
```

On 28 Nov this gave `ca36a22e…` (1.9.3) and `a714ce66…` (1.9.4 preview) from `main` at `17fc49f` (run). The results are in `../checks/2026-11-28-answers/`.
