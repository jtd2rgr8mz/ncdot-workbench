#!/usr/bin/env python3
"""signs.py: the manual's message-sign set for an incident (SOP manual VER 2-11, ch06), read live from NCDOT's ITS layer.

  python3 scripts/signs.py --lat 35.80 --lon -78.70 --route 40 --dir EB --mm 289 [--hours 2] [--decision-mm 287]
                           [--mode normal|ramp|wrongway] --out-dir run1/signs
  python3 scripts/signs.py selftest

Each sign (DMS) found is placed in one of the manual's items, in this order (the Project's incident-playbook.md section 4a):
  1 Required (6.5.3) DMS within the area the incident affects: the manual does not define the area, so this item is not
    computed; it is listed as a stated unknown.
  2 Should (6.5.4)   the last affected-route DMS before the key decision point (--decision-mm: the signed mile marker of the
                     exit where the detour or alternate begins; without it, the incident's own mile marker, said so).
  3 20/10 (6.5.6)    affected route: upstream DMS within 20 x H signed miles; adjacent routes: DMS within 10 x H miles.
  4 Ramp/shoulder (6.6, --mode ramp): affected-route DMS within 10 miles only, no adjacent routes.
  5 Wrong way (6.18, --mode wrongway): every DMS within 20 miles on the main route (both directions), 10 on adjacent routes.
Distances on the affected route are signed miles read from the sign names (DMS05-I40-285W = I-40 MM 285, west side).
Distances to adjacent-route signs are straight-line miles from the incident, APPROXIMATE: the manual measures them from
the adjacent route's junction with the affected route, which this does not compute. H is --hours; without it H = 1 and the
list says "duration not given, 1 hour assumed". Live status and the current message are not in the inventory: every sign
is listed "status and current message not checked".
Inventory check (live): for every interstate a sign's name gives, the roads layer is read around the signs for the roads
that carry it (own RouteID or shared Route2-6) and for every road of that number in any class. A sign within 2,000 ft of
either is on its route (I-74 in Forsyth is partly coded NC-74). A sign whose own name gives the route and mile marker but
lies more than 5 mi from any road carrying it is an "inventory error", never chosen (19 Dec: "NCDIV04-DMS-I95 NB MM 103"
sits in Raleigh, nowhere near I-95); between 2,000 ft and 5 mi it is kept, flagged for a check (I-74 on PRJ-67 coding).
A sign that only mentions an interstate (description, or a road named in passing) and is not near it is read as a sign on
another road. The incident point itself is checked too: more than 500 ft from any road carrying --route is a WARNING.
"""
import argparse, json, math, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import fetch as F
from plan_map import to_sp

SIGN_TYPES = ("DMS", "CMS", "VMS")
INCREASING = {"NB", "EB"}
SIDE = {"N": "NB", "S": "SB", "E": "EB", "W": "WB"}
_ROUTE_IN_TEXT = re.compile(r"(?<![A-Z0-9])I-?0*(\d{1,3})(?![\d.])", re.I)
_PATS = [re.compile(r"[-_ ]I-?0*(\d{1,3})-(\d+(?:\.\d+)?)([NSEWM]?)(?![\d.])", re.I),          # DMS05-I40-285W
         re.compile(r"I-?0*(\d{1,3})\s+(NB|SB|EB|WB)\s+MM\s*(\d+(?:\.\d+)?)", re.I),            # ... I-40 EB MM 291
         re.compile(r"-0I0*(\d{1,3})([NS])0*(\d+\.\d+)", re.I)]                                 # Mecklenburg style


def read_name_src(name, desc):
    """(route, signed MM, side, source) from a sign's name or description; None for what it does not say. source is
    "name" when the name itself gives route and mile marker (DMS05-I40-285W, ... I-40 EB MM 291), "desc" when only the
    description does, "text" when an interstate is only mentioned somewhere (DMS05-NC885Toll-4.2S_I40: a nearby road)."""
    for src, t in (("name", name or ""), ("desc", desc or "")):
        m = _PATS[0].search(t)
        if m: return int(m.group(1)), float(m.group(2)), SIDE.get(m.group(3).upper()), src
        m = _PATS[1].search(t)
        if m: return int(m.group(1)), float(m.group(3)), m.group(2).upper(), src
        m = _PATS[2].search(t)
        if m: return int(m.group(1)), float(m.group(3)), SIDE.get(m.group(2).upper()), src
    named = {int(r) for t in (name, desc) for r in _ROUTE_IN_TEXT.findall(t or "")}
    return (next(iter(named)) if len(named) == 1 else None), None, None, "text"


def read_name(name, desc): return read_name_src(name, desc)[:3]


def named_where(rt):
    """Every road segment that carries interstate rt: as its own RouteID or as a shared route (Route2-6). Live run 19 Dec
    2026: DMS05-I440-16W sits 37 ft from road "I 440 WB" whose RouteID is I-87's; DMS07-I85-159N 45 ft from
    "I 85 N I 40 E" whose RouteID is I-40's. Shared pavement carries one RouteID, so the check must read the others too."""
    return "RouteID LIKE '1__%05d%%' OR " % rt + " OR ".join("(Route%dClass='1' AND Route%dNumber='%d')" % (k, k, rt) for k in (2, 3, 4, 5, 6))


NAME_CHECK_FT = 2000
ERROR_FT = 5 * 5280          # live run 5 (19 Dec): good I-74 signs on NC-74/PRJ-67 coding were 10,138 ft from coded I-74; I-95-named signs in Raleigh are 25+ mi from I-95
POINT_FT = 500


def number_where(rt):
    """Every road numbered rt in any class (NC-74, US-74, I-74 ...), own or shared."""
    return "RouteID LIKE '___%05d___' OR " % rt + " OR ".join("Route%dNumber='%d'" % (k, rt) for k in (2, 3, 4, 5, 6))


def seg_dist(x, y, p):
    best = float("inf")
    for i in range(1, len(p)):
        (ax, ay), (bx, by) = p[i - 1][:2], p[i][:2]; dx, dy = bx - ax, by - ay; L = dx * dx + dy * dy
        t = 0 if L == 0 else max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / L))
        best = min(best, math.hypot(ax + t * dx - x, ay + t * dy - y))
    return best


def route_distance(lines):
    """lines: {route number: [paths in 2264 ft]} -> function(route, x, y) giving feet to that route, None if not read."""
    def f(route, x, y):
        if route not in lines: return None
        return min((seg_dist(x, y, p) for p in lines[route]), default=float("inf"))
    return f


def opposite(d): return {"NB": "SB", "SB": "NB", "EB": "WB", "WB": "EB"}.get(d)


def travel_vector(features, a, x0, y0):
    """Unit vector of travel on the affected carriageway near the incident, from the two nearest affected-route signs on
    that side whose signed miles differ by at least 0.5 (lower to higher, reversed for SB/WB). None if there are none."""
    refs = []
    for f in features:
        at = {k.lower(): v for k, v in (f.get("attributes") or {}).items()}
        if str(at.get("devicetype") or "").upper() not in SIGN_TYPES or at.get("lat") is None: continue
        rt, mm, side = read_name(at.get("name"), at.get("locationdescr"))
        if rt == a.route and mm is not None and side in (a.dir, None) and abs(mm - a.mm) >= 0.25:
            refs.append((abs(mm - a.mm), mm, to_sp(at["lat"], at["long"])))
    refs.sort()
    for i in range(len(refs)):
        for j in range(i + 1, len(refs)):
            (_, m1, p1), (_, m2, p2) = refs[i], refs[j]
            if abs(m2 - m1) < 0.5: continue
            if m1 > m2: (m1, p1), (m2, p2) = (m2, p2), (m1, p1)
            dx, dy = p2[0] - p1[0], p2[1] - p1[1]; L = math.hypot(dx, dy)
            if not L: continue
            v = (dx / L, dy / L)
            return v if a.dir in INCREASING else (-v[0], -v[1])
    return None


def build(features, a, route_ft=None, number_ft=None):
    """route_ft(route, x, y): feet from a point to the nearest road carrying that interstate on the live roads layer;
    number_ft: the same for any road of that number in any class (None: not read)."""
    x0, y0 = to_sp(a.lat, a.lon); H = a.hours or 1.0; inc = a.dir in INCREASING
    dec_mm = a.decision_mm if a.decision_mm is not None else a.mm
    out, rows = {"inputs": vars(a).copy(), "H": H, "notes": []}, []
    if not a.hours: out["notes"].append("duration not given, 1 hour assumed")
    if route_ft:
        d0 = route_ft(a.route, x0, y0); dn = number_ft(a.route, x0, y0) if number_ft else None
        if d0 is not None and dn is not None: d0 = min(d0, dn)       # I-74 coded NC-74 counts (live run 7: false warning at 31,692 ft)
        if d0 is not None and d0 > POINT_FT:
            out["notes"].insert(0, "WARNING: the point given is %s from the nearest road carrying I-%d: check --lat/--lon against --route and --mm before using this sign set"
                                % ("not near any road carrying it in the area read" if d0 == float("inf") else "%s ft" % format(round(d0), ","), a.route))
        out["point_to_route_ft"] = None if d0 is None or d0 == float("inf") else round(d0)
    if a.decision_mm is None: out["notes"].append("decision point not given: the incident's own mile marker used for item 2")
    out["notes"] += ["item 1 (DMS within the affected area, 6.5.3) not computed: the manual does not define the area; the NC Operations Map is its tool (6.5.1)",
                     "the end of the queue is unknown before an incident: distances run from the incident",
                     "status and current message not checked: check each sign's message and priority before activation (6.3.1)",
                     "Division and state lines not checked: if the duration reaches into another Division or state, discuss with a supervisor/POC first"]
    travel = travel_vector(features, a, x0, y0)
    for f in features:
        at = {k.lower(): v for k, v in (f.get("attributes") or {}).items()}
        if str(at.get("devicetype") or "").upper() not in SIGN_TYPES: continue
        lat, lon = at.get("lat"), at.get("long")
        if lat is None: continue
        x, y = to_sp(lat, lon); crow = math.hypot(x - x0, y - y0) / 5280.0
        route, mm, side, src = read_name_src(at.get("name"), at.get("locationdescr"))
        r = {"name": at.get("name"), "desc": (at.get("locationdescr") or "").strip(), "lat": lat, "lon": lon, "route": route, "mm": mm, "side": side,
             "straight_mi": round(crow, 2), "items": [], "position": None, "distance_mi": None, "distance_kind": None, "flags": []}
        if re.search(r"(?<![A-Z])OFFLINE(?![A-Z])", r["name"] or "", re.I): r["flags"].append("name marks it OFFLINE")
        d_named = route_ft(route, x, y) if (route_ft and route) else None
        if d_named is not None:
            r["named_route_ft"] = None if d_named == float("inf") else round(d_named)
            far = "none in the area read" if d_named == float("inf") else "nearest %s ft" % format(round(d_named), ",")
            d_num = number_ft(route, x, y) if (number_ft and d_named > NAME_CHECK_FT) else None
            if d_named > NAME_CHECK_FT and d_num is not None and d_num <= NAME_CHECK_FT:
                r["flags"].append("no road coded I-%d within %s ft, but a road numbered %d (another class in the roads layer) is %s ft away: taken as on I-%d"
                                  % (route, format(NAME_CHECK_FT, ","), route, format(round(d_num), ","), route))
            elif d_named > ERROR_FT and src == "name" and (d_num is None or d_num > ERROR_FT):
                r["position"] = "inventory error"; r["distance_mi"] = round(crow, 2); r["distance_kind"] = "straight-line from the incident"
                r["flags"].append("inventory error: its name gives I-%d and a mile marker, but no road carrying I-%d is within 5 mi of where the inventory puts it (%s); not chosen, report it to the ITS inventory owner"
                                  % (route, route, far))
                rows.append(r); continue
            elif d_named > NAME_CHECK_FT and src == "name":
                near = d_named if d_num is None else min(d_named, d_num)
                r["flags"].append("check: no road carrying I-%d within %s ft (%s; nearest road carrying it or numbered %d: %s ft), but within 5 mi: kept as its name says (the road may be coded under another route); confirm on the map"
                                  % (route, format(NAME_CHECK_FT, ","), far, route, format(round(near), ",")))
            elif d_named > NAME_CHECK_FT:
                # only the description, or a road mentioned in passing, gives the interstate: the sign is on another road
                r["flags"].append("its %s mentions I-%d, but no road carrying I-%d is within %s ft (%s): read as a sign on another road"
                                  % ("description" if src == "desc" else "name or description", route, route, format(NAME_CHECK_FT, ","), far))
                r["route"] = route = None; mm = None; side = None; r["mm"] = r["side"] = None
        elif route_ft and route: r["flags"].append("named route I-%d not read: inventory check not made" % route)
        if route == a.route and mm is not None:
            ahead = (mm - a.mm) if inc else (a.mm - mm)            # > 0: downstream of the incident in the travel direction
            kind = "signed miles from the sign's name"
            if abs(ahead) < 0.25:
                # same signed mile as the incident: the name can't say which side it is on (live run 8, 19 Dec 2026:
                # DMS09-I74-49E was taken as upstream at 0.0 mi but is 0.69 mi past an I-74 EB MM 49 incident)
                if travel:
                    ahead = ((x - x0) * travel[0] + (y - y0) * travel[1]) / 5280.0; kind = "along the route from the positions (same signed mile as the incident), APPROXIMATE"
                    r["flags"].append("same signed mile as the incident: placed %.2f mi %s it by its position along the route" % (abs(ahead), "past" if ahead > 0 else "before"))
                else:
                    ahead = 1e-6; r["flags"].append("same signed mile as the incident and no neighbouring signs to tell the travel direction: which side it is on is unknown, so it is not chosen")
            r["position"] = "affected route, downstream" if ahead > 0 else "affected route, upstream"
            r["distance_mi"] = round(abs(ahead), 2); r["distance_kind"] = kind
            other = side == opposite(a.dir)
            if other:
                r["position"] = "affected route, other carriageway"
                r["flags"].append("its name puts it on the %s side: it faces the other carriageway%s" % (side,
                                  " (chosen anyway: a wrong-way driver is on both)" if a.mode == "wrongway" else ", so it is not chosen for %s traffic" % a.dir))
            if side is None: r["flags"].append("side not in the name: which carriageway it faces is a reviewer question")
            up = ahead <= 0 and not other
            if a.mode == "wrongway":
                if abs(ahead) <= 20: r["items"].append("5 wrong-way: main route within 20 mi"); r["position"] = r["position"].replace(", other carriageway", ", other carriageway (wrong way: both directions)")
            elif up:
                before_dec = (mm <= dec_mm) if inc else (mm >= dec_mm)
                if a.mode == "ramp":
                    if abs(ahead) <= 10: r["items"].append("4 ramp/shoulder: affected route within 10 mi")
                elif abs(ahead) <= 20 * H: r["items"].append("3 20/10: affected route within 20 x %g = %g mi" % (H, 20 * H))
                r["_before_dec"] = before_dec
        elif route == a.route:
            r["position"] = "affected route, position unknown (no mile marker in the name)"; r["distance_mi"] = round(crow, 2); r["distance_kind"] = "straight-line, APPROXIMATE"
        else:
            r["position"] = "adjacent route" + ("" if route else " (route not in the name)"); r["distance_mi"] = round(crow, 2); r["distance_kind"] = "straight-line from the incident, APPROXIMATE"
            if a.mode == "wrongway":
                if crow <= 10: r["items"].append("5 wrong-way: adjacent route within 10 mi")
            elif a.mode == "normal" and crow <= 10 * H:
                r["items"].append("3 20/10: adjacent route within 10 x %g = %g mi (APPROXIMATE: from the incident, not the junction)" % (H, 10 * H))
        rows.append(r)
    # item 2: the last affected-route sign before the decision point (or, in ramp mode, one farther than 10 mi at it)
    cands = [r for r in rows if r.get("_before_dec")]
    if cands and a.mode != "wrongway":
        best = min(cands, key=lambda r: abs(r["mm"] - dec_mm)); best["items"].insert(0, "2 should: last DMS at or before the key decision point (MM %g)" % dec_mm)
    for r in rows:
        r.pop("_before_dec", None)
        if "downstream" in (r["position"] or "") and not r["items"]: r["flags"].append("downstream of the incident: does not serve it")
        if r["items"]:
            if (r["position"] or "").startswith("affected route, upstream") and r["distance_mi"] is not None and r["distance_mi"] <= 20:
                n = max(1, round(r["distance_mi"])); r["wording"] = "[incident] | %d %s AHEAD | [lanes closed or driver action]" % (n, "MILE" if n == 1 else "MILES")
            else:
                r["wording"] = "[incident] | NEAR EXIT [X] (or NEAR [CITY] / [STATE LINE]) | [route and direction] (miles only on upstream affected-route signs within 20 mi; past the incident, on the other carriageway, on adjacent routes and 20+ mi: never miles)"
    out["selected"] = sorted([r for r in rows if r["items"]], key=lambda r: (not (r["position"] or "").startswith("affected"), r["distance_mi"] or 0))
    out["not_selected"] = sorted([r for r in rows if not r["items"]], key=lambda r: r["straight_mi"])
    return out


def show(o, pre=()):
    for n in o["notes"]:
        if n.startswith("WARNING"): print(n)          # first, not after the list (live run 6: easy to miss at line 73)
    for l in pre: print(l)                            # the inventory-check lines, after any warning (live run 7)
    print("Sign set (SOP ch06), H = %g h, mode %s" % (o["H"], o["inputs"]["mode"]))
    for r in o["selected"]:
        print("  %-34s %-38s %6s mi (%s)  %s%s" % (r["name"], r["position"], r["distance_mi"], r["distance_kind"], "; ".join(r["items"]),
                                                  ("  FLAGS: " + "; ".join(r["flags"])) if r["flags"] else ""))
        print("      wording: " + r["wording"])
    print("  not selected: %d sign(s): %s" % (len(o["not_selected"]), "; ".join("%s (%s)" % (r["name"], r["position"]) for r in o["not_selected"])))
    for n in o["notes"]: print("  NOTE: " + n)   # warnings repeated here with the other notes


def cmd(a):
    a.dir = {"N": "NB", "S": "SB", "E": "EB", "W": "WB"}.get(a.dir.upper(), a.dir.upper())
    os.makedirs(a.out_dir, exist_ok=True)
    x, y = to_sp(a.lat, a.lon); R = (30 * (a.hours or 1.0) if a.mode == "normal" else 20) * 5280
    fs = F.ask_all(F.ITS, {"where": "UPPER(DeviceType) IN ('DMS','CMS','VMS')", "geometry": "%d,%d,%d,%d" % (x - R, y - R, x + R, y + R), "geometryType": "esriGeometryEnvelope",
                            "inSR": 2264, "outFields": "*", "returnGeometry": "false"})
    F.save({"features": fs}, os.path.join(a.out_dir, "dms.json"))
    named = sorted(({read_name((f.get("attributes") or {}).get("Name"), (f.get("attributes") or {}).get("LocationDescr"))[0] for f in fs} | {a.route}) - {None})
    lines, nums, pre = {}, {}, []; pad = R + 6 * 5280      # 6 mi past the sign area, so the 5 mi test always sees the road
    for rt in named:
        q = {"geometry": "%d,%d,%d,%d" % (x - pad, y - pad, x + pad, y + pad), "geometryType": "esriGeometryEnvelope",
             "inSR": 2264, "outSR": 2264, "outFields": "RouteID", "returnGeometry": "true", "maxAllowableOffset": 20}
        rs = F.ask_all(F.ROADS, dict(q, where=named_where(rt))); lines[rt] = [p for g in rs for p in (g.get("geometry") or {}).get("paths", [])]
        rn = F.ask_all(F.ROADS, dict(q, where=number_where(rt))); nums[rt] = [p for g in rn for p in (g.get("geometry") or {}).get("paths", [])]
        pre.append("  inventory check: I-%d read live, %d feature(s) carrying it and %d numbered %d in any class near the signs" % (rt, len(rs), len(rn), rt))
    json.dump({str(k): [len(lines[k]), len(nums[k])] for k in lines}, open(os.path.join(a.out_dir, "named_routes_read.json"), "w"))
    o = build(fs, a, route_distance(lines), route_distance(nums)); json.dump(o, open(os.path.join(a.out_dir, "sign_set.json"), "w"), indent=1); show(o, pre)


def selftest():
    """Run against the I-40 device reply of 2 Nov 2026 (fixtures/its_I40_2026-11-02.json, scenario 1: I-40 EB MM 289 at Wade Ave)."""
    feats = json.load(open(os.path.join(HERE, "fixtures", "its_I40_2026-11-02.json")))["features"]; bad = 0
    def ck(n, ok, o=None):
        nonlocal bad; bad += 0 if ok else 1; print(("ok   " if ok else "FAIL ") + n + ("" if ok or o is None else "\n" + json.dumps(o)[:1500]))
    A = lambda **k: argparse.Namespace(**dict(dict(lat=35.8030, lon=-78.7090, route=40, dir="EB", mm=289.0, hours=None, decision_mm=None, mode="normal", out_dir="."), **k))
    o = build(feats, A()); sel = {r["name"]: r for r in o["selected"]}
    ck("EB MM 289, 1 h: upstream EB signs 281E, 286E selected on the affected route; downstream 302E not", "DMS05-I40-286E" in sel and "DMS05-I40-281E" in sel and "DMS05-I40-302E" not in sel, o)
    ck("item 2 goes to the last sign before the decision point (286E, 3 signed mi before MM 289)", sel.get("DMS05-I40-286E", {}).get("items", [""])[0].startswith("2 should") and sel["DMS05-I40-286E"]["distance_mi"] == 3.0, o)
    ns = {r["name"]: r for r in o["not_selected"]}
    ck("a west-side sign (285W) is not chosen for EB traffic, and says why", "DMS05-I40-285W" in ns and any("other carriageway" in f for f in ns["DMS05-I40-285W"]["flags"]), o)
    ck("'D05 CMS-18 ... I-40 EB MM 291' is read as I-40 MM 291, downstream", any(r["name"].startswith("D05 CMS-18") and r["mm"] == 291 and "downstream" in r["position"] for r in o["not_selected"] + o["selected"]), o)
    ck("no duration: 'duration not given, 1 hour assumed'; item 1 stated as not computed", "duration not given, 1 hour assumed" in o["notes"] and any(n.startswith("item 1") for n in o["notes"]))
    o2 = build(feats, A(hours=0.25)); s2 = {r["name"] for r in o2["selected"]}
    ck("H = 0.25 h: 20 x H = 5 mi drops 281E (8 mi up) from item 3", "DMS05-I40-281E" not in s2 and "DMS05-I40-286E" in s2, o2)
    o3 = build(feats, A(mode="wrongway")); s3 = {r["name"] for r in o3["selected"]}
    ck("wrong way: main-route signs both sides of the incident within 20 mi (302E downstream included)", "DMS05-I40-302E" in s3 and "DMS05-I40-281E" in s3, o3)
    for r in o3["selected"]:
        if "downstream" in r["position"] or "other carriageway" in r["position"]:
            ck("wrong way: %s (%s) gets no MILES AHEAD" % (r["name"], r["position"]), "MILES AHEAD" not in r["wording"], r); break
    ck("upstream affected-route sign 286E keeps '3 MILES AHEAD'", "3 MILES AHEAD" in sel["DMS05-I40-286E"]["wording"], sel["DMS05-I40-286E"])
    # inventory check: two signs named for I-95 placed in Raleigh (as read live 19 Dec); I-95 drawn ~40 mi east, I-40 through the incident
    x0, y0 = to_sp(35.8030, -78.7090)
    fake = [{"attributes": {"Name": "NCDIV04-DMS-I95 NB MM 103", "LocationDescr": "", "DeviceType": "DMS", "Lat": 35.7900, "Long": -78.6700}},
            {"attributes": {"Name": "NCDIV04-DMS-I-95 SB MM 158", "LocationDescr": "", "DeviceType": "DMS", "Lat": 35.8200, "Long": -78.6600}}]
    i40 = sorted((read_name(f["attributes"].get("Name"), f["attributes"].get("LocationDescr"))[1] or 0, to_sp(f["attributes"]["Lat"], f["attributes"]["Long"])) for f in feats
                 if read_name(f["attributes"].get("Name"), f["attributes"].get("LocationDescr"))[0] == 40 and f["attributes"].get("Lat")) + [(289.0, (x0, y0))]
    i40.sort(key=lambda t: t[0])
    lines = {40: [[list(p) for _, p in i40]], 95: [[[x0 + 200000, y0 - 100000], [x0 + 210000, y0 + 100000]]]}   # I-40 drawn through its own signs
    o4 = build(feats + fake, A(), route_distance(lines)); bad4 = [r for r in o4["not_selected"] if r["name"] in ("NCDIV04-DMS-I95 NB MM 103", "NCDIV04-DMS-I-95 SB MM 158")]
    ck("signs named for I-95 but over 30 mi from any I-95 are 'inventory error' and not chosen", len(bad4) == 2 and all(r["position"] == "inventory error" and "inventory error" in r["flags"][0] for r in bad4)
       and not any(r["name"].startswith("NCDIV04") for r in o4["selected"]), o4)
    ck("the I-40 signs still pass the same check (286E chosen)", "DMS05-I40-286E" in {r["name"] for r in o4["selected"]}, o4)
    # live run 19 Dec 2026 (19e): good signs flagged. A toll-road sign whose name ends "_I40" (a nearby road), and a US-64
    # sign whose description gives I-87, are read as signs on other roads, not inventory errors
    good = [{"attributes": {"Name": "DMS05-NC885Toll-4.2S_I40", "LocationDescr": "", "DeviceType": "DMS", "Lat": 35.83, "Long": -78.86}},
            {"attributes": {"Name": "DMS05-US64-432W", "LocationDescr": "I-87 NB MM 5", "DeviceType": "DMS", "Lat": 35.77, "Long": -78.55}}]
    lines6 = dict(lines); lines6[87] = [[[x0 + 200000, y0 - 100000], [x0 + 210000, y0 + 100000]]]
    o6 = build(feats + good, A(), route_distance(lines6)); g6 = {r["name"]: r for r in o6["selected"] + o6["not_selected"]}
    ck("a sign only mentioning I-40 (toll road, '_I40') or giving I-87 only in its description is never 'inventory error'; read as another road",
       all(g6[n]["position"] != "inventory error" and any("read as a sign on another road" in f for f in g6[n]["flags"]) and g6[n]["route"] is None
           for n in ("DMS05-NC885Toll-4.2S_I40", "DMS05-US64-432W")), [g6.get("DMS05-NC885Toll-4.2S_I40"), g6.get("DMS05-US64-432W")])
    # live run 5 (19 Dec): I-74 signs in Forsyth on road coded NC-74 (beside) or PRJ-67 (coded I-74 2 mi off)
    i74 = [{"attributes": {"Name": "DMS09-I74-42E", "LocationDescr": "", "DeviceType": "DMS", "Lat": 35.80, "Long": -78.75}},
           {"attributes": {"Name": "DMS09-I74-47W", "LocationDescr": "", "DeviceType": "DMS", "Lat": 35.85, "Long": -78.75}}]
    xa, ya = to_sp(35.80, -78.75); xb, yb = to_sp(35.85, -78.75)
    l7 = dict(lines); l7[74] = [[[xb + 10138, yb - 5000], [xb + 10138, yb + 5000]]]
    n7 = dict(l7); n7[74] = l7[74] + [[[xa + 100, ya - 3000], [xa + 100, ya + 3000]]]   # NC-74 beside 42E only
    o7 = build(feats + i74 + fake, A(), route_distance(l7), route_distance(n7)); g7 = {r["name"]: r for r in o7["selected"] + o7["not_selected"]}
    ck("an I-74 sign beside a road numbered 74 in another class is on I-74, not an inventory error", g7["DMS09-I74-42E"]["position"] != "inventory error" and any("taken as on I-74" in f for f in g7["DMS09-I74-42E"]["flags"]), g7["DMS09-I74-42E"])
    ck("an I-74 sign 10,138 ft from coded I-74 (PRJ coding) is kept, flagged for a check, not an inventory error", g7["DMS09-I74-47W"]["position"] != "inventory error" and any(f.startswith("check:") for f in g7["DMS09-I74-47W"]["flags"]), g7["DMS09-I74-47W"])
    ck("the I-95-named signs in Raleigh (over 5 mi from I-95) are still inventory errors", all(g7[n]["position"] == "inventory error" for n in ("NCDIV04-DMS-I95 NB MM 103", "NCDIV04-DMS-I-95 SB MM 158")), o7)
    i38 = [{"attributes": {"Name": "DMS09-I74-38E", "LocationDescr": "", "DeviceType": "DMS", "Lat": 35.75, "Long": -78.75}}]
    xc, yc = to_sp(35.75, -78.75); n8 = dict(n7); n8[74] = n7[74] + [[[xc + 12716, yc - 3000], [xc + 12716, yc + 3000]]]
    o10 = build(feats + i38, A(), route_distance(l7), route_distance(n8)); g10 = {r["name"]: r for r in o10["selected"] + o10["not_selected"]}
    ck("an I-74 sign 12,716 ft from NC-74 (but 14+ mi from coded I-74) is kept for a check, not an inventory error (live run 7: DMS09-I74-38E)",
       g10["DMS09-I74-38E"]["position"] != "inventory error" and any(f.startswith("check:") for f in g10["DMS09-I74-38E"]["flags"]), g10["DMS09-I74-38E"])
    xp, yp = to_sp(35.80, -78.75)
    o11 = build(feats, A(lat=35.80, lon=-78.75, route=74, mm=49.0), route_distance({74: [[[xp + 30000, yp - 9000], [xp + 30000, yp + 9000]]]}), route_distance({74: [[[xp + 20, yp - 900], [xp + 20, yp + 900]]]}))
    ck("a point on a road coded NC-74 gives no point WARNING for I-74 (live run 7: false warning at 31,692 ft)", not any(n.startswith("WARNING") for n in o11["notes"]), o11["notes"][:2])
    ck("the incident point on I-40 gives no point warning", not any(n.startswith("WARNING") for n in o7["notes"]), o7["notes"])
    o8 = build(feats, A(lat=35.95, lon=-78.709), route_distance(lines))
    ck("a point 2+ mi off I-40 gets a WARNING that the point is not near the stated route", o8["notes"][0].startswith("WARNING: the point given is"), o8["notes"][:2])
    o9 = build(feats, A(mm=287.0, decision_mm=287.0)); w9 = {r["name"]: r.get("wording", "") for r in o9["selected"]}
    ck("a sign 1 mi ahead reads '1 MILE AHEAD', not '1 MILES'", "1 MILE AHEAD" in w9.get("DMS05-I40-286E", "") and "1 MILES" not in json.dumps(w9), w9)
    # live run 8 (19 Dec 2026): DMS09-I74-49E, the incident's own signed mile, 0.69 mi past an I-74 EB MM 49 incident
    xi, yi = to_sp(35.80, -78.75)
    ft_per_deg = (to_sp(35.80, -78.74)[0] - xi) / 0.01           # east-west feet per degree of longitude here
    i74b = [{"attributes": {"Name": n, "LocationDescr": "", "DeviceType": "DMS", "Lat": 35.80, "Long": -78.75 + dx / ft_per_deg}}
            for n, dx in (("DMS09-I74-47.5E", -1.5 * 5280), ("DMS09-I74-49E", 0.69 * 5280), ("DMS09-I74-50E", 1.2 * 5280))]
    o12 = build(i74b, A(lat=35.80, lon=-78.75, route=74, mm=49.0)); g12 = {r["name"]: r for r in o12["selected"] + o12["not_selected"]}
    ck("a sign at the incident's own signed mile but 0.69 mi past it is downstream, not chosen; 47.5E gets item 2",
       g12["DMS09-I74-49E"]["position"] == "affected route, downstream" and not g12["DMS09-I74-49E"]["items"] and abs(g12["DMS09-I74-49E"]["distance_mi"] - 0.69) < 0.02
       and g12["DMS09-I74-47.5E"]["items"][0].startswith("2 should"), g12)
    o13 = build(i74b[1:2], A(lat=35.80, lon=-78.75, route=74, mm=49.0)); r13 = (o13["selected"] + o13["not_selected"])[0]
    ck("with no neighbouring sign to give the direction, a same-mile sign is not chosen and says why", not r13["items"] and any("unknown" in f for f in r13["flags"]), r13)
    ck("number_where reads any class of the number, own and shared", number_where(74).startswith("RouteID LIKE '___00074___'") and "Route6Number='74'" in number_where(74))
    w = named_where(440)
    ck("the inventory check reads I-440 as its own RouteID and as a shared route (Route2-6), so I-440 on I-87's pavement counts",
       w.startswith("RouteID LIKE '1__00440%'") and all("(Route%dClass='1' AND Route%dNumber='440')" % (k, k) in w for k in (2, 3, 4, 5, 6)), w)
    o5 = build(feats + fake, A()); ck("without the live read, the I-95 signs are chosen as adjacent (what 19d did)", any(r["name"].startswith("NCDIV04") for r in o5["selected"]), o5)
    import io, contextlib
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf): show(o)
    ck("every not-selected sign is printed (%d)" % len(o["not_selected"]), all(r["name"] in buf.getvalue() for r in o["not_selected"]))
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf): show(o8)
    ck("a point WARNING is the first line printed", buf.getvalue().startswith("WARNING: the point given is"), buf.getvalue()[:200])
    print(bad and "%d FAILED" % bad or "ALL PASS"); sys.exit(1 if bad else 0)


def main():
    if sys.argv[1:2] == ["selftest"]: return selftest()
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--lat", type=float, required=True); ap.add_argument("--lon", type=float, required=True); ap.add_argument("--route", type=int, required=True, help="affected interstate number")
    ap.add_argument("--dir", required=True); ap.add_argument("--mm", type=float, required=True, help="signed mile marker of the incident")
    ap.add_argument("--hours", type=float, help="expected duration H"); ap.add_argument("--decision-mm", type=float, help="signed MM of the exit where the detour begins")
    ap.add_argument("--mode", default="normal", choices=["normal", "ramp", "wrongway"]); ap.add_argument("--out-dir", required=True)
    cmd(ap.parse_args())


if __name__ == "__main__":
    main()
