# Checks of 28 Nov 2026: answering the questions from road data

All of these ran offline, with every outside request blocked, on the pages built as `../../preview/README.md` describes.

## Scenario 1: the five deciding questions, answered from the pictures

`evidence.js` drew each question's junction (`images/q1.png` to `images/q5.png`). It also recorded what NCDOT's data says there (`scenario1_questions.json`): every segment at the junction, whether it is one-way, which way it is drawn, and the bridge records nearby. Red is the road being left, blue the road being joined, and the yellow dot is the junction.

| # | Question (courses) | What the picture and the data show | Answer |
|---|---|---|---|
| 1 | The ramp continues straight onto N Harrison Ave (1, 2) | Exit ramp RMP-1222 leaves I-40 EB and ends only at N Harrison Ave. It is one-way, drawn toward the junction | Yes |
| 2 | N Harrison Ave turns left onto NE Maynard Rd (1) | Maynard is divided here; its eastbound side is drawn away from this junction | Yes |
| 3 | NE Maynard Rd turns left onto Chapel Hill Rd (1) | Maynard's one-way side is drawn into the junction; Chapel Hill Rd (NC-54) is two-way | Yes |
| 4 | Chapel Hill Rd continues straight onto the ramp (1, 2) | The ramp leaves Chapel Hill Rd and merges into I-40 EB. It is one-way in that direction, and its name is "Chapel Hill Rd To I 40 Ramp EB" | Yes |
| 5 | N Harrison Ave turns left onto Chapel Hill Rd (2) | N Harrison Ave ends at a T on Chapel Hill Rd (SR-3081, two-way) | Yes |

There is no bridge record within 300 ft of any of the five junctions. With these answers, course 1 is confirmed, and both courses stay (8.70 and 9.22 mi). A posted turn ban isn't in NCDOT's road data, so neither these pictures nor the checks can show one.

## The preview page

`test_answers.js` checked the preview on scenario 1 (run):
- **On load:** all five deciding questions are answered from road data, and course 1 shows "confirmed" (`images/app_answered_course1.png`).
- **Show evidence** draws the junction, and the capture name becomes `S1 evidence junction 86 roadway_005 roadway_020` (`images/app_evidence_q4.png`).
- **A reviewer's No on question 1** replaces the answer from road data. The courses are searched again (8.72 and 9.24 mi), and the new junction's question is itself answered from road data.
- **Clear answers** returns to the first state.
- **The JSON export** gives `answeredBy: "road data"` with the checks, and the text summary marks "(answered from road data)".
- **No page errors.**

## All ten stored networks

`coverage.js` ran on `tests/fixtures/networks/s01.json` to `s10.json` (`coverage_ten_networks.json`, run):
- **85 of 86 deciding questions** were answered from road data: 83 of the 84 turn questions and both ramp-direction questions.
- **The top course was confirmed on 9 of the 10 networks.**
- **The one question left open** is in s06: "Can traffic on the ramp (I-485 Ra) turn right onto Statesville Rd here?". Bridge record 590972, 59 ft away, carries a road named "I-485 Ra" over Statesville Rd. `images/app_open_s06.png` shows how the page marks it.

**Why the bridge check names the two roads.** The first version left open any question with a bridge record within 300 ft, which answered 74 of 86. `bridges_open.js` listed the bridge records behind the 12 it left open (`first_rule_open_cases.json`). In 11 of them, the bridge carried the freeway over the crossroad, or the crossroad over the freeway, at an interchange; it did not carry either road of the question over the other. The check now fails only when it does, with names compared exactly apart from case and spacing.

## Scripts

From this folder, with Playwright available as for the tests:
- `node evidence.js <page> <out dir>`
- `node test_answers.js <page>` (writes into `evidence/`)
- `node coverage.js <page> <networks folder>`
- `node bridges_open.js <page> <networks folder>`
- `node shot_open.js <page> <s06.json>`

`<page>` is the 1.9.3 page for `evidence.js`, and the 1.9.4 preview for the others.
