Status, 11 Dec 2026 7:55 AM ET: INSTALLED by Austin (ledger L65); the installed skill matches `for_install/` by sha256.

# PROPOSED, NOT IN FORCE: polyline-codec works with NCDOT's ArcGIS server (10 Dec 2026)

Austin, 10 Dec 2026 (11:26 PM ET), thread "Quick side thread": harmonize the polyline-codec skill with NCDOT's
ArcGIS server ("It's literally the same ArcGIS server. The polyline tool still should work on its own. But the
additional requirement is that it must work with the other. Whether that means a helper in either I don't care").

## What it adds
One helper inside the polyline-codec skill, `scripts/ncdot_bridge.py` (standard library only), with its test
`scripts/test_ncdot_bridge.py`, and a new SKILL.md section "NCDOT ArcGIS geometry (Esri JSON)". Nothing else changes:
`polyline_codec.py` and `test_polyline_codec.py` are byte-identical to the installed copy (sha256 `ec40531c…`,
`138a52b2…`), and the ncdot-traffic-incident-mapper skill is untouched.

- `from-esri`: Esri JSON (a geometry, a `polylines` list, a `geometries` object, a query feature set, a GP result,
  or a GeometryServer URL / query string) -> one encoded polyline per path, with shift, merged vertices,
  planar and geodesic lengths, M values, and a pieces file for `polyline_codec.py stitch`.
- `to-esri`: encoded polylines -> Esri JSON in 2264 or 4326 and the ready GeometryServer request
  (`lengths`, `distance` or `project`), with the lengths to expect and the channel (cloud fetcher / browser GET / POST).
- `lengths`: planar (2264 grid) and geodesic (GRS80) per geometry, as the server computes them; `--check` compares a
  saved server response.

## Files
- `for_install/polyline-codec_ncdot_bridge_2026-12-10.skill` (sha256 `7ae7abe5…`): the whole skill, to upload.
- `for_install/polyline-codec/`: the same files unzipped. SKILL.md `34453d0c…`, ncdot_bridge.py `592ce07d…`,
  test_ncdot_bridge.py `30b0900b…`.
- `skill_md.diff`: installed SKILL.md (`796614c6…`) -> proposed. The description gains the NCDOT trigger; four passages change.
- `evidence/`: `test_bridge_corpus.py` (needs pyproj), `test_bridge_fixtures.py`, `mk_live.py` and `live_small.json`
  (the hash-checked sample sent to NCDOT's server).

## Checks (all run 10 Dec 2026, ~11:30 PM to 12:30 AM ET)
| Check | Result |
|---|---|
| Projection vs pyproj, 50,552 vertices | within 0.0027 ft; the whole difference is the false easting (Esri 609,601.22 m vs EPSG 2,000,000 ftUS) |
| Projection vs NCDOT's server, 41 points statewide (Asheville to the coast) | within 0.0003 ft, with the datum shift below |
| NCDOT datum shift for 4326 (project default and query outSR=4326) | about 2.5 ft N, 0.7-1.1 ft W; = Esri 108190 reversed; outSR=4269 and transformation=1188 have none |
| Geodesic (Vincenty, GRS80) vs pyproj, 16,725 paths | within 0.00002 ft |
| Lengths vs NCDOT's server, 41 paths, planar and geodesic | within 0.0007 ft; bridge-built Esri JSON (11 paths) accepted, within 0.0012 ft |
| Austin's 72-vertex URL | planar 2684.81387 ft = server 2684.813869783968; geodesic 2685.1491 = server 2685.14898 |
| from-esri on 51 stored NCDOT responses (21,679 paths) | every piece round-trips; p6 max shift 0.235 ft (median 0.166), p5 2.336 ft |
| Esri -> polyline6 -> Esri, 21,679 paths | every vertex within 0.234 ft |
| 13 hasM fixtures of the ncdot skill | M at path ends = BeginMp1/EndMp1 within 5e-7 mi; every pieces file stitches |
| test_ncdot_bridge.py (formats, refusals, datum, M, multipart, requests, CLI) | 39 of 39 pass |
| test_polyline_codec.py | ALL PASS, with the bridge in place |
| Bridge with the polyline_codec.py in `detour_937/running_thread_bundle_2026-12-03_v2.zip` `current/` | test_ncdot_bridge.py passes |

Earlier the same evening (before this proposal): `/mnt/project-files/polyline_esri_tests_2026-12-10/` holds the first
tests, which set the precision 6 default; its live reprojection used NCDOT's default (shifted) `project` both ways.

## Found on the way (not changed here)
- ncdot_tim.py's projection and NCDOT's server agree (both use Esri's false easting); pyproj/EPSG is 0.0026 ft off.
- ncdot_tim.py `point` treats lat/lon as NAD83; NCDOT's own 4326 outputs are 2.7 ft away from that. Its note says
  "WGS84 input differs by ~1-2 m": measured 0.8 m here.
- The polyline-codec SKILL.md says haversine was -0.07% to +0.11% from the ellipsoid on its three test strings; on
  4,581 NC road paths it was -0.23% to +0.24%.

## Way back
Not installed. To undo after installing: reinstall the previous package (installed SKILL.md `796614c6…`; scripts unchanged).

## Not tested
Return Route and Identify Route Milepost outputs live (fixtures only), Z values (refused), geometries crossing a
state line, other NCDOT spatial references.
