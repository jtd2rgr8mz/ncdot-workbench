# Claude review, then the reviewer

Cut by script on 2026-12-19 from the method (the Project's diversion-method.md, section "Claude review, then the reviewer"), unchanged. It is the one part of the detour work that is judgment, not a command: what detour.js and fetch.py questions leave open (imagery checks of the leading course, turn-prohibition signs, turn radii; corrected 20 Dec 2026: vertical clearance is answered from NCDOT's 2021 routing source) is worked here before anything goes to the reviewer.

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
  covers 0.01 mi or more of a piece; a structure over a course piece (at its `UNDER_MP`) with less than 13 ft 6 in under
  it (`MIN_VERT_UND_CLR`, G.S. 20-116(c)), from NCDOT's statewide routing source of 2 Mar 2021
  (`NCDOTApp_PIMSPub/NCDOT_PIMSNetworkSourceUploaded/MapServer/3`; corrected 20 Dec 2026: the earlier text said no NCDOT
  layer carries vertical clearance). None of these on the course: YES, saying that turn radii are not in NCDOT's data
  (imagery for tight turns) and that temporary work zone limits are not read (DriveNC's WZDx feed,
  `www.drivenc.gov/api/wzdx`, needs a developer key the project does not have).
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
