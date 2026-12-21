#!/usr/bin/env python3
"""plan_map.py: the detour skill's map of a plan, through NCDOT's Export Web Map (Utilities/PrintingTools). It builds and
checks the request and, with --export, sends it and downloads the image. Python 3.8+, standard library only.

  python3 scripts/plan_map.py from-plan net.json result.json --course 1 --out webmap.json [--export map.png] [--alt 2]
        result.json = node scripts/detour.js net.json --json; the course's road pieces become highlighted corridors
        (RouteID and measure ranges on the roads layer), the plan's cameras and signs and the incident are marked
  python3 scripts/plan_map.py validate webmap.json
        the checks that caught silent failures: text mixed with markers, features without attributes, the aspect
        padding, the milepost tier at the scale, the GET length (over about 3,000 characters: the HTML form)
  python3 scripts/plan_map.py selftest

The builder and checks are this skill's own copy of the ones in the incident skill's ncdot_tim.py (copied 2026-12-19).
Where highlighted corridors touch on the rendered map, the reviewer can see the detour connect; crossings without a
camera stay reviewer questions."""
import argparse, json, math, os, subprocess, sys
from urllib.parse import urlencode

BASE = "https://gis11.services.ncdot.gov/arcgis/rest/services/"
EXPORT = BASE + "Utilities/PrintingTools/GPServer/Export%20Web%20Map%20Task/execute"
ROADS = BASE + "NCDOT_StateMaintainedRoadsQtr/MapServer"
SHIELDS = BASE + "NCDOT_ShieldsQtr/MapServer"
MILEPOSTS = BASE + "NCDOT_MilePostHatching/MapServer"
SR = {"wkid": 2264}
SAFE_GET_LEN = 3000
HERE = os.path.dirname(os.path.abspath(__file__))

# ---------------------------------------------------------------- projection
# EPSG 2264 NAD83 / North Carolina (ftUS): Lambert Conformal Conic 2SP, GRS80.
# Lat/lon are treated as NAD83; WGS84 input differs by ~1-2 m, which is noted
# in output and is far below the precision these maps need.
_A, _F = 6378137.0, 1 / 298.257222101
_E = math.sqrt(2 * _F - _F * _F)
_FT = 1200.0 / 3937.0
_P1, _P2, _P0, _L0 = map(math.radians, (34 + 20 / 60, 36 + 10 / 60, 33 + 45 / 60, -79.0))
_FE = 609601.22  # metres


def _m(p): return math.cos(p) / math.sqrt(1 - (_E * math.sin(p)) ** 2)
def _t(p): return math.tan(math.pi / 4 - p / 2) / ((1 - _E * math.sin(p)) / (1 + _E * math.sin(p))) ** (_E / 2)


_N = (math.log(_m(_P1)) - math.log(_m(_P2))) / (math.log(_t(_P1)) - math.log(_t(_P2)))
_FF = _m(_P1) / (_N * _t(_P1) ** _N)
_R0 = _A * _FF * _t(_P0) ** _N


def to_sp(lat, lon):
    p, l = math.radians(lat), math.radians(lon)
    r = _A * _FF * _t(p) ** _N
    th = _N * (l - _L0)
    return (_FE + r * math.sin(th)) / _FT, (_R0 - r * math.cos(th)) / _FT



# ---------------------------------------------------------------- scale logic
HATCH = [(100000, 15001, "Hatch 1.0 (1-mile ticks)"), (15000, 8001, "Hatch 0.5"),
         (8000, 1501, "Hatch 0.10"), (1500, 0, "Hatch 0.01")]


def map_scale(width_ft, px, dpi): return width_ft / (px / dpi) * 12.0


def hatch_tier(scale):
    for mn, mx, name in HATCH:
        if mx <= scale <= mn: return name
    return "none (outside 1:100,000)"


def _fc(name, feats):
    for i, f in enumerate(feats, 1): f["attributes"] = {"OBJECTID": i}
    return {"layerDefinition": {"name": name, "geometryType": "esriGeometryPoint",
                                "fields": [{"name": "OBJECTID", "type": "esriFieldTypeOID"}]},
            "featureSet": {"geometryType": "esriGeometryPoint", "features": feats}}


def _text(s, color, size=9, dx=7, dy=0):
    return {"type": "esriTS", "text": s, "color": color, "haloColor": [255, 255, 255, 255], "haloSize": 2,
            "horizontalAlignment": "left", "verticalAlignment": "middle", "xoffset": dx, "yoffset": dy,
            "angle": 0, "kerning": True, "rotated": False, "font": {"family": "Arial", "size": size, "weight": "bold"}}


def _pt(x, y): return {"x": round(x, 2), "y": round(y, 2), "spatialReference": SR}


COLORS = {"CCTV": [0, 140, 70, 255], "DMS": [230, 110, 0, 255], "CRASH": [200, 0, 0, 255],
          "POINT": [0, 112, 255, 255], "CORRIDOR": [0, 90, 255, 255], "ALT": [150, 0, 200, 255]}


def build_webmap(cfg):
    """cfg keys (all optional except center or extent):
    center {lat,lon} | {x,y}; width_ft (default 6000); output [w,h] (default 1200x900); dpi 96;
    scale (forces map scale); layers: {"roads":true,"shields":true,"mileposts":false};
    street_labels: false; points: [{lat/lon|x/y, label, style: crash|point}];
    devices: [{id, cls, x, y}]  (from `devices --emit`);
    corridors: [{name, where, color: corridor|alt}]"""
    w, h = cfg.get("output", [1200, 900]); dpi = cfg.get("dpi", 96)
    if "extent" in cfg:
        ext = dict(cfg["extent"])
    else:
        c = cfg["center"]; cx, cy = (c["x"], c["y"]) if "x" in c else to_sp(c["lat"], c["lon"])
        wf = cfg.get("width_ft", 6000.0); hf = wf * h / w
        ext = {"xmin": round(cx - wf / 2), "ymin": round(cy - hf / 2), "xmax": round(cx + wf / 2), "ymax": round(cy + hf / 2)}
    ext["spatialReference"] = SR
    mo = {"extent": ext}
    if cfg.get("scale"): mo["scale"] = cfg["scale"]
    lyr = cfg.get("layers", {}); ops = []
    if lyr.get("roads", True): ops.append({"id": "roads", "url": ROADS})
    if cfg.get("street_labels"):
        ops.append({"id": "streetnames", "url": ROADS + "/0", "showLabels": True, "layerDefinition": {"drawingInfo": {
            "renderer": {"type": "simple", "symbol": {"type": "esriSLS", "style": "esriSLSNull", "color": [0, 0, 0, 0], "width": 0}},
            "labelingInfo": [{"labelExpression": "[StreetName]", "labelPlacement": "esriServerLinePlacementAboveAlong",
                              "useCodedValues": False, "symbol": {"type": "esriTS", "color": [40, 40, 40, 255],
                              "haloColor": [255, 255, 255, 255], "haloSize": 1.5, "font": {"family": "Arial", "size": 8}}}]}}})
    for i, c in enumerate(cfg.get("corridors", [])):
        ops.append({"id": "corridor_%d" % i, "title": c.get("name", ""), "url": ROADS + "/0", "opacity": c.get("opacity", 0.55),
                    "layerDefinition": {"definitionExpression": c["where"], "drawingInfo": {"renderer": {"type": "simple",
                    "symbol": {"type": "esriSLS", "style": "esriSLSSolid", "color": COLORS["ALT" if c.get("color") == "alt" else "CORRIDOR"],
                               "width": c.get("width", 6)}}}}})
    if lyr.get("mileposts"): ops.append({"id": "mileposts", "url": MILEPOSTS})
    if lyr.get("shields", True): ops.append({"id": "shields", "url": SHIELDS})
    marks, labels = [], []
    for d in cfg.get("devices", []):
        col = COLORS.get(d["cls"], [90, 90, 90, 255])
        sym = {"type": "esriSMS", "style": "esriSMSSquare" if d["cls"] == "DMS" else "esriSMSCircle",
               "color": col, "size": 10 if d["cls"] == "DMS" else 9, "outline": {"color": [255, 255, 255, 255], "width": 1}, "xoffset": d.get("mx", 0), "yoffset": d.get("my", 0)}
        marks.append({"geometry": _pt(d["x"], d["y"]), "symbol": sym})
        labels.append({"geometry": _pt(d["x"], d["y"]), "symbol": _text(d["id"], col, dx=d.get("dx", 7), dy=d.get("dy", 0))})
    for p in cfg.get("points", []):
        x, y = (p["x"], p["y"]) if "x" in p else to_sp(p["lat"], p["lon"])
        crash = p.get("style") == "crash"; col = COLORS["CRASH" if crash else "POINT"]
        marks.append({"geometry": _pt(x, y), "symbol": {"type": "esriSMS", "style": "esriSMSX" if crash else "esriSMSCircle",
                      "color": col, "size": 16 if crash else 10, "outline": {"color": col if crash else [255, 255, 255, 255], "width": 3 if crash else 1.5}}})
        if p.get("label"):
            labels.append({"geometry": _pt(x, y), "symbol": _text(p["label"], col, 10, p.get("dx", 10), p.get("dy", 0))})
    if marks or labels:
        # Text symbols go in their OWN layer and every feature carries attributes:
        # a text symbol mixed into a point layer without attributes was silently
        # dropped by this print service (observed 2026-10-31).
        ops.append({"id": "overlay", "featureCollection": {"layers": [l for l in (
            _fc("Markers", marks) if marks else None, _fc("Labels", labels) if labels else None) if l]}})
    return {"mapOptions": mo, "operationalLayers": ops, "exportOptions": {"outputSize": [w, h], "dpi": dpi}}


def validate(wm):
    errs, warns, info = [], [], []
    mo = wm.get("mapOptions", {}); ext = mo.get("extent", {})
    for k in ("xmin", "ymin", "xmax", "ymax"):
        if k not in ext: errs.append("mapOptions.extent missing " + k)
    if errs: return errs, warns, info
    if ext.get("spatialReference", {}).get("wkid") not in (2264, None): warns.append("extent is not in EPSG 2264")
    w, h = wm.get("exportOptions", {}).get("outputSize", [None, None]); dpi = wm.get("exportOptions", {}).get("dpi", 96)
    ew, eh = ext["xmax"] - ext["xmin"], ext["ymax"] - ext["ymin"]
    if w and h:
        s_fit = max(map_scale(ew, w, dpi), map_scale(eh, h, dpi))
        s = mo.get("scale") or s_fit
        ar_e, ar_o = ew / eh, w / h
        if abs(ar_e - ar_o) / ar_o > 0.03:
            warns.append("extent aspect %.2f != output aspect %.2f: the server will pad the shorter side, so the map covers more ground than the extent says (about %.0f x %.0f ft)." %
                         (ar_e, ar_o, s * (w / dpi) / 12, s * (h / dpi) / 12))
        info.append("MAP_ONLY scale about 1:%s; milepost hatch tier drawn: %s" % (format(round(s), ","), hatch_tier(s)))
        if s > 300000: warns.append("Scale smaller than 1:300,000: StateMaintainedRoads layer 0 and shields layer 0 switch off.")
        info.append("Layout templates use their own frame size; the scale printed on a PDF layout will differ from this MAP_ONLY figure.")
    for op in wm.get("operationalLayers", []):
        fcol = op.get("featureCollection")
        if not fcol: continue
        for L in fcol.get("layers", []):
            feats = L.get("featureSet", {}).get("features", [])
            kinds = {f.get("symbol", {}).get("type") for f in feats}
            if "esriTS" in kinds and len(kinds) > 1:
                errs.append("layer '%s' mixes text and marker symbols; put text in its own layer (mixed text was dropped by this server)." % L["layerDefinition"].get("name"))
            lname = L["layerDefinition"].get("name")
            if any("attributes" not in f for f in feats):
                errs.append("a feature in '%s' has no attributes (features without attributes were dropped)." % lname)
            if any(f.get("geometry", {}).get("spatialReference", {}).get("wkid") not in (2264, None) for f in feats):
                warns.append("'%s' has geometry outside wkid 2264; reproject to avoid relying on server-side projection." % lname)
            out = sum(1 for f in feats if not (ext["xmin"] <= f.get("geometry", {}).get("x", 0) <= ext["xmax"]
                                               and ext["ymin"] <= f.get("geometry", {}).get("y", 0) <= ext["ymax"]))
            if out:
                warns.append("%d of %d features in '%s' lie outside the requested extent and may be cut off; widen the extent or drop them, and do not report them as shown on the map." % (out, len(feats), lname))
    for op in wm.get("operationalLayers", []):
        de = op.get("layerDefinition", {}).get("definitionExpression")
        if de and de.count("'") % 2: errs.append("unbalanced quotes in definitionExpression: " + de)
    j = json.dumps(wm, separators=(",", ":"))
    n = len(EXPORT) + len(urlencode({"Web_Map_as_JSON": j, "Format": "PNG32", "Layout_Template": "MAP_ONLY", "f": "json"})) + 1
    info.append("GET URL length would be %d chars%s" % (n, " (too long: submit through the HTML form)" if n > SAFE_GET_LEN else ""))
    return errs, warns, info



# ---------------------------------------------------------------- the plan as a map config (new, 2026-12-19)
def ranges(pieces):
    """[(rid, a, b)] -> {rid: [[lo, hi], ...]} with touching or overlapping ranges joined (gap under 0.01 mi)."""
    by = {}
    for rid, a, b in pieces: by.setdefault(rid, []).append(sorted((float(a), float(b))))
    for rid, rs in by.items():
        rs.sort(); out = [list(rs[0])]
        for lo, hi in rs[1:]:
            if lo <= out[-1][1] + 0.01: out[-1][1] = max(out[-1][1], hi)
            else: out.append([lo, hi])
        by[rid] = out
    return by


def corridor_where(rid, rs):
    return "RouteID='%s' AND (%s)" % (rid, " OR ".join("(EndMp1>=%.4f AND BeginMp1<=%.4f)" % (lo, hi) for lo, hi in rs))


# ---- marker and label placement, in points (1/72 in) on the exported page; the print service offsets symbols in points
PT_PER_PX = 0.75     # 96 dpi


def _boxes(marks, P, width_ft, px, inc_label):
    """Every drawn marker and label as (owner, kind, x0, y0, x1, y1) in points around the incident."""
    k = width_ft / (px * PT_PER_PX); out = [("incident", "marker", -8, -8, 8, 8), ("incident", "label", 10, -6, 10 + 6.0 * len(inc_label), 6)]
    for m in marks:
        cx, cy = (m["x"] - P[0]) / k + m.get("mx", 0), (m["y"] - P[1]) / k + m.get("my", 0); h = 5 if m["cls"] == "DMS" else 4.5
        out.append((m["id"], "marker", cx - h, cy - h, cx + h, cy + h))
        lx, ly = (m["x"] - P[0]) / k + m.get("dx", 7), (m["y"] - P[1]) / k + m.get("dy", 0)
        out.append((m["id"], "label", lx, ly - 5, lx + 5.4 * len(m["id"]), ly + 5))
    return out


def overlaps(marks, P, width_ft, px, inc_label):
    """Pairs where a marker is covered by another feature's marker or label, or two labels overlap."""
    b = _boxes(marks, P, width_ft, px, inc_label); bad = []
    hit = lambda u, v: u[2] < v[4] and v[2] < u[4] and u[3] < v[5] and v[3] < u[5]
    for i, u in enumerate(b):
        for v in b[i + 1:]:
            if u[0] != v[0] and hit(u, v): bad.append((u[0], u[1], v[0], v[1]))
    return bad


def moved_notes(cfg):
    """Say which markers are drawn off their true spot, and by how far on the ground (live run 6: not said)."""
    k = cfg["width_ft"] / (cfg["output"][0] * PT_PER_PX)
    return ["%s drawn %d pt (about %s ft at this scale) off its true spot, so the %s does not hide it" % (m["id"], round(math.hypot(m["mx"], m["my"])),
            format(round(math.hypot(m["mx"], m["my"]) * k / 10) * 10, ","), "incident's X" if m.get("_near_x") else "marker or label beside it")
            for m in cfg.get("devices", []) if m.get("mx") or m.get("my")]


def layout(marks, P, width_ft, px, inc_label):
    """Move each device's marker (a few points off its spot) and its label so that nothing covers a marker and labels do
    not overlap (live runs 4 and 5, 19 Dec 2026: the Old Reedy Creek camera under the 286E sign or its label, the Wade
    camera under the incident's X). Markers are placed first, each at its spot or the nearest free offset; then each label
    goes right of its marker, or the nearest free row above or below."""
    M = [(0, 0), (-13, 0), (0, -13), (0, 13), (13, 0), (-13, -13), (-13, 13), (13, -13), (13, 13), (-24, 0), (0, -24)]
    for i, m in enumerate(marks):
        for mx, my in M:
            m["mx"], m["my"], m["dx"], m["dy"] = mx, my, 10000, 10000     # its own label out of the way while the marker is placed
            mine = [t for t in _boxes(marks[:i + 1], P, width_ft, px, inc_label) if t[0] == m["id"] and t[1] == "marker"][0]
            others = [t for t in _boxes(marks[:i], P, width_ft, px, inc_label) if t[1] == "marker" or t[0] == "incident"]
            m["_near_x"] = math.hypot(m["x"] - P[0], m["y"] - P[1]) < 300
            if not any(mine[2] < v[4] and v[2] < mine[4] and mine[3] < v[5] and v[3] < mine[5] for v in others): break
    for i, m in enumerate(marks):
        mx, my = m["mx"], m["my"]
        for dx, dy in ((mx + 7, my), (mx + 7, my - 13), (mx + 7, my + 13), (mx + 7, my - 26), (mx + 7, my + 26), (mx + 7, my - 39), (mx + 7, my + 39)):
            m["dx"], m["dy"] = dx, dy
            placed = marks[:i + 1] + [dict(mm, dx=10000, dy=10000) for mm in marks[i + 1:]]
            if not [o for o in overlaps(placed, P, width_ft, px, inc_label) if m["id"] in (o[0], o[2])]: break
    return marks


def plan_config(net, res, course=1, alt=None):
    cs = res.get("courses") or []
    if not 1 <= course <= len(cs): raise SystemExit("course %d: the result has %d courses" % (course, len(cs)))
    cors = []
    for k, col in ((course, "corridor"), (alt, "alt")):
        if not k: continue
        c = cs[k - 1]
        for rid, rs in ranges(c["pieces"]).items():
            cors.append({"name": "course %d %s" % (k, rid), "where": corridor_where(rid, rs), "color": col})
    devs = {}
    for f in net.get("devs") or []:
        at, g = f.get("attributes", {}), f.get("geometry") or {}
        if "x" in g: devs[at.get("Name")] = (g["x"], g["y"], "DMS" if "DMS" in str(at.get("DeviceType")) else "CCTV")
    pl = res.get("plan") or {}; names = []
    for key in ("verify_camera", "downstream_camera"):
        if pl.get(key): names.append(pl[key]["name"])
    names += [x["name"] for x in pl.get("also_at_the_incident", []) + pl.get("queue_cameras", []) + pl.get("signs", [])]
    # the cameras at the course's turns (live run 19 Dec 2026: CCTV05-I40-290W_NC54 at the ramp back to I-40 was not drawn)
    for k in (course, alt):
        if k: names += [q["camera"] for q in cs[k - 1].get("questions", []) if q.get("camera")]
    marks, missing = [], []
    for n in dict.fromkeys(names):
        if n in devs: x, y, cls = devs[n]; marks.append({"id": n, "cls": cls, "x": x, "y": y})
        else: missing.append(n)
    # signs first, so a camera at the same place is drawn on top of the sign's square, not hidden under it (Old Reedy Creek, 19 Dec)
    marks.sort(key=lambda m: m["cls"] != "DMS")
    P = res["incident"]["point_2264"]; box = float(res.get("network", {}).get("box_ft") or 15840)
    inc_label = "Incident %s LRS %.3f" % (res["incident"]["rid"], float(res["incident"]["lrs"]))
    layout(marks, P, 2 * box, 1600, inc_label)
    cfg = {"center": {"x": P[0], "y": P[1]}, "width_ft": 2 * box, "output": [1600, 1200], "corridors": cors, "devices": marks,
           "points": [{"x": P[0], "y": P[1], "label": inc_label, "style": "crash"}],
           "layers": {"roads": True, "shields": True, "mileposts": False}}
    return cfg, missing


def report(wm):
    errs, warns, info = validate(wm)
    for m in info: print("info: " + m)
    for m in warns: print("WARN: " + m)
    for m in errs: print("ERROR: " + m)
    return errs


def cmd_from_plan(a):
    cfg, missing = plan_config(json.load(open(a.network)) if not a.network.endswith(".gz") else json.load(__import__("gzip").open(a.network, "rt")),
                               json.load(open(a.result)), a.course, a.alt)
    for n in missing: print("WARN: %s is in the plan but has no position in the network file; not drawn" % n)
    for n in moved_notes(cfg): print("NOTE: " + n)
    wm = build_webmap(cfg); json.dump(wm, open(a.out, "w"), separators=(",", ":")); errs = report(wm)
    print("wrote %s: %d corridors, %d devices" % (a.out, len(cfg["corridors"]), len(cfg["devices"])))
    if a.export and not errs:
        sys.path.insert(0, HERE); import fetch as F
        resp = F.ask(EXPORT.replace(BASE, F.HOST), {"Web_Map_as_JSON": json.dumps(wm, separators=(",", ":")), "Format": a.format, "Layout_Template": a.layout})
        url = ((resp.get("results") or [{}])[0].get("value") or {}).get("url", "")
        if not url: raise SystemExit("Export Web Map gave no file: %s" % json.dumps(resp)[:400])
        import urllib.request
        b = urllib.request.urlopen(urllib.request.Request(url.replace("https://gis11.services.ncdot.gov/", F.HOST.split("/arcgis/")[0] + "/"),
                                                          headers={"User-Agent": "ncdot-incident-detour-planner"}), timeout=120).read()
        open(a.export, "wb").write(b)
        kind = "png" if b[:8] == b"\x89PNG\r\n\x1a\n" else "pdf" if b[:4] == b"%PDF" else "unknown"
        size = (" %d x %d px" % (int.from_bytes(b[16:20], "big"), int.from_bytes(b[20:24], "big"))) if kind == "png" else ""
        print("exported %s -> %s (%s bytes, %s%s). Look at it before saying what it shows." % (url.rsplit("/", 1)[-1], a.export, format(len(b), ","), kind, size))
        want = "pdf" if a.format == "PDF" else "png" if a.format.startswith("PNG") else None
        if want and kind != want: raise SystemExit("FAIL: asked for %s, got %s" % (want, kind))
    if a.url and not errs:
        u = EXPORT + "?" + urlencode({"Web_Map_as_JSON": json.dumps(wm, separators=(",", ":")), "Format": a.format, "Layout_Template": "MAP_ONLY", "f": "json"})
        open(a.url, "w").write(u); print("wrote GET URL (%d chars) to %s%s" % (len(u), a.url, " (too long for a GET: use the HTML form)" if len(u) > SAFE_GET_LEN else ""))
    sys.exit(1 if errs else 0)


def cmd_validate(a):
    errs = report(json.load(open(a.file))); print("RESULT: " + ("FAIL" if errs else "PASS")); sys.exit(1 if errs else 0)


def cmd_selftest(_):
    import gzip, tempfile
    bad = 0
    def check(name, ok, why=""):
        nonlocal bad; bad += 0 if ok else 1; print(("ok   " if ok else "FAIL ") + name + ("" if ok else "  -> " + str(why)[:300]))
    f = os.path.join(HERE, "fixtures", "network_2026-11-18", "s01.json.gz")
    net = json.load(gzip.open(f, "rt", encoding="utf-8"))
    r = subprocess.run(["node", os.path.join(HERE, "detour.js"), f, "--json"], capture_output=True, text=True)
    res = json.loads(r.stdout) if r.returncode == 0 else {}
    check("detour.js --json on the saved scenario 1 network", bool(res.get("courses")), r.stderr)
    cfg, missing = plan_config(net, res, 1, 2 if len(res.get("courses", [])) > 1 else None)
    rids = {p[0] for p in res["courses"][0]["pieces"]}
    check("every RouteID of course 1 is a corridor", rids <= {c["where"].split("'")[1] for c in cfg["corridors"] if c["color"] == "corridor"}, cfg["corridors"][:2])
    check("every camera and sign of the plan found in the network file", not missing, missing)
    qcams = {q["camera"] for q in res["courses"][0]["questions"] if q.get("camera")}
    check("the cameras at course 1's turns are drawn (%s)" % ", ".join(sorted(qcams)), qcams and qcams <= {m["id"] for m in cfg["devices"]}, qcams)
    cl = [m["cls"] for m in cfg["devices"]]
    check("signs are drawn before cameras, so a camera beside a sign stays visible", cl == sorted(cl, key=lambda c: c != "DMS"), cl)
    inc = cfg["points"][0]["label"]; ov = overlaps(cfg["devices"], res["incident"]["point_2264"], cfg["width_ft"], 1600, inc)
    check("no marker is covered by another feature's marker or label, and no labels overlap (the Old Reedy Creek camera beside 286E, the Wade camera beside the X)", not ov, ov)
    orc = {m["id"]: m for m in cfg["devices"]}
    check("the Old Reedy Creek camera and the Wade camera are moved off their spots, the rest stay put",
          orc["CCTV05-I40-286E_OLDREEDYCREEK"]["mx"] or orc["CCTV05-I40-286E_OLDREEDYCREEK"]["my"], orc["CCTV05-I40-286E_OLDREEDYCREEK"])
    mv = moved_notes(cfg)
    check("the map output says which markers are drawn off their spot and how far (%d said)" % len(mv), any("CCTV05-I40-289M_WADE drawn" in n and "incident's X" in n for n in mv)
          and any("CCTV05-I40-286E_OLDREEDYCREEK drawn" in n for n in mv), mv)
    wade = orc.get("CCTV05-I40-289M_WADE")
    check("the Wade camera (42 ft from the incident) is not under the X", wade and (abs(wade["mx"]) >= 13 or abs(wade["my"]) >= 13), wade)
    wm = build_webmap(cfg); errs, warns, info = validate(wm)
    check("the map passes the checks (text in its own layer, every feature with attributes)", not errs, errs)
    check("the map is in EPSG 2264 and its extent covers the search box", wm["mapOptions"]["extent"]["spatialReference"]["wkid"] == 2264
          and wm["mapOptions"]["extent"]["xmax"] - wm["mapOptions"]["extent"]["xmin"] >= 2 * res["network"]["box_ft"] - 1, wm["mapOptions"]["extent"])
    check("ranges join touching pieces and keep separate ones apart", ranges([("A", 1, 2), ("A", 2.005, 3), ("A", 5, 6)]) == {"A": [[1.0, 3.0], [5.0, 6.0]]})
    bad_wm = {"mapOptions": {"extent": {"xmin": 0, "ymin": 0, "xmax": 10, "ymax": 10}}, "exportOptions": {"outputSize": [100, 100]},
              "operationalLayers": [{"featureCollection": {"layers": [{"layerDefinition": {"name": "m"}, "featureSet": {"features": [
                  {"geometry": {"x": 1, "y": 1}, "symbol": {"type": "esriTS"}}, {"geometry": {"x": 2, "y": 2}, "symbol": {"type": "esriSMS"}, "attributes": {}}]}}]}}]}
    e2 = validate(bad_wm)[0]
    check("validate refuses text mixed with markers and features without attributes", any("mixes" in e for e in e2) and any("no attributes" in e for e in e2), e2)
    print(bad and "%d FAILED" % bad or "SELFTEST PASSED"); sys.exit(1 if bad else 0)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0]); sp = ap.add_subparsers(dest="cmd", required=True)
    s = sp.add_parser("from-plan"); s.add_argument("network"); s.add_argument("result"); s.add_argument("--course", type=int, default=1)
    s.add_argument("--alt", type=int); s.add_argument("--out", required=True); s.add_argument("--url"); s.add_argument("--format", default="PNG32")
    s.add_argument("--export", help="send it to Export Web Map and save the image here"); s.add_argument("--layout", default="MAP_ONLY"); s.set_defaults(f=cmd_from_plan)
    s = sp.add_parser("validate"); s.add_argument("file"); s.set_defaults(f=cmd_validate)
    s = sp.add_parser("selftest"); s.set_defaults(f=cmd_selftest)
    a = ap.parse_args(); a.f(a)


if __name__ == "__main__":
    main()
