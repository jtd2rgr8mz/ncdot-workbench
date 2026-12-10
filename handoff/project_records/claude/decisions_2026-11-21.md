---
name: decisions_2026-11-21
description: "Workbench 1.9.1 made the working copy, and 1.9's three search rules (junction once, no second exit, same-street U-turn) decided, with the evidence for each."
path: claude/decisions_2026-11-21.md
updated: 2026-11-21
---

# Workbench 1.9.1 and 1.9's three search rules (21 Nov 2026)

## Working copy

`unified/ncdot_detour_workbench.html` is workbench **1.9.1**: sha256 `5ba8e7eac9e8c894b62c4d4a31ea48acf8c64a4106db567cffe5cea18c3b1095`, 828,865 bytes. The write's version equals it.

1.9.1 is the 1.9 page of 18 Nov (`45412611904a…`) with 1.8.4 and 1.8.5 carried over. Austin reinstated 1.9 on 21 Nov and said "Yes 1.9.1 should become the working copy".

It supersedes 1.8.5 (`0c6729f29b7f…`), which is kept in `ncdot_workbench_1.9.1_bundle_2026-11-21.zip` under `superseded/`.

Build, checks and undo: `unified/README.md` and `proposed/workbench_1.9.1_2026-11-21/`.

## The three search rules 1.9 added

All three stay. Austin asked for them to be decided from everything in the Project, its memory and its chats. Each is decided below with what it rests on.

Two kinds of evidence are used:
- **The record.** Read here: `skill/ncdot-traffic-incident-mapper/references/diversion-method.md` (19 Nov build, `14b78d32d68c…`), the 3 Nov and 9 Nov chats, and the 18 Nov chat that built 1.9.
- **Runs.** Done here in headless Chrome, on 1.9.1 and on four variants with one rule or all three taken out (`scripts/rule_variants.py`). The scripts are in `proposed/workbench_1.9.1_2026-11-21/scripts/`. Their full outputs, `rule_variants_livecmp.json` and `rule_variants_review_no.json`, are in `ncdot_workbench_1.9.1_bundle_2026-11-21.zip` under `1.9.1/checks/`. The inputs are the ten live network files of 18 Nov (`scripts/livecmp.js` from the 1.9 bundle) and scenario 1 offline with a reviewer "no" on each movement of the leading course (`scripts/review_no_variants.js`).

### A course passes each junction once (counter `twice`)

**Decision: stays.** This is not a new rule. The method has said "No loops. A course that passes the same junction twice is out" since 2 Nov. It is among the rules that remove options with no reality, in the method Austin set on 3 Nov. Route Tracer V8 applied it ("courses through the same junction twice are removed", read in its page). The 9 Nov chat's summary says the detour engine gained a same-junction-twice filter that day (stated there, not rechecked). The workbench up to 1.8.5 didn't apply it. 1.9 closes that gap between the code and the decided method.

What it removes (runs):
- **#3:** a 16.50 mi course out and back on N Main St (N Main St 1.54 > S Main St 2.86 > N Main St 1.54).
- **#9:** 8.53 and 9.20 mi courses that loop through the I-540 Exit 2 ramps, westbound then eastbound.

Without it, those loops beat and hide real courses:
- #3's 11.03 mi (Liberty Rd / NC-62), 11.21 and 12.24 mi;
- #7's 11.05, 11.45 and 13.58 mi;
- #8's 11.89, 11.88 and 9.50 mi;
- #9's 7.67 mi (Aviation Pkwy > Globe Rd).

It changes no course in #1, #2, #4, #5, #6 or #10.

### No second exit (counter `leftAgain`)

**Decision: stays.** The method defines a course as one that "leaves the affected carriageway by one of its own off-ramps upstream of the closure, follows surface roads, and rejoins the same carriageway by one of its own on-ramps downstream of the closure". That is one exit and one rejoin. A path that rejoins and then leaves again is two courses joined end to end, not a course.

This is a different thing from the rule against returning to a road already left. That rule stays dropped. It concerned surface roads, and this rule allows returning to them.

What it removes (runs):
- **#3:** a 10.74 mi course that rejoins I-85 and leaves again for 0.01 mi on Hopewell Church Rd.
- **#8:** an 8.67 mi course that rejoins I-40 WB and leaves again at Exit 300 for 0.03 mi on Rock Quarry Rd.

Without it, these hide #3's 11.03 mi Liberty Rd course, and all three of #8's surface courses: 11.89 mi (Jones Sausage Rd > E Garner Rd > Creech Rd), 11.88 and 9.50 mi.

With the junction rule also taken out, #7 gains a 10.43 mi course of the same kind (rejoining I-95, then leaving for 0.03 mi on Raynham Rd).

### Turning back on the same street (over 150°) is a U-turn and counts as a turn

**Decision: stays.** It refines the reference turn rule of 11 Nov, which Austin accepted. Taken literally, that rule counts a turn only at "a change of street", so a reversal on the same street counted as following it.

The method's governing rule is that "a turn is judged by direction and street name". The reference form was written to stop route-number changes along one street from counting as turns (NC-54 to SR-3081, both Chapel Hill Rd). Reading the 11 Nov diagnosis, it never considered reversals. The page already names a reversal "make a U-turn" when it reports a turn's direction.

Counting the reversal does two things. It puts the manoeuvre in the turn counts, and it makes the reversal a reviewer question. Under the method, an uncertain movement becomes a reviewer question; "permitted turn" is one of its kinds.

What it changes (runs):
- **Ten networks:** nothing. No final course list changes, and no listed course asks a U-turn question.
- **Scenario 1, reviewer "no" to the leading course's re-entry ramp** (Chapel Hill Rd To I 40 Ramp EB):
  - Without the rule, the search reaches the same ramp by going past it and turning back on Chapel Hill Rd. That gives 10.42 mi, counted as 3 turns, with no question asked: a "no" is worked around by a manoeuvre no one is asked about.
  - With the rule, it offers 9.73 mi with 5 turns.
- **Overlap with the junction rule:** that rule does not catch this case. The 10.42 mi course appears with the junction rule on. So the two rules cover different manoeuvres. Reading, not checked by inspecting that course's junctions: the reversal is at one junction onto a different piece of the same street (a divided street), which the junction rule can't see.

### The reviewer chain (run later on 21 Nov)

The runs above answer "no" to one question of the leading course at a time and then clear it. In the page, a "no" makes a new course lead, with its own questions, so review goes on as a chain.

`scripts/review_chain_variants.js` walks that chain on scenario 1 offline. From no answers, it answers "no" to each of the leader's deciding questions in turn, keeps every earlier "no", searches again, and repeats on the new leader's questions, three answers deep. It does this on 1.9.1 and on the four variants. A run takes about 8 s, and the same pages give the same tree each time. The output is not stored in the Project (502 KB); the script recreates it.

Size of the tree:

| Page | Answer states | No course left | Leader asks a U-turn question |
|---|---|---|---|
| 1.9.1 | 77 | 7 | 17 |
| U-turn rule out | 74 | 7 | 0 |
| Junction-once out | 98 | 0 | 53 |
| Second-exit out | 77 | 7 | 17 |
| All three out | 86 | 0 | 10 |

Each page grows its own tree, because a different leader asks different questions. So a column compares whole trees, not the effect of one rule on the same answers. The answer-by-answer comparisons are below. A U-turn question can come up without the U-turn rule too: the page always asked about a turn over 150° onto a different street.

What the chain adds to the decisions above. Neither finding changes them.

**The junction-once rule.** In 1.9.1 the chain ends with no course in seven answer states. In each of them the reviewer has said "no" to both ways from the Exit 287 ramp onto N Harrison Ave: straight on, and the right turn. Without the junction-once rule, the search still reaches N Harrison Ave. It goes round through a junction it has already passed and offers courses of 8.81 to 9.33 mi, so two "no" answers are worked around by a loop. With all three rules out, the loop shows fewer turns and asks one U-turn question. With the junction-once rule on, the page says there is no course in the loaded area, which is what those two answers mean.

**The U-turn rule.** The rule removes no course. What it does is count the reversal as a turn and ask about it.
- 1.9.1's chain reaches six different leading courses that ask a U-turn question, all after two or three "no" answers. One is the 10.42 mi course of the single-step run (N Harrison Ave > Chapel Hill Rd, 1.98 mi on NC-54). With the U-turn rule it is still found, counted as 4 turns, and the reversal is asked about. With the rule out it is counted as 3 turns and nothing is asked.
- The single-step run above reads as though the rule takes that course away. It doesn't. After that one "no" the course is not listed, but only because, with its reversal counted (4 turns, 2 without a camera), the 8.97 mi course (4 turns, 2 without) beats it on every measure. Once a second "no" rules out the 8.97 mi course's roads, it is listed again, second to a 9.21 to 9.90 mi course, and after a third "no" it can lead. It is listed in 18 of the 77 answer states and leads in 7.

**The second-exit rule.** No difference anywhere in the chain. Its effect shows only on the ten live networks.

Not checked: the reversal point of each U-turn course, junction by junction. The roads are read from each course's legs; for example, NW Maynard Rd 1.42 > NE Maynard Rd 1.38 is read as going up NW Maynard Rd and turning back. The chain also stops at three answers deep.

## What the method text needs

These changes wait for the next skill build. The workbench and `diversion-method.md` now differ on two points:
- **The U-turn rule.** The method's reference form of the turn rule should say that turning back on the same street (over 150°) is a turn.
- **Second exits.** One line should say that a course which has rejoined does not leave again. The definition implies it, but the text doesn't say it.

"No loops" is already in the text.

## Open

Carried from 1.9's README; none is changed by this decision:
- `capF` 1.4 for scenario 4 only, with no reason in the code;
- the search's sign test (no distance limit) against the Plan tab's 20/10 rule;
- DMS whose names say OFFLINE;
- turn headings taken from one vertex pair;
- bridge records that match no junction;
- a paging guard for `qAll`;
- the 40 ft verify-tie and 60 ft county-join tolerances, which haven't been tested against real cases.

Carried from earlier:
- the page loading live (neither 1.9 nor 1.9.1 has been seen loading live);
- the 20/10 sign rule on live data for scenarios 2 to 10;
- the reviewer checks listed in `claude/index.md`, including the Wade Ave movements and the two flagged signs.
