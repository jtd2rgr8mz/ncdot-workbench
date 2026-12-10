# NCDOT tools defined from their responses (2026-11-05)

This note works backwards from four saved responses to define what two NCDOT GIS tools, Return Route and Identify Route Milepost, take in, what they do and what they hand back. It also covers what the GeoJSON copies of those responses lose. Each claim is marked by its basis:

- **Seen**: read directly from the files.
- **Computed**: worked out in this session with the scripts in the ncdot-traffic-incident-mapper skill (`ncdot_tim.py point`, `locate.py decode`) plus plain geometry.
- **Inferred**: a reading that fits the evidence but that nothing here proves.

The skill's notes on these tools (`references/ncdot-services.md`, read from the tools' own parameter pages on 2026-11-01/02) are the baseline. These files were compared against those notes, not against the live server.

## 1. What the four files are

The files form two pairs, but the pairs are not alike.

| File | Tool | Content | Coordinates |
|---|---|---|---|
| `NCDOT_Return_Route_Result.json` | Return Route | **US-70, Alamance (001)**, 1 feature, 16 paths, 904 vertices | EPSG 2264 (wkid 102719), ft; vertical NAVD88 ft (vcs 105703 / 6360) |
| `NCDOT_Return_Route_Result.geojson` | Return Route | **I-540, Wake (092)**, 1 feature, 2 paths, 3,326 vertices | lon/lat |
| `Identify_Route_Milepost_Using_Point_Tool_Result.json` | Identify Route Milepost | 13 points on and near I-40/85, Alamance | EPSG 2264 |
| `Identify_Route_Milepost_Using_Point_Tool_Result.geojson` | Identify Route Milepost | the same 13 points | lon/lat |

- **Seen.** The two Return Route files come from **different requests** (different route and county). They can't be compared value for value.
- **Seen.** The two milepost files hold the same run: the same 13 OBJECTIDs, the same 69 fields and the same RouteIDs.

## 2. Return Route tool

**Inputs.** From the skill's notes: `CountyName`, `RouteClass`, `RouteNumber`, `RouteQualifier`, run asynchronously (`submitJob` → poll → `results/ReturnRouteResult`).

- **Inferred.** These two runs would have been called with:
  - Alamance / US Route / 70 / Normal Route;
  - Wake / Interstate / 540 / Normal Route.

  The output doesn't echo the inputs, so the class and qualifier are read back from `RouteName`.

**Output.** One polyline feature per run, with four attributes: `OBJECTID`, `MaintCntyCode`, `RouteName`, `Shape_Length`. `Shape` is null and so is `popupTemplate`; they are client leftovers.

- **Seen.** `RouteName` carries a trailing space (`"US-70 "`, `"I-540 "`). It looks like a fixed-width field. An exact match on `RouteName = 'US-70'` would fail, so trim it, or filter by RouteID instead.
- **Computed.** `Shape_Length` is the planar length in State Plane feet. Summing the US-70 vertices gives 99,052.84 ft, the same as the attribute to the cent (18.76 mi). For I-540, a spherical length of the lon/lat copy comes to 262,906 ft against the attribute's 263,048 ft (0.05% apart). That fits a value measured in 2264 before export.

**What the tool does.**

- **Seen.** It returns the whole route inside one county as a single dissolved multipart line.
- **Computed.** The parts are not in travel order and carry no direction. US-70's 16 parts form one connected network with exactly two loose ends:
  - west end at 36.0812, -79.5386;
  - east end at 36.0943, -79.2604.
- **Inferred.** The two loose ends are the county lines with Guilford and Orange.
- **Computed.** Five pairs of parts run between the same two junctions: parts 1/2, 4/5, 9/10, 12/13 (each 0.12–0.27 mi) and 7/15 (1.31 / 1.43 mi). Those are the two directions of divided or one-way sections.
- **Computed.** I-540 is two near-parallel parts (24.6 and 25.2 mi spherical), one running east to west and the other west to east.
- **Inferred.** These are the two carriageways.

**Consequences for use.**

- **Computed.** `Shape_Length` is not the route's length. On I-540 it counts both carriageways. On US-70 it counts the paired sections twice; dropping the shorter of each pair leaves about 16.7 mi.
- **Seen.** Direction and RouteID are lost in the dissolve. Neither file says which part is which carriageway.
- **Inferred.** For a directional or milepost-ordered route, use the roads layer (RouteID, `BeginMp1`/`EndMp1`) and keep Return Route as the quick "whole route in this county" outline.

## 3. Identify Route Milepost Using Point tool

**Input.** From the skill's notes: `PointLocations`, a feature set of points in 2264 with `OBJECTID`.

- **Seen.** This run sent 13 points.
- **Seen.** Points 1 and 7 are identical in geometry and in every attribute except `OBJECTID`, so the same point was sent twice.

**Output.** One record per input point (13 in, 13 out), with 69 fields in four blocks:

1. **Location on the nearest route.**
   - `RID`/`RouteID`: the route.
   - `MEAS`/`Milepost`: the LRS measure in miles, which restarts in each county.
   - `Distance`: a signed offset in feet. **Inferred:** the sign gives the side of the route's digitized direction.
2. **A nearest-feature step.** `NEAR_FID` and `NEAR_DIST`.
3. **Segment attributes.** About 50 fields: `Division`, `MaintCntyCode`, `RouteClass`…`RouteInventory`, `Direction`, `TravelDirection`, `MPLength`, `RouteName`, `StreetName`, maintenance and source documents, and the concurrent routes `Route2`–`Route6` with their begin/end MPs.
4. **The segment's own extent and end features.** `BeginMp1`/`EndMp1`/`MaxMp1` and `BeginFeatureID`/`EndFeatureID`.

**How it is built (Inferred).** The field names match the standard outputs of three ArcGIS geoprocessing steps:

- `RID`/`MEAS`/`Distance` come from Locate Features Along Routes;
- `NEAR_FID`/`NEAR_DIST` come from Near;
- the `_1` suffix on `RouteID_1` is how a join names a duplicate field.

So the tool is probably a model running those three steps in that order. These are recalled ArcGIS naming conventions, not checked this session.

**Behaviour seen in this run.**

- **Seen.** It picks the nearest route of any class:
  - I-40 eastbound, inventory direction (`10000040001`, 4 points);
  - I-40 westbound, non-inventory (`10600040001`, 6 records = 5 distinct points);
  - a secondary road, SR-1451 (`40001451001`);
  - a non-system road (`50098029001`);
  - a class-81 ID (`81006883001`).
- **Computed.** `81006883001` decodes as "Rest Area" by the skill's class table. That decode for 8x IDs was read from examples, not from NCDOT documentation, so whether this is a rest area or a ramp is open.
- **Inferred.** A point meant for I-40 can come back on a side road or ramp if that is nearer.
- **Computed.** Measures run the right way for each direction:
  - westbound counts up going west, from 0.005 at the Orange County line to 12.86;
  - eastbound counts up going east (5.75 → 11.66 → 12.75).
- **Seen.** `MaxMp1` gives I-40 WB in Alamance as 16.04 mi.
- **Seen.** `Route2` shows I-40 shares the road with I-85 (`10400085001`, inventory 4 = southbound non-inventory, which runs the same way as I-40 WB on the ground).
- **Seen.** Offsets range from 1.0 to 97.0 ft. Three points sit more than 75 ft from the route they were matched to (91.6 ft on the non-system road, 97.0 ft on I-40 EB, 76.9 ft on the class-81 route). Locations that far off deserve a look at what was actually clicked.

**Open (unresolved from these files).**

- **Seen.** The segment attributes (block 3) are filled for only 3 of 13 records: points 1, 2 and 7, all with `NEAR_FID` 737. The other ten have six-digit `NEAR_FID`s and every attribute empty. Possible readings: the join keys on a table whose IDs don't match the Near layer's, or the joined table holds only part of the network. These files can't tell which.
- **Computed.** `NEAR_DIST` is not the same distance as `Distance`. Point 1 has 9.91 ft against `NEAR_DIST` 0.000236; point 2 has 27.48 ft against 0.000027. The two values aren't proportional.
- **Inferred.** `NEAR_DIST` looks like a degree-unit distance to whatever `NEAR_FID` points at. What that layer is remains unknown.
- **Open.** Whether the returned point is the input point or a point snapped to the route can't be settled from the output alone. It would take the submitted coordinates.

## 4. What the GeoJSON copies lose

**Computed (milepost pair, field by field).** The GeoJSON is a display-formatted copy, not a GeoJSON encoding of the same data. The losses:

- Every value is turned into text, and nulls become `""`.
- Numbers are rounded to 2 decimals:
  - `MEAS` 0.005124 → `"0.01"`;
  - `MPLength` 0.418911 → `"0.42"`;
  - `BeginMp2` 0.0000012 → `"0"`;
  - `NEAR_DIST` 0.000236 → `"0"`.
- Thousands separators are added: `NEAR_FID` 569637 → `"569,637"`, and on the route copy `Shape_Length` → `"263,048.22"`. These can no longer be read back as numbers, so the IDs no longer join.
- The spatial reference is dropped, which leaves lon/lat by GeoJSON convention.
- Two points that were rounded apart (MEAS 0.005 and 0.021) now read 0.01 and 0.02.

**Computed (positions).** Every one of the 13 GeoJSON points sits exactly 2.72 ft from the 2264 point converted through the skill's NAD83 projection.

- **Inferred.** A constant shift of about 1 m fits a datum change from NAD83 to WGS84 made on export. That is harmless for display, but enough to fail an exact-coordinate match.

**What this means.** Keep the `.json` (Esri) responses as the record and feed them back into later requests. Use the `.geojson` only for viewing.

- **Not determined.** What wrote these GeoJSON files. Plain ArcGIS REST `f=geojson` output keeps numbers as numbers, so the commas and rounding point to a client-side table or popup export. It could be the route tracer's save function or a web map's export.

## 5. Checked by a live run on the ten training scenarios (same day)

Both tools were then run live on the ten training scenarios. The run is written up in `ten_scenario_tool_runs_2026-11-05.zip`, in its README. It changes four of the findings above. Each earlier finding is kept and corrected here, not overwritten:

- **The class and qualifier read back from `RouteName` in §2:** now checked.
  - The tool's defaults are Alamance / US Route / 70, so the uploaded US-70 file was probably a run with the defaults left as they were.
  - A Wake / Interstate / 540 / Normal Route run reproduced the uploaded I-540 GeoJSON vertex for vertex.
- **What Return Route does:** the job log gives its SQL.
  - It matches the county, then the route in any of the six concurrency slots (Route1–6), then dissolves.
  - So the result also includes stretches where the route is not the main route on the segment.
- **"Probably a model running those three steps" in §3:** confirmed by the job log. The steps are:
  1. locate along routes on `NCRoutes`;
  2. make a route event layer;
  3. add RouteID and MilePost;
  4. search for arc routes within 50 ft;
  5. take one "near route fid".
- **The segment attributes left open in §3:** largely explained.
  - In both runs, only the records whose `NEAR_FID` equals the single FID the job logs get segment attributes. Here that was 1 of 10; in the Alamance file, 3 of 13.
  - **Inferred:** the tool joins attributes for one arc only. Sending one point per job is the likely way around it (untested).
- **Not seen before:** output OBJECTIDs are renumbered and the record order changes. Match the output to the input by position, not by ID.
- **Still open:** whether the tool snaps an off-route point onto the line, which way the sign of `Distance` points, and what `NEAR_DIST` measures.
  - The ten test points were on the route (offset under 0.01 ft), so they could not settle the first two.
  - `NEAR_DIST` was 0.00002–0.00025 even for those on-route points.

## 6. Next step

**Proposed (revised after the live run).** The first version of this step was to re-run a few of the Alamance points with the submitted coordinates saved. The ten-scenario run did most of that: it saved the coordinates it sent, and it showed that the empty attribute blocks repeat.

What it could not settle needs off-route points. The next test is a point set about 30 ft to each side of a known route, each sent in its own job. That would settle:

- whether the output point is snapped;
- which way the sign of `Distance` points;
- what `NEAR_DIST` measures;
- whether one point per job gets full segment attributes.
