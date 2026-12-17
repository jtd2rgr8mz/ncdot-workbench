# Return Route Tool on event points, and with Identify Route Milepost (15 Dec 2026, ledger L94)

Austin asked (15 Dec, 7:15 PM ET): "Complete a similar test for the Return Route Tool. See if they (the identify route
and return route) can work together. Update app(s) accordingly". This is the follow-up to the Identify Route Milepost
test of the same evening (`proposed/identify_route_milepost_events_2026-12-15/`, L92), on the same 27 live DriveNC
events.

**Result (run):** the two tools work together, and better than the milepost tool alone. Return Route, read with
`returnM=true`, carries the LRS measure at every vertex. Projecting an event's pin onto the road the event names, then
asking Identify Route Milepost at the projected spot, gave the right road, direction and milepost on 25 of 27 events,
and refused to place the other 2, whose pins are not on the named road. Identify alone was right on 23 of 27.

## What was run (live, 15 Dec 2026, 7:17-7:35 PM ET, built-in browser on a gis11 page)

- **Return Route:** 24 jobs, one for each county and road the 27 events name (`CountyName`, `RouteClass`,
  `RouteNumber`, `RouteQualifier=Normal Route`, `env:outSR=2264`). Each was read with
  `results/ReturnRouteResult?f=json&returnM=true`. All 24 succeeded, in 8-21 s each.
- **Identify Route Milepost:** 44 single-point jobs. Each pin was projected onto every part of its named route, and the
  tool was asked at the projected spot of the nearest part and of every other part within 200 ft. Each took 10-26 s.
- **Exits:** one read of NCDOT's PIMS exits layer for US-421 in Forsyth, to check #3 (`data/exit_240_check.json`).
- `data/run_2026-12-15.json` holds the full run (sha256 `908f0598…7334`, 2,564,537 bytes). That covers the pins, every
  Return Route job with its messages and full geometry, the projections, and the 44 Identify answers. It came out of the
  browser gzip+base64 in six parts, and its checksum was checked against the browser's own.
- `tools/summarize.py` rebuilds `results.csv` offline from that file. It projects again in Python and takes the signed
  mileposts from the 14 Dec signs (`interstate_route_segments_2026-12-14/tools/signed_milepost.py`).

## What Return Route returns (run)

- **Measures are there when asked for (new).** With `returnM=true` every vertex is `[x, y, measure]`. Without it, the
  same job gives `[x, y]` (both read from one job). Neither the skill nor the 5 Nov tool notes knew this.
- **Parts:** a divided road comes back as one part per carriageway, each measured from 0 in the county. For example,
  I-77 in Yadkin came back as 2 parts, 0-13.755 and 0-13.760. A route with concurrent or broken stretches has more parts:
  US-1 in Moore has 11, and I-26 in Buncombe has 6. On a shared stretch, a part carries the measure of the piece's own
  RouteID, so NC-96 on US-301 carries US-301's measure. A part's measure therefore need not run one way.
- **Unchanged from the skill's section 9:**
  - The result has no RouteID or direction.
  - `RouteName` has a trailing space.
  - `Shape_Length` counts both carriageways.
  - The SQL in the job log matches the route in any of Route1-6.

## Working together (run, 27 events)

| | Events | |
|---|---|---|
| Pin within 100 ft of the named road, same answer as Identify alone | 23 | Same RouteID, direction and milepost. |
| Corrected | 2 | **#3** US-421 N, exit 240: Identify alone answered ramp `RMP-7069`. Projected onto US-421, the answer is `20000421034` NB 18.600, and NCDOT's exit 240 on that RouteID is at 18.599. **#8** I-77 S, MM 82: the pin is 25.8 ft from the NB carriageway, so Identify alone answered NB. The SB carriageway is 92.4 ft away, and the answer there is `10400077099` SB 0.496, which the signs put at MM 82.01. |
| Not placed | 2 | **#15** "I-85 MM 87" is 15,664 ft from I-85 in Davidson. **#17** "I-587 near MM 74" is 2,190 ft past I-587's last vertex in Pitt (measure 0). At that end vertex, the milepost tool answered SR-1467's ramp, which is not the event. |

- **Measures agree:** at all 43 projected spots that lie on the named road, the Return Route measure equalled the
  milepost tool's answer to 0.001 mi. The 44th spot is #17's end vertex, where the tool answered another route.
- **Both carriageways:** where both carriageways were within 200 ft, the milepost tool named each one's RouteID and
  Direction. The event's direction then picks the carriageway, which is what fixed #8.
- **The other way round:** the milepost tool's answer names a route (class and number from the RouteID), and Return
  Route for that route gives both carriageways around the point. In the test, #6 (I-77 in Mecklenburg) placed SB at
  23.632 and NB at 6.605 this way. A ramp answer, such as #3's, cannot be sent back, because Return Route returns no
  ramps.
- **Signed mileposts** (interstates, from the signs) agree with the 15 Dec figures, and #8 is now SB at 82.01 for the
  event's MM 82.

## What this means

To give an event an official RouteID and milepost, ask Return Route for the road and county the event names. Project
the pin onto it in State Plane feet. If the nearest part is within 100 ft, which is the milepost tool's own radius, ask
the milepost tool at each projected spot within 200 ft (one point per job) and keep the carriageway in the event's
direction. If no part is that close, the pin is not on the road: report it, never move it, and place the event from its
text (signs, exits). This is ways-of-working rule 15.

## Applied where the findings reside

| Where | Change | Check (run) |
|---|---|---|
| Geometry map (`geometry_map/ncdot_geometry_map_offline.html`, was `e009722b…`, 4 Dec + L92 copy kept in `tool_versions/geometry_map/`) | Step 6 asks Return Route in 2264 with `returnM=true`. New steps 6b and 6c project the input point onto each named route. Within 100 ft, they ask the milepost tool at each carriageway's projected spot and mark an answer on another route "do not use". Beyond 100 ft, they report the distance and do not place the point. With the route box empty, the page uses the milepost tool's route; a ramp is not sent. | `tests/geometry_map_place.test.js` (playwright, every request answered from this run): 13 of 13 pass on the new page and 9 fail on the previous one. "Show saved results" is unchanged (15 steps, 0 errors on both). |
| Skill script (`skill/.../scripts/ncdot_tim.py`, package 15d) | `ncdot_tim.py snap <results.json> --x --y` projects a point onto a Return Route result, flags a result read without measures, refuses beyond 100 ft, and prints the milepost-tool request for each carriageway. Also `route_snap`, `snap_report`, and T4's note. | 5 new selftest checks on `scripts/fixtures/return_route_events_2026-12-15.json` (cut by script from this run); `ncdot_tim.py selftest` and `locate.py selftest` pass in the unpacked package. |
| Skill references | `ncdot-services.md` §1, §9 and new §11; `incident-playbook.md` step 2; `SKILL.md` Stage 3; `process-history.md` Stage 28 | Every `.md` and `.py` in the package equals the reference copy. |
| Incident log, workbench | Nothing to apply. Neither calls Return Route. The log already measures typed coordinates along the entry's own route (L93), which is the same method. | Inferred from the source: no Return Route request in either. |

## Follow-up (L95, 15 Dec 7:41 PM ET): the map's form fields filled from the milepost tool's answer

Austin asked whether the geometry map could use a tool's request or response to fill its form fields. It now does,
where a field is left empty (step 6a). The county comes from the answer's `MaintCntyCode`: NCDOT county codes are the
alphabetical position of the 100 counties, which is the order of the Return Route tool's own `CountyName` choice list.
The page reads that list live; it was checked on the 20 counties of this sample, and a copy is saved as
`data/return_route_task_2026-12-15.json`, sha256 `98281b0a…`. The routes come from `RouteID` and `Route2`-`Route6`,
so every route on the matched piece is filled in (#8 gives I-77 and US-21). Ramps and qualified routes are listed but
not sent. Filled values are written back into the form. `tests/geometry_map_place.test.js` now has 17 checks: all pass
on the new page (`d9f2f774…`), and 5 fail on the L94 page (`dd338a78…`, kept in `tool_versions/geometry_map/`).

## Files

- `results.csv`: one row per event. It gives the request, parts, the pin-to-route distance, the other carriageway, the
  part used, the Return Route measure, the Identify answer at the spot, the 15 Dec Identify-only answer, the signed
  milepost, and the verdict.
- `data/run_2026-12-15.json`: the full run (see above).
- `data/exit_240_check.json`: the PIMS exits read for #3.
- `tools/summarize.py`: `python3 -I tools/summarize.py`.
- `tests/geometry_map_place.test.js`: `node tests/geometry_map_place.test.js ../../geometry_map/ncdot_geometry_map_offline.html`.
- `data/return_route_codes_2026-12-15.json` (L96, read 16 Dec 01:41 UTC): 26 Return Route jobs, one per class and
  qualifier choice plus the ramp and Business cases, each with the SQL line of its messages.
- `data/roads_layer_measure_check_2026-12-16.json` (L96): the roads layer's measure at each pin's projection against
  Return Route's, 42 spots.

## Follow-up (L96, 16 Dec): the tool's own codes, and placement in the incident log

Austin pointed out (15 Dec 8:39 PM ET) that the jobs' status messages state the SQL the tool ran. Read for every
choice (run, `data/return_route_codes_2026-12-15.json`): RouteClass Interstate 1, US Route 2, NC Route 3, Secondary
Route 4, Non-System 5, Other State Agency 6, Federal Route 7, Projected Route 9, Ramp 80, Rest Area 81, Non-Mainline
89; RouteQualifier Normal 0, Alternate 1, Bypass 2, East 5, West 6, Connector 7, Truck 8, Business 9, Ramp 80, Rest Area
81, Non-Mainline 89; the county code is the county's position in the tool's list. These are the roads layer's codes,
so a RouteID's first two digits name the class and qualifier to send. Ramps: the three ramp-type qualifiers fail the
job with the tool's script error, and class Ramp with Normal Route (RMP-7069, Forsyth) succeeds with 0 features (run).
US-74 Business in Gaston returns one measured feature; US-421 Business in Forsyth returns none (no such route there).

Then the roads layer was measured against Return Route (run 16 Dec 01:53 UTC,
`data/roads_layer_measure_check_2026-12-16.json`): for the 25 events on their named road, the M at the pin's
projection on each roads-layer piece within 200 ft equalled Return Route's measure on all 42 carriageway spots, and
each piece carries its RouteID. So a tool that already pulls the route's pieces can place a pin without a job.

Applied (ways-of-working rule 16):
- Geometry map `b11ef889…` (from `d9f2f774…`, kept in `tool_versions/geometry_map/`): each Return Route job's SQL is
  read back and checked against the request (the step warns on a mismatch; the popup shows what was searched); empty
  route fields are filled with qualified routes too (NC 11 Bypass Route for #17, US 74 Alternate Route for #25), and
  the placement check matches the qualifier code exactly. The test answers each job with the SQL the live tool writes,
  built from the stored codes: 22 of 22 on the new page, 5 fail on the L95 page; "Show saved results" unchanged.
- Incident log `12b683b8…` (from `91a3fd8e…`, kept in `tool_versions/incident_log/`): a snapshot at typed
  coordinates within 100 ft of the entry's carriageway is placed there, with the piece's RouteID and the NCDOT
  milepost at the spot; farther away, it is not placed and gets no road measure (before, a pin 2,880 ft off still got
  one). `tests/typed_coordinates.test.js` 7 of 7 (3 fail on the old page); `npm test` all 23 parts.
- Skill build of 16 Dec (`proposed/skill_build_2026-12-16/`): the codes and `check gpjob --expect-request` in
  `ncdot_tim.py`, ncdot-services §9 and §11, and the geometry map shipped as `assets/`, the visual tool-test page.

## Follow-up (L97, 16 Dec 7:53 AM ET asked): the map's form as choice lists

Austin: the map's form fields were "the same crude free text input instead of autopop other applications utilize".
Geometry map `f6011b41…` (from `b11ef889…`, kept in `tool_versions/geometry_map/`): the county is a list (the Return
Route tool's own 104 choices, refreshed from the tool when it answers; empty = the county the milepost tool returns);
each route is a row of class list, number and qualifier list, with ramp types shown but not choosable; the number
offers the routes NCDOT's roads layer has in the chosen county for that class, from all six route slots, paged; the form
says when a route or its qualifier is not in the county (only after a complete read; nothing is claimed offline);
"lat, lon" pasted into Latitude fills both boxes. The run reads the same hidden route list as before, and the
milepost tool's answer fills the lists. Live read of those queries (run 17 Dec 03:07 UTC,
`data/form_route_lists_2026-12-17.json`): Yadkin I-77; US 21 (Normal and Business, also in Route2), 421, 601;
Henderson US 74 Normal and Alternate only; Wake secondary routes 4,137 numbers over 3 pages.
`tests/geometry_map_place.test.js`: 32 of 32 on the new page; on the L96 page the 22 earlier checks pass and the 10
form checks fail. "Show saved results" unchanged (15 steps, no errors). Skill build 16b ships the new map.

## Not done
- Where I-587 really ends, and where the "I-85 MM 87" event really is: the L92 open items, unchanged.
