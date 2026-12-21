# How this workflow was built: the full sequence, with what failed and why

This is the record of the original work (2026-10-30 to 2026-11-01, I-77 / I-485 interchange, south Charlotte), extended
by Stage 13 (2026-11-02, statewide mile-marker location), Stage 14 (2026-11-02, how a detour is chosen), Stage 15
(2026-11-05/06, bug audit), Stage 16 (2026-11-06, the method file brought up to the decided rules), Stage 17
(2026-11-06, the roads layer's passing error), Stage 18 (2026-11-12, the test returns), Stage 19 (2026-11-12/13, every
version and test round reviewed) and Stage 20 (2026-11-19, the open decisions taken). Read it
when you are about to repeat a stage, because almost every stage hit a problem that is easy to hit again. Each stage
lists: goal, what was done, what went wrong, the fix, and the lesson the skill now encodes.

## Contents
- Stage 1. Service discovery and first tool tests
- Stage 2. Handing long requests to a browser (scheduled routine)
- Stage 3. The browser that "was right there"
- Stage 4. Running the remaining tests and grading them
- Stage 5. Getting names and mileposts onto the map
- Stage 6. Fixing the missing label; decluttering by scale
- Stage 7. Reading the map: routes, neighbours, mileposts
- Stage 8. Diversion thinking (TIM)
- Stage 9. ITS inventory and device roles
- Stage 10. The ITS + detour map
- Stage 11. Corrections made along the way
- Stage 12. Packaging as a skill
- Stage 13. Locating signed mile markers statewide; log records; ten scenarios
- Stage 14. Diversion maps for the ten scenarios, and the method for choosing a detour
- Stage 15. Bug audit of the scripts and the lineage archive, and the habits behind the bugs
- Stage 16. The method file catches up with the decisions
- Stage 17. A passing server error read as "no data"
- Stage 18. The held-out test returns, checked against live data
- Stage 19. Every version and every test round reviewed, and the best of them combined
- Stage 20. The open decisions taken, and the method brought up to the workbench

---

## Stage 1. Service discovery and first tool tests (2026-10-30, by Austin)
- **Goal:** prove each public tool on `gis11.services.ncdot.gov/arcgis/rest/services/` works for one known point.
- **Done:** Return Route, Identify Route Milepost, Get Layout Templates Info, GeometryServer project and buffer all
  worked. Test point lat 35.121944, lon -80.919724 = x 1426002, y 504859 (EPSG 2264). Identify Route Milepost snapped
  it to I-77 southbound, LRS milepost 28.82, at x 1425979.64, y 504869.09, distance 24.53 ft.
- **Failed:** GeometryServer distance and Export Web Map could not run from the cloud: their GET URLs were too long for
  the cloud page fetcher.
- **Lesson:** classify every request by length before choosing how to send it (`ncdot_tim.py testplan` does this).
  The two GP tools are **asynchronous** (submitJob, poll the job, then fetch results); printing and geometry are
  synchronous. Read each task's `?f=json` first for parameter names and choice lists.

## Stage 2. Handing long requests to a browser (scheduled routine, 2026-10-31)
- **Goal:** run distance and export in the Claude desktop app's built-in browser, unattended, and report by
  notification. The prompt forbade Claude in Chrome and any fallback method.
- **Failed:** the scheduled session ran in the cloud with no link to the computer, so no `Claude_Browser` tools
  existed. The run searched for them, sent one push notification saying it could not run, and stopped, as instructed.
- **Lesson:** a scheduled task can only use the built-in browser if the task is set to require the computer ("Require
  this computer"), or if it is started from a desktop session. Search for the tools before declaring them absent, obey
  a no-fallback instruction literally, and notify once with the concrete fix.

## Stage 3. The browser that "was right there"
- **What happened:** Austin had the browser pane open in the same conversation window and asked why it was not used.
  Repeated tool searches still found no browser tools; the tools that did load were unrelated (WebFetch, Gmail, Docs,
  artifacts).
- **Lesson:** a pane visible in the user's app is not a tool in this session. Explain the gap in one plain paragraph,
  give the two ways to close it, and offer the useful fallback the instructions allow: ready-to-paste URLs the user can
  run in that pane. That kept the work moving.

## Stage 4. Running the remaining tests and grading them
- **Done:** Austin pasted three URLs into the pane and returned the responses plus a PNG screenshot and a PDF.
- **Results:** distance `{"distance":24.531157738783918}` = PASS (matches 24.53). Export PNG32 MAP_ONLY returned a
  `.png` Output_File URL = PASS. Export Letter ANSI A Landscape PDF returned a `.pdf` URL = PASS.
- **Caught on inspection, not by the status code:**
  - The 6,000 ft square extent rendered into a 4:3 image, so the server padded it: about 8,000 x 6,000 ft.
  - The PDF layout printed at 1:11,520, i.e. a ~9,600 x 6,000 ft frame.
  - The attached PDF's `_ags_` id did not match the id in the job response: it came from a different run.
  - The map had no route names at all.
- **Lesson:** a 200 response with a URL proves a file exists, nothing more. Open the file, compare the file id, compute
  the real ground coverage, and report seen vs inferred separately (`ncdot_tim.py check export` says this every time).

## Stage 5. Getting names and mileposts onto the map
- **Finding:** roads layer metadata: `hasLabels: false`, `labelingInfo: null`. The service draws no names.
- **Found:** `NCDOT_ShieldsQtr` (shields/labels), `NCDOT_MilePostHatching` (numbered ticks by scale), and roads fields
  `RouteName`, `StreetName`, `RouteID`, `BeginMp1`... .
- **Built:** a web map stacking roads + street-name labels (roads layer 0 re-added with `labelingInfo`) + milepost
  hatch + shields + a feature-collection marker and text label at the snapped point.
- **Result:** milepost numbers, street names and shields all rendered. The marker rendered; **the text label did not**.

## Stage 6. Fixing the missing label; decluttering by scale
- **Fix:** move text into its own feature-collection layer, give every feature `attributes`, set alignment/offset.
  Rendered correctly ("I-77 SB MP 28.82" beside the dot, which sat just past the 28.8 tick toward 28.9: independent
  visual confirmation of the milepost tool).
- **Declutter:** at ~1:7,680 the 0.1-mile tier draws and the interchange is crowded. Dropping street labels and forcing
  `mapOptions.scale` 1:9,000 (4:3 extent) switches to the 0.5-mile tier. An early suggestion to "widen to about 9,000
  ft" was corrected: what controls the tier is scale, not width.
- **Lesson:** `validate` now rejects mixed text/marker layers and attribute-less features, and prints the hatch tier
  for the chosen scale.

## Stage 7. Reading the map: routes, neighbours, mileposts
- **Done:** read I-77 (LRS 28.2-29.3, increasing SW) and I-485 Inner/Outer (36.5-37.4, increasing NW), the ramps
  (Exit 1, Exit 2, Exit 3 Arrowood Rd, I-77 Welcome Center), and local roads (Westinghouse Bv, Texland Bv,
  Nations Ford Rd, SR-5429), with nearest mileposts, and listed what could not be told from the image.
- **Lesson:** LRS mileposts on the hatch layer are not the signed mileposts. The exit labels (1, 2, 3) next to LRS 28.x
  were the clue; Stage 9 confirmed it.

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

## Stage 11. Corrections made along the way
- "~30 m" from the test point to camera CCTV-0I0077N0001.84 → computed **~120 ft (37 m)**.
- "Widen to ~9,000 ft" → the scale controls the hatch tier; set `mapOptions.scale`.
- C9 described as the Arrowood camera → C10 is at the Arrowood interchange.
- Every correction was stated to the user when found. Keep doing that.

## Stage 12. Packaging as a skill
- First version captured only Stages 8-10. Extended to the whole sequence on 2026-11-01, with the test suite
  (`testplan`, `check`) added to the tool and this history added as a reference.
- While extending it, Return Route submitJob was run from the cloud (230-char URL, fits the fetcher): job accepted;
  status still `esriJobExecuting` after several minutes. The cloud fetcher caches a URL for 15 minutes, so poll a job
  with a changing dummy parameter (`&_=2`, `&_=3`), which ArcGIS ignores.

## Stage 13. Locating signed mile markers statewide; log records; ten scenarios (2026-11-02)
- **Goal:** join two sources that describe the same roads: NCDOT's GIS (county-based LRS) and the TMC operator logs
  (TMCLog Access front end: county, route type, route number, direction, MM, cross street).
- **Failed first, by Claude:** said the log side "can't be built" before checking reachable sources. The schema doc from
  the database chat held one real record (Access `Paste Errors` table) and the front end's hard-coded county IDs.
  Austin caught it. Lesson: search every reachable store (docs, Drive, earlier chats) before declaring data unavailable.
- **Misdiagnosed:** refused fetches were first blamed on URL encoding (Austin's suggestion, which Claude adopted). Measuring
  showed length was the cause: ≤ 238 chars passed, ≥ 253 refused, so the limit is ~240, not the ~260-300 the skill had.
- **Found:** LRS restarts at 0 in every county; the opposite direction counts the other way; the log `MM` is the signed
  marker (the real row's MM 70 cannot be an LRS value on a 0.47-mi county route); `Counties.ID` very likely equals
  NCDOT's county code (16 hard-coded IDs split cleanly by NCDOT division).
- **Conversion, first version:** county-chain sums and fitted offsets. NC-540 offset 36.3 fitted from four exits; 15 of
  16 held-out exits within ±0.5 mi; I-40 summed over 11 counties missed by ~0.85 mi.
- **Corrected along the way, each stated to Austin when found:**
  - "Exit 3 ramp joins at LRS 3.27, so LRS and signed coincide in Mecklenburg" → weaker than stated. Ramps can join past
    their crossroad, and the skill's own device evidence shows an offset of ~0.4 near MM 1.8. The 16-exit test was
    unaffected because it used crossroad junctions.
  - The county name table in `locate.py` split "New Hanover" into two entries, shifting names after Nash. The codes were
    right, so tests on codes passed while printed names were wrong. Fixed, and a name check was added.
  - The misplaced-device check flagged exit-numbered names 1 MM apart but 1.6 mi apart (rounding). The tolerance was
    widened; a record 5.7 mi from its twin is still caught.
- **Better method found:** ITS device names carry the signed MM and records carry coordinates (two naming styles). The
  device anchor plus a roads-layer envelope query gives county, RouteIDs and LRS directly. The chain became the
  cross-check. It failed on I-73 (22.5 mi off) and broke on I-85 where I-40 shares the road.
- **Ten training scenarios** (`ATMS_Scenarios_Updated_10.8.26.pdf`, Austin expected #3 and #6 to be wrong): computed
  county disagreed with the card on #2 (I-95 MM 142: Nash, not Johnston), #3 (I-85 MM 111: Randolph, not Orange), and
  #5 (I-26 MM 44: Henderson, not Buncombe; ~4 mi past the line at Exit 40). #6 (I-77 MM 18, Charlotte) checked out on
  location. Results and device roles: `references/scenario-check-2026-11-02.md`.
- **Lesson:** the skill now has a separate module (`scripts/locate.py`, `references/locating.md`,
  `references/log-records.md`) so the testing/mapping tool stays as it was.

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

## Stage 15. Bug audit of the scripts and the lineage archive, and the habits behind the bugs (2026-11-05)
- **Asked:** build a run harness for the skill (`run-ncdot-traffic-incident-mapper`), then fix every bug in it and in
  the 2026-11-03 lineage archive, and then fix "the forward way of thinking": the county-line logic in `locate.py`
  and the habits that produced the bugs.
- **Found and fixed, each reproduced first:**
  - `locate.py --dir W` was accepted but matched no device, so warning signs came back "none". Now normalised; unknown
    values refused.
  - County lines: the side was chosen from the direction of the offset alone, and the anchor's LRS was the midpoint
    of whatever segments touched the box. I-26 MM 39.9 EB was put in Henderson though it is in Buncombe; the ten
    scenarios' LRS were off by up to 0.42 mi (counties unchanged). Now the roads query asks for measures
    (`returnM=true`), the anchor is projected onto the measured line, and a county is changed only where the walk
    passes the meeting point of two lines, reading the neighbour's measure there (it is not always 0).
  - The device query covered only the target's ten-mile name block, so MM 39.9 never fetched the Exit 40 camera
    (`I26-40E`) and fell back to an anchor near MM 37 (0.13 mi off). It now also asks for the adjacent block within
    1 mile of an edge.
  - The `urls` subcommand built its own copy of the roads query and kept the old form; the selftest checked a
    hard-coded copy of the URL rather than the one the tool printed.
  - The chain cross-check printed "None County, LRS ~None" when the kept piece of the chain didn't reach the target.
  - Archive: `replay_test.js` and `build_index.py` needed paths from the chat's container; the map test only
    finished when NCDOT was unreachable (a live success cleared the status line); the map's note gave the 0.25 mi
    parameter instead of the closed stretch actually used (whole segments); the prototype could pick a DMS named for
    I-95 to warn I-40 traffic.
- **The habits behind them, now the working rules in SKILL.md:**
  1. *Accepting what can't be understood.* Input that matches nothing was taken silently (`W`). Refuse it at the edge.
  2. *Choosing a convention where a measurement was available.* "Forward means the low-starting county", "midpoint of
     the segments", "a county starts at 0": each guessed what the service could report exactly within the URL budget.
  3. *Describing the parameter instead of the result.* The map note said what was asked for (0.25 mi), not what the
     code did (whole segments, 4.82 to 6.33).
  4. *Naming a cause before checking it.* The clash-of-names story stood for a day; a checksum would have refuted it.
  5. *Tests that can only end one way, or that test a copy.* The map test waited for the fallback only; the URL check
     measured a string that the tool no longer produced.
  6. *Trusting position over identity.* A sign near I-40 whose name says I-95 is an inventory error, not an I-40 sign.
  7. *Paths and facts from the machine it was built on.* `/home/claude/...` and a temp folder.
  8. *Fixing one copy.* The same query lived in two places; only one was fixed at first.
- **Not changed (decisions, not bugs):** the prototype's ranking (turns before distance) and its three unconfirmed
  rules. That was already out of date when written: Austin had handed both to Claude on 2026-11-03, and they were
  decided that day (see Stage 16). The audit didn't take them up, so the skill kept the 2 Nov proposal until Stage 16.
- **Follow-up (2026-11-06): stale values re-derived, last guess removed.** The ten scenario LRS values are now
  measured (`scenario-check-2026-11-02.md`, "Location by scenario"); the map's live run uses them, while its saved copy and
  replay keep the 2 Nov values and say so. Re-running the map live with the 2 Nov values gave today exactly the
  saved results, so the route changes on #1, #4, #5, #9 and #10 come from the LRS correction alone. One remnant of
  habit 2 was still in `locate.py`: the county-line warning said the side "depends on direction of offset" even
  when it had been measured. It now says "side found from measures", and says APPROXIMATE only when it guessed
  (new selftest check). Lesson: after fixing a guess, grep the messages and docs for the guess's own wording.
- **Presentation (2026-11-06, Austin's direction):** content states the verified location only. The map titles no
  longer say "card says Johnston/Orange/Buncombe", the scenario table no longer has "Card" place names or a "Stated
  place" column, and its LRS values are the measured ones (the 2 Nov estimates are kept only in this history and in
  the map's `lrs2nov` field, which the saved copy and replay need). A corrected input is reported once, separately.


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

## Stage 17. A passing server error read as "no data" (2026-11-06)
- **How it surfaced:** Austin ran request U2 (I-40 roads at the Rock Quarry Rd camera) from the test viewer. He reported
  that the URL Claude built didn't return data and that his edited one did. His URL differed in two ways: plain commas
  in `geometry`, and ymax 2731511 for 731511. Claude first proposed testing whether the commas mattered. Austin asked
  whether it was the commas in that field only, and to check.
- **Measured** in the built-in browser on his computer: neither difference mattered. Both URLs, and every variant,
  failed about one time in three with HTTP 200 and `Failed to execute query.`. Austin then said "More testing maybe".
  The further tests found:
  - the fault is limited to spatial queries on roads layer 0 (138 of 426 failed; attribute-only and ITS queries 0 of
    146);
  - re-sending clears it (75 of 75 within 3 tries);
  - the cause is unknown.
  Two controls set the rule. A field name that doesn't exist gives the same message every time, so only repetition
  tells them apart. Geometry the server can't read is ignored without an error, and the query answers statewide.
- **The bug it exposed:** `locate.py` read a saved error body as an empty roads response. It then told the operator the
  anchor "may sit off the mainline; use a different anchor or a wider box", the wrong fix for a fault that a resend
  clears. `ncdot_tim.py` already failed error bodies, but without saying which errors clear on a resend.
- **Fixed:**
  - `arcgis_error()` in `ncdot_tim.py`, shared with `locate.py`, refuses error bodies with the resend rule;
  - `locate.py` uses only roads segments within 1,000 ft of the anchor and says how many it dropped, so an
    oversized box like U2's gives the same answer and is visible;
  - selftests cover the error body, the non-resend errors and U2 as returned;
  - the ten stored scenario runs are identical before and after.
  - Evidence: `locating.md` section 8; the probe script `scripts/probe_roads_error.js`, run twice unchanged in the
    browser; fixtures in `scripts/fixtures/roads_error_2026-11-06/`.
- **Corrected along the way, each stated to Austin when found:**
  - Claude offered a single test to settle it: if the plain-comma form returned features, the commas were the cause
    and the link builder would change. Measuring showed that the commas weren't the cause and that no single run could have shown it.
  - The test viewer said that without `geometryType` the server ignores the location. That holds for a point (the
    2026-10-30 case, 62 roads statewide, reproduced as 9,224 = the statewide interstate count), not for a four-number
    envelope, which answers locally either way. `locating.md` section 6 was right. Claude's proposal to make the scripts
    print the long explicit form by default rested on that over-reading and was withdrawn.
  - The older note that distinct values with a geometry filter fail was rechecked by repetition: 13 of 13. It is a
    real limit, not this fault.
- **Lesson:** an error that arrives as HTTP 200 JSON has to be read as an error by every reader of saved responses, and
  a single failure is not a finding. Repeat it: the same request failing every time is a limit, failing sometimes is
  the server. One query answered once can't tell which, and earlier one-shot spatial results in this Project carry
  that doubt.

## Stage 18. The held-out test returns, checked against live data (2026-11-12)
- **Returned:** Austin ran the eight NCDOT requests and four rerun kits from the test viewer and sent the bundle. Every
  item's sha256 matched, every URL was the one issued, no reply was an error body. One more roads box was fetched in
  his built-in browser (first try).
- **Graded** blind by a separate agent against the cases' written assertions: the I-95 device case 7/7 in both runs;
  the I-40 locate case 5/6 in both. The I-40 failure was the tool's: it named the MM 300 camera as the verify camera
  and, in the same output, said no camera was within a mile. Both runs followed the gap line, and the grader counted
  that as overriding the tool. No old-version runs exist for these two cases.
- **Found by the live data:** the I-40 case's base inventory (saved 2 Nov) lacked the MM 290-299 name block. Live, it
  holds eight road cameras, so MM 296 is 1 mi from a camera, not 4. The case's expected answer was right for its file
  and wrong for the road. The I-95 live lists matched the case: every real record present, every injected one absent.
- **Located with the live data:** I-40 EB MM 296 is Wake, EB 10000040092 LRS ~13.88 from the MM 295 camera (13.64 to
  14.03 by the chain and two farther anchors). I-95 NB MM 140 is Nash, NB 10000095064 LRS ~15.05 (chain 15.36).
- **Changed in `locate.py`:** the verify camera must be within 1 signed mile, or the role is reported unfilled with the
  nearest camera named as such; the verify camera is no longer repeated as a queue camera; a roads reply made for
  another box is reported as that. Four new selftests on the 12 Nov replies (fixtures `returns_2026-11-12/`). The ten
  stored scenario runs were regenerated: device-role lines changed in #2, #5 and #6 (four lines), every location,
  county and LRS line is identical. `scenario-check-2026-11-02.md` already read #5 as "none within 1 mi", so it
  stands.
- **Changed in the test case:** the I-40 case's input now holds the live MM 290-299 block, its expected answer and
  three assertions were rewritten (anchor and verify MM 295, four queue cameras, warning sign MM 291); the two injected
  records stay and still discriminate. The 12 Nov reruns were graded against the first version.
- **A re-grade that measured nothing:** K3 and K4 were re-graded on the failed assertion against the new tool's output.
  Both failed again, because their notes quote the old tool's line, which the new tool no longer prints. Re-grading old
  outputs against a changed tool tests the change, not the answers. Only fresh runs can settle it.
- **Lesson:** a held-out case built from a saved file inherits that file's gaps; check a case's input against a live
  fetch of the same query before trusting its expected answer.


## Stage 19. Every version and every test round reviewed, and the best of them combined (2026-11-12/13)
- **How it surfaced:** Austin asked for the two skill-creator review pages of rounds 1 and 2 to be filled from the full
  runs and submitted, for skill-creator to set the next round's prompts and inputs from all graded rounds, for a content
  and version-drift comparison of every copy of the skill, and then for "the best from all versions".
- **Versions:** eight distinct versions exist (6 Nov pre-update to the 12 Nov build), told apart by hashing every file.
  Every line removed between versions was read: each is superseded on purpose (the 2 Nov ranking, the 2 Nov tool state,
  the Inner/Outer rule now scoped to I-485 and I-277) and its record is kept in this file, or is code replaced by its
  new form. Nothing was found that had been dropped by accident. One 6 Nov package was built with the wrong top folder
  (`skill-iter2/`) and would not install as this skill.
- **Round 5 (13 Nov):** all four distinct answers passed (I-40 6/6 twice, I-95 7/7 twice) on the 12 Nov build. The two
  runs meant as the 6 Nov baseline ran the 12 Nov build (their self-tests show the 12 Nov checks) and reused an earlier
  run's file in the same conversation, so the builds were not compared. Fresh, separate runs are set as round 6.
- **Review of rounds 1 and 2:** two of round 1's three failures were the tests' faults (an ambiguous prompt and invented
  coordinates in the device case; a strict reading of the location-wording assertion). All round 2 grades stand.
- **Drift found:** the skill described the detour tools as they stood on 6 Nov. By 12 Nov the workbench was the working
  copy, the engine had been rerun under the reference rules and the ten-scenario report replaced, and the reference
  implementation's turn rule had been adopted. The method file's "Where the tools stand" and SKILL.md's file list now
  say so; the 6 Nov state is kept below them as the record.
- **Changed in this build (13 Nov):**
  - `--route` takes 40, I-40, I40 or "Interstate 40" in `locate.py` and `ncdot_tim.py devices`, and refuses US and NC
    routes. Two round 2 runs and two round 5 runs lost their first command to "invalid int value: 'I-40'".
  - A tie for the verify camera is reported ("Also 1.0 signed mi from the incident: … a tie"). Which camera should take
    the job is not decided; the tool still takes the lower mile marker. Only reporting was changed.
  - Records left out because their position disagrees with their neighbours are listed under NOT COUNTED with the
    reason. Before, they vanished from the roles with no reason given. When two records are each other's only
    neighbour, both are flagged as "one of a pair" instead of each as the misplaced record (round 6 case K21: a sign
    moved 2 mi off I-40 took the correctly placed Harrison Ave camera out with it).
  - SKILL.md says that a camera's name suffix is a side or facing, not the direction it may serve (a round 2 run called
    it "unexplained"; locating.md already said it).
  - The method file states the reference implementation's turn rule (adopted 2026-11-11), with its 30-degree
    straight-on exception.
  - Four new self-tests, each failing on the 12 Nov code. The ten stored scenario runs are byte-identical before and
    after (none has a tie or a misplaced pair).
- **Not changed, waiting on Austin:** which camera verifies on a tie (proposal in `proposed/verify_tie_2026-11-13/`);
  the removal rule's wording and whether the 0.05 mi tie applies to removal; the bridge-record rule; the SOP manual plan.
- **Lesson:** a version is only as current as its least-current file. When the Project's tools move on, the skill's
  status text has to move with them, or a run will describe tools that no longer exist.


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

## Stage 21. The method text catches up with workbench 1.9.2, and Stage C joins the reference copy (2026-11-27)
- **Why:** the method text had fallen behind the workbench on four road-connection points (two decided 2026-11-21 for
  1.9.1, one from 1.9, one from 1.9.2), and the Project's reference copy lacked the Stage C section of 2026-11-25 that
  the installed copy carries.
- **Changed in this build:**
  - `diversion-method.md`: a one-way ramp named "A To B" ending where a bridge record splits a junction goes with the
    road it meets (bridge 910348, ramp RMP-1108, found 2026-11-25); county pieces within 60 ft are joined (untested
    tolerance); one exit, one rejoin; a same-street reversal over 150 degrees is a U-turn. "Where the tools stand"
    brought to 2026-11-27, the 19 Nov state kept as the record.
  - `SKILL.md`: built on the installed copy, so Stage C (2026-11-25) is in; the stage list names this stage.
- **Not changed:** every script and fixture. Self-tests 47 and 40 pass and the ten stored scenario runs are
  byte-identical to the 19 Nov build's. Stage C still joins within 8 m and reads no bridge records, where the workbench
  uses 6 ft and bridge records; the two were not compared.
- **Installed:** uploaded by Austin in claude.ai on 2026-11-27 (4:05 PM ET). The installed copy read back at 21:06 UTC
  and again at 21:25 UTC has the build's tree `85ce568b7463`, 56 files. This line was added to the Project's reference
  copy after the install, so that copy's process-history differs from the installed package by this entry alone.
- **Lesson:** a copy installed by hand can move ahead of the record. Compare the installed tree with the recorded one
  before building, and build on the newer one.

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

## Stage 23. NCDOT's own signs and exits, read live, correct the exit list (2026-12-14)
- **What happened:** a sweep of the whole gis11 server keyed on the 170 interstate county routes found NCDOT's exit
  table live on a map service, and feeding those routes into NCDOT's mile-marker sign layers gave each exit's signed
  milepost from the signs. The TMC exit list (Wikipedia, 4 Nov) had I-85 from Orange to Warren about 1 mi high and
  I-295 in Cumberland about 1.4 mi low; 46 exits were corrected in the incident log (L75).
- **Changed in this build (text only):** `references/ncdot-services.md` §2 (ask for 4269 or 2264, not 4326) and §3
  (the exit table is live; the signs as a fourth anchor, and where they cannot be trusted).
- **Not changed:** every script and fixture.
- **Lesson:** a "not available" note is a claim about a moment. Recheck it when a wider search runs.

## Stage 24. Comparing routes: both carriageways, and offsets are not projection (2026-12-14)
- **What happened:** finding route junctions from the Interstates layer's own geometry, the first pass compared
  inventory side to inventory side and reported I-73/I-74 as two lines 34 to 150 ft apart and I-26 as 684 ft from
  I-240. Austin asked whether projection caused it. It did not (one pull, one transform), and it was not missing data:
  on a concurrency the routes' inventory sides do not line up (I-74 inventory 6 lies on I-73 inventory 0). Matched
  against both carriageways, every route end meets another route at 0 ft and the concurrencies match within 15 ft.
- **Changed in this build (text only):** `references/ncdot-services.md` §8, "Comparing two routes with each other".
- **Lesson:** a gap between two features of one pull is a claim to test against the other carriageway before it is
  reported, and a filter or ID range given as an example stands for the method, not only for that range.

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

## Stage 27. Identify Route Milepost on live event points, and its answers graded (2026-12-15)
- **What happened:** Austin asked for a separate test: give live event coordinates an official RouteID and milepost
  with the Identify Route Milepost Using Point Tool, on a sample. Run on 27 DriveNC events (ledger L92,
  `proposed/identify_route_milepost_events_2026-12-15/`): 23 came back on the event's road, direction and county. The
  other four were an exit ramp 1 ft nearer than the mainline, two pins off the named interstate (3 mi; 2,190 ft past
  I-587's recorded end) and one on the other carriageway. The tool answers for the nearest route of any class within
  about 100 ft (its message says 50 ft), snaps the point, and fills the segment fields for one point per job. Austin
  then asked that what is found be applied where it resides, not only stated.
- **Changed in this build:** `scripts/ncdot_tim.py` (`check milepost --expect-route --expect-dir`, `route_label`, T3's
  note, seven selftest checks on a new fixture `scripts/fixtures/milepost_events_2026-12-15.json` cut from the run);
  `references/ncdot-services.md` §1 and new §10; `references/incident-playbook.md` step 2; `SKILL.md` Stage 3; this
  stage. Applied outside the skill the same day: incident log typed-coordinates check, geometry map popup.
- **Lesson:** a lookup that returns "the nearest thing" is only an answer once it is checked against what was asked for.

## Stage 28. Return Route and Identify Route Milepost together (2026-12-15)
- **What happened:** Austin asked for a test of the Return Route Tool like the Identify one, whether the two can work
  together, and the apps updated to match. Run on the same 27 DriveNC events (ledger L94,
  `proposed/return_route_events_2026-12-15/`): read with `returnM=true`, Return Route carries the LRS measure at every
  vertex, and the measure at a pin's projection equalled the milepost tool's answer at that spot on all 43 spots on
  the named road. Projecting the pin onto the named road first, then asking the milepost tool there, fixed both wrong
  answers of the milepost tool alone (exit ramp, other carriageway) and refused the two pins that are off the road.
- **Changed in this build:** `scripts/ncdot_tim.py` (`snap` subcommand, `route_snap`, `snap_report`, T4's note, five
  selftest checks on a new fixture `scripts/fixtures/return_route_events_2026-12-15.json` cut from the run);
  `references/ncdot-services.md` §1, §9 and new §11; `references/incident-playbook.md` step 2; `SKILL.md` Stage 3; this
  stage. Applied outside the skill the same day: the geometry map places its input point on each named route.
- **Lesson:** a tool's result can hold more than its fields say (here the measures); read the full geometry before
  deciding what a tool can and cannot do.

## Stage 29. Return Route's codes read from its own job SQL, and the geometry map shipped as the test page (2026-12-16)
- **What happened:** Austin pointed out that the Return Route jobs' status messages carry the SQL the tool ran
  (county code, then the class, number and qualifier codes matched in any of Route1-Route6). One job per class and
  qualifier choice read every code; three more settled the ramp question that had stood unrechecked since 10 Nov
  (ledger L96). The roads layer was then measured against Return Route: same M at all 42 carriageway spots.
- **Changed in this build:** `scripts/ncdot_tim.py` (`ROUTE_CLASS_CODE`, `ROUTE_QUAL_CODE`, `route_sql`,
  `sql_against`, `check gpjob --expect-request`, T4's note, three selftest checks); `references/ncdot-services.md` §9
  and §11; `SKILL.md` Stages 1 and 3; this stage; new `assets/ncdot_geometry_map_offline.html`, the geometry map, which
  now checks each Return Route job's SQL and sends qualified routes. Applied outside the skill the same day: the
  incident log places typed coordinates on the entry's road with RouteID and milepost from the roads layer, and
  refuses a point more than 100 ft away.
- **Lesson:** a tool's own messages can state its internals exactly; read them before inferring codes from outputs.
- **Then (16b, ledger L97):** Austin found the map's form still free text where the other apps use lists. The county
  and each route's class and qualifier are now chosen from the tool's own lists (ramp types shown but not choosable),
  and the number field offers the routes the roads layer has in the county for that class, read from all six route
  slots and paged (Wake has 4,137 secondary route numbers); the form says when a route or qualifier is not in the county.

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

## Stage 32. SKILL.md made to read as a skill (2026-12-19, build 18d)
- **Asked:** Austin, 18 Dec 2026, 8:38 PM ET, on the installed 18c: "The newly installed skill doesn't read as a skill.
  No trigger description, etc."
- **Found (read):** the frontmatter was valid (name and description), but the description began "End-to-end work with
  NCDOT's public ArcGIS services" and its "Use whenever ..." clause started after about 520 characters, past the
  roughly 250 characters that skill lists show; the body opened with how the work was built, then a 100-line catalog of
  files, half of them in the user's Project rather than the skill, before any instruction.
- **Changed:** a description that starts "Use when ..." and names the triggers first (same coverage, 844 bytes); a body
  in the order a skill is used: what it does, when to use it and when not, the checks to run first, a job table
  (job, command, reference), steps per job, the rules for every job, reporting, the files, the example. Stage C moved to
  `references/connections.md`; the Project-only material (ICM engine, workbench, `detour_engine/`, SOP manual location)
  and the history index moved to `references/project-context.md`. Nothing that makes the skill complete was removed.
- **Lesson:** a skill is read first by its description and first screen. Put the trigger in the first sentence of the
  description, and instructions, not history or catalogs, at the top of the body.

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
