"""Junction pilot step 2: sort NCDOT junctions the workbench graph does not join into kinds.
Usage: python3 classify.py <check4_inputs.json.gz> <key> <cmp.json> <graph dump .json> <out.json>"""
import gzip, json, math, sys, collections
inp, key, cp, gp, outp = sys.argv[1:]
raw = json.load(gzip.open(inp))[key]['store']; C = json.load(open(cp)); G = json.load(open(gp))
lines = collections.defaultdict(list)
for f in raw['segs']:
    p = (f.get('geometry') or {}).get('paths')
    if p: lines[f['attributes']['RouteID']].append(p[0])
BR = [(b['attributes'], (b['geometry']['x'], b['geometry']['y'])) for b in raw['bridges'] if b.get('geometry')]
def cross(a, b):  # segment intersection point or None
    (x1, y1), (x2, y2), (x3, y3), (x4, y4) = a[0], a[1], b[0], b[1]
    d = (x2 - x1) * (y4 - y3) - (y2 - y1) * (x4 - x3)
    if d == 0: return None
    t = ((x3 - x1) * (y4 - y3) - (y3 - y1) * (x4 - x3)) / d; u = ((x3 - x1) * (y2 - y1) - (y3 - y1) * (x2 - x1)) / d
    return (x1 + t * (x2 - x1), y1 + t * (y2 - y1)) if 0 <= t <= 1 and 0 <= u <= 1 else None
def near_line(rid, p):
    best = 1e18
    for pts in lines[rid]:
        for i in range(1, len(pts)):
            (ax, ay), (bx, by) = pts[i - 1], pts[i]; dx, dy = bx - ax, by - ay; L = dx * dx + dy * dy
            t = 0 if L == 0 else max(0, min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / L))
            best = min(best, math.hypot(ax + t * dx - p[0], ay + t * dy - p[1]))
    return best
def interior_cross(a, b, p, R=300):
    out = []
    for A in lines[a]:
        for B in lines[b]:
            for i in range(1, len(A)):
                if math.dist(A[i], p) > R + 2000: continue
                for j in range(1, len(B)):
                    q = cross((A[i - 1], A[i]), (B[j - 1], B[j]))
                    if q and math.dist(q, p) <= R: out.append(q)
    return out
seen, kinds, items = set(), collections.Counter(), []
for m in C['missing_in_graph']:
    k = (m['a'], m['b'], tuple(m['at']))
    if k in seen: continue
    seen.add(k); p = m['at']
    da, db = near_line(m['a'], p), near_line(m['b'], p)
    xs = interior_cross(m['a'], m['b'], p)
    brs = sorted({a['BRDG_NBR'] for a, q in BR if math.dist(q, p) <= 250})
    if any(t.startswith('#bridge') or t.startswith('#x') for t in m['tags_near']) or brs: kind = 'grade separated (bridge record or ramp-crossing rule)'
    elif xs: kind = 'lines cross with no shared end and no bridge record: Claude-review question'
    elif min(da, db) > 60 or max(da, db) > 300: kind = 'junction point is off one of the two roads (placement or measure mismatch)'
    else: kind = 'roads come close but do not meet: Claude-review question'
    kinds[kind] += 1
    items.append(dict(m, kind=kind, dist_a_ft=round(da), dist_b_ft=round(db), interior_crossings=len(xs), bridges_within_250ft=brs))
res = {'unique_missing': len(items), 'kinds': kinds, 'items': items, 'graph_only': C['graph_only']}
json.dump(res, open(outp, 'w'), indent=1)
for k, v in kinds.most_common(): print(v, k)
