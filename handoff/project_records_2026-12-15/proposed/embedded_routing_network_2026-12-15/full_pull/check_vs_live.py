"""Check 1b: the store, cut to each scenario's 3-mile and 6-mile boxes, against the live boxes of live_boxes_2026-12-15.json.gz
(taken ~20 minutes after the store). Same box test and comparison as check_vs_pilot.py. Usage: python3 -I check_vs_live.py"""
import json, gzip, os, sys
here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, here); sys.path.insert(0, os.path.join(here, "..", "pilot"))
from compact import decode
import check_vs_pilot as cv  # noqa: reuses seg_hits / norm (runs check 1a on import)
lv = json.load(gzip.open(os.path.join(here, "live_boxes_2026-12-15.json.gz")))
store = decode(json.load(gzip.open(os.path.join(here, "network_store_2026-12-15.json.gz"))))
print("=== check 1b, live boxes taken", lv["taken"])
allok = True
for sid, r in lv["scen"].items():
    P = r["P"]
    for b, live in r["live"].items():
        b = int(b); x0, y0, x1, y1 = P[0]-b, P[1]-b, P[0]+b, P[1]+b
        def inside(f):
            g = f["geometry"]
            if "x" in g: return x0 <= g["x"] <= x1 and y0 <= g["y"] <= y1
            return any(cv.seg_hits(p[i-1], p[i], x0, y0, x1, y1) for p in g["paths"] for i in range(1, len(p)))
        res = []
        for kind in ("segs", "devs", "bridges"):
            st = [f for f in store[kind] if (kind != "segs" or f["attributes"]["RouteClass"] in cv.CL) and inside(f)]
            A, B = sorted(map(cv.norm, st)), sorted(map(cv.norm, live[kind]))
            ok = A == B; allok &= ok
            res.append(f"{kind} {len(A)}/{len(B)} {'same' if ok else 'DIFF'}")
            if not ok:
                sa, sb = set(A), set(B)
                for x in list(sa - sb)[:2]: res.append("  only store " + x[:160])
                for x in list(sb - sa)[:2]: res.append("  only live " + x[:160])
        print(f"scenario {sid}, {b/5280:.0f} mi box: " + "; ".join(res))
print("ALL TEN SCENARIOS IDENTICAL" if allok else "DIFFERENCES ABOVE")
