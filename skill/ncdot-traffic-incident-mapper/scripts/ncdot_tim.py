#!/usr/bin/env python3
"""ncdot_tim.py - offline helper for NCDOT ArcGIS incident / ITS / detour mapping.

It never makes network requests. It builds the requests, parses responses that
were fetched elsewhere (a browser, WebFetch), and checks its own output, so
every number it reports can be traced to an input file.

Subcommands
  point      lat/lon <-> NC State Plane ftUS (EPSG 2264), no pyproj needed
  urls       ready-to-paste GET URLs (distance, ITS device query, metadata)
  devices    parse a saved ITS-device query response: dedupe, classify,
             flag data-quality problems, rank by distance, assign C#/D# ids
  webmap     build Web_Map_as_JSON from a small config file
  validate   check a Web_Map_as_JSON file before submitting it
  selftest   run the built-in checks
"""
import argparse, json, math, re, sys
from urllib.parse import urlencode

BASE = "https://gis11.services.ncdot.gov/arcgis/rest/services/"
EXPORT = BASE + "Utilities/PrintingTools/GPServer/Export%20Web%20Map%20Task/execute"
GEOM = BASE + "Utilities/Geometry/GeometryServer/"
ROADS = BASE + "NCDOT_StateMaintainedRoadsQtr/MapServer"
SHIELDS = BASE + "NCDOT_ShieldsQtr/MapServer"
MILEPOSTS = BASE + "NCDOT_MilePostHatching/MapServer"
ITS = BASE + "NCDOT_ITSDevices/NCDOT_ITSDevices/MapServer/0"
SR = {"wkid": 2264}
# URLs above this length have failed in practice (cloud fetcher: <=238 chars passed, >=253 refused, measured 2026-11-02;
# the server accepted ~3,000). Above it, use the HTML form (POST) instead.
SAFE_GET_LEN = 3000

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



# ---- ArcGIS error responses (measured 2026-11-06; references/locating.md section 8) ----
# The server answers errors with HTTP 200 and a JSON body {"error": {...}}, so a saved file can look like a response.
# "Failed to execute query." has two causes that look identical in one response:
#   - passing: spatial queries on the roads layer fail about 1 in 3 times (138 of 426 on 2026-11-06, at every
#     location tried, envelope or point, any output); re-sending the same URL got through within 3 tries in 75 of 75,
#     and the longest run of failures seen was 3. Attribute-only roads queries and ITS-layer queries failed 0 of 146.
#   - permanent: a where clause or outFields naming a field that does not exist gave the same message 16 of 16 times.
# So the message alone can't decide it. Send the same URL again; only a failure that repeats 5 times is the request.
RESEND_MESSAGES = ("Failed to execute query.",)
RESEND_LIMIT = 5


def arcgis_error(resp):
    """None if resp is not an ArcGIS error response. Otherwise a sentence that says what it is and what to do."""
    if not isinstance(resp, dict) or "error" not in resp:
        return None
    e = resp.get("error") or {}
    msg = (e.get("message") if isinstance(e, dict) else str(e)) or ""
    body = json.dumps(e)
    if msg.strip() in RESEND_MESSAGES:
        return ("ArcGIS error %s. This is NOT an answer about the data. On the roads layer's spatial queries it is a "
                "passing server fault (138 of 426 failed on 2026-11-06): send the same URL again, up to %d times, and save "
                "the response that has features. If it fails all %d, the request itself is wrong: the server gives "
                "this same message for a field name that does not exist (check where and outFields). "
                "See references/locating.md section 8." % (body, RESEND_LIMIT, RESEND_LIMIT))
    return ("ArcGIS error %s. Not one seen to clear on a resend: read the message and fix the request "
            "(references/locating.md section 8 lists the errors seen)." % body)


def to_ll(x, y):
    x, y = x * _FT - _FE, _R0 - y * _FT
    r = math.copysign(math.hypot(x, y), _N)
    t = (r / (_A * _FF)) ** (1 / _N)
    th = math.atan2(x, y)
    p = math.pi / 2 - 2 * math.atan(t)
    for _ in range(10):
        es = _E * math.sin(p)
        p = math.pi / 2 - 2 * math.atan(t * ((1 - es) / (1 + es)) ** (_E / 2))
    return math.degrees(p), math.degrees(th / _N + _L0)


def ft_between(a, b): return math.hypot(a[0] - b[0], a[1] - b[1])

# ---------------------------------------------------------------- scale logic
HATCH = [(100000, 15001, "Hatch 1.0 (1-mile ticks)"), (15000, 8001, "Hatch 0.5"),
         (8000, 1501, "Hatch 0.10"), (1500, 0, "Hatch 0.01")]


def map_scale(width_ft, px, dpi): return width_ft / (px / dpi) * 12.0


def hatch_tier(scale):
    for mn, mx, name in HATCH:
        if mx <= scale <= mn: return name
    return "none (outside 1:100,000)"

# ---------------------------------------------------------------- devices
CAMERA_TYPES = {"encoder", "cctv", "camera"}
SIGN_TYPES = {"dms", "cms", "vms"}
COMMS_TYPES = {"switch", "terminal server", "hub", "router"}


def classify(dtype, name):
    """DeviceType says what the equipment is and is taken as given. The name is used only when DeviceType is empty:
    a record named "CCTV-…" but typed Radio is a radio, not a camera (decided 2026-11-03, diversion-method.md)."""
    d, n = (dtype or "").strip().lower(), (name or "").upper()
    if d in SIGN_TYPES: return "DMS"
    if d in CAMERA_TYPES: return "CCTV"
    if d in COMMS_TYPES: return "COMMS"
    if d: return "OTHER"
    if n.startswith("CCTV"): return "CCTV"
    if n.startswith("DMS"): return "DMS"
    return "OTHER"


# The device read (diversion-method.md, "Which devices count"). One copy, used by this tool and by locate.py.
CONTROL_CENTRES = ("STOC", "MRTMC")          # LocationDescr values seen on control-room equipment (2026-11-03)
_DIV_CAMERA_ID = re.compile(r"^D\d{2}-\d")   # Division camera ID, e.g. "D05-1041.5 I-40 EB MM 311"
_ROUTE_IN_TEXT = re.compile(r"(?<![A-Z0-9])I-?0*(\d{1,3})(?![\d.])", re.I)
_SUGGESTS = re.compile(r"CCTV|CAMERA|DMS|CMS", re.I)


def routes_named(*texts):
    """Interstate numbers a device's name or description names ("DMS04-I95-81N" -> {95})."""
    return {int(m) for t in texts for m in _ROUTE_IN_TEXT.findall(t or "")}


def device_read(name, desc, dtype, route=None):
    """Does this inventory record count as a working camera or as a sign for this incident?
    Returns {"cls", "counts", "why", "position_ok"}. position_ok is False when the plotted point is not where the
    equipment watches the road (control-room equipment, a record of a camera sited elsewhere), so the record can't
    serve as a location anchor either. An OFFLINE camera's position is real, so it can still anchor a location."""
    n, d = (name or "").strip(), (desc or "").strip()
    cls = classify(dtype, name)
    out = {"cls": cls, "counts": True, "why": "", "position_ok": True}
    if cls not in ("CCTV", "DMS"):
        out.update(counts=False, why="DeviceType '%s' is not a camera or sign%s" % (
            dtype or "(empty)", " (the name suggests one; DeviceType is taken as given)" if _SUGGESTS.search(n) else ""))
        return out
    if cls == "CCTV":
        if d.upper().split(" ")[0].strip(",;:-") in CONTROL_CENTRES:
            out.update(counts=False, position_ok=False,
                       why="LocationDescr names a control centre (%s): control-room equipment, not a road camera" % d)
        elif _DIV_CAMERA_ID.match(n) and n == d:
            out.update(counts=False, position_ok=False,
                       why="Division camera ID with Name equal to LocationDescr: the record of a camera sited elsewhere, "
                           "plotted at the centre")
        elif re.search(r"(?<![A-Z])OFFLINE(?![A-Z])", n, re.I):   # letter boundaries: "_OFFLINE" and " OFFLINE " both match
            out.update(counts=False, why="name marks the camera out of service: no working camera here")
    if cls == "DMS" and route is not None:
        named = routes_named(n, d)
        if named and int(route) not in named:
            out.update(counts=False, why="wrongRoute: the sign names I-%s, not I-%d (inventory error; never pick it)" % (
                "/I-".join(map(str, sorted(named))), int(route)))
    return out


def parse_devices(resp, crash, merge_ft=50.0, route=None):
    feats = resp.get("features", [])
    flags, rows = [], []
    if resp.get("exceededTransferLimit"):
        flags.append("Query hit the server's record limit (exceededTransferLimit): the device list is INCOMPLETE. Re-query with a smaller envelope.")
    if arcgis_error(resp):
        raise SystemExit(arcgis_error(resp))
    for f in feats:
        a = {k.lower(): v for k, v in f.get("attributes", {}).items()}
        lat, lon = a.get("lat"), a.get("long")
        g = f.get("geometry") or {}
        if lat is None or lon is None:
            if "x" in g and abs(g["x"]) <= 180: lon, lat = g["x"], g["y"]
            elif "x" in g: lat, lon = to_ll(g["x"], g["y"])
            else:
                flags.append("Record %s has no coordinates; skipped." % a.get("objectid")); continue
        xy = to_sp(lat, lon)
        rd = device_read(a.get("name"), a.get("locationdescr"), a.get("devicetype"), route)
        rows.append({"objectid": a.get("objectid"), "name": a.get("name") or "",
                     "desc": (a.get("locationdescr") or "").strip(), "type": a.get("devicetype") or "",
                     "cls": rd["cls"], "counts": rd["counts"], "why": rd["why"], "lat": lat, "lon": lon,
                     "x": xy[0], "y": xy[1], "dist_ft": ft_between(xy, crash) if crash else None})
    # the device read: every camera or sign record that doesn't count is reported with its reason
    for r in rows:
        if r["cls"] in ("CCTV", "DMS") and not r["counts"]:
            flags.append("device read: %s (%s) does not count: %s." % (r["name"], r["type"], r["why"]))
        elif r["cls"] not in ("CCTV", "DMS") and _SUGGESTS.search(r["name"]):
            flags.append("device read: %s does not count: %s." % (r["name"], r["why"]))
    # same name, different place
    by_name = {}
    for r in rows: by_name.setdefault(r["name"], []).append(r)
    for n, rs in by_name.items():
        if n and len(rs) > 1:
            spread = max(ft_between((p["x"], p["y"]), (q["x"], q["y"])) for p in rs for q in rs)
            if spread > merge_ft:
                flags.append("Name '%s' appears at %d places up to %.0f ft apart (objectids %s): duplicate or stale record." %
                             (n, len(rs), spread, ", ".join(str(r["objectid"]) for r in rs)))
    # type vs name mismatch
    for r in rows:
        nm = r["name"].upper()
        if (nm.startswith("DMS") and r["cls"] != "DMS") or (nm.startswith("CCTV") and r["cls"] != "CCTV"):
            flags.append("objectid %s: name '%s' suggests %s but DeviceType is '%s'." %
                         (r["objectid"], r["name"], nm[:4].rstrip("-0123456789"), r["type"]))
        if not r["desc"]:
            flags.append("objectid %s (%s): empty LocationDescr; position only from coordinates." % (r["objectid"], r["name"]))
    # merge same-class records at one site
    sites = []
    for r in sorted(rows, key=lambda r: (r["cls"], r["dist_ft"] if r["dist_ft"] is not None else 0)):
        for s in sites:
            if s["cls"] == r["cls"] and ft_between((s["x"], s["y"]), (r["x"], r["y"])) <= merge_ft:
                s["records"].append(r); break
        else:
            sites.append({"cls": r["cls"], "x": r["x"], "y": r["y"], "lat": r["lat"], "lon": r["lon"],
                          "dist_ft": r["dist_ft"], "records": [r]})
    for s in sites: s["counts"] = any(r["counts"] for r in s["records"])
    # ids by distance within class
    for cls, pre in (("CCTV", "C"), ("DMS", "D"), ("COMMS", "H"), ("OTHER", "O")):
        cs = sorted([s for s in sites if s["cls"] == cls], key=lambda s: s["dist_ft"] if s["dist_ft"] is not None else 0)
        for i, s in enumerate(cs, 1): s["id"] = "%s%d" % (pre, i)
    # different-class overlap (one symbol will hide another on the map)
    vis = [s for s in sites if s["cls"] in ("CCTV", "DMS")]
    for i, s in enumerate(vis):
        for t in vis[i + 1:]:
            if s["cls"] != t["cls"] and ft_between((s["x"], s["y"]), (t["x"], t["y"])) < 150:
                flags.append("%s and %s are within 150 ft; one symbol will hide the other at most scales. Offset the label or note it." % (s["id"], t["id"]))
    return sorted(sites, key=lambda s: s["id"]), flags, len(rows)


def bearing_word(dx, dy):
    ang = (math.degrees(math.atan2(dx, dy)) + 360) % 360
    return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][int((ang + 22.5) // 45) % 8]

# ---------------------------------------------------------------- web map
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
               "color": col, "size": 10 if d["cls"] == "DMS" else 9, "outline": {"color": [255, 255, 255, 255], "width": 1}}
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

# ---------------------------------------------------------------- tool test suite
TOOLS = BASE + "NCDOT_Tools/"
MILEPOST_TASK = TOOLS + "IdentifyRouteMilepostUsingPointTool/GPServer/Identify%20Route%20Milepost%20Using%20Point%20Tool"
ROUTE_TASK = TOOLS + "NCDOTReturnRouteTool/GPServer/NCDOT%20Return%20Route%20Tool"
LAYOUTS_TASK = BASE + "Utilities/PrintingTools/GPServer/Get%20Layout%20Templates%20Info%20Task"
FETCHER_MAX = 240  # cloud page fetcher: every URL <= 238 chars passed and every URL >= 253 was refused (2026-11-02); was 260


def _channel(u):
    return "cloud fetcher OK" if len(u) <= FETCHER_MAX else ("browser GET" if len(u) <= SAFE_GET_LEN else "browser HTML form (POST)")


def test_suite(lat, lon, county, rclass, rnum, rqual, buffer_ft, snapped=None, extent_ft=6000, xy=None):
    """The full validation suite, in the order the dependencies require.
    xy: use these exact 2264 coordinates instead of converting lat/lon (keeps T3 and T6 on the same input point;
    lat/lon rounded to 6 decimals is only good to ~0.4 ft)."""
    x, y = xy if xy else to_sp(lat, lon); T = []
    pt = lambda gx, gy: json.dumps({"geometryType": "esriGeometryPoint", "geometry": {"x": gx, "y": gy}}, separators=(",", ":"))
    def add(tid, name, url, expect, check, note=""):
        T.append({"id": tid, "name": name, "url": url, "chars": len(url), "channel": _channel(url), "expect": expect, "check": check, "note": note})
    add("T0", "Service discovery", BASE + "?f=json", "folders include NCDOT_Tools and Utilities", "none (read)",
        "Then read each task's metadata (append ?f=json to the task URL) for parameter names, choice lists and execution type.")
    add("T1", "GeometryServer project (WGS84 -> 2264)", GEOM + "project?" + urlencode({"geometries": json.dumps(
        {"geometryType": "esriGeometryPoint", "geometries": [{"x": lon, "y": lat}]}, separators=(",", ":")), "inSR": 4326, "outSR": 2264, "f": "json"}),
        "x %.0f, y %.0f (+/- 5 ft; datum handling may shift it slightly)" % (x, y), "check project --expect %.2f %.2f" % (x, y))
    add("T2", "GeometryServer buffer (%g ft)" % buffer_ft, GEOM + "buffer?" + urlencode({"geometries": json.dumps(
        {"geometryType": "esriGeometryPoint", "geometries": [{"x": round(x, 2), "y": round(y, 2)}]}, separators=(",", ":")),
        "inSR": 2264, "outSR": 2264, "bufferSR": 2264, "distances": buffer_ft, "unit": 9003, "unionResults": "false", "geodesic": "false", "f": "json"}),
        "one polygon, area about %.0f sq ft (pi r^2)" % (math.pi * buffer_ft ** 2), "check buffer --radius %g" % buffer_ft, "unit 9003 = US survey foot")
    fs = json.dumps({"geometryType": "esriGeometryPoint", "spatialReference": SR,
                     "features": [{"geometry": {"x": round(x, 2), "y": round(y, 2)}, "attributes": {"OBJECTID": 1}}]}, separators=(",", ":"))
    add("T3", "Identify Route Milepost (async: submitJob)", MILEPOST_TASK + "/submitJob?" + urlencode({"PointLocations": fs, "f": "json"}),
        "jobId, then jobs/<jobId>?f=json until esriJobSucceeded, then jobs/<jobId>/results/IdentifyRouteMPResults?f=json",
        "check gpjob <status.json>; check milepost <results.json>",
        "Result fields include RouteID, Milepost/MEAS, Distance/NEAR_DIST and the snapped point. Record the snapped x/y: T6 uses it.")
    add("T4", "Return Route (async: submitJob)", ROUTE_TASK + "/submitJob?" + urlencode({"CountyName": county, "RouteClass": rclass,
        "RouteNumber": rnum, "RouteQualifier": rqual, "f": "json"}),
        "jobId, then results/ReturnRouteResult: polyline feature(s) with MaintCntyCode and RouteName", "check gpjob; check route <results.json>",
        "Choice lists: RouteClass Interstate|US Route|NC Route|Secondary Route|...; RouteQualifier Normal Route|Business Route|Bypass Route|...")
    add("T5", "Get Layout Templates Info", LAYOUTS_TASK + "/execute?f=json", "list of layout templates (expect Letter ANSI A Landscape, MAP_ONLY etc.)",
        "check layouts <resp.json>")
    if snapped:
        add("T6", "GeometryServer distance (input point -> snapped point)", GEOM + "distance?" + urlencode({"sr": 2264,
            "geometry1": pt(round(x, 2), round(y, 2)), "geometry2": pt(snapped[0], snapped[1]), "f": "json"}),
            "%.2f ft (and it should match T3's Distance)" % math.hypot(x - snapped[0], y - snapped[1]),
            "check distance --expect %.4f" % math.hypot(x - snapped[0], y - snapped[1]),
            "If the server rejects the wrapped geometry, retry with geometry1={\"x\":..,\"y\":..}&geometryType=esriGeometryPoint and record both.")
    else:
        T.append({"id": "T6", "name": "GeometryServer distance", "url": "(run T3 first, then rerun testplan with --snapped X Y)",
                  "chars": 0, "channel": "-", "expect": "equals T3 Distance", "check": "check distance --expect <ft>", "note": ""})
    h = extent_ft / 2; e = {"xmin": round(x - h), "ymin": round(y - h), "xmax": round(x + h), "ymax": round(y + h), "spatialReference": SR}
    bare = {"mapOptions": {"extent": e}, "operationalLayers": [{"url": ROADS}], "exportOptions": {"outputSize": [1200, 900], "dpi": 96}}
    j = json.dumps(bare, separators=(",", ":"))
    add("T7", "Export Web Map, bare roads, PNG32 MAP_ONLY", EXPORT + "?" + urlencode({"Web_Map_as_JSON": j, "Format": "PNG32", "Layout_Template": "MAP_ONLY", "f": "json"}),
        "results[0].value.url ends .png; image shows state roads around the point", "check export --ext png <resp.json>; then LOOK at the image",
        "A square extent in a 4:3 image is padded: it covers ~%.0f x %.0f ft, not %g ft square." % (extent_ft * 4 / 3, extent_ft, extent_ft))
    add("T8", "Export Web Map, Letter ANSI A Landscape PDF", EXPORT + "?" + urlencode({"Web_Map_as_JSON": j, "Format": "PDF",
        "Layout_Template": "Letter ANSI A Landscape", "f": "json"}),
        "results[0].value.url ends .pdf; one letter-landscape page with date, scale text and scale bar", "check export --ext pdf <resp.json>; render and LOOK",
        "Check the file name you open matches the job's URL id (a mismatched _ags_ id means it came from another run).")
    return (x, y), T


def check_response(kind, resp, a):
    """Return (passed: bool|None, lines: list[str]). None = informational."""
    L = []
    if arcgis_error(resp):
        return False, [arcgis_error(resp)]
    if kind == "distance":
        d = resp.get("distance"); L.append("distance = %r" % d)
        if a.expect is None or d is None: return (d is not None) or False, L
        e = a.expect[0] if isinstance(a.expect, list) else a.expect
        ok = abs(d - e) <= a.tol; L.append("expected %.4f +/- %g -> %s" % (e, a.tol, "PASS" if ok else "FAIL")); return ok, L
    if kind == "project":
        g = (resp.get("geometries") or [{}])[0]; L.append("x = %s, y = %s" % (g.get("x"), g.get("y")))
        if a.expect is None or "x" not in g: return "x" in g, L
        dx, dy = g["x"] - a.expect[0], g["y"] - a.expect[1]; ok = math.hypot(dx, dy) <= a.tol
        L.append("offset from expected %.2f ft -> %s" % (math.hypot(dx, dy), "PASS" if ok else "FAIL")); return ok, L
    if kind == "buffer":
        g = (resp.get("geometries") or [{}])[0]; rings = g.get("rings") or []
        if not rings: return False, ["no polygon returned"]
        r = rings[0]; area = abs(sum(r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1] for i in range(len(r) - 1))) / 2
        exp = math.pi * a.radius ** 2; ok = abs(area - exp) / exp < 0.02
        L.append("%d ring(s), %d vertices, area %.0f sq ft vs pi r^2 %.0f -> %s" % (len(rings), len(r), area, exp, "PASS" if ok else "FAIL")); return ok, L
    if kind == "gpjob":
        st = resp.get("jobStatus"); L.append("jobId %s status %s" % (resp.get("jobId"), st))
        for m in resp.get("messages", [])[-5:]: L.append("  msg: %s" % m.get("description"))
        if st in ("esriJobSubmitted", "esriJobWaiting", "esriJobExecuting"): L.append("still running: poll jobs/<jobId>?f=json again"); return None, L
        return st == "esriJobSucceeded", L
    if kind in ("milepost", "route"):
        v = resp.get("value", resp); feats = v.get("features", [])
        L.append("%d feature(s)" % len(feats))
        for f in feats[:10]:
            at = f.get("attributes", {}); g = f.get("geometry", {})
            keys = [k for k in ("RouteID", "RouteName", "Milepost", "MEAS", "Distance", "NEAR_DIST", "MaintCntyCode", "RouteClass", "RouteNumber") if k in at]
            L.append("  " + ", ".join("%s=%s" % (k, at[k]) for k in keys) + ("  @ x=%s y=%s" % (g.get("x"), g.get("y")) if "x" in g else
                     ("  (%d path(s))" % len(g.get("paths", [])) if "paths" in g else "")))
        return len(feats) > 0, L
    if kind == "layouts":
        res = resp.get("results", [{}]); val = res[0].get("value") if res else None
        L.append("param %s; value type %s" % (res[0].get("paramName") if res else None, type(val).__name__))
        names = [t.get("layoutTemplate") or t.get("name") for t in val] if isinstance(val, list) else []
        if names: L.append("templates: " + ", ".join(map(str, names)))
        return bool(val), L
    if kind == "export":
        res = resp.get("results", [{}]); url = (res[0].get("value") or {}).get("url", "") if res else ""
        L.append("Output_File url: " + (url or "(none)"))
        ok = bool(url) and (not a.ext or url.lower().endswith("." + a.ext.lower()))
        if url and a.ext and not ok: L.append("extension is not .%s: the Format field was probably left at its default (PDF)" % a.ext)
        if resp.get("messages"): L.append("messages: " + json.dumps(resp["messages"])[:300])
        L.append("Passing this check only proves a file was made. Open the file and look at it before reporting what it shows.")
        return ok, L
    raise SystemExit("unknown check kind " + kind)


# ---------------------------------------------------------------- CLI
def cmd_testplan(a):
    xy, T = test_suite(a.lat, a.lon, a.county, a.route_class, a.route_number, a.qualifier, a.buffer_ft, a.snapped, a.extent_ft, a.xy)
    print("# NCDOT tool test plan\nPoint: lat %.6f lon %.6f = x %.2f y %.2f (EPSG 2264)\n" % (a.lat, a.lon, xy[0], xy[1]))
    for t in T:
        print("## %s %s\n- channel: %s (%d chars)\n- expected: %s\n- check: `ncdot_tim.py %s`" % (t["id"], t["name"], t["channel"], t["chars"], t["expect"], t["check"]))
        if t["note"]: print("- note: " + t["note"])
        print("- request: %s\n" % t["url"])
    print("Report each test as: exact inputs | raw response or key fields | PASS/FAIL against expected | seen vs inferred.")


_ROUTE = re.compile(r"^\s*(?:I(?:NTERSTATE)?[\s-]*)?(\d{1,3})\s*$", re.I)


def route_arg(v):
    """Interstate number in any common form (40, I-40, I40, Interstate 40); anything else is refused (2026-11-13)."""
    m = _ROUTE.match(str(v))
    if not m:
        raise argparse.ArgumentTypeError("route %r: give an interstate number such as 40 or I-40" % v)
    return int(m.group(1))


def cmd_check(a):
    ok, lines = check_response(a.kind, json.load(open(a.file)), a)
    for l in lines: print(l)
    print("RESULT: " + {True: "PASS", False: "FAIL", None: "PENDING"}[ok])
    sys.exit(0 if ok in (True, None) else 1)


def cmd_point(a):
    if a.lat is not None:
        x, y = to_sp(a.lat, a.lon); print(json.dumps({"x": round(x, 2), "y": round(y, 2), "wkid": 2264,
              "note": "treats input as NAD83; WGS84 differs by ~1-2 m"}))
    else:
        lat, lon = to_ll(a.x, a.y); print(json.dumps({"lat": round(lat, 7), "lon": round(lon, 7)}))


def cmd_urls(a):
    x, y = to_sp(a.lat, a.lon); r = a.radius_ft
    env = "%d,%d,%d,%d" % (x - r, y - r, x + r, y + r)
    out = {"point_2264": [round(x, 2), round(y, 2)],
           "its_devices_query": ITS + "/query?geometry=" + env + "&inSR=2264&outFields=*&f=json",
           "roads_layer_metadata": ROADS + "/0?f=json", "shields_metadata": SHIELDS + "?f=json",
           "mileposts_metadata": MILEPOSTS + "?f=json", "export_form": EXPORT}
    if a.to:
        g1 = json.dumps({"geometryType": "esriGeometryPoint", "geometry": {"x": round(x, 2), "y": round(y, 2)}}, separators=(",", ":"))
        g2 = json.dumps({"geometryType": "esriGeometryPoint", "geometry": {"x": a.to[0], "y": a.to[1]}}, separators=(",", ":"))
        out["distance"] = GEOM + "distance?" + urlencode({"sr": 2264, "geometry1": g1, "geometry2": g2, "f": "json"})
        out["distance_expected_ft"] = round(math.hypot(x - a.to[0], y - a.to[1]), 2)
    for k, v in list(out.items()):
        if isinstance(v, str) and v.startswith("http") and len(v) > FETCHER_MAX:
            out.setdefault("_notes", []).append("%s is %d chars: too long for the cloud page fetcher; use a real browser." % (k, len(v)))
    print(json.dumps(out, indent=1))


def cmd_devices(a):
    resp = json.load(open(a.response))
    crash = to_sp(a.lat, a.lon) if a.lat is not None else None
    sites, flags, n = parse_devices(resp, crash, a.merge_ft, a.route)
    print("Records read: %d   Sites after merging same-type records within %.0f ft: %d" % (n, a.merge_ft, len(sites)))
    if a.route is None:
        print("(No --route given: signs naming another interstate are not checked. Pass --route for the affected one.)")
    print("%-4s %-6s %-5s %8s %-3s  %-45s %s" % ("ID", "Class", "Use", "Dist ft", "Dir", "Description (first record)", "Record names"))
    for s in sites:
        if s["cls"] not in a.classes: continue
        r0 = s["records"][0]
        d = "%.0f" % s["dist_ft"] if s["dist_ft"] is not None else "-"
        dirw = bearing_word(s["x"] - crash[0], s["y"] - crash[1]) if crash else "-"
        use = ("yes" if s["counts"] else "NO") if s["cls"] in ("CCTV", "DMS") else "-"
        print("%-4s %-6s %-5s %8s %-3s  %-45s %s" % (s["id"], s["cls"], use, d, dirw, (r0["desc"] or "(empty)")[:45],
                                                    "; ".join(sorted({r["name"] for r in s["records"]}))))
    print("\nData-quality flags (%d):" % len(flags))
    for f in flags: print(" - " + f)
    if a.emit:
        json.dump([{"id": s["id"], "cls": s["cls"], "counts": s["counts"], "x": round(s["x"], 2), "y": round(s["y"], 2),
                    "records": [{k: r[k] for k in ("objectid", "name", "desc", "type", "lat", "lon", "counts", "why")} for r in s["records"]]}
                   for s in sites if s["cls"] in ("CCTV", "DMS") and (s["counts"] or a.all_devices)], open(a.emit, "w"), indent=1)
        print("\nWrote %s (CCTV + DMS sites that count%s, ready for the webmap config 'devices' key)." % (
            a.emit, ", plus those that don't (--all-devices)" if a.all_devices else "; add --all-devices to include the rest"))


def cmd_webmap(a):
    cfg = json.load(open(a.config))
    if isinstance(cfg.get("devices"), str): cfg["devices"] = json.load(open(cfg["devices"]))
    wm = build_webmap(cfg)
    json.dump(wm, open(a.out, "w"), separators=(",", ":"))
    errs, warns, info = validate(wm)
    for m in info: print("info: " + m)
    for m in warns: print("WARN: " + m)
    for m in errs: print("ERROR: " + m)
    print("wrote " + a.out)
    if a.url and not errs:
        u = EXPORT + "?" + urlencode({"Web_Map_as_JSON": json.dumps(wm, separators=(",", ":")), "Format": a.format,
                                       "Layout_Template": a.layout, "f": "json"})
        open(a.url, "w").write(u); print("wrote GET URL (%d chars) to %s" % (len(u), a.url))
    sys.exit(1 if errs else 0)


def cmd_validate(a):
    errs, warns, info = validate(json.load(open(a.file)))
    for m in info: print("info: " + m)
    for m in warns: print("WARN: " + m)
    for m in errs: print("ERROR: " + m)
    print("RESULT: " + ("FAIL" if errs else "PASS"))
    sys.exit(1 if errs else 0)


def cmd_selftest(_):
    ok = True
    def check(name, cond):
        nonlocal ok; ok &= bool(cond); print(("PASS " if cond else "FAIL ") + name)
    # Reference: NCDOT test point, converted by pyproj 3.x (EPSG 4326 -> 2264) = 1426002, 504859.
    x, y = to_sp(35.121944, -80.919724)
    check("projection matches pyproj within 1 ft (%.2f, %.2f)" % (x, y), abs(x - 1426002) < 1 and abs(y - 504859) < 1)
    lat, lon = to_ll(x, y)
    check("inverse round-trips within 1e-7 deg", abs(lat - 35.121944) < 1e-7 and abs(lon + 80.919724) < 1e-7)
    check("distance between known points = 24.53 ft (server returned 24.531157738783918)",
          abs(math.hypot(1426002 - 1425979.64, 504859 - 504869.09) - 24.531157738783918) < 1e-6)
    check("hatch tier at 1:7,680 is Hatch 0.10", hatch_tier(7680) == "Hatch 0.10")
    check("hatch tier at 1:11,520 is Hatch 0.5", hatch_tier(11520) == "Hatch 0.5")
    resp = {"features": [
        {"attributes": {"ObjectID": 1, "Name": "CCTV-A", "LocationDescr": "I-77 NB @ MM 1.8", "Lat": 35.12175034, "Long": -80.91939747, "DeviceType": "Encoder"}},
        {"attributes": {"ObjectID": 2, "Name": "CCTV-B", "LocationDescr": "I-77 NB @ MM 1.8", "Lat": 35.12175034, "Long": -80.91939747, "DeviceType": "Encoder"}},
        {"attributes": {"ObjectID": 3, "Name": "CCTV-A", "LocationDescr": "", "Lat": 35.12530542, "Long": -80.91442466, "DeviceType": "Encoder"}},
        {"attributes": {"ObjectID": 4, "Name": "DMS10-X", "LocationDescr": "I-77 @ Westinghouse", "Lat": 35.1258, "Long": -80.918, "DeviceType": "Terminal Server"}},
        {"attributes": {"ObjectID": 5, "Name": "DMS-Y", "LocationDescr": "I-485 Inner", "Lat": 35.12159348, "Long": -80.90847015, "DeviceType": "DMS"}}],
        "exceededTransferLimit": True}
    sites, flags, n = parse_devices(resp, to_sp(35.121944, -80.919724))
    cams = [s for s in sites if s["cls"] == "CCTV"]
    check("two co-located cameras merge into one site", len(cams) == 2 and len(cams[0]["records"]) == 2)
    check("nearest camera gets C1 and is ~37 m (about 120 ft) away", cams[0]["id"] == "C1" and 110 < cams[0]["dist_ft"] < 130)
    check("same-name-different-place flagged", any("CCTV-A" in f and "places" in f for f in flags))
    check("DMS name on a terminal server flagged", any("DMS10-X" in f for f in flags))
    check("empty description flagged", any("empty LocationDescr" in f for f in flags))
    check("transfer limit flagged as incomplete", any("INCOMPLETE" in f for f in flags))
    # The device read (decided 2026-11-03). Each kind of record the inventory holds, with the reading that applies.
    # Every case is tested in both directions: the record that doesn't count, and a look-alike that does.
    R = lambda n, d, t, rt=40: device_read(n, d, t, rt)
    check("device read: a road Encoder counts (CCTV05-I40-289M_WADE, 'I-40 @ Wade Ave')",
          R("CCTV05-I40-289M_WADE", "I-40 @ Wade Ave", "Encoder")["counts"] is True)
    check("device read: a record named CCTV but typed Radio is a radio, not a camera",
          classify("Radio", "CCTV-X") == "OTHER" and R("05-1087 CCTV", "I-40 @ Wade Ave", "Radio")["counts"] is False)
    check("device read: with DeviceType empty, the name still decides (CCTV-Y is a camera)", classify("", "CCTV-Y") == "CCTV")
    r = R("AXIS-Q7414-ENC-07", "STOC", "Encoder")
    check("device read: an Encoder at STOC is control-room equipment and can't anchor a location",
          r["counts"] is False and r["position_ok"] is False and "control centre" in r["why"])
    check("device read: MRTMC is a control centre too", R("ENC-1", "MRTMC", "Encoder")["counts"] is False)
    check("device read: a road description that mentions a centre's road is not a centre ('Stockton Rd @ I-40')",
          R("CCTV05-X", "Stockton Rd @ I-40", "Encoder")["counts"] is True)
    r = R("D05-1041.5 I-40 EB MM 311", "D05-1041.5 I-40 EB MM 311", "Encoder")
    check("device read: a Division camera ID whose Name equals LocationDescr is a camera sited elsewhere",
          r["counts"] is False and r["position_ok"] is False and "sited elsewhere" in r["why"])
    check("device read: a Division ID in the description of a road camera doesn't exclude it (PCCTV05-I440-4W_WADE)",
          R("PCCTV05-I440-4W_WADE", "D05-1037.5 I-40 @ mm 301", "Encoder", 440)["counts"] is True)
    r = R("05-1320 CCTV OFFLINE CONST", "Blue Ridge Rd @ Wade Ave", "Encoder")
    check("device read: an OFFLINE camera doesn't count but its position can still anchor",
          r["counts"] is False and r["position_ok"] is True and "out of service" in r["why"])
    check("device read: OFFLINE joined by an underscore is caught too, and OFFLINEX-like words are not",
          R("CCTV05-I40-289M_WADE_OFFLINE", "I-40 @ Wade Ave", "Encoder")["counts"] is False
          and R("CCTV05-I40-289M_WADE", "OFFLINERD @ I-40", "Encoder")["counts"] is True)
    r = R("DMS04-I95-81N", "I-95 NB @ mm 81", "DMS")
    check("device read: a sign naming I-95 doesn't count for an I-40 incident (wrongRoute)", r["counts"] is False and "wrongRoute" in r["why"])
    check("device read: a sign naming the affected route counts (DMS05-I40-286E for I-40)", R("DMS05-I40-286E", "I-40 EB @ mm 286", "DMS")["counts"] is True)
    check("device read: a sign naming both routes counts for either ('I-85 @ I-73')", R("DMS07-I73-1", "I-85 @ I-73", "DMS", 85)["counts"] is True)
    check("device read: without a route, a sign isn't route-checked", R("DMS04-I95-81N", "I-95 NB @ mm 81", "DMS", None)["counts"] is True)
    resp2 = {"features": [{"attributes": {"ObjectID": i, "Name": n, "LocationDescr": d, "Lat": 35.82 + i * 1e-4, "Long": -78.74, "DeviceType": t}}
                          for i, (n, d, t) in enumerate([("CCTV05-I40-289M_WADE", "I-40 @ Wade Ave", "Encoder"), ("AXIS-ENC", "STOC", "Encoder"),
                                                         ("05-1087 CCTV", "I-40 @ Wade Ave", "Radio"), ("DMS04-I95-81N", "I-95 NB", "DMS")], 1)]}
    s2, f2, _ = parse_devices(resp2, None, route=40)
    check("devices: the tool output says which records don't count and why (3 of 4 here)",
          sum(f.startswith("device read:") for f in f2) == 3 and [s["counts"] for s in s2 if s["cls"] == "CCTV"].count(True) == 1)
    wm = build_webmap({"center": {"lat": 35.121944, "lon": -80.919724}, "points": [{"lat": 35.121944, "lon": -80.919724, "label": "X", "style": "crash"}],
                       "devices": [{"id": s["id"], "cls": s["cls"], "x": s["x"], "y": s["y"]} for s in sites if s["cls"] in ("CCTV", "DMS")],
                       "corridors": [{"name": "I-485 Inner W of I-77", "where": "RouteID='10800485060' AND BeginMp1>=36.95"}]})
    e, w, i = validate(wm)
    check("built web map validates with no errors", not e)
    bad = json.loads(json.dumps(wm)); bad["operationalLayers"][-1]["featureCollection"]["layers"][0]["featureSet"]["features"][0].pop("attributes")
    check("validator catches a feature without attributes", any("no attributes" in m for m in validate(bad)[0]))
    # response checkers, using responses actually returned on 2026-10-31
    A = argparse.Namespace(expect=[24.53], tol=0.05, radius=500, ext="png")
    check("distance checker passes the real response", check_response("distance", {"distance": 24.531157738783918}, A)[0] is True)
    real_png = {"results": [{"paramName": "Output_File", "dataType": "GPDataFile", "value": {"url":
                "https://gis11.services.ncdot.gov/arcgis/rest/directories/arcgisoutput/Utilities/PrintingTools_GPServer/_ags_3a78c200-d572-11f1-92e5-00505699121e.png"}}], "messages": []}
    check("export checker passes the real PNG response", check_response("export", real_png, A)[0] is True)
    real_pdf = {"results": [{"paramName": "Output_File", "value": {"url": "https://x/_ags_59491f5c-d575-11f1-94f9-00505699ad8b.pdf"}}], "messages": []}
    check("export checker fails a PDF when PNG was asked for (Format left at default)", check_response("export", real_pdf, A)[0] is False)
    check("gpjob checker reports a running job as pending", check_response("gpjob", {"jobId": "j1", "jobStatus": "esriJobExecuting"}, A)[0] is None)
    ring = [[500 * math.cos(t * math.pi / 180), 500 * math.sin(t * math.pi / 180)] for t in range(0, 361, 2)]
    check("buffer checker accepts a 500 ft circle", check_response("buffer", {"geometries": [{"rings": [ring]}]}, A)[0] is True)
    _, T = test_suite(35.121944, -80.919724, "Mecklenburg", "Interstate", 77, "Normal Route", 500, (1425979.64, 504869.09), xy=(1426002, 504859))
    t4 = [t for t in T if t["id"] == "T4"][0]; t6 = [t for t in T if t["id"] == "T6"][0]
    check("Return Route submitJob fits the cloud fetcher (it ran from the cloud on 2026-11-01)", t4["channel"] == "cloud fetcher OK")
    check("T6 expected distance with exact input point = 24.53 ft (matches milepost tool)", "24.53 ft" in t6["expect"])
    check("distance test is routed to a browser (cloud fetcher refused it)", t6["channel"] != "cloud fetcher OK")
    # ArcGIS error bodies (2026-11-06, references/locating.md section 8): same message for a passing fault and a wrong
    # field name, so the advice must cover both; other errors don't get the resend advice.
    e1 = arcgis_error({"error": {"code": 400, "message": "Failed to execute query.", "details": []}})
    e2 = arcgis_error({"error": {"code": 400, "message": "", "details": []}})   # seen for spatialRel=Nope
    check("'Failed to execute query.' -> resend up to %d, then suspect the request" % RESEND_LIMIT,
          bool(e1) and "send the same URL again" in e1 and "field name that does not exist" in e1)
    check("other ArcGIS errors are reported without the resend advice", bool(e2) and "send the same URL again" not in e2)
    check("a normal response is not an error", arcgis_error({"features": []}) is None and arcgis_error([]) is None)
    check("check_response fails an error body", check_response("distance", {"error": {"message": "Failed to execute query."}}, None)[0] is False)
    print("SELFTEST " + ("PASSED" if ok else "FAILED")); sys.exit(0 if ok else 1)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = p.add_subparsers(dest="cmd", required=True)
    s = sp.add_parser("point"); s.add_argument("--lat", type=float); s.add_argument("--lon", type=float)
    s.add_argument("--x", type=float); s.add_argument("--y", type=float); s.set_defaults(f=cmd_point)
    s = sp.add_parser("urls"); s.add_argument("--lat", type=float, required=True); s.add_argument("--lon", type=float, required=True)
    s.add_argument("--radius-ft", type=float, default=13000); s.add_argument("--to", type=float, nargs=2, metavar=("X", "Y"))
    s.set_defaults(f=cmd_urls)
    s = sp.add_parser("devices"); s.add_argument("response"); s.add_argument("--lat", type=float); s.add_argument("--lon", type=float)
    s.add_argument("--merge-ft", type=float, default=50.0); s.add_argument("--emit")
    s.add_argument("--route", type=route_arg, help="affected interstate number (40 or I-40): signs naming another interstate don't count")
    s.add_argument("--all-devices", action="store_true", help="--emit also writes the sites that don't count, marked counts:false")
    s.add_argument("--classes", nargs="+", default=["CCTV", "DMS", "COMMS", "OTHER"]); s.set_defaults(f=cmd_devices)
    s = sp.add_parser("webmap"); s.add_argument("config"); s.add_argument("--out", default="webmap.json")
    s.add_argument("--url"); s.add_argument("--format", default="PNG32"); s.add_argument("--layout", default="MAP_ONLY")
    s.set_defaults(f=cmd_webmap)
    s = sp.add_parser("validate"); s.add_argument("file"); s.set_defaults(f=cmd_validate)
    s = sp.add_parser("testplan"); s.add_argument("--lat", type=float, required=True); s.add_argument("--lon", type=float, required=True)
    s.add_argument("--county", default="Mecklenburg"); s.add_argument("--route-class", default="Interstate")
    s.add_argument("--route-number", type=int, default=77); s.add_argument("--qualifier", default="Normal Route")
    s.add_argument("--buffer-ft", type=float, default=500); s.add_argument("--extent-ft", type=float, default=6000)
    s.add_argument("--snapped", type=float, nargs=2, metavar=("X", "Y"))
    s.add_argument("--xy", type=float, nargs=2, metavar=("X", "Y"), help="exact EPSG 2264 input point (overrides lat/lon conversion)")
    s.set_defaults(f=cmd_testplan)
    s = sp.add_parser("check"); s.add_argument("kind", choices=["distance", "project", "buffer", "gpjob", "milepost", "route", "layouts", "export"])
    s.add_argument("file"); s.add_argument("--expect", type=float, nargs="+"); s.add_argument("--tol", type=float, default=0.05)
    s.add_argument("--radius", type=float, default=500); s.add_argument("--ext"); s.set_defaults(f=cmd_check)
    s = sp.add_parser("selftest"); s.set_defaults(f=cmd_selftest)
    a = p.parse_args(); a.f(a)


if __name__ == "__main__":
    main()
