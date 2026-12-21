# Exits and mile-marker signs of every route, pulled live 20 Dec 2026

Read in the desktop browser from NCDOT's ArcGIS Online services on 20 Dec 2026 (run); each file's SHA-256 was computed in the browser and checked again on arrival (`SHA256SUMS`).

- `highway_exits_2026-12-20.json`: every row of `NCDOT_HighwayExitsER` (2,544). Each row is OBJECTID, RouteID, Measure, ExitNumber, ExitName, ToDate, LocError, x, y, with x and y in NC State Plane feet (EPSG 2264).
- `mm_signs_other_2026-12-20.json`: the 2,033 signs of `NCDOT_Mile_Markers_Published_View` whose RouteName is not an interstate. Each row is PermId, RouteID, RouteName, County, RouteDirection, SignMP, RouteMP, Latitude, Longitude, EditDate.

The workbench's `scripts/make_route_refs.py` turns both into `workbench/data/route_refs.json` (2,468 exits, 135 county routes with 1,791 signs; its counts are in `workbench/data/route_refs_output.txt`).

What the pull showed (run):

- NCDOT has re-measured NC-540 in Wake County since the exit table was made. The table puts exit 69 (NC-54, Cary, Chapel Hill) at measure 15.344 on RouteID 30000540092; the exit's point lies at 32.541 on that RouteID as the road layer measures it now. NC-540's signs carry both measure systems. So exits and signs are placed by their points, not by the measures written beside them. 130 exits and 169 signs moved more than 0.1 mi this way.
- 131 exits sit on pavement NCDOT now records under another RouteID (a shared stretch); they are placed on the RouteID that carries their route there. 65 exits lie more than 300 ft from any piece of their route and are left out, as are 11 with no point.
- 85 signs lie more than 150 ft from their RouteID, 110 are on RouteIDs the stored network does not hold, and 47 have no neighbouring sign that agrees with them; these are left out.
- The exit table writes some empty exit numbers as the text `<Null>`; these are read as empty.
