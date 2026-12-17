# Claude review of the scenario questions, 15 Dec 2026 (ledger L88, L89)

Austin asked on 15 Dec, 4:19 PM ET: "I think it's time for you to answer the questions". This folder is that pass: the
deciding questions on each scenario's leading course, worked by Claude from every source it could reach (rule of 15 Dec,
L84: `claude/ncdot_route_data_ways_of_working.md` rule 10), before anything goes to Austin. It also holds the workbench
fix the pass found (1.9.7, L88).

Each claim says whether it was **run**, **read** or **inferred**.

## What was worked

- **The questions** (run, `scripts/qdump3.js` on the page, the network stored in it, network blocked): 32 deciding turn
  questions on the leading courses of 1.9.6 (`outputs/lead_questions_1.9.6.json`): #1 4, #4 5, #5 6, #6 4, #7 4, #8 5,
  #10 4. #2, #3 and #9 lead with ramp-only courses and have no turn question.
- **NCDOT road data** (run, gis11 `NCDOT_RoadNC/RoadNC_RoadData/MapServer`, built-in browser, 15 Dec):
  layers 16 (travel direction), 22 and 27 (left and right turn lanes) and 23 (median) at every turn edge, and layer 16 on
  every ramp of every leading course (`outputs/roaddata_evidence_lead_courses.json`). Every ramp is one-way and the
  courses travel it along its own geometry; every one-way flag at a turn agrees with layer 16. This data confirms
  direction; it cannot show that a turn is allowed.
- **Aerial imagery** (run, read by Claude): Esri World Imagery exported at each question's point (EPSG 2264, 600 to
  700 ft square) with the two road pieces drawn over it from RoadData 16 (`scripts/imagery_overlay_browser.js`, in the
  built-in browser). Imagery has no date in the export: what it shows can predate recent construction.
- **Austin's package of 15 Dec** (read): its 940 questions (`all_questions_merged.json`) hold all 36 deciding questions
  of the 1.9.6 and 1.9.7 leading courses, matched by question text and scenario. Every answer there is "Yes
  (geospatial data only)", from the one-way check, which this pass agrees with. Its `near` field had already listed the
  bridges at the two wrong junctions found below (590972 for #6, 400798 for #10, the second marked as one of its first-rule
  open cases).

## What the pass found: two leading courses turned off a ramp onto a road it bridges

On imagery, two of the 32 turns are not junctions (run, then checked against NCDOT's structure records, read):

- **#6, "Can traffic on the ramp (I-485 Ra) turn right onto Statesville Rd here?"** The ramp 80006024060 is on a bridge
  over US-21 there (bridge 590972, "I77 RAMPS" over "US 21", 59 ft from the junction). Its record names ramp
  80006022060, not this one, so the bridge rule did not apply. Both #6 courses of 1.9.6 used this junction.
- **#10, "Can traffic on S Holden Rd turn left onto the ramp (Exit 122a I-73n) here?"** The ramp 80004252041 passes
  under S Holden Rd (bridge 400798, SR1392 over I-85 and its ramps, 184 ft away). The record names "I73N Ramp", which
  does not match the ramp's own name.

**Cause** (read, source): the junction rule kept a ramp apart from a road only where the road was an interstate, or a
bridge record named both. In both places the ramp's own route goes on through the contact and leaves on the other
side, the test 1.9 already applies against interstates.

**Fix, workbench 1.9.7** (`source_1.9.6_to_1.9.7.diff`): the same test is applied against any road when NCDOT's
records place the two at different levels there. A bridge record within 200 ft carries a ramp and names the road, or
carries the road and names a ramp, collector or connector. Or a bridge record within 120 ft carries the road. Or the
contact is in `REVIEWED_CROSSINGS`, five contacts Claude checked on imagery that have no record within reach (three I-485
ramps under Alexandriana Rd, bridge 590350; the I-85 exit 39 ramp under Statesville Rd, bridge 590167). A ramp whose
route goes on across a road with no such record still joins it, because a diamond's ramp-to-ramp movement crosses its
road at grade.

**How the rule was tested** (run, `scripts/xlist.js`, `outputs/ramp_contacts_ten_networks.json`): every ramp contact
of this kind in the ten scenario networks, 254 in all, was listed.
- 101 contacts are split under the final rule (71 by the bridge-names-both test of the first draft, 30 more by the
  final one). 30 of them were viewed on imagery, all on or under a bridge: 12 of the 30 new ones (among them the
  farthest from their bridge points, 110 to 384 ft), and 18 of the first draft's, among them every contact behind a
  course that disappeared and those 150 ft or more from their bridge point (one of each twin pair).
- Of the ones still joined, these were viewed and are at grade: Chapel Hill Rd at I-40 exit 290 (406 ft), and S Briggs
  Ave at NC-147 (175 and 192 ft). The S Briggs case is why the bare "carries the road" reach is 120 ft, not 200.
- An earlier draft split every such contact. Imagery showed that wrong at Chapel Hill Rd, so it was not used.

## Results

- **Workbench 1.9.7** (run): built `d3cd320c81641d72…`, 12,811,546 bytes; installed at `unified/`, 1.9.6 kept in
  `tool_versions/workbench/`. Against 1.9.6:
  - the full test suite passes, with these intended differences: the version; one new crossing marker on the map of the
    look test; junction and course changes on the stored and the 18 Nov networks;
  - every course that disappeared was checked on imagery (#1 Slater Rd and I-540 exit 2 courses, #2 N Halifax Rd, #6,
    #7 Hilly Branch Rd, #10 Rehobeth Church Rd and S Holden Rd): each crossed a road on a bridge;
  - the stored-network test now compares with 1.9.7's results (`tests/inputs/stored_network_expect_1.9.7.json`);
    1.9.4's file stays as the record.
- **Leading courses, scenario positions of 1.9.6** (run, `outputs/rederive_1.9.7.json`): #1 to #5 and #7 to #9 unchanged.
  - #6 now leads 8.54 mi (+0.81): I-77 SB exit to W W T Harris Blvd, then Statesville Rd, Lakeview Rd and Reames Rd, back
    at exit 16. 1.9.6 had 8.34 via the false US-21 junction.
  - #10 now leads 10.12 mi (+0.70): Exit 94, Old Randleman Rd, Harris Dr, S Holden Rd, then the US 29 on-ramp, US-29 and
    the I-85 S off-ramp to the I-73 N on-ramp. 1.9.6 had 9.70 via the false S Holden junction.
- **The 36 deciding turn questions of the 1.9.7 leading courses: all settled "yes" by Claude** (imagery read, RoadData
  run). Each is an at-grade junction or a ramp merge or diverge with no visible barrier. Several have turn lanes or
  signals. Notes:
  - **Settled by the route itself:** #1 NE Maynard Rd to Chapel Hill Rd (NC-54 makes that turn), and #10 Harris Dr to
    S Holden Rd (SR-1392 turns there).
  - **Roundabout:** #6 Lakeview Rd to Reames Rd is a roundabout, so every movement is possible.
  - **Rail crossings:** #5 Berkeley Rd (SR-1511) crosses a railroad at grade just before its turn. #8 E Garner Rd runs
    beside a railroad but does not cross it at the Creech Rd turn. Both are for the truck question.
  - **Possibly stale imagery:** #4's first turn is in the I-440 widening area.
  - **Network artifact:** #10's first turn passes through a 14 ft piece of the on-ramp at the Exit 94 terminal. The
    real movement is the off-ramp turning left onto Old Randleman Rd.
- **#2, the I-95 NB rest-area ramp:** the course drives through the Nash County rest area (0.71 mi one-way ramp, OI,
  read).
  - DriveNC, read live 15 Dec in `NCDOT_TIMS_Incidents`, lists one rest-area closure statewide, I-26 W in Polk County,
    so this rest area is reported open.
  - The SOP (ch. 5) names rest areas only as TIMS conditions ("Ramp/rest area is affected…", "Ramp Closed"), not as a
    detour path.
  - Asked of Austin, as a matter of policy that no data source answers: may a detour route diverted interstate traffic
    through a rest area? Austin, 15 Dec 2026, 5:16 PM ET: yes, since nothing in the sources argues against it (ledger
    L91). Conditions (read from the data, not his words): the rest area must be open, checked in DriveNC at the time,
    and the incident must lie between the rest area's exit and entrance ramps. The course stands as #2's lead.
- **#10, anchor 7.509 or 7.251** (run, `scripts/s10lrs.js`, read): settled.
  - The card reads "I-73 NB MM 96 … at I-85". It names a place, so rule 9 keeps the device anchor at the I-85 camera
    (7.509).
  - NCDOT's exit table has exit 95A (I-85 N) at 6.021. The signs give 95 at 6.256 and 98 at 8.748, which put MM 96 at
    7.09 by interpolation, or at 7.25 by one measure mile past MM 95.
  - At 7.509, 7.251 and 7.087 the five leading courses are the same. Only a sixth course, via I-85 (14.88 mi), appears
    at the two lower positions.
  - The position stays labelled as a device anchor.
- **Truck and signal-retiming questions:** a truck question is raised on each course that uses secondary roads, and a
  signal question on every course. They are judgment calls for the signal owner and the reviewer, not data gaps, and
  were not worked here. NCDOT's truck network layer (RoadData 13) is sparse.

## Way back

- Workbench: restore `tool_versions/workbench/ncdot_detour_workbench_1.9.6.html` to `unified/`.
- Source and records: `patch -R -p1` with `proposed/_history/2026-12-15_claude_review_1.9.7.diff` from `knowledge/`.
- The test expectation file and this folder are new files; delete them to undo.
