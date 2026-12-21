#!/usr/bin/env python3
"""Exits and mile-marker signs of every route class for the workbench's incident entry (1.9.17, 20 Dec 2026, ledger L124).
  python3 -I scripts/make_route_refs.py <exits .json> <other mile-marker signs .json> <network store .json.gz> <out .json>
Inputs (pulled live 20 Dec 2026 in the desktop browser, SHA-256 checked on arrival; kept in
proposed/operator_app_2026-12-20/route_refs_2026-12-20/):
 - NCDOT_HighwayExitsER (ArcGIS Online), every row: [OBJECTID, RouteID, Measure, ExitNumber, ExitName, ToDate, LocError, x, y]
   with x, y in NC State Plane feet (2264). Rows with no point, no measure or a retired ToDate are left out.
 - NCDOT_Mile_Markers_Published_View, the signs whose RouteName is not an interstate: [PermId, RouteID, RouteName, County,
   RouteDirection, SignMP, RouteMP, Latitude, Longitude, EditDate]. (The interstate signs are data/mm_signs.json, L122.)
 - the network store of 15 Dec 2026 (each county route's length and whether its pieces are one-way).
Sign rules (the interstate rules of 14 Dec, L75, as far as they carry over): a sign is kept when a neighbour on the same county
route, at most 2.5 mi away and of the same numbering, agrees with it (the sign numbers change by the measure change, within
0.35 mi, in the county route's direction); a sign no neighbour agrees with is left out, as are signs off the stored roads.
The direction words of a county route are the words its signs use most (ties: the RouteID's inventory digit, 6 Westbound,
4 Southbound). A county route whose pieces are two-way (an undivided road: both directions on one RouteID) carries both
directions: the words of travel with the measure and against it, from the route's axis (east-west or north-south, summed
over its two-way county routes) and the way the county route's measure runs along it.
Exit points are placed on their county route as the store measures it (NCDOT re-measured NC-540 in Wake: exit 69 is at 15.344 in
the table, 32.541 on the route now, run 20 Dec); where the table's RouteID no longer holds that pavement (I-74 in Randolph is
recorded under I-73, US routes under the interstates they share), on the RouteID that now carries the route there.
Output: {source, taken, exits: [[RouteID now carrying the exit, measure, exit number, exit name, x, y, the exit's route]], rids: [[RouteID, route, county, direction
words, runs (1 with the measure, -1 against, 0 unknown), length mi, signs' own words, two-way 1/0]], anchors: [[rid index,
RouteMP, SignMP, numbering]]}: the rids and anchors in the shape of data/mm_signs.json, for the page to append."""
import gzip, json, os, re, sys
ex_p, mm_p, store_p, out = sys.argv[1:5]
X, M, E = json.load(open(ex_p)), json.load(open(mm_p)), json.load(gzip.open(store_p))
D, T = E['dict'], E['segs']
def col(k): c, kind = T['cols'][k], T['kinds'][k]; return [(None if v == -1 else D[v]) for v in c] if kind == 's' else c
rid_c, td_c, b_c, e_c = col('RouteID'), col('TravelDirection'), col('BeginMp1'), col('EndMp1')
length, oneway, pieces = {}, {}, {}
for i, (r, t, b, e) in enumerate(zip(rid_c, td_c, b_c, e_c)):
    length[r] = max(length.get(r, 0), e or 0); o = oneway.setdefault(r, [0, 0]); o[0 if t == 'One-way' else 1] += 1; pieces.setdefault(r, []).append(i)
def pts(i):
    fl = T['geom'][i]; x, y = fl[0], fl[1]; p = [(x, y)]
    for j in range(2, len(fl), 2): x += fl[j]; y += fl[j + 1]; p.append((x, y))
    return p
# the pieces that carry a route on one side, by their own RouteID or a Route2-Route6 slot (shared pavement is recorded once,
# under one route: L77), keyed class|number|qualifier|side (inventory 0 or 8 one side, 4, 6 or 9 the other)
side = lambda d: 'i' if str(d) in '08' else 'o'
carry = {}
alt = [[col('Route%d%s' % (k, f)) for f in ('Class', 'Number', 'Qualifier', 'Inventory')] for k in range(2, 7)]
for i, r in enumerate(rid_c):
    if r and len(r) == 11 and r[0] != '8': carry.setdefault((r[0], int(r[3:8]), r[1], side(r[2])), set()).add(r)
    for c, n, q, v in alt:
        if c[i] and n[i] and v[i] is not None and r: carry.setdefault((str(c[i]), int(n[i]), str(q[i] if q[i] is not None else '0'), side(v[i])), set()).add(r)
from pyproj import Transformer
LL = Transformer.from_crs(4326, 2264, always_xy=True)
def on_rid(rid, x, y, R):
    # the measure of the nearest point of county route rid to (x, y), and the distance in ft; None beyond R ft
    best = None
    for i in pieces.get(rid, []):
        p = pts(i); L = sum(((p[k][0] - p[k - 1][0]) ** 2 + (p[k][1] - p[k - 1][1]) ** 2) ** .5 for k in range(1, len(p))) or 1e-9; acc = 0
        for k in range(1, len(p)):
            ax, ay = p[k - 1]; bx, by = p[k]; dx, dy = bx - ax, by - ay; l2 = dx * dx + dy * dy; sl = l2 ** .5
            u = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) if l2 else 0; d = ((ax + u * dx - x) ** 2 + (ay + u * dy - y) ** 2) ** .5
            if d <= R and (best is None or d < best[1]): best = (b_c[i] + (e_c[i] - b_c[i]) * (acc + u * sl) / L, d)
            acc += sl
    return best
PRE = {'1': 'I-', '2': 'US-', '3': 'NC-', '4': 'SR-'}
QUAL = {'1': ' ALT', '2': ' BYP', '5': 'E', '6': 'W', '7': ' CONN', '8': ' TRK', '9': ' BUS'}
WORDQ = {'bypass': ' BYP', 'business': ' BUS', 'alternate': ' ALT', 'truck': ' TRK', 'connector': ' CONN'}
def label_of_rid(r): return PRE.get(r[0], '?') + str(int(r[3:8])) + QUAL.get(r[1], '')
def label_of_name(n):
    m = re.match(r'^\s*(I|US|NC|SR)\s*-?\s*0*(\d+)\s*([A-Za-z]*)', n or '')
    if not m: return n
    q = m.group(3).lower(); return m.group(1) + '-' + m.group(2) + (WORDQ.get(q, ' ' + q.upper() if q else ''))
exits, ex_left = [], {}
for oid, rid, meas, no, name, todate, err, x, y in X['rows']:
    why = 'no point' if x is None else 'no measure' if meas is None else 'retired' if todate is not None else 'no RouteID' if not rid else None
    if why: ex_left[why] = ex_left.get(why, 0) + 1; continue
    # the point is placed on the county route as the stored network measures it now (NCDOT's measures move when a route is
    # re-measured; the point does not); an exit point more than 300 ft from its county route is left out
    o, route = on_rid(rid, x, y, 300), label_of_rid(rid)
    if o is None and len(rid) == 11:     # the RouteID is no longer the one NCDOT records this pavement under: a route that carries it
        for r2 in sorted(carry.get((rid[0], int(rid[3:8]), rid[1], side(rid[2])), ())):
            o2 = on_rid(r2, x, y, 300)
            if o2 and (o is None or o2[1] < o[1]): o, rid2 = o2, r2
        if o is not None: ex_left['(kept) placed on the RouteID now carrying it'] = ex_left.get('(kept) placed on the RouteID now carrying it', 0) + 1; rid = rid2
    if o is None: ex_left['point not within 300 ft of its RouteID'] = ex_left.get('point not within 300 ft of its RouteID', 0) + 1; continue
    if abs(o[0] - meas) > 0.1: ex_left['(kept) measure re-read from the point, moved > 0.1 mi'] = ex_left.get('(kept) measure re-read from the point, moved > 0.1 mi', 0) + 1
    clean = lambda v: '' if (v or '').strip() in ('', '<Null>') else v.strip()    # the table writes some empty numbers as "<Null>"
    exits.append([rid, round(o[0], 3), clean(no), clean(name), round(x), round(y), route])
exits.sort(key=lambda e: (e[0], e[1]))
by, left = {}, {}
for pid, rid, rname, cty, dirn, smp, rmp, la, lo, ed in M['rows']:
    if rid not in length: left['RouteID not in the stored network'] = left.get('RouteID not in the stored network', 0) + 1; continue
    if smp is None or rmp is None: left['no RouteMP or SignMP'] = left.get('no RouteMP or SignMP', 0) + 1; continue
    # as for exits: the measure is re-read from the sign's point (signs keep the measure of when they were placed: NC-540's
    # Wake signs carry two measure systems, run 20 Dec), and a sign more than 150 ft from its county route is left out
    x, y = LL.transform(lo, la); o = on_rid(rid, x, y, 150)
    if o is None: left['sign not within 150 ft of its RouteID'] = left.get('sign not within 150 ft of its RouteID', 0) + 1; continue
    if abs(o[0] - rmp) > 0.1: left['(kept) measure re-read from the point, moved > 0.1 mi'] = left.get('(kept) measure re-read from the point, moved > 0.1 mi', 0) + 1
    by.setdefault(rid, []).append([o[0], smp, label_of_name(rname), dirn, cty])
def heading(rid):    # from the county route's lowest measure to its highest
    ps = sorted(pieces[rid], key=lambda i: b_c[i]); a = pts(ps[0])[0]; ps = sorted(pieces[rid], key=lambda i: e_c[i]); b = pts(ps[-1])[-1]
    return b[0] - a[0], b[1] - a[1]
axis = {}     # a route's axis: east-west or north-south, from all its two-way county routes together
for rid in by:
    if oneway[rid][1] > oneway[rid][0]: dx, dy = heading(rid); v = axis.setdefault(label_of_rid(rid), [0, 0]); v[0] += abs(dx); v[1] += abs(dy)
def two_words(rid):
    dx, dy = heading(rid); ew = axis[label_of_rid(rid)][0] >= axis[label_of_rid(rid)][1]
    w = ('Eastbound', 'Westbound') if ew else ('Northbound', 'Southbound')
    return w if (dx if ew else dy) >= 0 else (w[1], w[0])
rids, anchors, votes = [], [], {}
for rid in by:
    for s in by[rid]:
        if s[3]: v = votes.setdefault((label_of_rid(rid), rid[2]), {}); v[s[3]] = v.get(s[3], 0) + 1
for rid in sorted(by, key=lambda r: (r[0], int(r[3:8]), r[1], r[8:], r[2])):
    v = sorted(by[rid]); own = [s for s in v if s[2] == label_of_rid(rid)] or v
    sl = [(b[1] - a[1]) / (b[0] - a[0]) for a, b in zip(own, own[1:]) if b[0] - a[0] > 0.05 and b[2] == a[2]]
    run = 0 if not sl else (1 if sum(1 for s in sl if s > 0) >= sum(1 for s in sl if s < 0) else -1)
    keep = []
    for i, s in enumerate(v):
        ok = run != 0 and any(0 < abs(v[j][0] - s[0]) <= 2.5 and v[j][2] == s[2] and abs((v[j][1] - s[1]) - run * (v[j][0] - s[0])) <= 0.35
                              for j in range(max(0, i - 2), min(len(v), i + 3)) if j != i)
        if ok: keep.append(s)
        else: left['no neighbour agrees'] = left.get('no neighbour agrees', 0) + 1
    if not keep: continue
    two = 1 if oneway[rid][1] > oneway[rid][0] else 0
    vv = votes.get((label_of_rid(rid), rid[2]), {})
    words = two_words(rid)[0] if two else (max(vv.items(), key=lambda kv: kv[1])[0] if vv else {'6': 'Westbound', '4': 'Southbound'}.get(rid[2], ''))
    own_w = {}
    for s in keep:
        if s[3]: own_w[s[3]] = own_w.get(s[3], 0) + 1
    ri = len(rids)
    rids.append([rid, label_of_rid(rid), keep[0][4], words, run, round(length[rid], 3), max(own_w.items(), key=lambda kv: kv[1])[0] if own_w else '', two] + ([two_words(rid)[1]] if two else []))
    for s in keep: anchors.append([ri, round(s[0], 3), s[1], s[2]])
anchors.sort(key=lambda a: (a[0], a[1], a[2]))
doc = {'source': 'NCDOT_HighwayExitsER and NCDOT_Mile_Markers_Published_View (ArcGIS Online, signs of routes other than interstates), pulled 20 Dec 2026',
       'taken': {'exits': X['taken'], 'signs': M['taken']}, 'exits': exits, 'rids': rids, 'anchors': anchors}
open(out, 'w').write(json.dumps(doc, separators=(',', ':')) + '\n')
print('exits', len(exits), 'left out', ex_left, '| county routes', len(rids), 'two-way', sum(r[7] for r in rids), 'anchors', len(anchors), 'left out', left, 'bytes', os.path.getsize(out))
