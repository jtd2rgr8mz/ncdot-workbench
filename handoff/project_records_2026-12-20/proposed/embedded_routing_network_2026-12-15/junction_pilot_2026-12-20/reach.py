"""Junction pilot step 3: for each Claude-review junction, the shortest way in the workbench graph (both directions
allowed) from road a's nearest node to road b's nearest node, near the junction. Usage: python3 reach.py <graph> <cls> <out>"""
import json, math, heapq, sys, collections
G = json.load(open(sys.argv[1])); C = json.load(open(sys.argv[2]))
P = {n['k']: n for n in G['nodes']}; adj = collections.defaultdict(list)
for u, v, r, L, one in G['E']: adj[u].append((v, L)); adj[v].append((u, L))
def dij(s, t, cap=3000):
    D = {s: 0}; q = [(0, s)]
    while q:
        d, x = heapq.heappop(q)
        if x == t: return d
        if d > cap: return None
        for y, L in adj[x]:
            if d + L < D.get(y, 1e18): D[y] = d + L; heapq.heappush(q, (d + L, y))
out = []
for i in C['items']:
    if 'Claude-review' not in i['kind']: continue
    p = i['at']
    na = min((n for n in G['nodes'] if i['a'] in n['rids']), key=lambda n: math.dist(n['p'], p))
    nb = min((n for n in G['nodes'] if i['b'] in n['rids']), key=lambda n: math.dist(n['p'], p))
    gap = math.dist(na['p'], nb['p']); way = dij(na['k'], nb['k'])
    out.append(dict(i, node_a=na['k'], node_a_ft=round(math.dist(na['p'], p)), node_b=nb['k'], node_b_ft=round(math.dist(nb['p'], p)), gap_ft=round(gap, 1), graph_way_ft=way))
    print(i['a_name'], '|', i['b_name'], p, 'nodes', round(math.dist(na['p'], p)), round(math.dist(nb['p'], p)), 'gap', round(gap, 1), 'graph way', way)
json.dump(out, open(sys.argv[3], 'w'), indent=1)
