"""Check 4, part 1 (run 15 Dec 2026): for each of the ten scenarios and both search areas, build the workbench's input
from the store exactly as fetchNetwork builds it live (main = RouteID and measure window from main5; incident point by
pointAt; box cut; classes 1,2,3,80,81,82 then 4; devices cut by the box's geographic bounds and filtered Encoder|DMS;
bridges), and compare it with the live answer in live_fetchnetwork_2026-12-15.json.gz. Writes check4_inputs.json.gz
for check4_graphs.js. Needs pyproj. Usage: python3 check4_build_inputs.py"""
import json, gzip, os, sys, math, re
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(here, "..", "pilot")); sys.path.insert(0, here)
from compact import decode
from pyproj import Transformer
T = Transformer.from_crs(2264, 4269, always_xy=True)
c = json.load(gzip.open(os.path.join(here, "network_store_2026-12-15.json.gz"))); st = decode(c); main5 = c["main5"]
lv = json.load(gzip.open(os.path.join(here, "live_fetchnetwork_2026-12-15.json.gz")))
def plen(p): return sum(math.hypot(p[i][0]-p[i-1][0], p[i][1]-p[i-1][1]) for i in range(1, len(p)))
def pointAt(pts, frac):
    L = plen(pts) * frac; acc = 0
    for i in range(1, len(pts)):
        d = math.hypot(pts[i][0]-pts[i-1][0], pts[i][1]-pts[i-1][1])
        if acc + d >= L: t = (L-acc)/d if d else 0; return [pts[i-1][0]+t*(pts[i][0]-pts[i-1][0]), pts[i-1][1]+t*(pts[i][1]-pts[i-1][1])]
        acc += d
    return pts[-1]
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
dll = [T.transform(f["geometry"]["x"], f["geometry"]["y"]) for f in st["devs"]]
SF = ["RouteID", "RouteName", "StreetName", "RouteClass", "TravelDirection", "BeginMp1", "EndMp1"] + [f"Route{k}{x}" for k in range(2, 7) for x in ("Class", "Number", "Qualifier", "Inventory")]
def strip(f, keys): return {"attributes": {k: f["attributes"][k] for k in keys}, "geometry": f["geometry"]}
out = {}; allok = True
for key, L in lv["runs"].items():
    lrs, rid, up, down, B = L["lrs"], L["rid"], L["up"], L["down"], L["box"]
    lo, hi = round(lrs - up - 0.3, 2), round(lrs + down + 0.3, 2)
    main = [strip(f, ["RouteID", "BeginMp1", "EndMp1", "StreetName", "RouteName"]) for f in main5 if f["attributes"]["RouteID"] == rid and f["attributes"]["EndMp1"] >= lo and f["attributes"]["BeginMp1"] <= hi]
    inc = next((f for f in main if f["attributes"]["BeginMp1"] <= lrs <= f["attributes"]["EndMp1"]), main[0]); ia = inc["attributes"]
    P = pointAt(inc["geometry"]["paths"][0], (lrs - ia["BeginMp1"]) / max(1e-9, ia["EndMp1"] - ia["BeginMp1"]))
    x0, y0, x1, y1 = P[0]-B, P[1]-B, P[0]+B, P[1]+B
    ins = lambda f: any(seg_hits(p[i-1], p[i], x0, y0, x1, y1) for p in f["geometry"]["paths"] for i in range(1, len(p)))
    hit = [f for f in st["segs"] if f["attributes"]["RouteClass"] in ("1", "2", "3", "80", "81", "82", "4") and ins(f)]
    segs = [strip(f, SF) for f in hit if f["attributes"]["RouteClass"] != "4"] + [strip(f, SF) for f in hit if f["attributes"]["RouteClass"] == "4"]
    ll = [T.transform(x, y) for x in (x0, x1) for y in (y0, y1)]
    a0, a1, b0, b1 = min(p[0] for p in ll), max(p[0] for p in ll), min(p[1] for p in ll), max(p[1] for p in ll)
    devs = [strip(f, ["Name", "LocationDescr", "DeviceType"]) for f, (lo_, la) in zip(st["devs"], dll) if a0 <= lo_ <= a1 and b0 <= la <= b1 and re.search("Encoder|DMS", f["attributes"]["DeviceType"] or "")]
    bridges = [strip(f, ["BRDG_NBR", "F_CARRIED", "FTR_INTRSC", "RTE_ID", "SERVICEUNDER"]) for f in st["bridges"] if x0 <= f["geometry"]["x"] <= x1 and y0 <= f["geometry"]["y"] <= y1]
    S = {"main": main, "segs": segs, "devs": devs, "bridges": bridges}
    res = []
    for k in ("main", "segs", "devs", "bridges"):
        a = [json.dumps(x, sort_keys=True) for x in S[k]]; b = [json.dumps(x, sort_keys=True) for x in L[k]]
        same = sorted(a) == sorted(b); allok &= same
        res.append(f"{k} {len(a)}/{len(b)} {'same' if same else 'DIFF'}{'' if a == b or not same else ' (order differs)'}")
    print(f"scenario {L['scenId']}, {B/5280:.0f} mi: P store {P[0]:.1f},{P[1]:.1f} live {L['P'][0]:.1f},{L['P'][1]:.1f}; " + "; ".join(res))
    base = {"kind": "ncdot-detour-workbench-network", "v": 1, "scenId": L["scenId"], "rid": rid, "lrs": lrs, "lrsSource": "measured", "box": B, "up": up, "down": down, "secondary": True}
    out[key] = {"live": dict(base, taken=lv["taken"], main=L["main"], segs=L["segs"], devs=L["devs"], bridges=L["bridges"]),
                "store": dict(base, taken=c["meta"]["taken"], **S)}
gzip.open(os.path.join(here, "check4_inputs.json.gz"), "wt").write(json.dumps(out))
print("ALL INPUTS IDENTICAL" if allok else "INPUT DIFFERENCES ABOVE")
