# Identify Route Milepost Using Point Tool on live event coordinates (15 Dec 2026, ledger L92)

Austin, 15 Dec 2026, 5:20 PM ET: "New, separate test: Assign official RouteID and Milepost to event geographic
coordinates using the *Identify Route Milepost Using Point Tool* for a sample."

**Result in one line.** The tool gave a RouteID and LRS measure for all 27 sampled DriveNC events. On 23 of them the route
is the event's road with the right direction and county. The other 4 are an exit ramp, two pins that lie off the event's
named interstate, and one pin on the opposite carriageway. Mile-marker signs turn the tool's measures into signed
mileposts within 0.24 mi of the event's own number on all 10 interstate events that give one. The tool has no way to say which road was
meant: it returns the nearest route of any kind. So its answer must be checked against the event's road and direction
before it is used.

Each claim below says whether it was **run** (done in this test), **read** (from a source) or **inferred**.

## Terms

- **Event**: one record of NCDOT's live DriveNC feed (ArcGIS Online `NCDOT_TIMS_Incidents/FeatureServer/0`), with a point
  (Latitude/Longitude, WGS84), the road, the county and a Location text.
- **The tool**: gis11 `NCDOT_Tools/IdentifyRouteMilepostUsingPointTool/GPServer`, task "Identify Route Milepost Using
  Point Tool", version 1.1.0 (job log, run). Input: `PointLocations`, points in EPSG 2264 with an `OBJECTID`. It runs as
  a job (`submitJob`, then poll, then `results/IdentifyRouteMPResults`).
- **RouteID**: NCDOT's 11-digit route key. The 1st digit is the class (1 Interstate, 2 US, 3 NC, 4 SR, 5 non-system,
  8 ramp), the 3rd is the inventory direction (0 or 8 = inventory, 4, 6 or 9 = the opposite carriageway), digits 4 to 8
  the route number and the last 3 the county code.
- **LRS measure** (the tool's `Milepost`): the distance along that RouteID in miles. It restarts at 0 in every county.
  It is not the mile marker on the road.
- **Signed milepost**: the number on NCDOT's mile-marker signs and in DriveNC's text. It is found here from the LRS
  measure with `../interstate_route_segments_2026-12-14/tools/signed_milepost.py` (sign rules of 14 Dec, L75).

## What was run (15 Dec 2026, 22:2x UTC, from the built-in browser on a gis11 page)

1. **Sample (run).** DriveNC had 656 events. Chosen by fixed rules, in this order: all 7 crash or incident events; one
   event per interstate whose text gives a mile marker, single direction first (13); one event per NCDOT division on
   numbered state roads, closures first (7). 27 events in all, Ids in `results.csv`.
2. **Coordinates (run).** DriveNC's points are WGS84, so they were converted in with NCDOT's GeometryServer `project`,
   `inSR` 4326 to `outSR` 2264. Its default transformation is WGS84 to NAD83 (`108190` forward): the same points to
   0.00 ft, and 2.65 to 2.78 ft from a run with no datum change (run). That is ways-of-working rule 1's use of 4326:
   GPS-type points in.
3. **The tool (run).** One job per event (27 jobs, each a few seconds), and one job with all 27 points (3 min 53 s).
4. **Checks against other NCDOT data (run)**: the state roads layer around each point (`NCDOT_StateMaintainedRoadsQtr/0`);
   the mile-marker signs (`NCDOT_Mile_Markers_Published_View`, live, on the returned RouteIDs) through the 14 Dec sign
   rules; NCDOT's exits (`NCDOTApp_PIMSPub/NCDOT_PIMSNetworkSourceUploaded/MapServer/0`); the cross streets named in the
   event text (`NCDOT_RoadNC/RoadNC_RoadData/MapServer/17`, Street Name).
5. **Probes (run).** Points moved 60, 90, 110, 150, 250, 500, 1,500 and 4,000 ft east of event 22 (SR-1720, a rural
   north-south road), and 120, 400 and 1,500 ft north along it.

Everything returned is in `data/run_2026-12-15.json` (413,984 bytes, sha256 `95f989ac…0f94`, equal to the hash taken in
the browser). `tools/summarize.py` builds `results.csv` from it.

## Results

| | Events | What the tool gave |
|---|---|---|
| Road, direction and county all right | 23 | Interstates on the right carriageway (I-485 Inner/Outer included); US, NC and SR roads; concurrencies with the event's road in `Route2`-`Route6` (NC-96 on US-301; NC-9 on US-64/US-74A; I-285 with US-29, US-52 and US-70; I-73 with I-74 and US-220). Counties: all 27 codes match the event's county (read against NCDOT's alphabetical county codes, inferred for codes not seen before). |
| Exit ramp, not the road | 1 | #3 US-421 NB at exit 240: ramp `RMP-7069` 7.9 ft away; the US-421 NB mainline is 9 ft away. |
| Pin off the named interstate | 2 | #15 "I-85 MM 87" (Davidson): the pin is on US-29 SB, 15,700 ft (3 mi) from both I-85 carriageways. #17 "I-587 near MM 74" (Pitt): the pin is on US-264 (Greenville Bypass, with NC-11), 2,190 ft past the end of I-587 as the roads layer records it; signs on that US-264 RouteID read 75 and 76 there. |
| Opposite carriageway | 1 | #8 "I-77 Southbound, MM 82 to 84" (Yadkin): the pin is 25.8 ft from the northbound carriageway and 92 ft from the southbound one, at the measure of the northbound MM 82 sign (0.00 mi from it). DriveNC placed it at the sign on the other side. |

**Signed mileposts (run).** On the 10 interstate events with a mile marker in the text, the signed milepost at the tool's
measure is within 0.24 mi of the event's number (largest: I-795 +0.24, I-140 -0.22, I-40 -0.20, I-95 -0.17). On the three
events given by exit, it falls on the right side of the exit: #2 I-485 Outer 64.11 at exit 64B (exit measure 31.935, the
pin 0.29 mi on); #5 I-85 NB 5.03, "past exit 5"; #6 I-77 SB 6.46, "past exit 7". #20 I-285 has no mile-marker signs on
its RouteID; NCDOT's exit 86 lies 0.20 mi from the pin, which fits "near mile marker 86". Non-interstate events were
checked by street: the pin lies on the named road, and the named cross street is within 0.26 mi (Williams Rd 210 ft,
Carol Ln 33 ft, Broadway Rd 9 ft, Windstar Pl 296 ft, Marlin Dr 407 ft, Lower Bat Cave Dr 1,221 ft, Kay Dr 1,362 ft) or
"near" (Morrow Mountain Rd 2,333 ft); Griffey Valley Ln (#1) and Hester Ct (#27) are in no NCDOT street layer.

## How the tool behaves (settles three of the 5 Nov open questions)

- **It returns the nearest route of any class (run, confirmed).** The state roads layer's nearest route at each of the 14
  points checked is the tool's route. It has no input for the road, class or direction wanted.
- **The returned point is the input moved onto the route (run).** The offset between input and output equals
  `Distance` (#8: 25.8 ft both ways). Open on 5 Nov.
- **Sign of `Distance` (run, one road).** Points east of SR-1720, whose measure rises northward, gave -59.1 and -88.6 ft:
  negative on the right of the direction of increasing measure. One road only, so this is a reading to confirm, not a
  rule (inferred).
- **Search radius (run).** 88.6 ft from the road worked; 110 ft and more failed with "No route found within 50 feet of
  the input location". The job log names 50 ft for a later step, so the message's number is not the real limit: it is
  between 90 and 110 ft.
- **Segment attributes come for one point per job (run, confirms 5 Nov).** The 27-point job gave the same RouteID,
  measure and offset as the single jobs for every point (to 0.000001 mi), but filled the ~60 segment fields (street
  name, direction, `Route2`-`Route6`, segment ends) for 1 of 27, and returned them in another order. One point per job
  gives all fields, and is faster (seconds each against 3 min 53 s).

## What this means for using it on events

1. Send one point per job and match each answer to its event by job, not by `OBJECTID`.
2. Check the answer against the event: the event's road must be the returned route or one of `Route2`-`Route6`; on a
   one-way piece, `Direction` must be the event's direction (I-485: CW = Inner, CC = Outer). If not, the tool answered
   for another road (a ramp, a parallel road, the other carriageway).
3. When the check fails, search the event's own road near the point (roads layer by RouteID within a few hundred feet),
   and if it is not there, place the event from its text (mile marker by the signs, exit by NCDOT's exits) and say the
   pin is off. #15 and #17 show that a DriveNC pin can be miles from the road named.
4. A failed job with "No route found" means no route within about 100 ft, not 50 ft.
5. The `Milepost` is the LRS measure. Give a signed milepost only through the signs (or exits) and name which it is.

These are ways-of-working rule 14 (`claude/ncdot_route_data_ways_of_working.md`) and the skill reference copy's
`ncdot-services.md` §1 and §3.

## Applied where the findings reside (15 Dec, L92 and L93)

Austin, 15 Dec 6:38 PM ET: "when uncovering/proving working functionality apply the changes to where the reside. Not
just stating it merely".

| Where | What changed | Checked (run) |
|---|---|---|
| Incident log (`incident_log/tmc_incident_log.html`, `91a3fd8e…`, from `proposed/modular_restructure_2026-11-28/incident_log/`) | A location snapshot at typed coordinates now says when they lie nearer the other carriageway than the entry's (case #8), or more than 100 ft from the entry's route, and then names the NCDOT road they are on (cases #15, #17). The log already measures along the entry's own route, so a nearer ramp (case #3) does not capture the point. | `tests/typed_coordinates.test.js`: 5 of 5 pass on the new page, 2 fail on the 14 Dec page; `npm test` 23 of 23 parts |
| Skill script (`skill/.../scripts/ncdot_tim.py`, package 15c) | `check milepost <results.json> --expect-route --expect-dir` fails a ramp, another road, the other carriageway, or empty segment fields | selftest (7 new checks on answers cut from this run); over all 27 stored answers it passes 23 and fails #3, #8, #15, #17 |
| Skill references (15c) | `ncdot-services.md` §1 and §10, `incident-playbook.md` step 2, `SKILL.md` Stage 3, process history Stage 27 | package selftests pass |
| Geometry map (`e009722b…`) | popup lists every route on the piece, and says the match is the nearest route of any class within about 100 ft | both pages load offline with no page error |
| Ways of working | rule 14 | |

## Files

- `data/run_2026-12-15.json`: the sample (all DriveNC fields, the 2264 coordinates), the 27 single-point results, the
  27-point result, the probes, the signs and exits on the returned RouteIDs, the nearby state roads at 14 points.
- `results.csv`: one row per event, built by `tools/summarize.py`.
- `tools/summarize.py`: `python3 -I tools/summarize.py`.

## Not done

- The sample is 27 events picked by rule, not at random, and only 7 are live crashes. A larger run (all 656) needs only
  the same steps.
- The sign of `Distance` rests on one road.
- #17: whether I-587 really ends where the roads layer ends it, or DriveNC uses the I-587 name further east, was not
  settled (signs on US-264 there carry numbers 75-77, the event says 74).
