# NCDOT ArcGIS services: verified facts and known pitfalls

Everything here was observed on gis11.services.ncdot.gov between 2026-10-30 and 2026-11-02 (sections 3, 6 and 8 were
corrected or added on 2026-11-02), except section 9 and the field-code notes in section 8, added on 2026-11-19 from
responses and documents read on 2026-11-05 and 2026-11-07. Service contents change
quarterly ("Qtr" services) and the ITS layer is republished irregularly, so re-read layer metadata (`?f=json`) at the
start of any session that depends on a field name, RouteID or scale range, and say in the output when you are relying
on this file rather than a fresh read.

## Contents
1. Services and layers
2. Coordinates and units
3. Two milepost systems
4. Export Web Map (printing)
5. ITS device inventory
6. Access limits and how to work within them
7. Data-quality issues already seen
8. Field codes, RouteIDs and segment chains
9. Return Route Tool: measured behaviour
10. Identify Route Milepost on event points: measured behaviour
11. Return Route with Identify Route Milepost: a point on the named road

## 1. Services and layers

| Service | Layer(s) | Scale range | Notes |
|---|---|---|---|
| `NCDOT_StateMaintainedRoadsQtr/MapServer` | 0 State Maintained Roads (polyline) | 1:300,000 and closer | `hasLabels: false`, `labelingInfo: null`: it draws **no names**. `supportsDynamicLayers: true`. |
| | 1 Primary Routes | 1:1,499,999 to 1:300,001 | |
| | 2 Interstates | smaller than 1:1,500,000 | |
| `NCDOT_ShieldsQtr/MapServer` | 0 Road Shields - All | 1:300,000 and closer | Description: "shields and labels on state maintained roads". Shields are small at 1:8,000-1:21,000. |
| `NCDOT_MilePostHatching/MapServer` | 1 Hatch 1.0 | 1:100,000 to 1:15,001 | Ticks **with numbers** (route LRS measure). |
| | 2 Hatch 0.5 | 1:15,000 to 1:8,001 | |
| | 3 Hatch 0.10 | 1:8,000 to 1:1,501 | Very busy around interchanges. |
| | 4 Hatch 0.01 | 1:1,500 and closer | |
| | 5 Milepost Zeros, 6 End Markers | to 1:100,000 / 1:50,000 | Diamonds; some sit on routes the roads layer does not draw. |
| `NCDOT_ITSDevices/NCDOT_ITSDevices/MapServer/0` | NCDOT ITS Devices (point) | all | Fields: ObjectID, Name, LocationDescr, Lat, Long, DeviceType. An **inventory**, not live status. |
| `Utilities/Geometry/GeometryServer` | project, buffer, distance | | distance returns `{"distance": n}` in the sr's units (feet for 2264). buffer `unit=9003` = US survey foot. |
| `Utilities/PrintingTools/GPServer` | Export Web Map Task, Get Layout Templates Info Task | synchronous (`/execute`) | See section 4. |
| `NCDOT_Tools/IdentifyRouteMilepostUsingPointTool/GPServer` | Identify Route Milepost Using Point Tool | **asynchronous** (`/submitJob`) | In: `PointLocations` (GPFeatureRecordSetLayer, points in 2264, needs `OBJECTID`). Out: `IdentifyRouteMPResults` (~70 fields incl. RID, MEAS, Distance, RouteID, Milepost, NEAR_DIST, BeginMp1..EndMp6). v1.1.0, pub 9/1/2026. Returns the **nearest route of any class** within about 100 ft (88.6 ft worked, 110 ft failed with "No route found within 50 feet"); the output point is the input moved onto that route, `Distance` ft away. Send **one point per job**: a multi-point job fills the segment fields for one point only (section 10). |
| `NCDOT_Tools/NCDOTReturnRouteTool/GPServer` | NCDOT Return Route Tool | **asynchronous** | In: `CountyName` (104 choices incl. GA/SC/TN/VA), `RouteClass` (Interstate, US Route, NC Route, Secondary Route, Non-System, Other State Agency, Federal Route, Projected Route, Ramp, Rest Area, Non-Mainline), `RouteNumber` (long), `RouteQualifier` (Normal Route, Alternate, Bypass, East, West, Connector, Ramp, Rest Area, Non-Mainline, Business, Truck). Out: `ReturnRouteResult` polylines (MaintCntyCode, RouteName); read with `returnM=true` every vertex carries the LRS measure (section 11). Internally: Mecklenburg = county code 060, Interstate = class 1, Normal = qualifier 0. Source NCRoadArcs quarterly, 9/1/2026. Jobs can run several minutes. |

Async pattern: `.../submitJob?<params>&f=json` → `{"jobId": ...}` → poll `.../jobs/<jobId>?f=json` until
`esriJobSucceeded` → `.../jobs/<jobId>/results/<OutputParamName>?f=json`. When polling through the cloud fetcher, add a
changing dummy parameter (`&_=2`): it caches each URL for 15 minutes.

Other services exist in the root and folders (Bridges, SpeedLimitQtr, AccessControlQtr, FunctionalClassQtr, NHSQtr,
RailRoads, STIP, CountyBdy, NCDOT_RoadNC folder, NCDOT_Tools folder ...). Read their metadata before using them.

### Truck restrictions (read 2026-12-18, ledger L104)
Searched: every layer of gis11's 118 services (554 layers) and the names of NCDOT's 1,103 ArcGIS Online services for
truck, weight, posting, clearance, height, hazmat, freight and permit. What exists:
- **ArcGIS Online `NCTN_Truck_Restricted_Routes_View/FeatureServer/0`** (`services.arcgis.com/NuWFvHYDMVmmxMeM`), "NCTN":
  378 polylines, last edited 2026-04-20, one per ordinance segment. Fields: `GIS_Rte_Cd` (11-digit RouteID of the
  highest-order route), `HO_MP_BGN`/`HO_MP_END` (measures on that RouteID; checked within 4 ft of the roads layer on
  US 64 and SR 1508 in Henderson), `ROUTE`/`MP_BGN`/`MP_END` (the ordinance's own route, which can differ: US 74A rows
  sit on US 64's RouteID), `RID`/`FMEAS`/`TMEAS` (the other carriageway, sometimes), `ORDINANCE`, `Effective_`,
  `DESCRIPTIO` (the restriction text, cut at 255 characters), `FTR_TXT`, `LOC_ERROR`. By text: 111 weight limits
  (13,000 to 26,000 lb), 130 trailer length limits (30 or 48 ft), 90 no through trucks, 3 lane restrictions. The
  printed table is NCDOT's "North Carolina Truck and Vehicle Restrictions" (Traffic Safety Unit).
- **`NCDOT_RoadNC/RoadNC_RoadData/MapServer/9` Posted Routes** (1,058 rows; also `NCDOT_PostedRoads_LightTrafficQtr`,
  1,290 features with county and class): secondary roads where axle weights over 13,000 lb are prohibited by ordinance;
  `PostedRoute` is the ordinance number (`77-001`).
- **`RoadNC_RoadData/MapServer/13` Truck Network**: domain 2 Parkway, trucks prohibited; 3 prohibited during specific
  periods; 4 prohibited; 5 designated truck route. Only code 5 occurs (739 rows).
- **`NCDOT_Structures/MapServer` 0 to 7** (bridges, pipes, culverts, railroad bridges, tunnels, pedestrian, signs,
  other): `POSTED_SV`, `POSTED_TTST` in tons, 99 = not posted, 0 = closed. No layer carries vertical clearance.
- Not truck data: `D3_TimeRestrictions` (Division 3 lane-closure work hours), `NCDOT_NHSQtr` (NHS routes).

### Roads layer 0 fields worth knowing
`RouteName` (e.g. `I-485`, `NC-49`, `SR-1128`, `RMP-3238`), `StreetName` (e.g. `S I-485 Inner Hy`, `Westinghouse Bv`,
`S Tryon St`, `S I-77 Exit 2 Ra`), `RouteID` (11 digits; last 3 = county code, Mecklenburg = `060`), `RouteClass`,
`RouteNumber`, `TravelDirection`, `BeginMp1`, `EndMp1`, `MaxMp1`, plus up to five concurrent routes (`Route2`..`Route6`
with their own Begin/End MPs).

RouteIDs confirmed for the I-77/I-485 test area (Mecklenburg):
- I-485 Inner `10800485060`, I-485 Outer `10900485060`
- NC-49 / S Tryon St `30000049060`, `30400049060`
- Westinghouse Bv: SR-1128 `40001128060`, `40401128060`; SR-1410 `40001410060`, `40401410060`

The same StreetName exists in other counties (e.g. "Tryon Rd" in Wake), so filter by RouteID or county code, never by
name alone, when building a `definitionExpression`.

## 2. Coordinates and units
- Work in EPSG 2264 (NAD83 / North Carolina, US survey feet). `ncdot_tim.py point` converts both ways with no pyproj
  (agrees with pyproj to < 0.01 ft across the state).
- Test point used for validation: lat 35.121944, lon -80.919724 = x 1426002, y 504859.
- Ask NCDOT's services for `outSR=4269` (NAD83) or 2264, not 4326. Their 4326 output carries a datum shift of 2.6 to
  2.8 ft (about 2.55 ft north, 0.9 ft west) against their own 2264 data; 4269 output matches 2264 to 0.003 ft (run
  2026-12-14 on all 170 features of the Interstates layer, `proposed/interstate_route_segments_2026-12-14/`).
  The shift is the real NAD83-to-WGS84 datum difference, applied by the server, not an error: use 4269 or 2264 to
  compare, measure or join against NCDOT's own data; use 4326 only to place features on a WGS84 web basemap (Leaflet,
  Google) or to exchange coordinates with GPS or a phone, and convert typed GPS coordinates in with `inSR=4326`.
  Never mix 4326 and 4269 coordinates in one comparison (inferred from the measured shift).

## 3. Two milepost systems (do not mix them up)
- **LRS route measure**: what the milepost hatch layer prints and what Identify Route Milepost returns. It **restarts at
  0 in every county**, and each direction of a divided road is a separate route: the inventory direction (RouteID digit
  3 = 0 or 8) and the opposite one (4, 6 or 9), which counts the other way inside the county. At the test point the
  milepost tool returned I-77 **southbound** 28.82; Mecklenburg's southbound route is 30.22 long, so the northbound
  equivalent is ~1.40. I-485 nearby = 36.5-37.4. Use LRS for GIS lookups.
- **Signed / dispatch milepost**: what drivers, 911, incident reports, TMC logs and ITS device names use (I-77 at the
  same point is about MM 1.8; the I-485 loop restarts at 0/67 at I-77). Exit numbers follow this system. It runs the
  whole route, so across counties it differs from LRS by the lengths of all the counties before.
- Bridge them with `scripts/locate.py` (device anchors first, county chain as a cross-check): see
  `references/locating.md`. Ramp StreetNames ("S I-77 Exit 2 Ra") are weaker anchors, because a ramp can join the
  mainline well past its crossroad. State which system every milepost you report is in.
- A third anchor, for exits: NCDOT's **HighwayExit** table gives each exit as a measure on a RouteID (fields RouteID,
  Measure, ExitNumber, ExitName, FromDate, ToDate). It is also live on a map service (found 2026-12-14, correcting this
  note's earlier "not on any map service"): gis11 `NCDOTApp_PIMSPub/NCDOT_PIMSNetworkSourceUploaded/MapServer/0`
  "Exits", 1,165 exits on 151 of the 170 interstate county routes, queryable by RouteID; it also comes in the
  downloadable `NCRouteCharacteristics.gdb.zip`. It has errors: I-77 Yadkin "265A", and I-95 numbers on I-795. Checked
  2026-12-03 on Wake County I-40 (the detour record 937 work): the TMC exit list's mileposts agree with it within
  about 0.5 mi (milepost + measure 309.35-310.41 over 18 exits on WB `10600040092`; milepost − measure 282.43-283.08
  over 17 on EB `10000040092`), with two keying differences (`293` there, `293A`/`293B` in the list; `283B` on Wake's route where the
  list files 283 under Durham). That corroborates the two rules above; it doesn't change them.
- A fourth anchor, the signs themselves: ArcGIS Online `NCDOT_Mile_Markers_Published_View/FeatureServer/0` holds
  NCDOT's mile-marker signs (SignMP = the number on the sign, RouteID, RouteMP = its LRS measure, PermId; 4,033 on
  interstates, newest edit 2026-11-25). The older `NCDOT_Milemarker_Signs` layer holds a subset (10-character RID with a
  0-based 2-digit county). Between two signs, a signed milepost interpolates from the LRS measure. Do not use single
  records blindly: some signs share one measure (stacked), carry another route's numbers (I-85 numbers on I-40 across
  their concurrency; I-440-like numbers at I-87's south end), restart (I-485 at 0/67.6), or are plain errors (I-87
  "429"). Use a sign only where its neighbours agree with it (rules: `proposed/interstate_route_segments_2026-12-14/`
  README, "Mile-marker signs"). Signed miles are not always measure miles: I-85 in Guilford runs 0.947 sign-mi per
  measure-mi, so the TMC exit list's I-85 mileposts from Orange to Warren were 1 mi high until 2026-12-14 (fixed, L75).

## 4. Export Web Map (printing)
- HTML form: `.../Export%20Web%20Map%20Task/execute`. Submitting the form is a POST, so it has no URL-length limit; use
  it whenever the GET URL is over ~3,000 characters (`ncdot_tim.py validate` reports the length).
- The form's dropdown offering **HTML / JSON / KMZ / GeoJSON is the response format (`f`)**, not the output file type.
  The output type is the separate **Format** parameter: default **PDF**; choices PDF, PNG32, PNG8, JPG, GIF, EPS, SVG,
  SVGZ, AIX, TIFF (task metadata, read 2026-11-01). Leaving Format at its default produced a PDF.
- `Layout_Template` default MAP_ONLY; choices A3/A4/Letter ANSI A/Tabloid ANSI B, each Landscape and Portrait, plus
  MAP_ONLY.
- `Layout_Template = MAP_ONLY` uses `exportOptions.outputSize` and `dpi`; other templates (e.g. "Letter ANSI A
  Landscape") have their own frame, so the printed scale differs (6,000 ft tall extent printed at 1:11,520 on Letter).
- The server keeps the extent's centre and pads the shorter side to the output aspect ratio: a square extent into a 4:3
  image covers ~33 % more width than requested. Match the aspect, or set `mapOptions.scale`.
- **Labels on custom graphics**: a text symbol (`esriTS`) placed in the same feature-collection layer as a point marker,
  with no attributes on the feature, was silently dropped. Text in its own layer, every feature with
  `attributes: {OBJECTID: n}`, plus explicit alignment/offset, rendered. `ncdot_tim.py` builds it that way and
  `validate` rejects the broken pattern.
- **Labels on service layers**: adding the roads layer again as `.../MapServer/0` with `showLabels: true` and a
  `labelingInfo` block (`"labelExpression": "[StreetName]"`) and a null line renderer **did** render names.
- **Corridor highlighting**: `.../MapServer/0` with a `definitionExpression` (RouteID filter, optionally
  `BeginMp1`/`EndMp1` limits) and a thick translucent renderer draws the real road geometry. This is the honest way to
  show a detour: if the highlighted roads do not touch on the rendered map, the detour does not connect.

## 5. ITS device inventory
- `DeviceType` values seen: `Encoder` (camera video encoder = CCTV), `DMS`, `Switch`, `Terminal Server`. Switches,
  hubs and terminal servers are communications equipment; useful for single-point-of-failure analysis, not for
  managing traffic.
- Service description: "NCDOT ITS device inventory and connection media information (Geoservice Date: 11/3/2020)",
  republished 2026-03-15. It does not say whether a device works today. The Metrolina Regional TMC (or the
  appropriate regional TMC) is the authority on operational status.

## 6. Access limits and how to work within them
- The cloud page fetcher rejects URLs longer than about **240 characters** ("url exceeds the maximum fetchable
  length"). Measured 2026-11-02: every URL up to 238 characters passed and every one from 253 up was refused (the earlier
  estimate of 260-300 was too generous). The refusal is about length only: correct percent-encoding makes a URL longer,
  it does not change the limit. Short metadata and envelope queries work; anything with JSON geometry or a web map does not. Do not try to
  route around that refusal with curl/python from the cloud; hand the request to a real browser (built-in browser,
  or the user pastes it) or shorten it.
- `returnDistinctValues=true` with a geometry filter returned "Failed to execute query" (400). Use a `where` filter
  instead and tally the results. Rechecked 2026-11-06 by repetition: 13 of 13 failed (distinct with a `where` only:
  0 of 12), so this is a real limit, not the passing fault below.
- **Spatial queries on roads layer 0 fail about 1 in 3 times** with the same body, `{"error":{"code":400,"message":
  "Failed to execute query."}}` and HTTP 200 (138 of 426 on 2026-11-06; attribute-only and ITS queries 0 of 146). Send
  the same URL again, up to 5 times. Only a failure that repeats every time is the request. **Geometry the server
  can't read is ignored without an error**, and the query answers statewide: a point needs `geometryType`. Evidence,
  rule and probe script: `references/locating.md` section 8.
- A real browser had no trouble with GET URLs of ~3,000 characters. ~26,000 was not attempted as GET; the form (POST)
  handled a 15,700-character web map.

## 7. Data-quality issues already seen (I-77 / I-485, Mecklenburg)
- Same device Name at different coordinates up to ~11,000 ft apart (CCTV10-I77-2.02S, CCTV10-I485-1.84I_I77,
  CCTV10-I77-1.43N_I485, DMS10-I485-65.8I, DMS10-I485-65.9O).
- A Terminal Server record named like a DMS (objectid 5385) with an unrelated LocationDescr.
- Milepost order contradicts position: "I-77 SB @ MM 2.02" plots north of "I-77 SB @ MM 2.48"; the one at the Arrowood
  Rd interchange is the 2.02 record, so the names appear swapped.
- A camera (CCTV10-I485-66O_Westinghouse) and a DMS (DMS10-I485-65.9O) about 30 ft apart: one hides the other on a map.
- No DMS on I-77 southbound within ~2.5 miles north of the I-485 interchange in this inventory.
- More inventory problems found on 2026-11-02 (misplaced switches, portable cameras with contradictory descriptions, a
  portable sign whose name and description disagree on the MM): `references/locating.md` §7. `locate.py anchors` flags
  the detectable ones.

## 8. Field codes, RouteIDs and segment chains
Coded values on roads layer 0 (read from the layer's own domains, 2026-11-02):
- County (`MaintCntyCode`, `LocCntyCode`): 001-100 in alphabetical order (032 Durham, 060 Mecklenburg, 092 Wake),
  plus 901 Georgia, 902 South Carolina, 903 Tennessee, 904 Virginia. `locate.py` carries the full table.
- `RouteClass`: 1 Interstate, 2 US Route, 3 NC Route, 4 Secondary Route, 5 Non-System, 6 Other State Agency Route,
  7 Federal Route, 9 Projected Route, 80 Ramp, 81 Rest Area, 82 Non-System Ramp, 89 Non-Mainline.
- `RouteQualifier`: 0 Normal, 1 Alternate, 2 Bypass, 5 East, 6 West, 7 Connector, 8 Truck, 9 Business (80/81/82/89 as
  above).
- `RouteInventory`: 0 Inventory, 4 Non-Inventory (Southbound), 6 Non-Inventory (Westbound), 8 Inventory (Clockwise),
  9 Non-Inventory (Counterclockwise). `Direction`: NB, SB, EB, WB, OI, OO, CW, CC, BD.

NCDOT's NCRoutes field descriptions (PDF, read 2026-11-07:
`https://xfer.services.ncdot.gov/gisdot/DistDOTData/NCDOTRoutesFieldDescriptions.pdf`) qualify these codes. The PDF
describes the downloadable NCRoutes dataset, which may not match the live roads layer in every detail, and carries no
date or version.
- Inventory 4 means Southbound on primary routes (Interstate, US, NC). On secondary routes, rest areas and
  non-state-maintained classes it means only the non-inventory direction, whichever way the road runs. Codes 6, 8 and 9
  are used on primary routes only. `locate.py decode` labels 4 by class since 2026-11-19 (before, it called every 4
  Southbound).
- The county code in a RouteID, like `MaintCntyCode`, is the county that maintains the segment, not necessarily the one
  it lies in. NCDOT's example: part of SR-1828 lies in Yadkin but is maintained by Iredell (049). Near a county line, a
  stated county that disagrees with the RouteID can be a maintenance arrangement; check `LocCntyCode`, the county the
  road physically lies in, before reporting it as an error.
- Where routes share pavement, one is recorded as the segment's route: the lowest RouteClass, then RouteQualifier,
  RouteNumber and RouteInventory (an Interstate beats a US route). The others are in `Route2` to `Route6`.
- `OBJECTID` changes with each publication; never use it as a lasting key.
- Qualifiers 5 and 6 are used only for US-19 East and West. Qualifier 7 is a spur on Interstates and a connector on US
  and NC routes.
- Class 89 (Non-Mainline) is in the layer's domain and in the Return Route tool but not in the PDF, so it is probably
  newer than the document.

RouteID layout (11 digits): class, qualifier, inventory, 5-digit route number, county code, checked on classes 1-4
(`30600540032` = NC-540, westbound non-inventory, Durham). Ramp and rest-area IDs begin with 8 and read as class
(80/81), inventory, number, county (`80004640060` = RMP-4640): read from examples, and confirmed by the NCRoutes
field descriptions (80 or 82 for ramps, 81 for rest areas; read 2026-11-07).
`python3 scripts/locate.py decode <RouteID>` explains one.

Segment chains: every segment carries `BeginFeatureID` / `EndFeatureID`, the feature at each end. Query a route by
`RouteID` with those fields and `BeginMp1,EndMp1` to list, in measure order, the routes it meets (crossing RouteIDs
encode their class, number and county), `BC` + county code at a county line, `BS` + state code at a state line, and
`Pseudo` connectors. The boundary readings are inferred from where they occur (I-40 in Durham starts at `BC000068`,
the Orange County line). The last segment of each county route (`EndMp1=MaxMp1`) names the next county, which is how
`locate.py chain` orders counties.

Comparing two routes with each other (measured on all 170 Interstates features, 2026-12-14; Austin's corrections):
- **On a concurrency, inventory sides do not line up across routes.** Each route's inventory digit is right for that
  route's own direction, but a route signed east-west shares pavement with a north-south one in its own terms: I-74's
  inventory 6 (westbound) side lies within 5 ft of I-73's inventory 0 (northbound) for 64.4 mi, and I-74's inventory 0
  lies on I-73's inventory 4. Match a route against **both** carriageways of the other route. Comparing inventory 0 with
  inventory 0 puts opposite carriageways side by side and reports the median (34 to 150 ft) as a gap.
- **A relative offset between features of one pull is not projection.** Every feature of a pull goes through the same
  transform, so a projection or datum error moves them together (4269 to 2264 matches NCDOT's own 2264 within 0.003
  ft). Before calling a gap missing data, check the other carriageway, the other route's sides and the measures.
- **The features are the route's own data: use them, not only their fields.** An ObjectID block with its county codes
  shows which counties a route runs through (I-85 southbound = ObjectIDs 76-89, counties 001 to 093). Use ObjectIDs
  freely to look at one pull; for a lasting filter use RouteID, RouteNumber and RouteInventory, because ObjectIDs change
  with publication and later counties of a route carry high ObjectIDs (I-40 Haywood 356096). The geometry (with Z and
  M) gives route crossings, shared stretches, route ends on other routes, and county handoffs, each with the measure on
  both routes: the Project's `proposed/interstate_route_segments_2026-12-14/tools/route_junctions.py` does this.
- **Qualifier and inventory are different codes.** 6 as a qualifier is US-19 West only; on interstates 6 is an
  inventory code. Filter direction with `RouteInventory`, not `RouteQualifier`.

## 9. Return Route Tool: measured behaviour
`NCDOT_Tools/NCDOTReturnRouteTool/GPServer/NCDOT%20Return%20Route%20Tool`, asynchronous (`submitJob`, poll
`jobs/{id}`, then `results/ReturnRouteResult`). Inputs: `CountyName`, `RouteClass`, `RouteNumber`, `RouteQualifier`.
Read from four saved responses and a live run on the ten training scenarios (2026-11-05) and from the task's JSON
(2026-11-07); the evidence is in the "transport" Project doc `claude/ncdot_tool_definitions_from_responses_2026-11-05.md`.
- **Defaults run silently.** CountyName defaults to Alamance, RouteClass to US Route, RouteNumber to 70 and
  RouteQualifier to Normal Route. A form field left blank runs US-70 in Alamance and reports no error.
- **The output is thin.** One dissolved multipart polyline per run, with `OBJECTID`, `MaintCntyCode`, `RouteName` and
  `Shape_Length`. `RouteName` carries a trailing space (`"US-70 "`): trim it before matching. There is no RouteID and no
  direction, neither can be chosen on input, and the parts are not in travel order. It does carry measures: read the
  results with `returnM=true` and every vertex is `[x, y, measure]` (run 2026-12-15, L94; without it, `[x, y]`).
- **Its length counts both directions.** `Shape_Length` is the planar State Plane length of every part. A divided road
  is stored once per direction, so the total is up to twice the road's length. I-540 in Wake came back as two
  near-parallel carriageways (24.6 and 25.2 mi); US-70 in Alamance counted five divided or one-way sections twice
  (18.76 mi returned, about 16.7 mi with the shorter of each pair dropped). Before quoting miles, compare the part count
  with the same route's feature count on the roads layer (one per direction on a divided road), say which figure you
  report, and give the one-direction figure.
- **It includes concurrent stretches.** The job log shows it matches the county and the route in any of the six
  concurrency slots (`Route1` to `Route6`) before dissolving, so the result also covers stretches where the route is not
  the segment's main route.
- **Its job messages carry the SQL it ran, and so the code of every choice** (run 2026-12-16, ledger L96: one job per
  choice, `proposed/return_route_events_2026-12-15/data/return_route_codes_2026-12-15.json`). Example:
  `MaintCntyCode = '060' AND ((RouteClass = '2' AND RouteNumber = '21' AND RouteQualifier = '0') OR (Route2Class = ...`
  through `Route6`. County = its position in the tool's CountyName list (001-100 alphabetical, as section 8).
  RouteClass: Interstate 1, US Route 2, NC Route 3, Secondary Route 4, Non-System 5, Other State Agency 6, Federal
  Route 7, Projected Route 9, Ramp 80, Rest Area 81, Non-Mainline 89. RouteQualifier: Normal 0, Alternate 1, Bypass 2,
  East 5, West 6, Connector 7, Truck 8, Business 9, Ramp 80, Rest Area 81, Non-Mainline 89. These are the roads
  layer's own codes (section 8), so a RouteID gives the request directly: first digit the class, second the
  qualifier (`32000011074` = NC Route 11 Bypass Route). Check a job with `ncdot_tim.py check gpjob <status.json>
  --expect-request 'County|Class|Number|Qualifier'`; the geometry map checks every job it sends.
- **Qualified routes work** (run): US-74 Business in Gaston returned one feature ("US-74 Bus", two parts, measured).
  A succeeded job with 0 features is a valid answer for a route that does not exist in that county (US-421 Business
  in Forsyth), not a fault to retry.
- **It cannot return ramps, rest areas or non-mainline pieces** (run 2026-12-16, replacing a 30 Oct test and a 10 Nov
  note that had not been rechecked): the Ramp, Rest Area and Non-Mainline qualifiers make the job fail with the tool's
  own script error ("local variable 'new_route_qualifier' referenced before assignment"), and class Ramp with Normal
  Route (RMP-7069 in Forsyth) succeeds with 0 features, because a ramp's qualifier is stored as 80, not 0. Their shapes
  are in the roads layer. The tool's class list has no choice for the PDF's non-system ramp code (82). The same ramp is
  class `8` in the public centerline layer (`NCDOT_RoadNC/RoadNC_CenterlinesUnformatted/MapServer/0`) and class `80`
  in the tool's source (recorded 10 Nov, not rechecked).

Use the roads layer (RouteID, `BeginMp1`/`EndMp1`) for anything directional or milepost-ordered, and Return Route for
the quick outline of a whole route in one county, or to put a point on the road an event names (section 11).

## 10. Identify Route Milepost on event points: measured behaviour (2026-12-15, ledger L92)
Run on 27 live DriveNC events (`proposed/identify_route_milepost_events_2026-12-15/`, README and `results.csv`).
- **It answers for the nearest route, whatever it is** (run: the state roads layer's nearest route was the tool's
  route at all 14 points checked). It has no input for the road, class or direction meant. Of 27 events, 23 came back
  on the event's road, direction and county; the others were an exit ramp 1 ft nearer than the mainline, two pins
  miles or 2,190 ft off the named interstate (DriveNC's pin, not the tool), and a pin on the other carriageway.
- **Check every answer against what the event says**: the event's road must be the returned route or one of
  `Route2`-`Route6` (concurrencies: NC-96 on US-301, I-285 with US-29/52/70), and on a one-way piece `Direction` must be
  the event's direction (NB/SB/EB/WB; I-485 CW = Inner, CC = Outer). If not, look for the event's own road near the
  point by RouteID, and failing that place the event from its text (signs, exits) and say the pin is off.
- **One point per job** (run): a 27-point job gave the same RouteID, measure and offset as 27 single jobs, but filled
  the segment fields for 1 point and reordered the output; it took 3 min 53 s, single jobs a few seconds each.
- **Search radius about 90-110 ft** (run on SR-1720 in Stanly): the error text's "50 feet" is not the limit.
- `Distance` was negative on the right of increasing measure on the one road probed (run; not yet a rule).
- Event points in WGS84 go in through GeometryServer `project` `inSR=4326`, `outSR=2264`; its default transformation is
  `108190` forward (checked to 0.00 ft), 2.65-2.78 ft from no datum change (run).
- The returned `Milepost` is the LRS measure. The signed milepost from the mile-marker signs at that measure (section 3,
  `signed_milepost.py`) was within 0.24 mi of the event's own number on all 10 interstate events that gave one (run).

## 11. Return Route with Identify Route Milepost: a point on the named road (2026-12-15, ledger L94)
Run on the same 27 DriveNC events as section 10 (`proposed/return_route_events_2026-12-15/`, README and
`results.csv`): 24 Return Route jobs (8-21 s each, all succeeded) and 44 single-point milepost jobs.
- **Return Route carries the measure.** Submitted with `env:outSR=2264` and read with
  `results/ReturnRouteResult?f=json&returnM=true`, every vertex is `[x, y, measure]`. A divided route comes back as one
  part per carriageway, each measured from 0 in the county; a route that shares road with another carries that
  piece's own measure (NC-96 on US-301 carries US-301's), so a part's measure need not run in one direction.
- **The measure where a point projects onto a part is the milepost tool's answer there** (run: 43 of 43 spots on the
  named road agreed to 0.001 mi). The milepost tool at that spot adds what Return Route lacks: the RouteID and
  `Direction` (which carriageway), and `Route2`-`Route6`.
- **So the two work together:** ask Return Route for the road and county the event names; project the pin onto each
  part (`ncdot_tim.py snap <results.json> --x --y`); if the nearest part is within 100 ft, ask the milepost tool at
  the projected spot of each part within 200 ft (one point per job) and keep the one in the event's direction. On the
  27 events this gave the same answer as the milepost tool alone on 23, fixed the two it got wrong (#3 exit ramp: US-421
  NB 18.600, NCDOT's exit 240 is at 18.599; #8 pin on the NB carriageway of an SB event: I-77 SB 0.496, signed 82.01 for
  the event's MM 82), and refused to place the two pins that are not on the named road (#15 15,664 ft from I-85, #17
  2,190 ft past I-587's recorded end in Pitt).
- **Never move a pin that is more than ~100 ft from the named road** (the milepost tool's own radius). At a route's end
  the projected spot is the end vertex, where the milepost tool may answer another route (#17 gave SR-1467's ramp):
  that answer is not the event's location.
- It also works the other way: the milepost tool's answer names the route (class and number from the RouteID), and
  Return Route for that route and county gives both carriageways around the point (the geometry map does this when its
  route box is empty). A ramp or rest area cannot be sent back (section 9).
- **The roads layer gives the same measure** (run 2026-12-16, L96): the M at a pin's projection on the route's own
  roads-layer pieces (layer 0, `returnM=true`, `outSR=2264`) equalled Return Route's measure on all 42 carriageway
  spots of the 25 events on their named road, and the piece carries its RouteID. A tool that already pulls the route's
  pieces (the incident log does) can place a pin with no job: within 100 ft of the carriageway in the event's
  direction, the projection, its RouteID and the M there are the milepost tool's answer.
