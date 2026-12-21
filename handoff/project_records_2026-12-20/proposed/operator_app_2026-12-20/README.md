# Workbench as an operator app (20 Dec 2026, ledger L122)

## What Austin asked

On 20 Dec 2026 at 9:08 AM ET, Austin said the workbench still felt like a working, static prototype. In his view it acted as a proof of concept, when it should be a dynamic, purpose-built app with the proven parts available as tools for an operator's needs.

Claude agreed and proposed four steps:
1. **Start anywhere.** Enter a route and mile marker, a location in words, or a click on the map; the app cuts the area out of the stored network.
2. **One incident, one flow,** ending in turn-by-turn directions, message signs and log text.
3. **Tools on demand.** The router, tracer, truck check, clearances and sign search open only when the operator needs them.
4. **The ten scenarios become tests,** not the menu.

Austin answered at 9:12 AM ET: "Well the two apps needs to stay separate. The incident log app is what's needed for the Passover noted in the operator's SOP. BUT YES! Right path". So the workbench and the incident log stay separate products. The incident log is the shift-handover tool in the operator SOP, and the workbench does not take over its job.

## Step 1, installed: workbench 1.9.15 starts from any interstate place

Build: `69d66e2be1ed537f…`, 15,226,564 bytes, made from `proposed/modular_restructure_2026-11-28/`.

**What changed in the page**
- A **New incident** button now sits at the left of the bar. It takes:
  - a route, from the 23 interstate routes NCDOT has mile-marker signs on (BUS included);
  - a direction, with one label per carriageway, the way most of the route is signed;
  - a mile marker;
  - optionally, what happened and which lanes are closed.
- **Find** places the mile marker. **On the map**, then a click on the interstate, places the point where the operator clicks. **Load incident** then loads, searches and plans the incident exactly like a scenario: the stored network first, and **Load live** asks NCDOT for the same box.
- An entered incident joins the list after the ten scenarios (numbered 11 and up). It is kept in the browser between visits, and a network file saved for it carries the incident with it.
- The ten scenarios stay in the list as worked examples and tests.

**How a mile marker is placed (run)**
- Source: NCDOT's mile-marker signs, `NCDOT_Mile_Markers_Published_View`, pulled 14 Dec 2026 (ledger L74). Of these signs, 3,923 are used: the off-pattern rules of 14 Dec (L75) leave out stacked, far and near-single signs and the I-87 Eastbound/Westbound stretch. The file is `workbench/data/mm_signs.json`, 102 KB, made by `scripts/make_mm_signs.py`.
- The page runs the rule of `interstate_route_segments_2026-12-14/tools/signed_milepost.py` backwards:
  - between two agreeing signs at most 2.5 mi apart, the measure is interpolated;
  - only where no two signs bracket the mile marker, the nearest sign within 1 mi is carried at one sign mile per measure mile.
- Every answer is checked by running the rule forwards. Where two signs carry the same number, the place is given at the start of that stretch, in the county's measure, as 1.9.6 placed scenario #1.
- Where no sign within a mile gives the mile marker, the form says so and points to the map. Examples: I-74 in Montgomery and Richmond, and I-26 WB MM 20 (run).

**How a map click is placed (run).** The click goes to the nearest interstate carriageway piece in the stored network within 300 ft. The page gives that piece's RouteID and measure, and the signed mile marker where the signs give one.

## Checks (run)

- **The seven scenarios placed by signs (#1, 2, 3, 5, 6, 7, 8).** The lookup puts each at its own RouteID and LRS, to the thousandth of a mile. Typed into the form, all seven give the same search area, carriageway window, courses, quick routes and sign-area signs as the scenario loaded from the list (`probes/inc_probe3.js`).
- **Map clicks.** A click at each of the ten scenarios' points gives the same RouteID and LRS (`probes/inc_probe4.js`).
- **New places.** Places that are not scenarios load and search with no page error (`probes/inc_probe5.js`): I-85 NB MM 60 (Cabarrus), I-40 WB MM 100 (Burke), I-95 SB MM 50 (Cumberland), I-77 NB MM 40 (Iredell) and I-485 CCW MM 30.
- **New test.** `tests/incident_entry.test.js` passes 24 of 24 on the installed page (`checks/incident_entry_test_installed_page.txt`).
- **Full test suite.** `npm test` passes every part except two, both differing only as intended (`checks/npm_test_1.9.15_candidate.txt`):
  - the module test, which differs in the version string;
  - the look test, whose screenshots differ only in the bar, where the New incident button now stands (box 14,40 to 423,69 in every screenshot).
- **Results unchanged.** The stored-network test (routes as 1.9.7 and 1.9.14) and the ten networks of 18 Nov pass, so the ten scenarios' results did not change.

## The redesign, installed: workbench 1.9.16 (ledger L123)

On 20 Dec 2026 at 10:22 AM ET Austin rejected 1.9.15 as only a step: "No no no. The answers shouldn't show to the user unless not answered by server, the tabs still show up which means you didn't treat my request correctly or respect it, among other issues". The thread stopped after the plan; the coordinator relayed his "Thread got stuck" at 21:38 UTC and the work was picked back up. For the "other issues", Claude checked the app against his earlier asks (the four steps above) and fixed what fell short: the flow (steps 2 and 3), the scenarios moved out of the menu (step 4), and location in words (the rest of step 1).

Build: `69eed98a183ec52f…`, 15,248,894 bytes.

**What the operator sees (run, screenshots in `checks/1.9.16/`)**
- **No tabs.** The side panel is one incident flow. Every load (the stored network, Load live, or a network file) goes straight to the detour; nothing waits for a "Find courses" button.
- **The detour** (the lead course unless the operator picks another) as **turn-by-turn directions**: leave the interstate by the exit ramp, each road with its distance, the movement onto it from the page's own turn rule ("Turn left onto NE Maynard Rd (NC-54)"), the camera at each turn, and "Rejoin I-40 eastbound past the closure". Ramp pieces with no turn between them are one step.
- **Only the questions nothing answered.** A question answered from NCDOT data, from Claude's 15 Dec review or by the incident plan is not shown in the flow. The ones left come under "Left for you (n)", with why they are still open. The answers found before asking are listed under Tools, Network details, where the operator can still override one with Yes or No.
- **Other detours** are folded; picking one makes it the detour shown.
- **Message signs** (20 mi on the route, 10 mi on feeding roads) and **cameras** (verify, queue, downstream) follow.
- **For the log:** "Copy for the log" copies the detour's steps, any open question, the other detours in a line each, the signs and the cameras. Share (JSON, which now carries each course's `directions`) and KMZ are beside it.
- **Tools on demand:** a Tools menu in the bar opens Shortest routes (for comparison, without the detour rules), Route between points (the router and tracer) and Network details (the answers found before asking, the network loaded, the search counts, the request log). Each has "Back to the incident".
- **The list:** the operator's incidents come first ("Your incidents", newest first); the ten scenarios are "Worked examples (the ten scenarios, kept as tests)". The page opens on the newest own incident, else scenario 1.
- **Location in words** in New incident (`07d_incident_entry.js`, the workbench's own reader; the incident log keeps its own, rule 8): the route and direction from the words, then a mile marker (by the signs, as the form), an exit (where the ramps NCDOT names "Exit N" meet that carriageway; if no ramp is named for it, the exit number is taken as the mile marker, labelled APPROXIMATE), or a road (where a road of that name or route number comes within 300 ft of the carriageway; several places are all offered with their county). A missing direction, an unknown road or a non-interstate is said, not guessed. The incident's title keeps the words ("I-440 EB at Wade Ave (Wake)").

**Checks (run)**
- `tests/operator_flow.test.js` 20 of 20 (`checks/1.9.16/operator_flow_test.txt`): no tabs; each tool opens and comes back; all ten scenarios open on turn-by-turn steps; scenario 1's steps as read against its legs; none of the 95 questions answered before asking is shown; the copied text; words: "I-40 EB MM 289" is scenario 1's place exactly, "I-440 EB near Wade Ave" and "I-540 WB near Aviation Pkwy" land 0.07 mi and 0.02 mi from scenarios 4 and 9's device anchors; a typed incident loads and is the one the page opens on next.
- `npm test`: 34 of 36 parts pass (`checks/1.9.16/npm_test_1.9.16_candidate.txt`). The module test differs as intended (the copied text, the JSON's new `directions`, the version, and the number of blocked map-tile requests, which follows the map view, inferred); the look test differs in every screenshot (the panel is new). The stored-network test, the ten 18 Nov networks and the incident-entry test pass, so the detours themselves did not change.
- `question_answers.test.js` changed where the change is intended: the flow's text is checked on scenario 10 (the one with a question left on its detour), scenario 1's flow is checked to show no question and no answer, and the reviewer's No is pressed in Network details.

## Any road, any phrasing: workbench 1.9.17 (ledger L124)

Austin, 20 Dec 2026, 6:01 PM ET: "The detour workbench's lookup is not working for new incident lookup and placement. For example I input "NC-540 to NC-54" should identify the NC-540 / Triangle Expressway ... meets NC-54 in western Cary/RTP at Exit 69." His example stands for the method: every road that is not an interstate, and every usual way of saying where.

Why it failed (read in the source, run): the 1.9.16 reader looked for "I-NN" and refused anything else; the carriageway list held interstates only; and the detour search started and ended on class 1 (interstate) pieces.

What 1.9.17 does:

- **Reads any route or street.** "NC-540", "NC 540", "NC540", "US-1", "US-70 Bypass", "US-17 Bus", "SR 1301", or a street name ("Capital Blvd", "Six Forks Rd"). A street is taken as the route most of its pieces carry (Capital Blvd is US-1), and the title keeps both: "Capital Blvd (US-1)".
- **Reads the usual ways of saying where.** "to", "at", "&", "/", "@", "near", "by", "x", "and", an exit ("NC-540 WB exit 69", "exit 69 on NC-540") or a mile marker. The first road named is the one the incident is on.
- **The direction is optional.** With none, each direction is listed and the operator picks. "north", "south", "east" and "west" count as a direction only right after the route, so "US-1 at East Main St" is not eastbound.
- **Exits on every route** come from NCDOT's exit table, and **mile markers off the interstates** from NCDOT's signs, both pulled live on 20 Dec (`route_refs_2026-12-20/`). Where a crossing road is found, the exit the table names for that road is put beside it, so "NC-540 to NC-54" reads "NC-540 at NC-54 (exit 69)".
- **A map click takes any road** with an NCDOT RouteID, and offers its directions.
- **The detour search follows any route's carriageway.** A divided road is followed on its own side, through stretches recorded under another route. NC-540 is followed onto I-540 past I-40, since they are one beltway. An undivided road is one RouteID for both directions, so the incident carries whether it runs with the measure or against it.
- **Freeway or surface road.** NCDOT's road data has no access-control field. The page measures it: a route is a freeway where it is divided, ramps meet it, and every other road touching its line is a crossing shown by a structure record on either road within 300 ft, or where the exit table numbers two or more exits on the stretch loaded. A freeway is left and rejoined by ramps only, as an interstate is. Any other road is left at its junctions.
- Signs, cameras, the turn-by-turn and "Copy for the log" work as for an interstate, and name the route ("Leave NC-540 eastbound by the exit ramp").

Checks (run, 20 Dec):

- `tests/any_route.test.js`, 47 of 47. "NC-540 to NC-54" gives RouteID 30000540092 at 32.541 eastbound (the exit table's own point for exit 69, mile marker 69 by the signs) and 30600540092 at 0.67 westbound. Sixteen other phrasings give the same eastbound place. US-1 at Tryon Rd (exit 98A), Capital Blvd at Spring Forest Rd, Six Forks Rd at I-440 in both directions, NC-147 exit 12B and the interstate cases of 1.9.16 are placed; a bypass NCDOT does not record, a road that does not meet the route and words with no road in them are refused with the reason.
- Loaded from the stored network: NC-540 EB at NC-54 gives 5 detours, left and rejoined by ramps; Capital Blvd NB gives 3, left at Louisburg Rd; Six Forks Rd NB (against the measure) gives 1.
- `npm test`: 36 of 37 parts. The module test differs in the version number only; all 15 workbench screenshots are identical; the stored-network test and the ten 18 Nov networks pass, so the ten scenarios' detours are unchanged.
- Screenshots read: `checks/1.9.17/`.

Limits, stated plainly:

- The stored network holds secondary roads (SR) only within 8.5 mi of an interstate or an ICM route. Farther out, a US or NC route is placed, but its detour is searched on primary roads only; Load live reads the secondary roads from NCDOT.
- Whether a turn at a surface junction is allowed is still a question for the reviewer or NCDOT's live layers, as on any detour.
- The freeway test is inferred from NCDOT's structure records and exit table. It was right on the five roads checked (NC-540, US-1 at Cary, NC-147: freeway; Capital Blvd, Six Forks Rd: surface). It has not been checked statewide.
- NCDOT records only some bypass and business routes under their own number. "NC-55 Bypass" is refused with that reason; "NC-55" works.
- The exit table is NCDOT's Q3 2022 data. An exit opened since is not in it.

## Not done yet (next steps)

- **Location in words** and **non-interstates** are done in 1.9.17 (the section above, with its limits).
- **Steps 2 to 4 above** are done in 1.9.16. Truck and clearance answers still show only as open questions or in Network details; a separate truck check tool was not added, since the questions already read them.

## Undo

Undo of 1.9.17 (L124): copy `tool_versions/workbench/ncdot_detour_workbench_1.9.16.html` back to `unified/`, reverse `_history/2026-12-20_any_route_incident.diff` (`patch -R -p1` from `knowledge/`), delete `tests/any_route.test.js`, `scripts/make_route_refs.py`, `workbench/data/route_refs.json` and `route_refs_output.txt`, then run `npm run build`. Undo of 1.9.16 (L123): copy `tool_versions/workbench/ncdot_detour_workbench_1.9.15.html` back to `unified/`, reverse `_history/2026-12-20_operator_flow.diff` (`patch -R -p1` from `knowledge/`), delete `tests/operator_flow.test.js`, then run `npm run build`. Undo of 1.9.15 (L122):

- Copy `tool_versions/workbench/ncdot_detour_workbench_1.9.14.html` back to `unified/`.
- Reverse `_history/2026-12-20_operator_incident_entry.diff`.
- Delete the new files, then run `npm run build`.
