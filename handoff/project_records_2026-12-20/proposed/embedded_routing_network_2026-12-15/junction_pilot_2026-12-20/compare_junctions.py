"""Junction pilot (20 Dec 2026): NCDOT's own route-junction table (GeometricsReportQtr layer 49) against the joins the
workbench makes (segment ends within 6 ft, ramp-crossing and bridge rules) on the same stored network input.
Usage: python3 compare_junctions.py <check4_inputs.json.gz> <key> <j49 rows .json.gz> <graph dump .json> <out.json>"""
import gzip, json, math, re, sys, collections
inp, key, j49p, gp, outp = sys.argv[1:]
raw = json.load(gzip.open(inp))[key]['store']
J = json.loads(gzip.open(j49p).read())
G = json.load(open(gp))
NEAR = 30.0  # ft: a junction and a graph node this close are the same place
segs = collections.defaultdict(list)
for f in raw['segs']:
    a = f['attributes']; p = (f.get('geometry') or {}).get('paths')
    if p and len(p[0]) > 1: segs[a['RouteID']].append((a['BeginMp1'], a['EndMp1'], p[0], a.get('RouteName'), a.get('StreetName'), str(a.get('RouteClass'))))
name = {r: (v[0][3] or '') + (' / ' + v[0][4] if v[0][4] else '') for r, v in segs.items()}
def at(rid, m):
    best = None
    for b, e, pts, *_ in segs.get(rid, []):
        if b - 1e-5 <= m <= e + 1e-5:
            L = [0.0]
            for i in range(1, len(pts)): L.append(L[-1] + math.dist(pts[i - 1], pts[i]))
            t = 0 if e == b else (m - b) / (e - b); want = t * L[-1]
            for i in range(1, len(pts)):
                if L[i] >= want:
                    f = 0 if L[i] == L[i - 1] else (want - L[i - 1]) / (L[i] - L[i - 1])
                    return [pts[i - 1][0] + f * (pts[i][0] - pts[i - 1][0]), pts[i - 1][1] + f * (pts[i][1] - pts[i - 1][1])]
            return pts[-1]
    return best
rid11 = re.compile(r'^\d{11}$')
groups = collections.defaultdict(set)
for oid, r, x, rn, m, o in J['rows']:
    groups[(r, round(m, 6))].add(x)
nodes = [n for n in G['nodes']]
cell = collections.defaultdict(list)
for n in nodes: cell[(n['p'][0] // NEAR, n['p'][1] // NEAR)].append(n)
def around(p):
    gx, gy = p[0] // NEAR, p[1] // NEAR
    return [n for dx in (-1, 0, 1) for dy in (-1, 0, 1) for n in cell[(gx + dx, gy + dy)] if math.dist(n['p'], p) <= NEAR]
pairs_ncdot = {}   # (ridA, ridB) sorted -> list of points
unplaced, outside = [], 0
for (r, m), xs in groups.items():
    others = sorted(x for x in xs if rid11.match(x) and x != r)
    if not others: continue
    p = at(r, m)
    if p is None: unplaced.append([r, m]); continue
    for x in others:
        if x not in segs: outside += 1; continue
        pairs_ncdot.setdefault(tuple(sorted((r, x))), []).append(p)
res = {'version': G['version'], 'key': key, 'ncdot_rows': len(J['rows']), 'ncdot_taken': J['taken'], 'junction_groups': len(groups),
       'unplaced_on_store': len(unplaced), 'pairs_with_road_outside_input': outside, 'matched': 0, 'missing_in_graph': [], 'graph_only': []}
for (a, b), pts in sorted(pairs_ncdot.items()):
    for p in pts:
        hit = [n for n in around(p) if a in n['rids'] and b in n['rids']]
        if hit: res['matched'] += 1; continue
        na = [n for n in around(p) if a in n['rids']]; nb = [n for n in around(p) if b in n['rids']]
        res['missing_in_graph'].append({'a': a, 'a_name': name.get(a), 'b': b, 'b_name': name.get(b), 'at': [round(p[0]), round(p[1])],
            'a_node_near': bool(na), 'b_node_near': bool(nb), 'tags_near': sorted({n['tag'] for n in na + nb if n['tag']})})
for n in nodes:
    rs = sorted(set(n['rids']))
    for i in range(len(rs)):
        for j in range(i + 1, len(rs)):
            pts = pairs_ncdot.get((rs[i], rs[j]), [])
            if not any(math.dist(p, n['p']) <= NEAR for p in pts):
                res['graph_only'].append({'node': n['k'], 'at': n['p'], 'tag': n['tag'], 'a': rs[i], 'a_name': name.get(rs[i]), 'b': rs[j], 'b_name': name.get(rs[j]),
                                          'ncdot_has_pair_elsewhere': bool(pts)})
res['unplaced'] = unplaced
json.dump(res, open(outp, 'w'), indent=1)
print('graph', G['version'], 'nodes', len(nodes), '| NCDOT junction groups', len(groups), 'pair-points in input', sum(map(len, pairs_ncdot.values())),
      '| matched', res['matched'], '| missing in graph', len(res['missing_in_graph']), '| graph joins not in table', len(res['graph_only']),
      '| unplaced', len(unplaced), '| other road outside input', outside)
