"""Check 1a: the full store, cut to scenario 1's 3-mile and 6-mile boxes, against the live answers taken in the pilot
(15 Dec 03:21 UTC, 16 minutes before the full pull). Usage: python3 -I check_vs_pilot.py"""
import json, gzip, os, sys
here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(here, "..", "pilot"))
from compact import decode
pil = json.load(gzip.open(os.path.join(here, "..", "pilot", "pilot_2026-12-15.json.gz"))); P = pil["P"]
store = decode(json.load(gzip.open(os.path.join(here, "network_store_2026-12-15.json.gz"))))
def seg_hits(p, q, x0, y0, x1, y1):
    dx, dy = q[0]-p[0], q[1]-p[1]; t0, t1 = 0.0, 1.0
    for pp, qq in ((-dx, p[0]-x0), (dx, x1-p[0]), (-dy, p[1]-y0), (dy, y1-p[1])):
        if pp == 0:
            if qq < 0: return False
        else:
            r = qq/pp
            if pp < 0: t0 = max(t0, r)
            else: t1 = min(t1, r)
            if t0 > t1: return False
    return True
def inside(f, b):
    x0, y0, x1, y1 = P[0]-b, P[1]-b, P[0]+b, P[1]+b; g = f["geometry"]
    if "x" in g: return x0 <= g["x"] <= x1 and y0 <= g["y"] <= y1
    for path in g["paths"]:
        for i in range(1, len(path)):
            if seg_hits(path[i-1], path[i], x0, y0, x1, y1): return True
    return False
DROP = {"OBJECTID", "ObjectID", "BeginFeatureID", "EndFeatureID", "LocCntyCode"}
def norm(f): return json.dumps({"a": {k: v for k, v in f["attributes"].items() if k not in DROP}, "g": f["geometry"]}, sort_keys=True)
CL = {"1", "2", "3", "80", "81", "82", "4"}
ok = True
for b, live in pil["live"].items():
    b = int(b)
    for kind in ("segs", "devs", "bridges"):
        st = [f for f in store[kind] if inside(f, b) and (kind != "segs" or f["attributes"]["RouteClass"] in CL)]
        A = sorted(map(norm, st)); B = sorted(map(norm, live[kind]))
        same = A == B; ok &= same
        print(f"{b/5280:.0f} mi box {kind}: store cut {len(A)}, live {len(B)}, identical {same}")
        if not same:
            sa, sb = set(A), set(B)
            for x in list(sa - sb)[:3]: print("   only store", x[:200])
            for x in list(sb - sa)[:3]: print("   only live ", x[:200])
print("ALL IDENTICAL" if ok else "DIFFERENCES ABOVE")
