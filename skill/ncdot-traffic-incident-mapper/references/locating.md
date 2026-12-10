# Locating a signed mile marker on NCDOT's road network

Use this whenever a location arrives as a route, direction and mile marker (an incident report, a TMC log row, a
dispatch call, a scenario card) and the work needs the place: county, RouteID, LRS measure, coordinates, and the
cameras and signs around it. The tool is `scripts/locate.py`; it builds short queries and solves offline from the
saved responses, like `ncdot_tim.py`.

## Contents
1. Two mile-marker systems and why they diverge
2. Method 1: device anchors (use first)
3. Method 2: county chain (cross-check, or when no anchor exists)
4. Direction of travel, upstream and downstream
5. How far to rely on the result
6. Query patterns that fit the cloud fetcher
7. Device-inventory problems seen
8. Server errors and ignored locations (measured 2026-11-06)

## 1. Two mile-marker systems and why they diverge
- **Signed mile marker**: what drivers, 911, incident reports, TMC logs and ITS device names use. Exit numbers follow
  it. It runs the length of the route in one sequence.
- **LRS measure** (`BeginMp1`/`EndMp1`/`MaxMp1` on roads layer 0, the milepost hatch layer, Identify Route Milepost):
  restarts at **0 in every county**. Each direction of a divided road is its own route with its own RouteID: the
  inventory direction (RouteID inventory digit 0 or 8, usually NB/EB/clockwise) and the opposite one (4, 6 or 9).
  Inside a county the opposite route counts the other way, so opposite LRS ≈ county length − inventory LRS.
  Checked on I-77 in Mecklenburg: northbound 18.24–18.88 at Harris Blvd, southbound 11.48–12.13 at the same place,
  county lengths 30.28 / 30.22.

So "I-77 SB at LRS 28.82" (the original test point) and "I-77 MM 1.8" are the same place. Never report a mile marker
without naming its system.

Signed numbers can jump. On I-26 at Asheville the exits run 3B, 3A, 2, 1C, 1B (the I-240 stretch), then 31B, 31A,
33 (from 2026-12-04, exit list on Wikipedia, "Interstate 26 in North Carolina"), so "MM 1-31" there is a short stretch,
and I-26 MM 2-30 also exist elsewhere (west Asheville, Weaverville, Madison County). A range test on such a route
needs the exit list too. NCDOT's HighwayExit table (ncdot-services §3) is the exit anchor to check it against.

## 2. Method 1: device anchors (use first)
ITS device names carry the signed mile marker, and every record carries Lat/Long. Two naming styles were seen:
- Division style: `CCTV05-I40-289M_WADE` (I-40, MM 289, M suffix), `DMS05-I40-305W`, `HPT-I85-111N_MAIN`,
  `PCMS13-ICM03_I26-32E`. The letter after the MM is N/S/E/W/M. For DMS it matched the travel direction wherever a
  description said so (`DMS05-I40-305W` = "I-40 WB @ W of E Garner Rd"); for cameras it is a side or facing, not a
  restriction. Directions read only from a suffix are reported as "by name suffix".
- Mecklenburg style: `CCTV-0I0077N0018.47` (I-77, NB, MM 18.47).
- Some records only give the MM in `LocationDescr` ("I-40 EB MM 291"); the parser falls back to it.

Steps:
1. `locate.py urls --route R --mm M` (R is the interstate number, 40 or I-40) gives the device query for that ten-mile block of names, plus the 0I-style
   query. Save each response.
2. `locate.py anchors its.json --route R` lists the parsed anchors and their data flags.
3. `locate.py locate its.json --route R --mm M --dir D` picks the nearest roadway anchor (camera before DMS;
   switches and radios are left out because they mark cabinets and hubs, which were seen up to 0.7 mi off the road),
   interpolates between bracketing anchors when they are within 3 signed miles, and prints a roads envelope query at
   the anchor.
4. Save that response and rerun with `--roads resp.json`: the result gives county, inventory and opposite RouteIDs,
   the LRS at the anchor, and the estimated LRS at the target (anchor LRS ± the signed-mile difference). The query
   carries `returnM=true` (215 chars), so the anchor's LRS is read off the measured line where the anchor projects
   onto it ("measured"). A response saved without M values (older fixtures, or a hand-edited URL) still works but is
   labelled APPROXIMATE: it uses the midpoint of the segments touching the box, which was off by up to 0.42 mi on the
   ten 2026-11-02 scenarios (counties unchanged).
5. County lines: the tool walks the signed-mile difference along the anchor's own line and changes county only if the
   walk passes the end of that line inside the box, at the point where the neighbouring county's line meets it
   (endpoints within 100 ft), reading the neighbour's measure there. It does not assume the neighbour starts at 0 or
   ends at its maximum: I-26 WB in Buncombe resumes at 0.903 where Henderson's ends at 17.464. The earlier rule chose
   the side from the direction of the offset alone, so a target 0.1 mi short of the line was put across it (I-26
   MM 39.9 EB: anchor 0.009 mi into Henderson, target in Buncombe).

## 3. Method 2: county chain (cross-check, or when no anchor exists)
`locate.py urls` also gives the "last segment" query (`EndMp1=MaxMp1`). Each county route's last segment names the
next county in `EndFeatureID` (its RouteID or `BC` + county code; `BS` + state code at a state line).
`locate.py chain resp.json --mm M` orders the inventory routes from the state line and sums lengths.
- Two-digit interstates: tested within ~0.5 mi on I-77, I-95 and I-85, and 0.85 mi off after 11 counties on I-40.
- **Fails** where the signed miles include road that the layer does not carry under that route name: I-73 MM 96 at
  I-85 is Guilford LRS ~7.3 by device anchor, but the chain puts MM 96 at Guilford LRS ~29.8 (right county, 22.5 mi
  off). The cause (unbuilt or differently designated sections) is an inference; the discrepancy is computed. A chain
  that agrees on the county is not thereby right about the position.
- Breaks where a county route is missing, often where two interstates share the road (I-85 with I-40 through Guilford
  and Alamance). The tool keeps the longest piece and says so; sums past the break are not usable.
- Loops and spurs (I-540, NC-540, I-440) do not start at a state line. Use device anchors, or fit an offset from
  exit anchors as was done for NC-540 (signed ≈ 36.3 + eastbound LRS, fitted from exits 69, 59, 56 and 36; held-out
  exits 66, 54, 45, 39 all within 0.4 mi). I-540 signed ≈ LRS counted from 0 at I-40 in Durham.
- Ramp endpoints are weak anchors: a ramp can join the mainline well past its crossroad (I-77 Exit 3 ramp joins at
  LRS 3.27 while the Arrowood crossroad is signed ~2.5). Use crossroad junctions or devices.

## 4. Direction of travel, upstream and downstream
Signed miles increase for NB and EB (and on the loops, in the E direction: I-440 exit numbers rise clockwise from
I-40 at Jones Franklin Rd; on the loop's west side, "Eastbound" runs north, which was read from device coordinates).
Upstream of an incident is lower MM for NB/EB and higher MM for SB/WB. A DMS is a warning sign for an incident only
if it is upstream and faces the affected direction; `locate` lists the others separately as "do not serve this
incident". A wrong-way driver is a special case: the traffic at risk is the traffic the driver is heading into, so
warn upstream in the lanes' own direction.

## 5. How far to rely on the result
- County and RouteID at an anchor: read from the roads layer, so as good as the anchor's position. Check the anchor's
  data flags first.
- Target LRS: anchor LRS ± signed-mile difference. Good to roughly ±0.5 mi within a few miles of the anchor (device
  names are rounded to exits or tenths; the signed/LRS offset drifts slowly, e.g. +0.44 at I-77 MM 1.84, ~0 at MM 18.47).
- More than 3 signed miles from the nearest anchor: approximate; say so.
- Verify camera: only a counting camera within 1 signed mile of the incident is named the verify camera. Farther than
  that, `locate` reports the role unfilled and names the nearest camera as just that (since 2026-11-12; before, it
  named the far camera the verify camera beside a gap line saying none was close enough). Each device gets one job, so
  the verify camera is not repeated as a queue camera. Two cameras can be equally near (MM 295 and 297 for MM 296):
  both verify (decision D1, 2026-11-19), and neither is listed as a queue camera. The SOP manual asks for a view of the
  incident and more views where possible (§4.9.2, §4.9.4), and a camera's mile marker doesn't fix which way it looks
  (§4.8.5), so neither is better placed. From 13 to 19 Nov the tool took the lower mile marker and named the other on
  an "Also … a tie" line. A tie beyond 1 signed mile is printed as "Equally near, also unable to confirm".
- A stated county that disagrees with the computed one is a finding to report, not to correct silently.
- "No DMS / camera found" means none in the responses fetched. Different naming may hide some. Say "in this
  inventory query", not "none exists". A pull that skips the target's own name block hides devices outright: the saved
  2026-11-02 I-40 inventory holds one record from the MM 290-299 block, where the live block (fetched 2026-11-12, the
  query `urls --mm 296` prints) holds eight road cameras, so MM 296 looked 4 mi from the nearest camera instead of 1.
  The service states its last publication as 2026-03-15, so those cameras were very likely there all along. Always
  fetch the target's block (and the adjacent one near an edge) before reporting a gap.

## 6. Query patterns that fit the cloud fetcher (≤ 240 characters)
- Point queries need `geometryType` **and** `units=esriSRUnit_Foot` with `distance`; without `units` the
  distance was ignored and every query came back empty; with both they exceed the limit. Use an **envelope** instead:
  `geometry=xmin,ymin,xmax,ymax` (the default geometry type) plus `where=RouteClass='1'` keeps it at ~223 chars.
  Rechecked 2026-11-06: four numbers with no `geometryType` are read as an envelope and answer locally, the same as
  the explicit form. Two numbers with no `geometryType` (a point) are not: see section 8.
- Drop output fields the RouteID already encodes (RouteName) to save length.
- `LIKE '%…%'` works when the whole URL stays under the limit.
- WebFetch returns a model's rendering of the page: ask for the features "as compact JSON, verbatim" and save it.

## 7. Device-inventory problems seen (2026-11-02)
- `SW-0I0077N0021.35` plotted ~5.7 mi from the camera with the same name (flagged automatically).
- `SW10-I77-18.47N` plotted ~0.7 mi west of I-77; its envelope held only I-485.
- `PCCTV05-I440-4W_WADE` described as "I-40 @ mm 301"; `PCCTV05-I440-2E_WESTERN` and `-1M_JONESFRANKLIN` also
  described with I-40. All three are portable (P prefix) and may have moved.
- `PCMS13-ICM03_I26-32E` named MM 32 but described as "I-26 EB mm 35".
- `HPT-` devices on I-85 are at interchange ramps (High Point area); usable as anchors.
- Two records that are each other's only neighbour within 1.5 signed miles and disagree (a sign plotted 2 mi off
  I-40 next to the correctly placed Harrison Ave camera, a test case of 2026-11-13): the check can't tell which is
  wrong, so both are flagged "one of a pair" and left out, and `locate` lists both under NOT COUNTED. Compare each with
  devices further along, or with the road, before using either.

## 8. Server errors and ignored locations (measured 2026-11-06)
The roads layer has two ways of giving an answer that isn't about the place you asked for. Neither looks wrong unless
you check for it. Measured in the Claude desktop app's built-in browser, on a tab on `gis11.services.ncdot.gov`,
sending one request at a time. `scripts/probe_roads_error.js` repeats the measurement in under a minute; its two
saved outputs, the error body and U2 as returned are in `scripts/fixtures/roads_error_2026-11-06/`.

**A passing error that looks like an answer.** Spatial queries on the roads layer (MapServer/0) fail about one time in
three. The reply is HTTP 200 with `{"error":{"code":400,"message":"Failed to execute query.","details":[]}}`, back
fast (about 65 ms, a little quicker than a good reply). Saved as a file, it reads like a response with nothing in it.
- How often: 138 of 426 spatial roads requests failed. The rate was the same at every place tried (Wake I-40 at
  MM 300, Charlotte, Asheville), for envelopes and points, for geometry, attributes or a count, with or without a
  `where`, commas encoded or not, and with a 2-second gap between requests.
- What doesn't fail: attribute-only queries on the same layer (`where=RouteID='10000040092'`), the layer's own
  description page, and the ITS devices layer, by name or by envelope: 0 of 146. So the fault is in this layer's
  spatial path. It isn't the service as a whole, the network, or how the URL is written.
- Re-sending works. In three loops of 25 requests, each re-sent while it failed, all 75 got through within 3 tries.
  The longest run of failures seen anywhere was 3, followed by a success.
- Cause: unknown. The failures often fall on every third request, which would fit one of several back-end servers
  failing these queries. But the spacing isn't strict and no response header names a server, so this is a guess,
  and nothing here depends on it.
- The same message also means a broken request. A `where` or `outFields` naming a field that doesn't exist got the
  identical body 16 of 16 times. One failure can't tell the two apart; repetition can.

**Rule.** Treat `Failed to execute query.` as "send the same URL again", never as "nothing there". Re-send up to 5
times and keep the reply that has features. If all 5 fail, the request is wrong: check the field names in `where` and
`outFields` against the layer's `?f=json`. Other error bodies, for example an empty message for a bad `spatialRel` or
`Unable to complete operation.` for a broken `where`, failed every time and need a fixed request. Both scripts now
refuse a saved error body with this advice (`arcgis_error` in `ncdot_tim.py`). Before 2026-11-06, `locate.py` read one
as an empty roads response and advised "use a different anchor or a wider box", which sends the work the wrong way.

**A location the server ignores.** Geometry the server can't read as the stated type (or the default, envelope) is
dropped without an error, and the query answers for the whole layer.
- Text that isn't geometry (`geometry=abc`): 459,367 records, the whole layer.
- A point `x,y` with a distance but no `geometryType`, the 2026-10-30 mistake: 9,224 interstate segments, exactly the
  statewide count for `RouteClass='1'`. The same point with `geometryType=esriGeometryPoint` gave 4, and so did the
  four-number envelope with no `geometryType`.
- So the rule is to name `geometryType` whenever the geometry isn't an envelope. A four-number envelope works with or
  without it.
- A box much larger than intended does the same thing more quietly. U2 came back with ymax 2731511 for 731511 (one
  extra digit) and held 15 segments up to the Virginia line, 4 of them in the intended box. `locate.py` now uses only
  segments within 1,000 ft of the anchor and says how many it dropped, so the answer is unchanged (Wake, inventory
  10000040092, target LRS ~13.72) and the oversized box is visible.
- A reply made for a different box: when every segment on the route is that far from the anchor, `locate` says the
  reply is not for this anchor's box and points to the anchor's own box (since 2026-11-12; before, it advised "use a
  different anchor or a wider box", the same wrong fix as for an error body). Seen on 2026-11-12 when a test file's
  invented record became the anchor and the reply in hand was for the real camera 2 mi away.

**How far this reaches back.** A one-shot spatial roads query made earlier in this Project could have hit the passing
error and been read as a real result. Whether the fault existed before 2026-11-06 isn't known. The 2026-11-02 point
queries that "came back empty" without `units` were empty replies, not this error; that finding stands.

