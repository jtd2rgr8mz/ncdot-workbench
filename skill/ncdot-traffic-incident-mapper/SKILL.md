---
name: "ncdot-traffic-incident-mapper"
description: "Use when an incident on a North Carolina road must be identified, located or logged, or NCDOT's GIS tools tested or mapped: placing a route + direction + mile marker or a lat/lon (TMC log row, incident report, scenario card) with county, RouteID and LRS; checking a stated county; the verify camera and upstream signs; where two roads connect and which counties a route crosses; testing Identify Route Milepost, Return Route, GeometryServer or Export Web Map on gis11.services.ncdot.gov and exporting maps. Also when the user pastes an NC lat/lon, an NCDOT ArcGIS URL or JSON, EPSG 2264 coordinates, LRS or signed mileposts, or an ITS device list. Not for choosing a detour (the separate detour skill). Every job is one command: python3 scripts/fetch.py <job>."
---

# NCDOT traffic incident mapper

Every job below is one command. It asks NCDOT's public ArcGIS services, grades what comes back, keeps every reply in
`--out-dir`, and prints the answer. Run it, then report what it printed. Python 3.8+, standard library only, run from
this folder. Choosing a detour is the separate `ncdot-incident-detour-planner` skill; neither needs the other.

## First
`sh scripts/selftest.sh` (offline, about a minute): every job against a local stand-in for NCDOT that answers with
saved NCDOT replies. It must print ALL PASS before live work.

## The jobs
| The user wants | Run | It prints / writes |
|---|---|---|
| A route + direction + signed mile marker placed | `python3 scripts/fetch.py locate --route I-40 --dir EB --mm 289 --out-dir run1` | county, RouteIDs, LRS, a point on the road at that LRS, the verify camera, upstream signs, gaps (a route on another route's pavement, or coded under another class, is found and said); last line: the affected carriageway's RouteID and LRS, or NOT LOCATED |
| A TMC log row placed and checked | `python3 scripts/fetch.py logrow --county Wake --rte-type I --rte 40 --dir E --mm 289 --cross-st "Wade" --out-dir run1` | the same, plus FINDING if the logged county disagrees, and whether the cross street is within half a mile |
| A lat/lon placed on the road it names | `python3 scripts/fetch.py place --lat 36.10 --lon -80.70 --route I-77 --dir S --out-dir run1` | PLACED with county, RouteID, LRS, direction, distance and how; or NOT PLACED and why (nothing is guessed) |
| Cameras and signs at a point | `python3 scripts/fetch.py devices-at --lat .. --lon .. --route 40 --radius-ft 5280 --out-dir run1` | each camera and sign, whether it counts and why not; `devices.json` for the map |
| Where two roads connect | `python3 scripts/fetch.py connect --a I-40 --b I-540 --county Wake --out-dir run1` | each contact place with every ramp movement A->B and B->A, or UNTRACED; AMBIGUOUS on every chain whose direction geometry can't settle; NONE IN <county> names the county where they do meet |
| Which counties a route crosses | `python3 scripts/fetch.py county-chain --route I-26 --out-dir run1` | counties in order, coded miles per county, measure holes |
| NCDOT's tools tested on a point | `python3 scripts/fetch.py test --lat .. --lon .. --route I-77 --dir N --county Yadkin --out-dir run1` | T0-T8 run and graded PASS/FAIL (discovery, project, buffer, Identify Route Milepost, Return Route and its measure cross-check, layouts, distance, PNG and PDF export downloaded); `results.md` |
| A map | `python3 scripts/fetch.py map --lat .. --lon .. --devices run1/devices.json --out-dir run1` (or `--config cfg.json`) | the web map checked, exported, the PNG or PDF downloaded and its size |
| Any one request | `python3 scripts/fetch.py get "<URL>" --out r.json`, `python3 scripts/fetch.py gpjob "<submitJob URL>" --out j.json` | the reply; grade it with `python3 scripts/ncdot_tim.py check <kind> r.json` |
| The ten training scenarios again | `sh scripts/run_scenarios.sh` (`--live` fetches again) | each located; differences live are NCDOT's data; exits 1 unless all ten get a RouteID and LRS |

After `place`, `test` or `map`: open the files it names (the image, the PDF) and look at them before saying what they
show. A passing export check only proves a file was made.

## Where NCDOT can't be reached
A proxy that refuses `gis11.services.ncdot.gov` stops every job. Run the same command on a machine that reaches it (the
user's own computer). `locate`'s parts (`devices`, `chain`, `roads`) take `--browser out.js`: paste `out.js` into the
console of a browser tab on gis11 and it saves the same file. Never copy data by hand.

## Reading the output
- LRS measure (restarts at 0 in each county, counts the other way on the opposite carriageway) is not the signed mile
  marker. Name the system of every number you report.
- A stated county that disagrees with the computed one is a finding: report it, don't overwrite it.
- NOT PLACED, UNTRACED, NOT RUN and FAIL are answers: report them with the reason printed, never fill them in.
- Distances and ranks come from map geometry and device names, not signs on the road. Anything the command labels
  APPROXIMATE stays labelled.
- `references/devices.md`: why a camera or sign does not count. `references/incident-record.md`: how the location,
  evidence and wording go into a log entry or report.

## Reporting
Say for each claim whether it was run (which command, on which date), read (which file or reply) or inferred. Report
the computed location only, with one "location corrected" line where the input differed. "Not checked" is never "works".

## Files
`scripts/fetch.py` (every job; all requests are read-only queries, outSR 2264, resend on the roads layer's passing
fault, paging), `scripts/locate.py` and `scripts/ncdot_tim.py` (the offline logic the jobs call: anchors, projection,
device read, checks, map builder), `scripts/test_jobs.py` and `scripts/selftest.sh` (tests), `scripts/run_scenarios.sh`,
`scripts/probe_roads_error.js` (re-measures the roads layer's passing fault from a browser tab), `scripts/fixtures/`
(saved NCDOT replies; `MANIFEST.md` says what made each and the command that makes it again),
`assets/ncdot_geometry_map_offline.html` (a page that runs the same tools on a map, in a browser that reaches gis11).
Background documents that script comments name ("the Project's locating.md" and others) are the user's Project record,
in `knowledge/proposed/skill_code_first_2026-12-19/docs_moved_out/`; no job needs them.
