"""Check 1c (run 15 Dec 2026): NCDOT keeps ITS devices in 4326, so it tests a 2264 envelope against devices after
projecting the envelope to geographic coordinates (its bounding box is a little larger than the 2264 square). Cutting
the store's devices with the envelope's geographic bounding box reproduces every live device answer.
Needs pyproj. Usage: python3 check_devices_geographic.py"""
import json, gzip, sys, os
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(here, "..", "pilot"))
from compact import decode
from pyproj import Transformer
T = Transformer.from_crs(2264, 4269, always_xy=True)   # NAD83 geographic; NCDOT applies no datum shift to 4326
lv = json.load(gzip.open(os.path.join(here, "live_boxes_2026-12-15.json.gz")))
st = decode(json.load(gzip.open(os.path.join(here, "network_store_2026-12-15.json.gz"))))
dv = [(T.transform(f["geometry"]["x"], f["geometry"]["y"]), f) for f in st["devs"]]
norm = lambda f: json.dumps({"a": {k: v for k, v in f["attributes"].items() if k != "ObjectID"}, "g": f["geometry"]}, sort_keys=True)
bad = 0
for sid, r in lv["scen"].items():
    P = r["P"]
    for b, l in r["live"].items():
        B = int(b); ll = [T.transform(x, y) for x in (P[0]-B, P[0]+B) for y in (P[1]-B, P[1]+B)]
        lo0, lo1 = min(p[0] for p in ll), max(p[0] for p in ll); la0, la1 = min(p[1] for p in ll), max(p[1] for p in ll)
        A = sorted(norm(f) for (lo, la), f in dv if lo0 <= lo <= lo1 and la0 <= la <= la1); L = sorted(map(norm, l["devs"]))
        ok = A == L; bad += not ok
        print(f"scenario {sid}, {B/5280:.0f} mi box: devices {len(A)}/{len(L)} {'same' if ok else 'DIFF'}")
print("ALL 20 BOXES IDENTICAL" if not bad else f"{bad} boxes differ")
