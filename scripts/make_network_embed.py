"""Workbench 1.9.5 (15 Dec 2026): the stored NCDOT network the page carries, cut down to what the workbench reads.
Reads the full store (proposed/embedded_routing_network_2026-12-15/full_pull/network_store_<date>.json.gz, checked
against live NCDOT in checks 1 to 4) and keeps:
  segs     every road piece, with the fields fetchNetwork and fetchWide ask NCDOT for (RouteID ... EndMp1 and
           Route2-Route6 Class/Number/Qualifier/Inventory), geometry at maxAllowableOffset 15, in the store's order
           (OBJECTID), which is the order NCDOT answers in
  devs     the devices the workbench keeps (DeviceType containing Encoder or DMS: cameras and message signs)
  bridges  every structure, with the five fields the workbench reads
  main5    every interstate piece at maxAllowableOffset 5 (fetchNetwork's carriageway query)
  ist60    every interstate piece at maxAllowableOffset 60 (fetchWide's interstate query)
Same compact form as the store: strings once in a shared dictionary (-1 = null), numbers as they are, road geometry
as the first point and whole-foot steps, device and structure x/y exact. gzip, then base64, one line.
Decoding the result gives exactly the stored features with those fields (checked below, run every time).
Usage: python3 -I scripts/make_network_embed.py <full store .json.gz> <out .b64>"""
import gzip, json, sys, base64, hashlib, re, os
here = os.path.dirname(os.path.abspath(__file__))
src, out = sys.argv[1], sys.argv[2]
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(src)), "..", "pilot"))
from compact import decode

SF = ["RouteID", "RouteName", "StreetName", "RouteClass", "TravelDirection", "BeginMp1", "EndMp1"] + \
     [f"Route{k}{x}" for k in range(2, 7) for x in ("Class", "Number", "Qualifier", "Inventory")]
MF = ["RouteID", "BeginMp1", "EndMp1", "StreetName", "RouteName"]
IF = ["RouteID", "RouteName", "StreetName", "RouteClass", "TravelDirection", "BeginMp1", "EndMp1"]
DF = ["Name", "LocationDescr", "DeviceType"]
BF = ["BRDG_NBR", "F_CARRIED", "FTR_INTRSC", "RTE_ID", "SERVICEUNDER"]

c = json.load(gzip.open(src)); st = decode(c)
D, ix = [], {}
def s(v):
    if v is None: return -1
    if v not in ix: ix[v] = len(D); D.append(v)
    return ix[v]
def table(feats, keys, line):
    kinds = {}
    for k in keys:
        vals = [f["attributes"][k] for f in feats]
        kinds[k] = "s" if any(isinstance(v, str) for v in vals) else "n"
        assert not (kinds[k] == "s" and any(v is not None and not isinstance(v, str) for v in vals)), k
    t = {"keys": keys, "kinds": kinds, "cols": {k: [s(f["attributes"][k]) if kinds[k] == "s" else f["attributes"][k] for f in feats] for k in keys}}
    if line:
        g = []
        for f in feats:
            (p,) = f["geometry"]["paths"]
            assert all(float(v).is_integer() for q in p for v in q)
            fl = [int(p[0][0]), int(p[0][1])]
            for a, b in zip(p, p[1:]): fl += [int(b[0] - a[0]), int(b[1] - a[1])]
            g.append(fl)
        t["geom"] = g
    else:
        t["xy"] = [[f["geometry"]["x"], f["geometry"]["y"]] for f in feats]
    return t
devs = [f for f in st["devs"] if re.search("Encoder|DMS", f["attributes"]["DeviceType"] or "")]
m = c["meta"]
E = {"v": 1, "kind": "ncdot-workbench-network-store", "taken": m["taken"],
     "takenParts": {k: v for k, v in m.items() if k.startswith("taken_")}, "source": m["source"], "extent": m["extent"],
     "dict": D, "segs": table(st["segs"], SF, True), "devs": table(devs, DF, False), "bridges": table(st["bridges"], BF, False),
     "main5": table(c["main5"], MF, True), "ist60": table(c["ist60"], IF, True)}

# round trip: decoding the embed gives exactly the stored features, cut to the kept fields
def undo(t, line):
    n = len(t["cols"][t["keys"][0]]); res = []
    for i in range(n):
        a = {k: ((None if t["cols"][k][i] == -1 else D[t["cols"][k][i]]) if t["kinds"][k] == "s" else t["cols"][k][i]) for k in t["keys"]}
        if line:
            fl = t["geom"][i]; x, y = fl[0], fl[1]; pts = [[x, y]]
            for j in range(2, len(fl), 2): x += fl[j]; y += fl[j + 1]; pts.append([x, y])
            res.append({"attributes": a, "geometry": {"paths": [pts]}})
        else:
            res.append({"attributes": a, "geometry": {"x": t["xy"][i][0], "y": t["xy"][i][1]}})
    return res
cut = lambda feats, keys: [{"attributes": {k: f["attributes"][k] for k in keys}, "geometry": f["geometry"]} for f in feats]
J = lambda x: json.dumps(x, sort_keys=True)
checks = {"segs": J(undo(E["segs"], True)) == J(cut(st["segs"], SF)), "devs": J(undo(E["devs"], False)) == J(cut(devs, DF)),
          "bridges": J(undo(E["bridges"], False)) == J(cut(st["bridges"], BF)),
          "main5": J(undo(E["main5"], True)) == J(cut(c["main5"], MF)), "ist60": J(undo(E["ist60"], True)) == J(cut(c["ist60"], IF))}
blob = gzip.compress(json.dumps(E, separators=(",", ":"), ensure_ascii=True).encode(), 9, mtime=0)
b64 = base64.b64encode(blob).decode()
open(out, "w", newline="\n").write(b64 + "\n")
lines = [f"source store {os.path.basename(src)} sha256 {hashlib.sha256(open(src, 'rb').read()).hexdigest()}",
         f"road pieces {len(st['segs']):,}; devices kept {len(devs):,} of {len(st['devs']):,} (Encoder or DMS); structures {len(st['bridges']):,}; main5 {len(c['main5']):,}; ist60 {len(c['ist60']):,}; dictionary strings {len(D):,}",
         "round trip identical: " + ", ".join(f"{k} {v}" for k, v in checks.items()),
         f"gzip {len(blob):,} bytes, sha256 {hashlib.sha256(blob).hexdigest()}",
         f"base64 {len(b64):,} characters -> {os.path.basename(out)}"]
print("\n".join(lines))
sys.exit(0 if all(checks.values()) else 1)
