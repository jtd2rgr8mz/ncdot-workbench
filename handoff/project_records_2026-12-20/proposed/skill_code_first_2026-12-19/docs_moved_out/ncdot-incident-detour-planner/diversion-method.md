# Planning a diversion: find the best detour from every real course

Set by Austin on 2026-11-02, with the measures, ranking and device read decided on 2026-11-03 and the road-data rules
added on 2026-11-04 and 2026-11-05. The reviewer flags and labels from the NCDOT Control Room SOP manual were added on
2026-11-09; they sit beside the measures and change none of them. The bridge-record rule and the search running to the
ends of the affected carriageway were added on 2026-11-14; the wording of the removal rule, exact distances when removing
a course, and the search-area bound were decided on 2026-11-19. This file governs stages 7-9. `incident-playbook.md`
still covers the scenario table, device roles and evidence discipline, and points here for choosing routes. How each
rule came about, including the 2026-11-02 ranking this file used to carry, is in `process-history.md` (Stages 14, 16
and 20).

In this file "detour" means any way around the incident unless a course has been labelled. The SOP manual gives
"detour" and "alternate" separate meanings; the labelling rule is under "Flags from the SOP manual".

## Objective
Find the best detour for an incident on a carriageway. Get there by laying out every real course of action, and nothing
that isn't one, then ranking what remains. Laying out the courses is how the best one is found, not a substitute for
choosing. Removing options that have no reality or value before anything is ranked is what stops accidental or
incorrect planning: a choice can't land on a course that doesn't exist or doesn't help.

Where the search can't settle something, that is not a failure of the method and is never reported as a failed route.
It becomes a named Claude-review question: Claude works it from every source it can reach and settles it where the
evidence does. Only a question that every source leaves open goes to the human reviewer (Austin), with what was checked.
The method is built around those points. (Austin, 15 Dec 2026: "Gaps in route rules should be identified as specific
Claude-review (You) questions, not treated as route failures or passed to me the user until you're sure you've
exhausted your options." See "Claude review, then the reviewer" below.)

## What a course is
A course leaves the affected carriageway by one of its own off-ramps upstream of the closure, follows surface roads,
and rejoins the same carriageway by one of its own on-ramps downstream of the closure. It carries its actions:
- the message signs upstream of its exit;
- the camera that can see each turn;
- its added distance compared with the normal route;
- its open questions: first Claude-review questions, then whatever Claude review leaves for the reviewer.

## Rules that remove options
Each rule can be checked on the NCDOT road data already pulled for locating and mapping (segment geometry, RouteID,
RouteClass, StreetName, measures, travel direction).
- **Connected to the primary route.** A road not connected to the affected carriageway can't become the detour, however
  close it runs.
- **On the right side of the closure.** A course that leaves at or past the closure, or rejoins before its end, is out.
  The closed stretch is whatever the run actually closed (the map closes every whole segment touching 0.25 mi either
  side of the incident, so #1's closure runs from LRS 4.82, not 5.81); state that stretch, not the 0.25 mi parameter.
- **No closed or opposite carriageway.** A course using the closed stretch or the opposite carriageway is out.
- **Real connections only.** The interstate is entered and left only by ramps. A road crossing over or under it is not
  a connection. Segment ends within 6 ft count as one junction, with one exception for ramps (next rule).
- **A ramp joins the interstate only where the ramp's own route begins or ends.** If the ramp's route continues past
  the contact (same RouteID, the next piece's BeginMp1 equal to this piece's EndMp1, starting within 6 ft) and the
  continuation leaves on the other side of the interstate's line (|sin angle| ≥ 0.35), the contact is a crossing, not
  a junction. This was found on 2026-11-05: scenario #6's courses had used ramp RMP-6393 where it crosses I-85. The rule
  covers ramp-to-interstate contacts only. Whether a surface road meets a ramp or another surface road at grade or
  passes over it is not in the NCDOT road data. NCDOT's bridge records settle it where one exists (next rule);
  elsewhere it stays a reviewer question.
- **A bridge record keeps two roads apart (adopted 2026-11-14).** Where NCDOT's bridge inventory (`NCDOT_Structures`
  layer 0) records a bridge carrying one road over another, and the two meet in the road data within 200 ft of that
  bridge, the contact is a crossing, not a junction. The roads are matched by route number where the record has one,
  otherwise by name. Found on 2026-11-11: #1's leading course of that date turned from Trenton Rd onto Wade Ave where
  Trenton Rd passes over it (bridge 910142), so it was not a course. A contact with no bridge record is not thereby at
  grade: it stays a reviewer question. At such a contact the roads the record names are given a junction of their own;
  any other road there stays with the road the bridge carries, except a one-way ramp named "A To B" whose arriving end
  is there and whose B is a road the record names (or whose leaving end is there and whose A is), and which does not
  itself continue through that point: it goes with the road it meets, below the bridge. Found on 2026-11-25: NCDOT's
  line for ramp RMP-1108 (Chapel Hill Rd To I 40 Ramp WB) ends where NC-54 crosses I-40 (bridge 910348), and without
  the exception the ramp no longer reached I-40 WB (proposed 2026-11-27, workbench 1.9.2).
- **Direction of travel.** A one-way segment travelled against its direction is out. Direction is taken from how NCDOT
  digitized the segment. That was checked on the affected carriageways; on ramps it is assumed, so it becomes a
  reviewer question (below).
- **Same carriageway across county lines.** The same carriageway continues under the neighbouring county's RouteID.
  Treat that as the same road, not as leaving and rejoining it (the #5 bug found on 2026-11-04). Establish it from
  measure continuity and the route number and direction decoded from the ID, not from the RouteID alone. Where the two
  counties' pieces end within 60 ft of each other without meeting, and nothing else of that road continues at either
  end, they are joined (workbench 1.9; the 60 ft has not been tested against real cases).
- **No loops.** A course that passes the same junction twice is out.
- **One exit, one rejoin.** A course that has rejoined the affected carriageway past the closure does not leave it
  again (workbench 1.9, decided 2026-11-21).
- **No duplicates.** Courses with the same exit, the same main surface road(s) and the same re-entry are one course.

Exiting and re-entering at the same interchange is a real course only when the incident lies between that
interchange's off-ramp and on-ramp. If the incident location can't settle that, it is a reviewer question. Keep these
ramp-only courses visible but list them separately from courses that use surface roads (decided 2026-11-04).

## Turns and leaving a road
- A turn is judged by direction and street name. Following a street straight on is not a turn, and neither is a change
  of route number along the same street. Following a route around a corner is a turn. Count turns by street name, not
  route number: a run of streets all signed US-70 is several turns.
- The reference implementation's form of this rule (scenario #1 prototype, adopted 2026-11-11 in the detour engine and
  the workbench): a turn is a change of street at a junction that touches a surface road, except the same street under
  a new route number, and the same route going straight on (under 30 degrees) under a new street name. Turning back on
  the same street (more than 150 degrees) is a turn, a U-turn (workbench 1.9, decided 2026-11-21). Under the
  archived search, which counted every route-number change, NC-54 to SR-3081 (both Chapel Hill Rd) cost two turns and
  hid the 9.74 and 14.57 mi courses of #1.
- A ramp piece shorter than 264 ft does not count as leaving a road (a 0.01-mi ramp stub is not an exit).
- Reviewer questions are asked once per ramp, not once per ramp piece.
- There is no rule against returning to a road already left. It was added on 2026-11-02 only to stop a secondary-miles
  measure from rewarding a misread; with that measure dropped, it removes nothing that should go.

## Which devices count
The ITS layer (`NCDOT_ITSDevices` layer 0) is an inventory of equipment of every kind, not a camera list. Its entries
are reliable; what matters is reading them correctly.
- DeviceType says what the equipment is. Take it as given: an entry named "… CCTV" but typed Radio is a radio.
- A camera for a turn is an Encoder whose LocationDescr is a road location. Encoders whose LocationDescr names a
  control centre (seen: STOC, MRTMC) are control-room equipment and don't count, whatever their plotted position.
- A name marking a camera out of service (seen: "05-1320 CCTV OFFLINE CONST") means there is no working camera there.
- An entry whose Name equals its LocationDescr and gives a Division camera ID (for example "D05-1041.5 …",
  "D06-1409 …") is the record of a camera sited elsewhere (the operations map puts these at I-40 EB MM 311 and I-74
  Exit 213). Its plotted point is at the centre, so don't count it.
- A message sign whose name names a different interstate from the affected one is an inventory error (wrongRoute).
  Never pick it.
- Where a live camera matches an operations-map camera by position (within 500 ft), the reviewer question names both
  (live names are newer: CCTV05-I40-289M_WADE = ops D05-1026).

On #1 this read keeps 22 of 44 Encoder entries. It drops the three Blue Ridge Rd courses because the data says that
turn has no working camera.

In this skill `detour.js` applies this read to the network's cameras and signs (the plan's verify, queue and
downstream cameras and its signs, and the cameras counted on each turn), and its report says which records it did not
count. The incident skill applies the same read with its own copy. The read keys on the patterns seen so far (STOC and MRTMC; "OFFLINE" in
the name; a "Dnn-" ID with Name equal to LocationDescr). A new centre name or out-of-service marking needs adding there.

## Measures and ranking (decided 2026-11-03)
**Which courses remain.** Four measures decide it: a message sign upstream of the exit, added distance, number of
turns, and number of turns without a working camera. A course is removed when another course is no worse on all four
and better on at least one: it has no value. That is the rule every copy of the search code applies, and on 2026-11-19
it was decided as the rule (D2). Until then this file said "beats on all four at once". Read literally, that keeps courses
the code removes (on #1 under the 11 Nov rules, a 14.05 mi course the 9.74 mi one beats on every measure), and a search
run that way found no course on #1 after 300,000 partial routes. Distance is compared exactly when removing a course
(D3, decided 2026-11-19): the 0.05 mi tolerance below is for ordering only, and the SOP manual gives no distance
tolerance (§7.3.1). Until 1.8.4 the workbench rounded distance to 0.05 mi steps when removing as well. Route system (secondary-route miles) is not a measure: RouteClass is the route system, not
capacity, and the roads layer has no functional class, lane, access-control or speed field (Wade Ave, SR-1728, is
limited access but coded secondary).

**Order of what remains:**
1. A message sign upstream of the exit.
2. Added distance. Courses within 0.05 mi of each other count as equal, grouped starting from the shortest so that
   the order is well defined.
3. Fewer turns.
4. Fewer turns without a working camera.

Distance comes before turns because one turn must not outweigh any extra length. Under the earlier order
(turns before distance), a 14.57 mi course ranked above a 9.22 mi one on #1.

The grounding is FHWA's Alternate Route Handbook (FHWA-HOP-06-092, 2006). It leaves the relative weights to the
operating agency and sets minimums: the route takes all vehicle types, is reasonably close, has enough capacity and
isn't excessively long, and its signals, stops and left turns don't cause substantial delay.

**Result on #1** (from 2026-11-14, with bridge records and the search running to the carriageway ends): two courses,
in this order, on the 2 Nov network, both with a message sign upstream of the exit: 8.70 mi (+1.24 mi; 4 turns, 2
without a camera; N Harrison Ave > NE Maynard Rd / Chapel Hill Rd, back on at the Chapel Hill Rd ramp, Exit 290) and 9.22 mi (+1.76 mi; 3 turns, 1 without;
N Harrison Ave > Chapel Hill Rd). Live on 2026-11-14: +1.23 and +1.75 mi on the same roads. The new 9.22 mi course is not
the old one, so quote roads and added miles. Superseded: the set of 2026-11-11, 9.22 mi (6 turns, 4 without a camera),
9.74 mi (5, 3) and 14.57 mi via I-440 (5, 2), whose leader turned onto Wade Ave where Trenton Rd passes over it (the
bridge-record rule above). Exact distances (D3) leave the 2026-11-14 set unchanged (checked 2026-11-19 on the 2 Nov
network).

**Not yet a measure.** A course through the system interchange nearest the incident runs into the queue that forms
there. The decided measures don't capture this and the operations map doesn't address it. State it as a note on the
course when it applies.

Signal timing, turn-prohibition signs, turn radii, vertical clearances and capacity are not in the data. They can't be
measured; they go to the reviewer. Truck restrictions are in NCDOT's data since this was written (truck ordinances,
light-traffic roads, posted structures: see *Trucks* below); look them up before asking.

## Flags from the SOP manual (added 2026-11-09)
Source: NCDOT Control Room SOP Manual, VER 2-11 (06.24.2026): §7.1, §7.2, §7.3.1, §7.3.2, §11.2.5 and Appendix A. The
manual's text is saved in the Project under `sop_manual/`. These are reviewer flags and labels. They remove no course
and change none of the four measures, because the roads layer has no field that could carry them (the same reason
route system is not a measure). A course that carries a flag stays in the ranking with the flag shown.

**Road class band (§7.3.1).** The manual grades a diversion by the class of road it moves traffic onto:
- Best: interstate to interstate.
- Acceptable: interstate to a large US or NC route.
- Prohibited without NCDOT or management approval: interstate to a small US or NC route, or to an SR.

Measure the band on the roads a driver travels between the exit and the rejoin ramp, including the surface roads. The
exit road counts only when it carries the course. What the data can and cannot say:
- RouteClass 4 is an SR. A course whose surface roads include an SR carries the flag "prohibited band: needs approval".
- Large versus small US/NC route has no data field. A course on US or NC routes carries the reviewer question "is this a
  large or a small US/NC route?" The band stays unresolved until it is answered.
- A course entirely on interstates (for example the 14.57 mi I-440 course of #1's superseded 2026-11-11 set) is in the
  best band.

A flagged course is not removed. Approval goes to another operator or a supervisor first, then to an NCDOT point of
contact (§7.3.2). The flag says only that the approval step applies.

**Toll roads.** The manual says to avoid toll roads. If a course uses one, the NCTA is coordinated so motorists are not
charged. A detour onto the Triangle Expressway needs an NCTA contact before any sign message is posted, and uses the
"Detour Route Packet" (§11.2.5). The road data has no toll field that this method has read, so a possible toll road
on a course is a reviewer question, not something the machine decides.

**Other checks the manual lists** (§7.3.1; Appendix A step 5). None is in the road data, so each is a reviewer
question on the leading course:
- roundabouts, rail crossings, through-town thoroughfares;
- vehicle size (this adds to the truck question);
- routes affected by another incident or a work zone (check TIMS, the SHP feed and Google Maps);
- whether the alternate is shorter than staying on the affected route. The method's added distance compares a course
  with the normal route, not with waiting out the incident, so this stays a reviewer question.

**Detour or alternate (§7.1, §7.2).** The manual gives the two words different meanings:
- Detour: all lanes are closed for an extended period.
- Alternate: at least 50% of the lanes are closed in peak hours with at least 1 mile of congestion, or an existing
  route is or may become congested. It is generally not used for an incident expected to last under 30 minutes.

Label each output course "detour" or "alternate" and say which trigger applied. The label needs lanes closed and expected
duration, and the search does not always have them; where it lacks either, write "label not checked". The label also
sets the sign wording ("FOLLOW DETOUR" for a detour; "USE ALTERNATE" or "SEEK ALTERNATE" for an alternate) and the TIMS
entry ("Road Closed with Detour" applies to a detour only).

## Agency ICM routes come first, but only when the matrix says so
Where an ICM route on the operations map covers the incident's stretch and direction, covering it is necessary but
not enough. It leads only when the ICM decision matrix (SKILL.md step 5) returns it for the incident's conditions:
lanes closed, expected-duration bucket, the segment's queue answer, time of day, and weekday or weekend. A result of
"None" means there is no ICM response and the ordinary method above applies. The rows are in the "transport" Project
since 2026-12-04 (`icm_engine/data/`); where they can't be read, those conditions are unchecked, and the result must
say so.

An agency route that does apply must still pass the rules above on live road data; if the search can't reproduce it,
that is a reviewer question. "Unadvertised" U-routes are not for public signing. Operations-map notes on them (for
example tight right turns) become reviewer questions. Computed courses are ranked as above, after the agency route.

## Search area
The search area bounds the set of courses, so state it with the result.
- Where the incident lies within ICM limits, the area must reach that corridor's ICM routes, which can run well past
  6 mi (for example via I-95 and US-264).
- Elsewhere, load 3 mi around the incident, widened to 6 mi when nothing is found. Courses beyond 3 mi then appear
  only when no closer one exists.
- Within the loaded area the course search runs to the ends of the affected carriageway (from 2026-11-14; before, it ran
  2 mi up and 1.5 mi down from the incident), so a course may leave and rejoin anywhere on the loaded carriageway.

On the 2 Nov runs #2, #4, #5 and #6 needed the 6 mi. On the 14 Nov runs, with the search running to the carriageway
ends, only #5 did: #2, #4 and #6 found their leaders in 3 mi. The cost is that a search stops at the first area with a
course, so it lists fewer lower courses than a 6 mi search would (#2: 2 against 3; #4: 3 against 5).

The 3/6 mi bound outside ICM corridors was left open until 2026-11-19, when it was decided to keep it (by Claude, on
Austin's delegation). Nothing found so far calls for a wider area. It is a working bound of this method, not an NCDOT
threshold: the SOP manual sets none.

## The operations map as a reference
`NC_Operations_Map.kmz` (supplied by Austin; it may be out of date) is consulted at fixed points. It is never a source of
courses on its own, and live NCDOT data wins wherever the two disagree:
- agency ICM routes and their limits (above);
- response plan areas and privately operated sections: if the incident lies in one (for example the I-440 widening
  work zone for #4, or I-77 Mobility Partners for #6), the first action points to that plan or operator;
- the camera ID crosswalk (above);
- signs: live ITS DMS are the source. Use Smart Work Zone CMS only for full closures, and name project signs that are
  controlled through other systems (Jamlogic, ASTI) along with their control system;
- IMAP zones give the responding patrol and jurisdiction for each course (Wade Ave, for example: RPD, response/request
  only). They don't affect ranking;
- tow contract zones are referenced by zone only. Never copy the contact numbers: the operations map says not to give
  them to the public;
- the county and division polygons give an independent cross-check of the county for a given point.

## Claude review, then the reviewer
Each gap the search can't settle becomes a yes/no question at a specific place on a specific course, with the camera that
can answer it. Since 15 Dec 2026 it is first a **Claude-review question**: Claude works it before anyone else sees it.

**What Claude checks, by kind of question** (sources read on 15 Dec 2026; all reachable from the built-in browser, none
from the container). Each answer records the source, the RouteID and measures, and whether it was run, read or inferred.
- *At-grade or not* (any surface-road contact): NCDOT structure records (`NCDOT_Structures`, read live); the
  roads attribute layers `NCDOT_RoadNC/RoadNC_RoadData/MapServer` 41 Facility (`GS Ramp` = grade
  separated, `Non-GS Ramp` = at grade) and 4 Access Control (`Full` = no at-grade access); then aerial imagery at the
  point.
- *Which way a ramp runs*: RoadData 16 Travel Direction. Its `Direction` codes name the carriageway, not the
  measure direction (domain read live 15 Dec 2026): `OI` Oneway Inventory, `OO` Oneway Opposite, `BD` Bidirectional,
  also `NB`, `SB`, `EB`, `WB`, `CW`, `CC`. A one-way piece runs along its own digitized geometry, first vertex to last,
  whether it is `OI` or `OO` (checked: Western Blvd 40401012092 is `OO` and is digitized with measure rising 0.157 to
  4.502 in its travel direction). So set the course's travel against the piece's geometry, not against the code; then
  the ramp's own name ("… To I 40 Ramp EB"); NCDOT's exit table.
- *Whether a turn is permitted*: RoadData 22 and 27 turn-lane types (a turn lane shows the movement is provided; `No
  Peak` restricts it), 23 Median (a positive barrier blocks a left turn across it except at an opening), 16 one-way
  direction of the road turned onto; then aerial imagery (turn lanes, arrows, median openings) and the named camera.
- *Trucks* (sources read 2026-12-18): a course is NO for trucks where any of these lies on its own road
  pieces: NCDOT's truck restriction ordinances (ArcGIS Online `NCTN_Truck_Restricted_Routes_View`, 378 ordinance
  segments statewide: weight limits, trailer length limits, no through trucks; place each by `GIS_Rte_Cd` with
  `HO_MP_BGN`/`HO_MP_END`, not `MP_BGN`/`MP_END`, which are on the ordinance's own route; a lane-only restriction is a
  note, not a ban); a light-traffic road (RoadData 9 Posted Routes, axle weights over 13,000 lb prohibited by ordinance,
  G.S. 20-118(b)(4)); RoadData 13 codes 2 and 4 (code 3 = prohibited at certain times; code 5 = designated truck
  route; only code 5 occurs statewide, 739 rows, read 17 Dec); a bridge, pipe, culvert, tunnel or other structure posted
  under 40 tons for a tractor-trailer or posted 0 (NCDOT_Structures 0, 1, 2, 4, 7). A linear record counts when it
  covers 0.01 mi or more of a piece. None of these on the course: YES, saying that turn radii and clearances are not in
  NCDOT's data (no NCDOT layer carries vertical clearance; imagery for tight turns).
- *Capacity*: RoadData 29 Through Lane count, 6 Functional Class, 23 Median, 28 Speed Limit (sparse: 223 rows
  statewide).
- *Toll roads*: RoadData 12 Toll.
- *Another incident or a work zone*: live TIMS incidents (ArcGIS Online `NCDOT_TIMS_Incidents`), NCDOT active
  construction projects (`NCDOT_RoadProjects/NCDOT_ActiveConstructionProjects`), MS2 traffic events.
- *Where the incident sits relative to the ramps*: the incident's measure (from NCDOT's mile-marker signs where they
  settle it) against the ramps' measures.
- *Which carriageway a ramp serves*: the ramp's name, its travel direction, NCDOT's exit table.
- *A location the computed one corrected*: NCDOT's signs, county layer and exit table.
- *No course found* (never reported as a failure): the 6 mi area after the 3 mi one; county-line joins; a stretch
  recorded under another route (both carriageways); the stored network against live NCDOT; the incident's position
  against the ramps; agency ICM routes. Only then "no course", with what was tried.

**Outcome of each question**, shown with it: *settled by Claude* (yes or no, with the evidence; a "no" removes the movement
exactly as a reviewer's "no" does), *evidence, not settled* (what the data shows and what is still missing), or *for the
reviewer after Claude review* (every source above was tried; it names them). Signal retiming with the local owner and
policy questions (for example whether approval has been given) can't be settled from data: Claude records what the data
shows and passes them on.

The questions that remain go to the reviewer as before: For example: "SR-1652 at NC-54: is this an at-grade intersection? Camera CCTV05-I40-287W_HARRISON is
706 ft away."

Questions go out for the leading course. A "yes" confirms it as the best detour. A "no" removes that movement or ramp
from every course, not just the leading one, and the search runs again. Courses that only the removed one was hiding
come back, and the next course leads with its own questions already prepared. So the review is part of choosing the
best detour, not a check run after it.

Kinds of question:
- whether a junction is at-grade (always for surface-road contacts; the data can't settle it);
- which way a ramp runs;
- whether a turn is permitted;
- whether the route suits trucks;
- whether the route has the capacity for diverted interstate traffic (added by Claude on 2026-11-03, because route
  system can't answer it);
- whether signal coordination with the local owner is needed;
- where the incident sits relative to the ramps (for exit-and-re-enter courses);
- which carriageway a ramp serves, where its name names an exit rather than a carriageway (#4's leader is named for
  I-40 WB Exit 289 while the incident is on I-440 EB);
- a location the computed one corrected (for example a different county in the report), stated once with the
  evidence attached; everywhere else, use the computed location only;
- from the SOP manual (2026-11-09; see "Flags from the SOP manual"):
  - whether a US or NC route on the course is large or small (the class band);
  - whether approval has been given for a course in the prohibited band;
  - whether any road on the course is a toll road, and if so whether the NCTA has been contacted;
  - whether the course has a roundabout, a rail crossing or a through-town thoroughfare, and whether it suits the
    size of vehicle involved;
  - whether another incident or a work zone affects the course;
  - whether the alternate is shorter than staying on the affected route.

A "no" on a manual-based question does not remove a movement the way a junction or ramp "no" does; it sets or clears
the flag on that course. The exception is a "no" to "has approval been given" for a course in the prohibited band, which
leaves that course unusable until approval is given.

## Where the tools stand (brought to 2026-12-18)
None of these is part of this skill, and the skill needs none of them: they are separate products in Austin's files
and the "transport" Project (whose `claude/index.md` says which copy of each tool is current) that address the same
content. This skill runs stages 7-9 from this file, its own engine (`scripts/detour.js`, fed by `scripts/fetch.py`;
checked equal to the Project's engine on the ten saved networks, 18 Dec) and NCDOT's live services; each product keeps its own copy of the
NCDOT rules and sources, and neither depends on the other (Austin, 2026-12-18). As of 2026-12-18:
- **The workbench is the Project's detour tool:** `unified/ncdot_detour_workbench.html`, version 1.9.9 (it loads the
  ten scenarios from the network stored in it with no connection, and asks NCDOT live when it can). Since 1.8.4 it
  adds
  the 1.9 search rules (each junction once, no second exit, a same-street reversal over 150 degrees is a U-turn, decided
  2026-11-21), the 40 ft tie for equally near cameras, county pieces joined within 60 ft, reviewer answers kept per
  movement, the feeding-road sign checks of 1.8.5, the ramp exception to the bridge rule (1.9.2, above), the sign check
  on route evidence only (1.9.3, 14 Dec), the affected carriageway followed across a stretch NCDOT records under another
  interstate (1.9.4, 14 Dec), NCDOT's road network stored in the page so any of the ten scenarios loads with no
  connection and live loads are checked against it (1.9.5, 15 Dec), and the scenario positions taken from NCDOT's
  mile-marker signs wherever the scenario card gives a mile marker and the signs settle it (1.9.6, 15 Dec: #1, 2, 3, 5,
  6, 7, 8; #5 is no longer APPROXIMATE). #4 and #9 name a place, and #10 has no usable sign near MM 96, so those three
  stay on their device anchors. 1.9.7 (15 Dec) keeps a ramp apart from any road it bridges over or under, not only an
  interstate, where the ramp's route goes on through the contact and an NCDOT bridge record (or a contact Claude
  checked on imagery) places the two at different levels: the Claude review found #6's and #10's leading courses
  turning off a ramp onto a road it crossed on a bridge. 1.9.8 (17 Dec) looks every reviewer question up before
  asking it: the reviewer's own answer, then the questions Claude settled on imagery on 15 Dec, then the incident plan's
  signs, then NCDOT's road data read live (RoadData 16, 22, 23, 27 and posted bridges); a NO from data bans the
  movement and the search runs again. 1.9.9 (18 Dec) answers the truck question from NCDOT's truck records (see
  *Trucks* under the Claude-review sources below): on the ten scenarios with NCDOT's answers recorded 18 Dec, every
  truck question is answered (5 NO: #5's courses 1, 3 and 4 on US 64 in Hendersonville and Berkeley Rd, under truck
  ordinances 1079826 and 1080858; #8's courses 3 and 4 on Jones Sausage Rd, a light-traffic road), and 2 of 145
  questions are left for the reviewer (#10's sign questions).
- **Route Tracer V8** is a record since 2026-11-19, not a working tool.
- **The detour engine** (`detour_engine/`) is a record of the 2026-11-11 rules on the 2 Nov capture; it reruns from the
  Project's lineage folder and reproduces the 2026-11-11 report, and it still returns #1's superseded set (no bridge
  records in the capture).
- **Course lists:** the current lists for all ten scenarios, on 1.9.7 and the network stored in the page, are in the
  Project's `proposed/claude_review_2026-12-15/` (with every leading course's questions worked by Claude); the 1.9.6
  lists, in `proposed/scenario_positions_from_signs_2026-12-15/`, differ for #6 and #10 only.
  Moving onto the signs changed the lists of #2, #7 and #8 and the totals of #1, #5 and #6 (run). The 1.9.2 lists of
  2026-11-27 in `proposed/workbench_1.9.2_2026-11-27/checks/` are at the old positions: a record.
  `claude/ncdot_ten_scenario_detours_2026-11-14.md` (the workbench 1.8 engine) still shows how each rule changes the
  results; its lists are at the old positions and predate the 1.9 rules.
- **The ICM engine** (`icm_engine/`, engine 1.1) has the center's matrix rows since 2026-12-04, so stage I resolves
  real responses; signal plans and trailblazers are out of scope (decided 2026-12-04). The incident log's ICM zones
  include I-26 exit 1B since 2026-12-04 (the backend's `DMI26E1-31` start).
- **Still in no tool:** the SOP flags and question kinds of 2026-11-09, as listed below, and the Claude-review step
  (above): the workbench lists its questions for the reviewer but does not yet mark which ones Claude has worked.

### The state on 2026-11-27
Kept as the record; the section above supersedes it. On 2026-11-27 the working copy was 1.9.2, seen loading live for
all ten scenarios (NCDOT replies relayed from a browser): #1 gave the same two courses as on the 2 Nov network, +1.23
and +1.75 mi on live data (8.30 and 8.82 mi in total; the totals differ from the 2 Nov network's 8.70 and 9.22 because
the loaded stretch of I-40 differs, so quote added miles). The live lists of that day are in
`proposed/workbench_1.9.2_2026-11-27/checks/`.

### The state on 2026-11-19
Kept as the record; the section above supersedes it.
As of 2026-11-19:
- **The workbench is the one detour tool:** `unified/ncdot_detour_workbench.html`, version 1.8.4. Beyond what the
  12 Nov list below names, it reads NCDOT's bridge records on every live load (the rule above), searches to the ends of
  the affected carriageway in the loaded area, compares distance exactly when removing a course, and holds the incident
  plan (message signs up to 20 mi before the incident on the affected route and 10 mi out on roads feeding it; verify,
  queue, downstream and turn cameras), map capture, KMZ export, a router that traces routes through stops, a distance
  measure along the loaded roads, and NCDOT's shield and milepost layers. It returns #1's set above. Its engine ran on
  live data for all ten scenarios on 2026-11-14; the page itself has not been seen loading live end to end.
- **Route Tracer V8** is a record since 2026-11-19, not a working tool. Its distance measure is in the workbench; its
  network view, which compares two scenarios' detours for where they contend, is kept as a record for that exercise.
- **The detour engine** (`detour_engine/`) is a record since 2026-11-14 of the 2026-11-11 rules on the 2 Nov capture.
  The capture holds no bridge records, so it still returns #1's superseded set.
- **The ten-scenario report** is `claude/ncdot_ten_scenario_detours_2026-11-14.md` (live data, the workbench 1.8
  engine). It replaces the 2026-11-11 report.
- **Still in no tool:** the SOP flags and question kinds of 2026-11-09 (class band, toll roads, the manual's other
  checks, the detour or alternate label). The workbench asks whether a movement at a junction is allowed and at grade,
  which way a ramp runs, how to warn traffic where no sign was found, whether a course suits trucks, and whether signals
  need retiming (read in 1.8.4's code on 2026-11-19).

### The state on 2026-11-12
Kept as the record; the section above supersedes it, and the bridge-record finding it lists as not adopted was adopted
on 2026-11-14. As of 2026-11-12:
- **The workbench is the working copy:** `unified/ncdot_detour_workbench.html` (version 1.5, built 2026-11-11). It holds
  the course search, ranking, reviewer questions and turn rule of the scenario #1 prototype, the diversion map's live
  NCDOT loader and junction rule, a router, ten saved views, the carriageway-across-county-lines rule and the resend of
  "Failed to execute query.". It returns #1's decided set (9.22, 9.74, 14.57 mi). It has not yet run on real NCDOT
  answers: its live path was checked with stand-in answers only.
- **The detour engine** (`detour_engine/`) was rerun on 2026-11-11 under the reference rules (turn rule above, device
  read, measures and ranking decided 2026-11-03, no-return rule dropped, the 2026-11-05 junction rule), replaying the
  2 Nov capture. #1 reproduces the prototype's three courses; the other nine have no second implementation to check
  against. That run produced `claude/ncdot_ten_scenario_detours_2026-11-11.md`, which replaces the 2026-11-03 report.
- **Not adopted, open:** a finding of 2026-11-11/12 that NCDOT's bridge records show two turns each on #1's 9.22 and
  9.74 mi courses are overpasses, which would answer the at-grade question from a record (`proposed/bridge_rule_2026-11-12/`).
  Until it is adopted, at-grade versus overpass stays a reviewer question as this file says.
- **The 2026-11-06 state below** is kept as the record of what each older tool did; the pages it names are now
  reference copies (`artifacts_ref_2026-11-11/`), not working copies. One more thing found on 2026-11-11: both
  diversion-map pages print the second route's search cost, in which shared surface segments count six times, as if it
  were a length (#1: shown 22.62 mi, summed length 12.92 mi).

### The state on 2026-11-06
None of these is part of this skill; they live in Austin's files and the "transport" Project.
- **The diversion map.** `ncdot_diversion_map_live_only.html` and `_v2.html` are in the lineage archive;
  `ncdot_diversion_map.html` is the 2 Nov delivery.
  - It applies: the closed stretch (whole segments, as above), the opposite carriageway, ramp-only access to the
    interstate, arrival on the affected carriageway, the 6-ft junction rule and digitized direction.
  - A live load uses the measured LRS. Its saved copy and its replay reproduce 2 Nov at the old LRS values and say so.
  - The ramp-crossing rule above isn't in the 6 Nov lineage copy of `_live_only.html` (checked 2026-11-06: its node
    function only snaps ends within 6 ft). The fix exists as `detour_engine/patch_node_grid.js` in the Project; whether
    `_v2.html` carries it wasn't checked. In any case, `_v2.html`'s saved snapshots predate it.
  - It doesn't list the courses, remove duplicates, rank by the measures above, or turn gaps into reviewer questions
    (it lists them as notes). It picks the shortest course. Its alternate is the first course re-run with that
    course's surface roads made six times as costly, not taken from a list of courses. So its results are courses
    that passed its rules; none is established as the best detour.
  - One of its labels, "then cross US-29" inside the I-73/I-85 system interchange in #10, describes ramp-to-ramp
    moves, not an action a driver takes. A course description should name only actions.
- **The detour engine.** In the Project: `detour_engine/replay_harness.js`, `build_report.py`, `patch_node*.js` and
  `junction_check.py`.
  - The decided device read, measures and ranking were put into this code on 2026-11-05 but not yet run.
  - The no-return rule is still in the lineage archive's `PARETO2.js`.
  - The ten-scenario report (`ncdot_ten_scenario_detours_2026-11-03.md`) was ranked on the superseded order. Until
    all ten are re-run, don't rely on it for which course leads.
  - The 2026-11-09 SOP flags and reviewer-question kinds above are written in this file only. The code that builds
    the questions (`build_report.py`) and its ranking text were not changed, so the engine's reports do not yet show the
    class-band flag, the label or the new questions.
- **The scenario #1 prototype.** `ncdot_detour_prototype_s1.html` searches the full set and handles reviewer "no"
  answers as described here. The device read and ranking above were tested on #1, but the delivered page still has
  the 2 Nov rules. Its 6 Nov version uses LRS 5.95 and marks wrong-route signs.
