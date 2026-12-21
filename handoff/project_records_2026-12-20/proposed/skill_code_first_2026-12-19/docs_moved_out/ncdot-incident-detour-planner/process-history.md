# How the detour work was built: its stages, with what failed and why

This skill's own copy of the stages of the original skill's process history that concern choosing a detour (copied
2026-12-19, stage numbers kept so they match the record; the incident skill keeps the full history). Read the stage you
are about to repeat: almost every one hit a problem that is easy to hit again. Each lists goal, what was done, what
went wrong, the fix, and the lesson.

## Stage 8. Diversion thinking (TIM)
- **Done:** a scenario table per direction and per system ramp (I-77 NB/SB, I-485 Inner/Outer, ramp loop-arounds), with
  upstream warning, last exit, detour, rejoin; plus escalation by duration, signal-timing coordination with the City
  of Charlotte, truck suitability, responder staging, secondary-crash prevention.
- **Scope extended:** queried `NCDOT_ITSDevices` (60 records within ~2.5 mi) to ground the plan in real devices.
- **Lesson:** keep every route claim either visible on a rendered map or labelled as inference; state the plan is a
  sketch and point to official incident plans.

## Stage 9. ITS inventory and device roles
- **Finding:** camera `CCTV-0I0077N0001.84` ("I-77 NB @ MM 1.8") sits next to the test point: signed MM ~1.8 vs LRS
  28.82. Device names gave the signed exits (1 Westinghouse ~0.9, 2 I-485 ~1.8, 3 Arrowood ~2.5, 4 Nations Ford ~3.6)
  and the I-485 0/67 restart at I-77.
- **Gaps found:** no DMS on I-77 SB within ~2.5 mi north of the interchange; detour junctions without cameras.
- **Data problems:** same names at different coordinates; a terminal server named like a DMS; milepost names out of
  order; comms hubs (Hub 29) as possible single points of failure.
- **Access limit:** the full envelope query URL with `returnGeometry`/`outSR` was refused for length; dropping optional
  parameters got it under the limit. `returnDistinctValues` with a geometry filter returned a 400.

## Stage 10. The ITS + detour map
- **Built:** crash X, 16 camera sites, 6 DMS sites (labelled C#/D#), shields, and detour corridors drawn from the real
  road geometry with `definitionExpression` RouteID filters (I-485 Inner limited to `BeginMp1>=36.95`, i.e. west of
  I-77; NC 49; Westinghouse SR-1410/SR-1128). Web map was 15,700 characters, so it went through the HTML form.
- **Failed:** asked for PNG, got a PDF. Cause: the form's HTML/JSON/KMZ/GeoJSON dropdown is the **response** format;
  the **Format** parameter (default PDF, choices PDF, PNG32, PNG8, JPG, GIF, EPS, SVG, SVGZ, AIX, TIFF) was left at
  default. Confirmed from the task metadata on 2026-11-01.
- **Result:** corridors connected (I-485 → NC 49 at C12 → Westinghouse → I-77 Exit 1 at C2), so the I-77 SB detour is
  continuous on the map; SR-1138 (probably Arrowood Rd) surfaced as a shorter alternate that avoids the system
  interchange. C15 hidden under D6; C9/C10 names appear swapped.
- **Lesson:** drawing corridors from the service's own geometry turns "does the detour connect?" into something you can
  look at. Junction type (at-grade vs grade-separated) still is not shown.

## Stage 14. Diversion maps for the ten scenarios, and the method for choosing a detour (2026-11-02)
- **Asked:** diversions need a rendered map through the browser, building on the earlier map work.
- **Built:** `ncdot_diversion_map.html`, a page that queries NCDOT live and routes over the road network:
  - interstate lanes connect only through ramps;
  - the path must arrive on the affected carriageway;
  - the opposite carriageway and 0.25 mi either side of the incident are closed;
  - segment ends within 6 ft are one junction;
  - the search covers 3 mi, widened to 6 mi when nothing is found (needed for #2, #4, #5 and #6).

  The primary route is the shortest. The alternate comes from re-running the search with the primary's surface roads
  made six times as costly. It was verified only inside a tab on NCDOT's own site in the built-in browser.
- **Corrected along the way, each stated to Austin when found:** an alternate that reached the end through an
  overpass; ramp-to-ramp "diversions" and U-turns; empty results in rural areas; a second injection into the same tab
  failing; a junction-snapping grid that split real joins. The reply listing the results said only #2 needed the
  6-mi area; #4, #5 and #6 did too. The page's own note said "3 mi" for all ten; fixed in the next version.
  - **Corrected 2026-11-03 (lineage archive):** the failed second injection was put down at the time to clashing
    global names. That was wrong. The hand-copied base64 for it (`T21_19`) fails its gzip checksum; decoded, one line
    of the road-colour code is garbled (`}[ pq|| ["#ccc", 25]);` where the source has `}[c] || ["#ccc", 25]);`). A
    failed checksum stops the browser's decompression, which surfaced as "Failed to fetch". A clean third copy fixed
    it, not the reload-before-injecting step (reloading is harmless and can stay).
- **Failed on Austin's phone:** "Load failed". A phone's file preview can't reach NCDOT. Fixed by embedding a compact
  copy of the ten runs (moved from the browser in three checksummed chunks) as a fallback. Its legs, distances and
  junction counts matched the live run exactly for all ten.
- **Misdiagnosed, by Claude:** asked whether a smarter method existed, Claude blamed the errors on doing work at view
  time (live fetching, per-incident routing, geometric guessing). It proposed precomputing one diversion per gap
  between interchanges. Austin corrected the diagnosis: the errors were URL-length limits, already worked around by
  JSON payload files he ran and returned. The precompute proposal rested on the wrong diagnosis and was not adopted.
- **Set by Austin:** data gaps are not failures but natural handoff points between machine and reviewer. The tool
  should lay out the span of possible courses and their actions, removing options with no reality or value (a road
  not connected to the primary route can't become the detour), so accidental or incorrect planning is ruled out.
- **Overcorrected, by Claude:** it said the machine should lay out the courses but not choose among them, since
  ranking by shortest distance makes a decision that belongs to the reviewer. Austin refined it: lay out every real
  course and nothing that isn't one, *in order to* find the best detour. Claude's draft rules also had one that
  wrongly read as removing exit-and-re-enter courses at a single interchange. The method file states the narrower
  version: such a course is real only when the incident lies between that interchange's off- and on-ramp.
- **Result:** `references/diversion-method.md` now governs stages 7-9, and the playbook points to it. The ranking order
  in it is a proposal Austin has not confirmed. The map page applies some of the rules but not the full set, the
  ranking or the reviewer questions; its ten results are courses that passed its rules, not best detours.
- **Lesson:** the value is in what is ruled out before anything is ranked, and in where the machine hands questions to
  the reviewer. A shortest path over an unpruned network looks like an answer while hiding both.

## Stage 16. The method file catches up with the decisions (2026-11-06)
- **Found:** reviewing the installed 2026-11-06 package, `diversion-method.md` still had the 2026-11-02 state, so a
  run of the skill would rank courses on a superseded order. None of the decisions made after 2 Nov had reached it,
  because reference files couldn't be edited from chat and the packages built since then didn't take them up.
- **The ranking it carried until now** (2 Nov proposal, never confirmed): (1) a sign upstream of the exit,
  (2) fewer turns, (3) US/NC routes over secondary roads, (4) a camera at each turn, (5) added distance as the
  tie-breaker. On #1 this put a 14.57 mi course above a 9.22 mi one.
- **What changed, and the new information behind each change:**
  - Measures and ranking (decided 2026-11-03 at Austin's direction "You make the ranking using the same thinking and
    work. Check assumptions first"):
    - the order is now sign, then distance (within 0.05 mi counts as equal), then turns, then turns without a camera;
    - secondary-route miles are dropped as a measure, because RouteClass is the route system, not capacity, and Wade
      Ave (SR-1728) is limited access;
    - capacity became a reviewer question (added by Claude);
    - the no-return rule was dropped. It only patched the secondary-miles misread, and with that measure gone,
      removing it changes nothing on #1.
    - Grounding: FHWA-HOP-06-092. Checked on #1, which now has three courses: 9.22, 9.74, 14.57 mi.
  - Device read (2026-11-03, after Austin's correction that the inventory is reliable and the read was wrong):
    - DeviceType is taken as given;
    - control-centre Encoders, OFFLINE cameras and Division camera IDs for cameras sited elsewhere don't count;
    - on #1, 22 of 44 Encoders are kept and the Blue Ridge Rd courses drop.
  - Operations map (2026-11-03): the ICM-first rule (later made conditional on the decision matrix the same day),
    the search area for ICM corridors, response plans and private operators, the camera ID crosswalk, sign use, IMAP
    zones, and tow zones by reference only.
  - Report re-run (2026-11-04): same carriageway across county lines; ramp stubs under 264 ft don't count; ramp-only
    courses listed separately; turns counted by street name.
  - Relations register and junction fix (2026-11-05): a ramp joins the interstate only where its own route begins or
    ends. The register's relations went into a new SKILL.md section, "Relations inferred from a stand-in". It had been
    proposed for SKILL.md on 2026-11-05, but the installed package didn't have it.
  - Where the tools stand: brought to 2026-11-06.
    - The detour engine has the decided rules in code but hasn't run them, and the ten-scenario report shouldn't be
      relied on for which course leads.
    - The 6 Nov live-only map page doesn't contain the ramp-crossing patch: checked by reading its node function.
    - The map's closed stretch is whole segments, not 0.25 mi. The file still said 0.25 mi, the same "describe the
      parameter, not the result" slip listed in Stage 15.
  - Smaller fixes:
    - SKILL.md's stage pointers are in order;
    - Stage 15's "unconfirmed" note now says the decisions predate it;
    - the pointer to a "Measured LRS" section in scenario-check (no such heading) now names "Location by scenario";
    - the stored measured run file was regenerated with the `--chain` flags its rerun commands give, so the chain
      figures that scenario-check quotes are now in it. The location lines are identical before and after.
- **Not done here (outside the skill):** re-running the ten scenarios with the decided rules; removing the no-return
  rule from `PARETO2.js`; building the device read and ranking into the prototype and map; the ICM matrix rows.
- **Lesson:** a decision recorded in notes or memory isn't in the skill until the reference file that governs the
  stage says it. When a package is rebuilt, check each reference file against the decisions made since it was last
  edited, not only the scripts.
- **Follow-up, the same day: tested, and the device read built into the scripts.**
  - Three test cases were run in subagents against this version and the one before it. They are kept with the skill's
    working copy and the "transport" Project, not in the package, so a run can't read its own assertions.
    - Ranking: 5/5 against 0/5. The old version ranked C, A, B on the 2 Nov order.
    - Device read: 5/6 each.
    - ICM and locating: 4/5 each.
  - Both device runs found that the rule existed only in prose:
    - `ncdot_tim.py devices` reported no problems on a file holding a STOC encoder, an OFFLINE camera, a Division-ID
      record and a sign naming I-95;
    - `classify` let a name override DeviceType (a Radio named "CCTV-…" counted as a camera);
    - `locate.py` used a Division-ID record as a mile-marker anchor.
  - Fixed with one shared function, `device_read`, with self-tests for each kind of record and a look-alike that does
    count. The ten stored scenario runs are byte-identical after the change: none of the saved inventories holds such
    a record.
  - The first device test was also flawed. Its "turn onto Wade Ave" was ambiguous and its coordinates were made up.
    It was rewritten with real positions from the saved I-40 inventory for the graded records.
  - Second round, against the version with the device read only in prose: both versions passed all 16 assertions.
    The assertions grade the written answer, and an agent can apply prose rules by hand. The difference showed in
    the tools:
    - the old version's device run had to override its tools (0 flags, the OFFLINE camera listed as a camera site,
      the D05 record used as an anchor) and warned against using the tool's site list;
    - the new version's run took its in/out calls from the tool output, with nothing to resolve.

    One run per version per test is enough to show what the tool now reports, not to measure reliability. A test that
    grades agreement between tool and answer is the next to add.

## Stage 20. The open decisions taken, and the method brought up to the workbench (2026-11-19)
- **How it surfaced:** Austin asked Claude to do or decide the open items itself, roughly in order of how much they
  matter, and to judge whether long-standing ones were still relevant (applied, superseded, or still open).
- **Decided (by Claude, under that delegation):**
  - D1, the verify camera on a tie: both equally near cameras verify, and neither is listed as a queue camera. A
    camera's mile marker doesn't fix which way it looks, so neither tied camera is better placed.
  - D2, the removal rule: the code's rule (no worse on every measure, better on at least one). Only the method's
    wording changed.
  - D3, distance when removing: exact. Applied in the workbench (1.8.4); this skill has no search code.
  - D4 was already applied (13 Nov build).
  - The 3/6 mi search area outside ICM corridors stays the rule.
  - The workbench is the one detour tool; Route Tracer V8 is a record.
  - The Return Route guidance of a branch skill package found on Austin's Mac (10 Nov) is carried in. That package's
    SKILL.md pointed to a `ncdot-services.md` section 9 that its own package never had; section 9 is written here from
    the measured behaviour recorded on 2026-11-07, with the branch's own further claims marked as not rechecked.
- **Changed in this build:**
  - `locate.py`: D1 (`verify_also`; a tie beyond 1 signed mile is printed as "Equally near, also unable to confirm").
    A decode fix: direction digit 4 reads Southbound only on route classes 1 to 3; on other classes it reads
    Non-Inventory (NCRoutes PDF of 2026-11-07). New self-tests for both; self-tests 47 pass and `ncdot_tim.py` 40 pass.
    The ten stored scenario runs are byte-identical before and after (none has a tie).
  - `locating.md` §5: D1 replaces the open decision.
  - `ncdot-services.md`: section 8 gains the NCRoutes PDF notes; a new section 9 gives the Return Route Tool's measured
    behaviour.
  - `SKILL.md`: the Return Route checks and rules carried in, the detour tools as of 2026-11-19, and the longer
    evidence rule.
  - This file's method companion, `diversion-method.md`: the bridge-record rule, the removal rule's wording and exact
    distances, #1's 2026-11-14 set (the 2026-11-11 set kept as superseded), the search running to the carriageway ends
    and the 3/6 mi decision, and the tools as of 2026-11-19 (the 2026-11-12 state kept below as the record).
- **Not changed, still open:** the ICM decision matrix has no rows, so every ICM result is unchecked; the SOP manual's
  hand-transcribed appendices are not proofread (needs the PDF); the SOP flags of 2026-11-09 are in no tool. The WB tie
  test case has one assertion written for the 13 Nov tie report (it is kept in the round 6 kits, not in this skill); the
  D1 record says it needs rewording before that case runs on this build.
- **Lesson:** a decision left open for days keeps the text and the code apart. Here the method's removal rule, read
  literally, was not the rule the code applied, and a search run on the text's reading could not finish. When text and
  code disagree, run both readings before choosing which one to change.

## Stage 22. The ICM rows arrive, the scope narrows, and exits get a third anchor (2026-12-04)
- **Why:** stage I still described a training database with no rows and listed signal timing and trailblazers as
  results, after the center's backend was read into the Project (engine 1.1, real rows, 70 tests) and signal plans and
  trailblazers were dropped from the project's objectives. The detour record 937 work found NCDOT's HighwayExit table,
  and the incident log's I-26 zone work found I-26's exit-number jump at Asheville.
- **Changed in this build (text only):**
  - `SKILL.md`: the ICM files paragraph, the stage table's I row and Stage I name the rows, the tests (72), the coverage,
    the replay result and the scope rule; Stage I says that `DMI26E1-31` / `DMI26W31-1` run exit 1B to exit 31, so I-26 MM 2-30
    lie outside them, and that the engine now skips that jump (`NUMBERING_JUMPS`).
  - `references/ncdot-services.md` §3: HighwayExit as a third anchor for exits, with the 937 check as evidence.
  - `references/locating.md` §1: signed numbers can jump (I-26 at Asheville).
  - `references/diversion-method.md`: the ICM paragraph and "Where the tools stand" brought to 2026-12-04.
- **Not changed:** every script and fixture of the skill. In the Project the same day, the ICM engine's `find_segment`
  learned the I-26 jump: MM 2 to 30.9 no longer return `DMI26E1-31` / `DMI26W31-1`, and no other lookup changed.
- **Lesson:** a stage that says "no data yet" goes stale the day the data arrives. Update the text in the step that
  brings the data, not in a later review.

## Stage 25. The scenarios placed from NCDOT's signs, and gaps become Claude-review questions (2026-12-15)
- **What happened:** checking the project's November documents for staleness, scenario #5's APPROXIMATE position
  (I-26 EB, Henderson, MM 44, LRS 4.009) was tested against NCDOT's mile-marker signs, read live on 15 Dec: MM 44 is at
  LRS 3.526, and 4.009 lies at about signed mile 44.5. The same test on the other cards that give a mile marker moved
  #1, 2, 3, 6, 7 and 8 by up to 0.4 mi; the device anchors they had used are only known to within 0.5 mi. Workbench
  1.9.6 places those seven from the signs (L83); re-derived on the stored network, the lists of #2, #7 and #8 changed.
  The same day Austin set the rule that gaps in route rules are Claude-review questions, worked from every reachable
  source before they reach him (L84), and NCDOT's road attribute layers (travel direction, turn lanes, median, truck
  network, lanes, facility) were found to answer many of them.
- **Changed in this build (text only):** `references/scenario-check-2026-11-02.md` (positions from signs; #5 no longer
  APPROXIMATE), `references/diversion-method.md` (the objective, "Claude review, then the reviewer", "Where the tools
  stand" brought to 15 Dec), `SKILL.md` (stage 7-9 text, the files list, this stage).
- **Not changed:** every script and fixture of the skill.
- **Lesson:** a position anchored on a device is a guess within the device's spacing; where the card gives a mile
  marker, the signs settle it, so read them. And an "unanswered question" is first a list of sources still to read.

## Stage 26. The Claude review of the scenario questions, and ramps kept apart from roads they bridge (2026-12-15)
- **What happened:** asked to answer the questions, Claude worked the 32 deciding turn questions on the ten leading
  courses from NCDOT's road attribute layers and aerial imagery with the road pieces drawn over it. Two were not
  junctions: #6's ramp crossed US-21 on a bridge, and #10's ramp passed under S Holden Rd. Workbench 1.9.7 applies the
  ramp-crossing test against any road where NCDOT's bridge records (or a reviewed contact) place the two at different
  levels; tested on all 254 such contacts in the ten networks, with 30 checked on imagery. All 36 deciding questions of
  the new leading courses were settled yes; #2's rest-area course is open per DriveNC but its use as a detour is a
  policy question for the reviewer. The pass also corrected this skill's reading of RoadData 16's `OI`/`OO` (Oneway
  Inventory and Oneway Opposite, the carriageway, read from the service's domain).
- **Changed in this build (text only):** `references/diversion-method.md` (`OI`/`OO`; "Where the tools stand": 1.9.7 and
  the course lists), this stage.
- **Not changed:** every script and fixture of the skill.
- **Lesson:** a junction in the data is a claim about the ground; where a ramp's route goes on through a road, look for
  a bridge before trusting the turn. And read a coded field's domain before writing what a code means.

## Stage 30. NCDOT's truck restriction sources, and the skill kept apart from the workbench (2026-12-18)
- **What happened:** after workbench 1.9.8 looked its questions up (17 Dec, L103), 31 of 145 were left on the ten
  scenarios, 29 of them trucks on secondary roads. Austin asked whether any NCDOT server has a "Truck Route" or similar
  directory to close them. A search of every gis11 layer and every
  ArcGIS Online service name found NCDOT's truck restriction ordinances (NCTN), the light-traffic roads (RoadData 9)
  and postings on pipes and culverts as well as bridges; RoadData 13 holds only designated truck routes.
- **Found by the lookup:** two 1.9.8 YES answers were wrong: #5's courses 3 and 4 run US 64 through Hendersonville,
  where ordinance 1079826 bars trucks over 20,000 lb; #5's course 1 also uses Berkeley Rd (ordinance 1080858), and #8's
  courses 3 and 4 use Jones Sausage Rd, a light-traffic road. 1.9.9 answers all 34 truck questions (5 NO, 29 YES).
- **Then (build 18b):** a first build that day carried the workbench page in `assets/`, because Austin had said the
  skill must include it. The same evening he set the rule that the skill and the workbench are two separate products
  that address the same content: neither depends on the other, both may use the same resources (NCDOT's services, the
  route rules), nothing that makes either complete is removed, and a skill is not a bundle. Build 18b leaves the page
  out and says in `SKILL.md` that stages 7-9 run from this skill's own method. The first build was never uploaded.
- **Changed in this build:** `references/diversion-method.md` ("Where
  the tools stand", the not-in-the-data sentence, *Trucks*); `references/incident-playbook.md`;
  `references/ncdot-services.md` (truck restrictions); `SKILL.md`; this stage.
- **Lesson:** an ordinance layer can key a restriction to the highest-order route while its own mileposts belong to
  the ordinance's route; test the measures against the roads layer's geometry before matching. A skill and a tool
  that cover the same work are separate products: give each its own copy of the shared rules and sources, and never
  make one ship, call or need the other.

## Stage 31. The skill made to act: its own requests, its own detour engine, its data accounted for (2026-12-18)
- **What happened:** Austin, the same evening: "Where are the full script/code fixtures, you know? What produced the
  fixture outputs. Kind of seems important. The data alone in the skill seems inoperable and lacks instructions. All in
  all, its documentation, not functionality and direct action focused." He was right on each count: the skill's
  scripts only built URLs and read saved replies; the replies had been fetched by hand in a browser or the cloud
  fetcher and nothing in the skill could fetch them again; stages 7-9 were a method with no engine; and nothing said
  which request made which file.
- **Built:** `scripts/fetch.py` (every request the stages need, read-only, with the resend rule, paging and EPSG 2264
  built in; `--browser` writes the same requests as a console script where a proxy refuses NCDOT; a selftest against a
  local server answering with the saved replies). `scripts/detour.js`, the skill's own detour engine: a copy of the
  Project's engine as it stood on 18 Dec (graph, junction and bridge rules, turn rule, course search and ranking, quick
  routes, device read, sign and camera plan, question answers), with a command line of its own; it reads, calls and
  needs nothing outside the skill. `scripts/run_scenarios.sh` (the ten scenarios, offline and `--live`).
  `scripts/fixtures/MANIFEST.md` (for every saved file: when, which request, how it was cut, the command that makes it
  again, which test reads it, and its checksum). `SKILL.md` now opens with "Run it".
- **Checked (run):** on the ten saved networks of 18-19 Nov the engine gave the same courses, lengths, turns, legs,
  quick routes, bridge splits and search counts as the Project's engine on the same files; the ten locations rerun
  from the saved replies equal the saved report byte for byte; the fetch selftest passes (paging, the resend, 2264
  only, the browser script, a geoprocessing job). Not run: `fetch.py` against NCDOT itself (this build was made where
  the proxy refuses gis11); the requests are the ones the Project's tools send.
- **Lesson:** a skill that only describes a method and holds data it cannot regenerate is documentation. Ship the
  code that made each file, the command that remakes it, and an engine that does the work; test them from the package.

## Stage 33. The detour work split into its own skill (2026-12-19)
- **Asked:** Austin, 18 Dec 2026, 8:48 PM ET, on the installed 18d: "I think the operations got blended together as one
  when they should function properly alone. The detour additional feature should be kept separate from the base
  incident identification and logging functionality. Think of how the server organizes the endpoints used, maybe
  that'll help you". On a card he chose two skills: the incident base and the detour add-on.
- **Done:** one skill per job, as NCDOT's server keeps one service per job. `ncdot-traffic-incident-mapper` (the
  installed name) keeps identifying, locating and logging the incident, the device read, connections, the tool tests
  and maps: the roads, ITS, milepost, NCDOT_Tools and Utilities endpoints. `ncdot-incident-detour-planner` (new) takes
  a located incident (RouteID and LRS) or places a point itself (`fetch.py place`: GeometryServer project, then
  Identify Route Milepost, kept only on the named road and direction), then the network, the courses, the question
  layers (RoadData, Structures, the NCTN ordinances), ICM, the plan and its map (`plan_map.py`). Each has its own
  `fetch.py` (made from the 18d one by `make_fetch_variants.py`: the base has no detour request, the detour skill no
  locate code) and its own copies of what both use (the device read, the services notes it needs, the evidence and
  wording rules, the map builder). Neither ships, calls or needs the other.
- **Lesson:** a skill should do one job end to end, the way a service exposes one set of endpoints. A feature that
  builds on another (a detour on a located incident) takes the other's output as its input, not its code.
