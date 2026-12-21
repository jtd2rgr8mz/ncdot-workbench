# What made each saved file, and the command that makes it again

Every file under `scripts/fixtures/` (and `scripts/data/`) is a reply from NCDOT's public services, or a cut of one, saved
so the skill's tests run without a network. This page says, for each: when it was read, the request, how it was turned into
the file, the command that asks NCDOT the same question now, and the test that reads it. A fresh reply will differ where
NCDOT's data has changed since (devices renamed, roads re-measured): compare, don't overwrite, and say which you used.

Commands run from the skill folder. `fetch.py` needs a network that reaches gis11.services.ncdot.gov (and
services.arcgis.com for the truck ordinances); where a proxy refuses them, add `--browser out.js` and paste `out.js` into a
browser tab on gis11 (`the Project's browser-and-routines.md`).

## network_2026-11-18/ : the ten networks, stages 7-9
`s01.json.gz` ... `s10.json.gz`: the network around each scenario's incident as NCDOT returned it on 18-19 Nov 2026: the
affected carriageway's pieces, every interstate, US, NC and secondary road and ramp in a 3-mile box (15 ft generalisation),
cameras and message signs, and bridge records, all in EPSG 2264. Read with the requests `fetch.py network` sends (same
layers, fields, box and order). `expected.json`: what `detour.js` gives on each, checked equal, course for course, to the
Project's own engine on the same files on 18 Dec 2026 (Stage 31); scenario 4 uses `--cap 1.4`.
Make one again now: `python3 scripts/fetch.py network --rid 10000040092 --lrs 6.292 --out s01_now.json` (rid and lrs of
each scenario: the `rid` and `lrs` fields of each file; the 18 Nov files used the device positions of that date).
Read by: `node scripts/detour.js selftest`, `python3 scripts/fetch.py selftest`, `python3 scripts/plan_map.py selftest`, `run_detours.sh`.

## ../data/reviewed_questions.json
36 reviewer questions of the leading courses settled on aerial imagery by Claude's review of 15 Dec 2026 (ledger L89),
keyed by the road pieces they name (RouteID and measures), so a network from any date finds them. Not an NCDOT reply.
Read by `detour.js` (answered "by review"; a reviewer's own answer still wins).

## Checksums

```
9b8d7eba430f0ba8282c6b673d4562f97aaa8046846b09fe2815cc28f7526d23  ./network_2026-11-18/expected.json
f4a07776eeb6e876cdcb3d0e3ad336a2e1ca4cf4ed1d53db0ae45c6bd2c5fa64  ./network_2026-11-18/s01.json.gz
8f109c666f8732b7a69a8af522b079a45cc8bea3b0992008caae8b3a201e00f7  ./network_2026-11-18/s02.json.gz
2bf0da521d68653a459997f2219482a6d2d0740571d5f0a1e563c365f3054385  ./network_2026-11-18/s03.json.gz
2dfd89a436b24b8334d3eb6a183eccee4e3ec69cd6825a865e771c92e475dcc7  ./network_2026-11-18/s04.json.gz
d1b174e794e3595822200eefb8a881da6b8529e4ea5e86107d6be7a3e4644033  ./network_2026-11-18/s05.json.gz
278419bad53c003329b492697ba13e129b3e1cbab64c73548228575450d76e27  ./network_2026-11-18/s06.json.gz
0e95df061befb1672c0a13c0938b282950de60fc0796ba2459445f12e33812f1  ./network_2026-11-18/s07.json.gz
72f9317a4ea47b7a17f94f7e82f4b78f9839e4afc1c878a2f48568a9e6fdb06b  ./network_2026-11-18/s08.json.gz
8e337ebb081ffe2a2fd0a5737f33286237e4b261ccca177feabefee94a4c90c0  ./network_2026-11-18/s09.json.gz
f3f11ee017119ccedc4e6ddfc3c05ab95a408fd17daa88fca92968508a156250  ./network_2026-11-18/s10.json.gz
3965d64459db5f27742505e8efe364ac3779358698c157af52d204f9ead751e8  ../data/reviewed_questions.json
```

## its_I40_2026-11-02.json (added 2026-12-19)
The ITS device reply NCDOT gave on 2 Nov 2026 for I-40 in Wake County (Name, LocationDescr, Lat, Long, DeviceType; 26
records, 8 of them DMS), byte-exact copy of the incident skill's `scripts/fixtures/scenarios_2026-11-02/its_I40.json`
(sha256 c78f981e60a160dd3ac77184fbc28fae4c2b02eaf156dc7f4ea7777a3bc6e880). Used by `signs.py selftest` and
`test_jobs.py`. Made again by asking NCDOT_ITSDevices/MapServer/0 for `Name LIKE '%I40-28%'`, `'%I40-29%'` and `'%I40-30%'` (the incident
skill's `fetch.py devices --route 40 --mm 289`, and `--mm 303`); today's reply will differ where NCDOT's inventory changed.
