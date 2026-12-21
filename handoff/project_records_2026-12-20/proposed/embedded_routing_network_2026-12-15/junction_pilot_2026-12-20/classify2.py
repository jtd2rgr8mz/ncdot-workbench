"""Junction pilot step 4: an unmatched NCDOT junction counts as joined when the graph joins the same two roads there
under another carriageway's RouteID (same class and number, other inventory digit; NCDOT's table and its roads layer
name different carriageways of one road). Usage: python3 classify2.py <graph> <cls> <review> <out>"""
import json, math, sys, collections
G = json.load(open(sys.argv[1])); C = json.load(open(sys.argv[2])); RV = {(r['a'], r['b'], tuple(r['at'])): r for r in json.load(open(sys.argv[3]))}
road = lambda r: r[0] + r[3:8]
NEAR = 60
def joined_as_road(a, b, p):
    for n in G['nodes']:
        if math.dist(n['p'], p) <= NEAR:
            rs = {road(x) for x in n['rids']}
            if road(a) in rs and road(b) in rs and road(a) != road(b): return n['k']
    return None
kinds = collections.Counter(); out = []
for i in C['items']:
    k = i['kind']; p = i['at']
    if 'Claude-review' in k:
        r = RV[(i['a'], i['b'], tuple(p))]
        if r['graph_way_ft'] is not None and abs(r['graph_way_ft'] - r['gap_ft']) < 1: k = 'joined in the graph, at the other carriageway\'s node (gap = graph way)'
        else: k = 'Claude-review: NCDOT junction with no direct join in the graph'
    elif k.startswith('junction point is off'):
        n = joined_as_road(i['a'], i['b'], p)
        if n: k = 'joined in the graph under the other carriageway\'s RouteID'
        elif i['a'][0] == '8' or i['b'][0] == '8': k = 'ramp junction placed away from the ramp (table measure vs roads layer)'
        else: k = 'Claude-review: table measure places the junction off the other road'
    kinds[k] += 1; out.append(dict(i, kind2=k))
for k, v in kinds.most_common(): print(v, k)
json.dump({'kinds': kinds, 'items': out}, open(sys.argv[4], 'w'), indent=1)
for i in out:
    if i['kind2'].startswith('Claude-review'): print(' ', i['kind2'][15:40], i['a_name'], '|', i['b_name'], i['at'], i['dist_a_ft'], i['dist_b_ft'])
