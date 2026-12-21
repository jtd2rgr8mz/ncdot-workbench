# Junctions and county chains (stage C)

Moved here from SKILL.md in build 18d (2026-12-19), unchanged in substance. Built and rerun 2026-11-25.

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
