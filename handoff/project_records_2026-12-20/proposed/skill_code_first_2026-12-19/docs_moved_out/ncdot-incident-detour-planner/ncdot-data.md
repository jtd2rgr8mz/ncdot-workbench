# NCDOT data the detour work reads: services, fields, codes

This skill's own copy of the sections of the NCDOT services notes that the detour work needs (copied 2026-12-19, section
numbers kept; the incident skill keeps its own full copy). Sections left out: 7 (data problems seen on I-77 / I-485), 9
and 11 (Return Route). Service contents change quarterly, so re-read a layer's metadata (`?f=json`) at the start of any
session that depends on a field name, RouteID or scale range, and say when you rely on this file instead.

Where these notes name `ncdot_tim.py`, `locate.py`, `signed_milepost.py` or `references/locating.md`, they name the
incident skill's tools, where the notes were first written: this skill does not carry them. Here, `fetch.py` makes
the requests (`place` converts a point through GeometryServer `project`), `plan_map.py` builds and checks the map, and
`detour.js` reads RouteIDs and measures.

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
- Work in EPSG 2264 (NAD83 / North Carolina, US survey feet). GeometryServer `project` converts a GPS point
  (`inSR=4326`, `outSR=2264`; `fetch.py place` does it).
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
- Bridging them (device anchors first, county chain as a cross-check) is the incident skill's job; this skill works
  in LRS and takes signed mileposts only from a source that gives them. Ramp StreetNames ("S I-77 Exit 2 Ra") are weaker anchors, because a ramp can join the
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
  it whenever the GET URL is over ~3,000 characters (`plan_map.py validate` reports the length).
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
  `attributes: {OBJECTID: n}`, plus explicit alignment/offset, rendered. `plan_map.py` builds it that way and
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
  rule is built into `fetch.py` (the same request
  sent again, up to 5 times).
- A real browser had no trouble with GET URLs of ~3,000 characters. ~26,000 was not attempted as GET; the form (POST)
  handled a 15,700-character web map.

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

