#!/usr/bin/env python3
"""Mile-marker sign anchors for the workbench's incident entry (1.9.15, 20 Dec 2026, ledger L122).
  python3 -I scripts/make_mm_signs.py <milemarker_signs folder> <out .json>
The folder is proposed/interstate_route_segments_2026-12-14/milemarker_signs/ (NCDOT_Mile_Markers_Published_View pulled
14 Dec 2026, joined to the 170 interstate county routes, L74). The rules are those of
proposed/interstate_route_segments_2026-12-14/tools/signed_milepost.py (L75), applied here once:
 - single off signs (stacked, far, outside the county route, near with no neighbour agreeing) are left out;
 - the I-87 Eastbound/Westbound signs 14.5-16 are left out (their route is not confirmed);
 - I-85 numbers on I-40's RouteIDs (Guilford, Alamance, Orange) are kept as I-85 numbering;
 - signs with no RouteMP are left out.
Output: {source, taken, rids: [[RouteID, route, county, direction words, runs (1 with the measure, -1 against, 0 unknown),
length mi, the county route's own signs' words]], anchors: [[rid index, RouteMP, SignMP, numbering]]}, anchors sorted by rid then measure. The page inverts the
signed_milepost.py rule (interpolate between two agreeing anchors at most 2.5 mi apart, else carry the nearest anchor
within 1 mi at one sign mile per measure mile)."""
import csv, json, os, sys
src, out = sys.argv[1], sys.argv[2]
P = json.load(open(os.path.join(src, 'interstate_milemarker_signs_2026-12-14.json')))
cls = {r['PermId']: r['Class'] for r in csv.DictReader(open(os.path.join(src, 'milemarker_signs_off_pattern_2026-12-14.csv')))}
prof = list(csv.DictReader(open(os.path.join(src, 'interstate_county_signed_mileposts_2026-12-14.csv'))))
dirs = {}
for pid, rid, name, cty, dirn, smp, rmp, *_ in P['signs']:
    if dirn: d = dirs.setdefault(rid, {}); d[dirn] = d.get(dirn, 0) + 1
# direction words: from the signs on the county route; where it has none, from the RouteID's inventory digit and the
# direction words its route's other county routes use (digit 6 Westbound, 4 Southbound; 0 the opposite of whichever is used)
# (the RouteID's third digit: 0 the inventory direction, 4 the opposite of a north-south route, 6 of an east-west one).
# One label per route and digit, so an operator picks a carriageway the way it is signed over most of the route (I-40's
# eastbound carriageway is signed Northbound near Wilmington: still "Eastbound" here, its signs' own words kept apart).
byroute, votes = {}, {}
for r in prof:
    g = r['RouteID'][2]; byroute.setdefault(r['Route'], set()).add(g)
    for w, n in dirs.get(r['RouteID'], {}).items(): v = votes.setdefault((r['Route'], g), {}); v[w] = v.get(w, 0) + n
def words(r):
    g, v = r['RouteID'][2], votes.get((r['Route'], r['RouteID'][2]))
    if v: return max(v.items(), key=lambda kv: kv[1])[0]
    ds = byroute[r['Route']]
    if g == '6': return 'Westbound'
    if g == '4': return 'Southbound'
    return 'Eastbound' if '6' in ds else 'Northbound' if '4' in ds else ''
def signed_words(r):
    d = dirs.get(r['RouteID'])
    return max(d.items(), key=lambda kv: kv[1])[0] if d else ''
rids, idx = [], {}
for r in sorted(prof, key=lambda r: (int(''.join(c for c in r['Route'] if c.isdigit()) or 0), r['Route'], r['RouteID'])):
    run = {'True': 1, 'False': -1}.get(r['SignsRunWithInventory'], 0)
    idx[r['RouteID']] = len(rids); rids.append([r['RouteID'], r['Route'], r['County'], words(r), run, round(float(r['LengthMi']), 3), signed_words(r)])
anchors, left = [], {}
for pid, rid, name, cty, dirn, smp, rmp, *_ in P['signs']:
    c = cls.get(str(pid), 'fit')
    why = 'no RouteMP or SignMP' if rmp is None or smp is None else c if c.startswith('single') else \
        'I-87 Eastbound/Westbound renumbered stretch' if rid in ('10000087092', '10400087092') and c == 'renumbered stretch' else \
        'not on one of the 170 county routes' if rid not in idx else None
    if why: left[why] = left.get(why, 0) + 1; continue
    anchors.append([idx[rid], round(rmp, 3), smp, 'I-85' if (c == 'renumbered stretch' and name == 'I-40') else name])
anchors.sort(key=lambda a: (a[0], a[1], a[2]))
doc = {'source': 'NCDOT_Mile_Markers_Published_View (ArcGIS Online), interstate signs, pulled 14 Dec 2026; off-pattern rules of 14 Dec (L75)',
       'taken': P['generated'], 'rids': rids, 'anchors': anchors}
open(out, 'w').write(json.dumps(doc, separators=(',', ':')) + '\n')
print('county routes', len(rids), 'with direction words', sum(1 for r in rids if r[3]), 'anchors', len(anchors), 'left out', left, 'bytes', os.path.getsize(out))
