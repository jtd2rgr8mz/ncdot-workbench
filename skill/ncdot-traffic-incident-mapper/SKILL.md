---
name: "ncdot-traffic-incident-mapper"
description: "End-to-end work with NCDOT's public ArcGIS services (gis11.services.ncdot.gov) - testing the tools (Return Route, Identify Route Milepost, GeometryServer, layout templates, Export Web Map), running long requests through a real browser or scheduled routine, building and reading maps with shields, mileposts and labels, turning them into incident diversion plans with the right CCTV cameras and message signs, and placing a route + direction + mile marker (incident report, TMC log row, scenario card) on the network with county, RouteID, LRS and nearby devices. Use whenever the user mentions NCDOT GIS or ArcGIS REST, NC State Plane / EPSG 2264, mileposts, mile markers or LRS on NC roads, the printing form, NC ITS devices (CCTV, DMS), detours, ICM routes or the ICM response database, traffic incident management, TMC operator logs, a crash or closure on an NC route, or whether a stated county or location is right - even if they only paste a lat/lon, a URL, a JSON response, a map or a scenario card."
---

# NCDOT traffic incident mapper

This skill covers a whole line of work that was built up in stages: test the public tools, get the long requests
through a real browser, make maps that actually show names and mileposts, read them, plan diversions, ground the plan
in real ITS devices, and map that plan. A separate stage (L) places a route + direction + signed mile marker, such as
an incident report, a TMC log row or a training scenario, on the network. Another (I) asks whether an agency ICM
response applies to that incident at all. Users enter at any stage. Find their stage,
check what the earlier stages would have established, and go from there.

The work is only valuable if every claim traces to something observed or computed. Each stage below was shaped by a
failure that looked like success at first (a file URL that wasn't the right file, a label that silently didn't draw, a
milepost in the wrong system). Keep those checks; they are the point.

## Files
Two modules in the skill, plus ICM response material kept outside it (below). Load only the one the stage needs.
`locate.py` imports three things from `ncdot_tim.py`: the projection, the device read (`device_read`) and the reading
of ArcGIS error bodies (`arcgis_error`), so both modules judge devices and server errors the same way.

**Testing and mapping (stages 1-9)**
- `scripts/ncdot_tim.py`: offline tool, no network. Run `python3 scripts/ncdot_tim.py selftest` once per session.
  Subcommands: `point` (lat/lon ↔ EPSG 2264), `testplan` (the full tool test suite with channel per request),
  `check` (grade a saved response), `urls` (device query, metadata, distance), `devices` (parse ITS inventory, flag
  data problems), `webmap` / `validate` (build and check Web_Map_as_JSON).
- `references/ncdot-services.md`: services, parameters, fields and their codes, RouteIDs, segment chains, scale ranges,
  the Return Route Tool's measured behaviour (section 9), form quirks, access limits, known data problems.
- `references/testing-protocol.md`: how to run, grade and report the tool tests.
- `references/browser-and-routines.md`: built-in browser vs other browsers, scheduled runs, notifications, the
  "I can see the browser" diagnosis.
- `references/diversion-method.md`: how a detour is chosen. It covers every real course, the rules that remove the rest
  (including the ramp junction-vs-crossing rule), the device read, the measures and ranking decided 2026-11-03, the
  reviewer flags and detour/alternate labels taken from the NCDOT Control Room SOP manual on 2026-11-09 (road class
  band, toll roads, other checks), the ICM-first rule, the search area, the operations map's role, reviewer questions,
  and where the tools stand. Governs stages 7-9.
- `references/incident-playbook.md`: scenarios, device roles (including the manual's message-sign set, §4a), escalation,
  evidence discipline, and the manual's operator wording and direction naming (Inner/Outer only for I-485 and I-277).
- The SOP manual itself is saved in the "transport" Project under `sop_manual/` (`MANIFEST.md` lists it); the rules taken
  from it are summarized in the Project doc `claude/ncdot_sop_manual_requirements_2026-11-09.md`.

**Locating (stage L)**
- `scripts/locate.py`: offline. Signed mile marker → device anchor → county, RouteIDs, LRS, point, verify camera,
  upstream warning signs, gaps. Subcommands `urls`, `anchors`, `locate`, `chain`, `decode`, `selftest`.
- `references/locating.md`: the two mile-marker systems, device anchors, county chains, direction rules, how far to
  rely on a result, query patterns that fit the fetcher, inventory problems, and the server's passing
  `Failed to execute query.` error and ignored locations (section 8, measured 2026-11-06).
- `scripts/probe_roads_error.js`: run in a browser tab on the server to re-measure that error (under a minute,
  read-only). Saved outputs and the error body: `scripts/fixtures/roads_error_2026-11-06/`.
- `references/log-records.md`: TMC log fields → NCDOT keys (county codes, signed MM), with the one real record tested.
- `references/scenario-check-2026-11-02.md`: worked example, ten training scenarios (three wrong counties found).

**ICM response (stage I) - kept in the "transport" Project, not inside this skill**
- Project docs: `icm_engine/icm_matrix.py` (decision-matrix engine 1.1; reads CSVs that use the original Access field
  names; `find_segment` takes `mm_system`, default `signed`, and refuses `lrs`), the matrix rows in `icm_engine/data/`
  (extracted 2026-12-04 from the center's ICM Response Database backend, phone numbers removed: 101 segments, each
  direction separate, 14,009 decisions, 256 alternate routes, 3,539 sign rows), `icm_engine/icm_schema.sql` with its
  SQLite and with-forms variants, the tests (72: `test_icm_matrix.py` 11 on invented fixtures,
  `test_icm_schema_sqlite.py` 35, `test_icm_schema_variants.py` 14, `test_icm_real_data.py` 12 on the real rows), and
  `icm_response_database_frontend.md` (what the front end does, and in §12 how the backend was read and checked). If
  working outside that Project, ask the user for these.
- The backend is the operational copy: replaying its 11,361 logged responses through the engine reproduced 2,164 of
  the 2,167 logged in 2026. Coverage: I-26 (exits 1-54), I-40 (259-270 and 298-319), I-85 (10-32), I-95 (10-87).
  Anywhere else the answer is "no ICM segment", not "unchecked".
- Out of scope (decided 2026-12-04): signal timing plans and changeable trailblazers. Their tables were extracted but
  are not read or reported. Turn-by-turn text for a detour comes from the finalized detour (the workbench's course),
  not from the backend's alternate-route text.

**Detour engine (stages 7-9) - also kept in the "transport" Project**
- The working copy is the workbench, `unified/ncdot_detour_workbench.html` (course search, ranking, reviewer questions,
  bridge records, router and tracer, incident plan with the 20/10 sign set, live NCDOT loading, saved views, map
  capture, KMZ, distance measure). It is the one detour tool: Route Tracer V8 is a record since 2026-11-19. The
  Project's `claude/index.md` says which copy of each tool is current.
- Project docs under `detour_engine/`: `replay_harness.js` (offline replay of the ten scenarios from the lineage
  archive's captured responses), `build_report.py` (ranking and report), `patch_node.js` / `patch_node_grid.js`
  (ramp-crossing fix) and `junction_check.py` (independent check of that fix). Rerun on 2026-11-11 under the reference
  rules; it produced `claude/ncdot_ten_scenario_detours_2026-11-11.md`. It has been a record since 2026-11-14: it can't
  read bridge records. The report `claude/ncdot_ten_scenario_detours_2026-11-14.md` (the workbench's engine, live
  data) shows how each rule changes the results, at the old positions; the current course lists, on workbench 1.9.6
  with the scenarios placed from NCDOT's mile-marker signs (15 Dec), are in
  `proposed/scenario_positions_from_signs_2026-12-15/`. See "Where the tools stand" in diversion-method.

**All stages**
- `references/process-history.md`: how the work was built and what broke and why, stage by stage. Stage 13 is
  locating, 14 the diversion method, 15 the bug audit, 16 bringing the method file up to the decided rules, 17
  the roads layer's passing server error, 18 the held-out test returns checked against live data, 19 the review of
  every version and test round, 20 the 19 Nov build (decisions D1 to D3, the Return Route Tool and the NCRoutes
  field codes, and the method text brought up to the workbench), 21 the 27 Nov build (the method text brought up
  to workbench 1.9.2, Stage C carried into the record), 22 the 4 Dec build (the ICM rows, the scope rule, the
  I-26 numbering jump, and NCDOT's HighwayExit table as a third anchor), 23 NCDOT's signs and exit table read live
  (14 Dec), 24 comparing routes on both carriageways (14 Dec), 25 the scenarios placed from the signs and the
  Claude-review rule for gaps in route rules (15 Dec), 26 the Claude review of the scenario questions, which found
  ramps joined to roads they bridge (workbench 1.9.7, 15 Dec), 27 Identify Route Milepost on live event points, 28
  Return Route with it, and 29 Return Route's codes read from its job SQL and the geometry map shipped as the
  test page (16 Dec).
  Skim the stage you are about to repeat.

## Stage map
| Stage | User is asking... | Do | Read |
|---|---|---|---|
| 1 Discover & test | "test these tools", "does X still work", a list of tool URLs | `testplan`, run, `check`, report | testing-protocol, ncdot-services §1 |
| 2 Long requests | "run it in the browser", a scheduled task, "too long for the fetcher" | pick the channel; browser or user paste; notify if unattended | browser-and-routines |
| 3 Grade results | pasted JSON, a PNG/PDF, "did it pass?" | `check`, then look at the file yourself | testing-protocol §3 |
| 4 Enrich the map | "add route names / mile markers / labels" | `webmap` with shields, mileposts, street labels, markers | ncdot-services §4 |
| 5 Fix & declutter | "label is missing", "too busy" | separate text layer; choose scale tier | process-history stages 5-6 |
| 6 Read the map | "what routes / roads / mileposts are shown?" | seen vs inferred read-out, both milepost systems | ncdot-services §3 |
| 7 Plan diversions | "how would we divert if there's a crash?" | every real course → rank → best course + reviewer questions, per direction and ramp | diversion-method, incident-playbook |
| 8 Devices | "which cameras / signs could we use?" | ITS query → `devices` → roles and gaps | incident-playbook §4 and §4a, ncdot-services §5 |
| 9 Map the plan | "map it", "show the detour" | `webmap` with devices and corridors; check connectivity | ncdot-services §4 |
| C Connections | "which counties does this road cross", "where do these two roads connect", "add county to these road records", a list of road or ramp names to check | county per junction and per route segment, never per road name; ramp trace by geometry; county chains with gaps | this file, "Stage C" |
| L Locate | "where is I-95 MM 142", a scenario card, a log row, "is this county right?" | `locate.py urls` → save → `locate` with `--roads` | locating, log-records |
| I ICM response | "does the ICM plan apply", an incident with route, direction, mile marker, lanes closed, duration | Locate first; then the decision matrix (engine and rows in the Project docs); say which conditions were checked | the Project's ICM write-up |

## Stage 1. Discover and test the tools
Read the services directory and each task's `?f=json` before calling it: parameter names, choice lists, defaults, and
whether it is synchronous (`/execute`) or asynchronous (`/submitJob`, poll, `results/<param>`). Then:
```
python3 scripts/ncdot_tim.py testplan --lat <lat> --lon <lon> [--xy X Y] [--snapped X Y]
```
The plan covers discovery, project, buffer, Identify Route Milepost, Return Route, layout templates, distance, and
bare PNG / Letter PDF exports, each with its expected result and the channel it needs. Use the exact 2264 coordinates
the other tools used (`--xy`); a rounded lat/lon moves the point by tenths of a foot and changes the distance. When the
test is Return Route, read `references/ncdot-services.md` section 9 first: its defaults run silently, its length counts
both directions of a divided road, and it cannot return ramps, rest areas or non-mainline pieces.

To see the tools work on a map, open `assets/ncdot_geometry_map_offline.html` in a browser that can reach gis11 (the
user's own browser, or the built-in browser on a page it can load; a page opened from a file cannot be run by the
built-in browser). Give it a point ("lat, lon" can be pasted), and optionally a county and routes, chosen from the
Return Route tool's own lists (route numbers offered from the routes NCDOT's roads layer has in that county): it runs GeometryServer project and buffer, the
roads layer, Identify Route Milepost, Return Route (submitted in 2264, read with `returnM=true`) and the attribute
and device layers, logs every request with its result, and draws them. Empty county and route boxes are filled from
the milepost tool's answer (qualified routes too, by the codes in section 9); each Return Route job's SQL is checked
against the request, and the point is placed on each named route by the method of section 11. "Show saved results"
draws a stored run with no connection. It is the visual tool-test page, not an operating tool.

## Stage 2. Get long requests through
Short requests (≤ ~240 chars; measured 2026-11-02, the skill previously said ~260) go through the cloud fetcher.
Longer ones need a real browser: the built-in browser if its tools are present, otherwise the user pastes URLs (≤ ~3,000 chars) or fills the HTML form (anything longer). Never
retry a refused fetch with curl or a script. Move large data between a tab and the workspace through saved tool
returns in slices of ≤240,000 characters with a hash per slice, never by copying it by hand (a hand copy corrupted a
page injection on 2026-11-02). If the user named a browser, use only that one; if it is missing, say so
and stop. If they say they can see the browser but you have no tools, explain why (their pane, not linked to this
session) and offer the paste route. Unattended runs report through one notification. Details: browser-and-routines.

## Stage 3. Grade what comes back
`python3 scripts/ncdot_tim.py check <kind> <saved-response.json> [--expect ...]` for distance, project, buffer, gpjob,
milepost, route, layouts, export. A passing `check export` only proves a file exists. A saved ArcGIS error body is
never an answer. `Failed to execute query.` on a spatial roads query is a passing server fault (about 1 in 3): send
the same URL again, up to 5 times. Five in a row means the request is wrong (`references/locating.md` §8). Then:
- open the image; render PDFs (`pdftoppm -r 100 -png`) and look at them,
- match the file's `_ags_` id to the response,
- compute real coverage (4:3 padding of a square extent; layout scale),
- cross-check tools: distance = milepost tool's Distance; the snapped point sits between the right milepost ticks,
- Identify Route Milepost answers for the nearest route of any class (ramps included) within about 100 ft. Send one
  point per job, and grade each answer against the road and direction the event names: `check milepost <results.json>
  --expect-route I-77 --expect-dir S` fails a ramp, another road or the other carriageway (ncdot-services §10),
- to put a pin on the road the event names, use Return Route for that road and county (`env:outSR=2264`, results read
  with `returnM=true`), project the pin with `ncdot_tim.py snap <results.json> --x --y`, and run the milepost tool at
  each projected spot it prints; a pin more than 100 ft from the road is reported, never moved (ncdot-services §11),
- Return Route: `check gpjob <status.json> --expect-request 'Wake|US Route|1|Business Route'` reads the SQL in the
  job's messages and fails when the county, class, number or qualifier code it searched is not the one asked
  (ncdot-services §9 lists the codes),
- Return Route: `check route` shows a feature came back, not that its length is the road's length. Compare the part
  count with the same route's feature count on the roads layer (one per direction on a divided road) before quoting
  miles, and say which figure you used.

## Stage 4. Put names and mileposts on the map
The roads layer draws no labels. Build a config and run
`python3 scripts/ncdot_tim.py webmap config.json --out webmap.json [--url url.txt --format PNG32]`.
Options (see `build_webmap` docstring): `shields`, `mileposts`, `street_labels`, `points` (crash/test marker with
label), `devices`, `corridors`, `scale`. Explain how to submit: GET if short; otherwise the HTML form, with **Format**
set to the wanted file type and the separate response-format dropdown set to JSON (leaving Format at default gives PDF).

## Stage 5. Fix and declutter
`validate` blocks the label setups that silently failed (text mixed with markers, features without attributes) and
prints the milepost tier for the chosen scale: ~1:7,700 → 0.1-mile numbers (busy); 1:8,000-15,000 → 0.5-mile; up to
1:100,000 → 1-mile. Declutter by dropping street labels and setting `scale`, not by guessing a width.

## Stage 6. Read the map
Report the main routes (with direction and milepost range), adjacent ramps and roads, and nearest mileposts to the
point of interest. Name the milepost system every time: LRS measure (hatch layer, milepost tool, e.g. I-77 SB 28.82;
restarts at 0 in each county, opposite direction counts the other way) vs signed milepost/exit (device names, ramp
names, e.g. MM ~1.8, Exit 2). List what the image cannot tell you.

## Stage L. Locate a signed mile marker (or a log row)
Run `python3 scripts/locate.py selftest`, then follow `references/locating.md` (`--route` takes the interstate number,
as 40 or I-40): `urls --route R --mm M` → save the
device response → `locate its.json --route R --mm M --dir D` → save the roads envelope it prints → rerun with `--roads`
(and `--chain` for a cross-check). If the roads file is an error body, `locate` refuses it: send the same URL again
(locating.md §8). Use the device anchor's answer; treat the county chain as a cross-check (it drifts
and can fail outright, as on I-73). Report a stated county that disagrees with the computed one as a finding. For TMC
log rows, map the fields first (`references/log-records.md`). Don't use the Return Route Tool to look up ramps or rest
areas: it can't return them (ncdot-services section 9). Use the roads layer, or the Identify Route Milepost tool on a
point. Near a county line the RouteID's county is the maintaining county; check `LocCntyCode` before reporting a stated
county as wrong (ncdot-services section 8).

## Stage I. Does an agency ICM response apply?
The center's ICM Response Database answers this from route + direction + a mile-marker segment, then lanes closed,
the expected-duration bucket, the segment's own queue question and its answer, time of day (per-segment peak windows)
and weekday/weekend. The result is an alternate route with its sign scenario and towing, or "None", which means no ICM
response and the ordinary incident procedures apply (signal plans and trailblazers are out of scope, see Files).
Locate the incident first (stage L), then look up the segment: a mile marker on a shared segment end matches two
segments, so show both. The engine and the rows in the Project docs do the lookup and the resolve. Say which
conditions were given and which were assumed (a queue answer or a duration nobody stated is an assumption).
Check the segment against the exit list, not only its mile-marker range: I-26's `DMI26E1-31` / `DMI26W31-1` run
from exit 1B (NC 191) to exit 31 (I-40), where I-26's exit numbers jump from 1C to 31B, so I-26 MM 2-30 (west
Asheville, Weaverville, Madison County) are not in them. The engine knows this jump (`NUMBERING_JUMPS`, 2026-12-04)
and returns no segment there; any other jump found goes in that table.

## Stages 7-9. Plan, devices, map the plan
If the incident is given as route + direction + mile marker, run Stage L first: it fixes the place and lists the
verify camera, upstream signs and gaps that stage 8 builds on. The goal is the best detour, found by laying out every
real course and nothing that isn't one (`references/diversion-method.md`): remove options with no reality or value (a
road not connected to the affected carriageway can't be the detour). Count only working cameras at road locations (the
device read), and rank what remains: a sign upstream of the exit first, then added distance (within 0.05 mi counts as
equal), then fewer turns, then fewer turns without a camera. Turn what the data can't settle into Claude-review
questions on the leading course: Claude works each one from the sources listed in diversion-method ("Claude review, then
the reviewer") and passes to the reviewer only what those sources leave unsettled, saying what it tried; a gap is never
reported as a route failure (Austin, 15 Dec 2026). A "no" from the reviewer removes that movement or ramp from every course and the search runs again,
so the next course leads. The SOP manual's road class band, toll, and other checks are reviewer flags on a course, not
measures, and each course is labelled "detour" or "alternate" by the manual's triggers (diversion-method, "Flags from the
SOP manual"). Then follow `references/incident-playbook.md` for the scenario table per direction and per
system ramp, escalation by duration, and signal coordination with the local owner.
Where an agency ICM route covers the incident's stretch and direction, covering it is not enough: it leads only if the
ICM decision matrix returns it for the incident's conditions (stage I), and "None" means the ordinary method applies.
Outside the Project, where the rows can't be read, say the conditions are unchecked. An agency route that does apply must still pass
the rules on live road data, and live NCDOT data wins where it disagrees with the operations map or the matrix.
For devices: `urls --lat --lon --radius-ft` gives a short envelope query; save the response and run
`devices resp.json --lat --lon --route N --emit devices.json`. The tool applies the device read (`device_read` in
`ncdot_tim.py`, which `locate.py` shares). Its "Use" column says whether each camera or sign counts, and each one that
doesn't gets a "device read:" flag with the reason: control-room equipment, a camera sited elsewhere, OFFLINE, a non-camera
DeviceType, or a sign naming another interstate (that check needs `--route`). `--emit` writes only what counts unless
`--all-devices` is given. A camera's name suffix (N/S/E/W/M after the mile marker) gives a side or facing, not the
direction it may serve: a W-suffixed camera can still watch an EB exit, and whether it can is a reviewer question.
`locate.py` lists every record it left out, with the reason, including records whose position disagrees with their
neighbours; when two records are each other's only neighbour it says one of them is misplaced without blaming either,
so compare both with devices further along before choosing. On a tie for the verify camera it names both.
Carry every flag into the report, give each camera and sign one job, and name gaps (no
upstream DMS in a direction, uncovered detour junctions, shared comms hubs).
The tool returns the signs upstream of the exit; it does not build the manual's full message-sign set (signs in the
affected area, at key decision points, and the 20/10 rule by expected duration). Build that set by hand from the
devices list as `references/incident-playbook.md` §4a describes, and say that it was built by hand.
Map it with `webmap` (`devices` + `corridors` using RouteID `definitionExpression`s). Where highlighted corridors touch
on the rendered map, the reviewer can see the detour connect. Crossings without a camera are reviewer questions, not
settled junctions.

## Stage C. Junctions and county chains (built and rerun 2026-11-25)
Purpose: attach counties and connections to road or ramp records. A road crosses many counties and can continue past a
state line; two roads can meet more than once. So a road name, or a pair of names, never identifies one place. Give each
junction its own ID, point, counties and ramp movements, and each route an ordered list of county segments per direction.

**Data** (`NCDOT_StateMaintainedRoadsQtr/MapServer/0/query`, from a browser tab on that host):
- `RouteClass` values are strings (`IN ('80','82')`; unquoted numbers error). Ramp RouteIDs start with 8. Last three
  digits are the maintaining county; use `LocCntyCode` for where the road is (it can be blank).
- Page every pull: POST with `orderByFields=OBJECTID` and `resultOffset`. A single capped request silently dropped part
  of a multi-county ramp query. Statewide ramps were 11,097 segments.
- `BeginFeatureID` / `EndFeatureID`: BC+county = county line, BS+state = state line (BS000903 TN, BS000904 VA),
  DEAD-END can still be a state line (I-26 at South Carolina).
- Return big objects from the tab as base64 gzip slices of about 224,000 characters with a SHA-256; oversized returns are
  saved to files, so they can be rejoined exactly without hand copying.

**County chain:** order county route IDs by following BC codes. Add up each segment's own length; do NOT take last
milepost minus first. List every measure hole over 0.01 mi. First-minus-last reported 28 Buncombe miles of I-26 where
about 10 are coded: an 18.2 mi stretch near Asheville is not named I-26 in the layer.

**Connections between roads A and B:**
1. Candidate places: where A and B mainlines come within 50 m (cluster at 1.5 km). Add ramp-only interchanges by hand
   as extra points.
2. Pull everything in a box about 0.08 x 0.064 degrees around each.
3. Start from every ramp whose first point is on A. Follow it; branch onto a ramp that begins at one of its nodes, or
   that its end lands on. Accept B only where a ramp's LAST point lands on B (including where the ramp turns into B at a
   county line). Run both orders.
4. Tolerance used: 8 m, with a 20 m rerun to see what changes. This is looser than the 6 ft stand-in below and was not
   compared with it.
5. A contact point with no traced movement is reported as untraced, not dropped.
6. A ramp's first bearing gives source travel direction only on a freeway-like source; at a surface-road junction leave
   the source direction unknown.
7. If a record names a movement that does not exist, check which road the ramps do reach (I-40 East to "I-540 West"
   ends on NC-540 westbound).

**Approaches that failed (don't repeat):**
| Tried | Why it failed |
|---|---|
| Match ramp StreetName text | misses and mislabels movements |
| BeginFeatureID on A and EndFeatureID on B for one ramp | misses chains of several ramps |
| Search any ramp segment that touches B | a ramp crossing a road counted as joining it (RMP-6121 matched to I-540 West; it ends eastbound) |
| Require the chain's first segment to begin on A's route ID and last to end on B's | misses entrances that branch off exit ramps and continuations over county lines |
| County list per road name | loses order, repeats and which junction was meant |

**Script:** `road_connections.js` (`RT.connect(whereA, whereB, {extra})`, `RT.chain(name)`) is in the session bundle
`nc_road_route_bundle_2026-11-25.zip`, with the run log, raw pulls and replay checks; it is not part of this skill. Ask
for the bundle, or rewrite from the steps above. Its movements matched the original trace on 7 road pairs, both with
the earlier candidate points and in a cold run without them (2026-11-25). Report county codes as names, and say that
results come from map line geometry, not from signs.

## Working rules (every stage; from the 2026-11-05/06 bug audit, process-history Stage 15)
- **Refuse what you can't interpret.** Validate inputs at the edge (directions, RouteIDs, units); never let an
  unknown value fall through to "none found".
- **Measure before you assume.** If the service can return the quantity (M values, geometry, a field), ask for it
  within the URL budget rather than inferring it from a convention ("starts at 0", "midpoint", "forward = this side").
  When you must approximate, label the result APPROXIMATE in the output, and test the case next to the boundary.
- **Report what was used, not what was asked for.** Notes and summaries are computed from the run's state.
- **A cause is a hypothesis until checked.** Verify with a checksum, a reproduction or a diff before recording it.
- **Every test ends on every outcome and says which one ran;** test the value the tool emits, not a copy of it.
- **Cross-check position against identity:** a device near the route whose name or description says another route
  is an inventory error.
- **No machine-bound paths;** resolve relative to the script and fall back to copies in the bundle.
- **Fix every copy:** grep for the pattern before calling a fix done.
- **State the verified location, not the stated one.** Titles, tables and maps carry the computed county, RouteID
  and LRS only, never "X; card says Y". A corrected input gets one separate "location corrected" line, nothing more.
- **Fixing a method makes the values it produced stale.** Re-derive every stored value that came from the old
  method (pages, tables, fixtures, messages that state the old reasoning), or label it with its method and date.
  Show that the change comes from the fix, not from newer data: rerun once with the old values on today's data.

## Relations inferred from a stand-in (every stage; from the 2026-11-05 relations register)
Every tool here turns one kind of record into a claim about something else, and the stand-in is right often enough
that its errors look like details. Before a result rests on one of these relations, name the record that actually
defines it. If you only used the stand-in, say so.
- **Two roads connect:** segment ends within 6 ft is the stand-in. For a ramp and an interstate, the ramp's own route
  must begin or end there; a ramp whose route continues across the interstate's line is crossing it. For surface roads,
  at-grade versus overpass isn't in the roads layer: NCDOT's bridge records say where one road passes over another
  (the workbench reads them since 2026-11-14), and where no record covers a junction it is a reviewer question.
- **Signed mile marker vs LRS:** they are different numbers, and printed exit-list mileposts are a third. Convert
  through device anchors, not a constant offset: on I-77 SB the offset held within about 0.1 mi across Exits 16-19 but
  drifted about 0.7 mi by Exit 23. Tag every mile-marker value with its system.
- **Reach against the flow** (a wrong-way driver): the entrances ahead of the driver are ramps whose route *ends* on
  that carriageway. A ramp that only touches it and continues across doesn't count (I-77 SB at MM 18: RMP-6021, 6024
  and 6025 are crossings, not entrances). Ranking by distance gives geometric reach, not likelihood.
- **A turn, or leaving a road:** a change of street name and a ramp longer than 264 ft, not a change of route number
  or any ramp piece (the reference form, with the 30-degree straight-on exception, is in diversion-method "Turns").
- **Same carriageway:** continuity of measure plus the decoded route number and direction, not the RouteID alone,
  because the same carriageway continues under the next county's ID.
- **Which carriageway a ramp serves:** its geometry, not its name (a name can name the exit, not the carriageway).
- **Before replacing a published result with a new rule's output,** run the old and new rule on the same data and
  report what changed and why.
- **A tool's total length** is the length of every stored line it returns. A divided road is stored once per direction,
  so the total is up to twice the road's length. Name which one you report and give the one-direction figure.
- **A code from one dataset used in another:** read the code from the dataset you are querying, not from a similar
  dataset and not from drop-down order (one ramp has been recorded as class 8 in the public centerline layer and 80 in
  the Return Route tool's source; ncdot-services section 9).
- **An empty result** means nothing matched, not that the road is missing. Look at the stored record before concluding
  absence.

## Reporting standard (every stage)
Separate **Seen** (what you looked at; say if the user ran it and pasted it), **Computed** (script and service results
with their inputs) and **Inferred** (everything else). Mark plans as planning sketches and point to official incident
plans. When new evidence contradicts something you said earlier, correct it explicitly and keep the earlier statement and
the reason it changed beside the corrected one. When comparing a tool with a second source, say what was checked (a
vertex-by-vertex comparison, a count) separately from what is read into it (same pipeline, cause of extra vertices).
"Not checked" is never
reported as "works".

## Example
Input: "Finish testing distance and Export Web Map for 35.121944, -80.919724 (x 1426002, y 504859); the milepost tool
snapped it to x 1425979.64, y 504869.09 at 24.53 ft."
Good output: `testplan --xy 1426002 504859 --snapped 1425979.64 504869.09` gives T6/T7/T8 with expected 24.53 ft, the
channel for each (browser GET), and form instructions. After the responses come back: `check distance --expect 24.53`
→ PASS; `check export --ext png` → PASS, then the image is described and its real coverage (~8,000 x 6,000 ft, padded)
noted; the PDF's file id is compared to the response; seen / computed / inferred listed separately.