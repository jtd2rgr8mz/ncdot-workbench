#!/usr/bin/env python3
"""locate.py - place a signed mile marker (or a log record) on NCDOT's road network, offline.

Like ncdot_tim.py it never makes network requests: it writes short query URLs, reads the
responses you saved, and reports every result with the input that produced it.

Why this exists. Incident reports, TMC logs and ITS device names use the SIGNED mile marker
(what drivers and 911 see; exit numbers follow it). NCDOT's GIS uses the LRS measure, which
restarts at 0 in every county, and whose non-inventory direction (SB/WB/...) counts the other
way inside each county. The two differ by tens or hundreds of miles. This module bridges them.

Method, in order of preference (each was tested on 2026-11-02; see the Project's locating.md):
  1. Device anchors. ITS device names carry the signed MM and the record carries lat/lon
     (CCTV05-I40-289M_WADE = I-40 MM 289; CCTV-0I0077N0018.47 = I-77 NB MM 18.47). The nearest
     roadway device gives the place; a roads-layer envelope query there gives county, RouteID
     and LRS. Accurate to the anchor's own position (usually < 0.5 mi from the target MM).
  2. County chain. Sum county route lengths from the state line (two-digit interstates only),
     or fit a per-route offset from exit anchors (loops/spurs). Drifts: ~0.85 mi after 11
     counties on I-40; FAILS on routes whose signed miles include unbuilt or other-designated
     sections (I-73: 22.5 mi off). Use it to cross-check, not as the answer, when anchors exist.

Subcommands
  urls      short GET URLs (<= FETCHER_MAX chars) for devices, county chain, and an envelope
  anchors   parse device names into (route, MM, direction, position) and flag bad records
  locate    signed MM -> anchor, point, county, RouteIDs, LRS (inventory and opposite), devices
  chain     county order and cumulative signed-mile estimate from a saved chain response
  decode    explain a RouteID
  selftest  run the checks against the saved 2026-11-02 fixtures
"""
import argparse, json, math, os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ncdot_tim import to_sp, to_ll, device_read, arcgis_error  # projection, device read and error reading are shared, not duplicated

BASE = "https://gis11.services.ncdot.gov/arcgis/rest/services/"
ROADS_Q = BASE + "NCDOT_StateMaintainedRoadsQtr/MapServer/0/query?"
ITS_Q = BASE + "NCDOT_ITSDevices/NCDOT_ITSDevices/MapServer/0/query?"
# Measured 2026-11-02 on this server: every URL <= 238 chars went through the cloud page fetcher,
# every URL >= 253 was refused ("url exceeds the maximum fetchable length"). Encoding does not
# change the limit; it only makes URLs longer.
FETCHER_MAX = 240
FIX = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures", "scenarios_2026-11-02")

COUNTIES = dict(zip(["%03d" % i for i in range(1, 101)], (
    "Alamance Alexander Alleghany Anson Ashe Avery Beaufort Bertie Bladen Brunswick Buncombe Burke Cabarrus "
    "Caldwell Camden Carteret Caswell Catawba Chatham Cherokee Chowan Clay Cleveland Columbus Craven Cumberland "
    "Currituck Dare Davidson Davie Duplin Durham Edgecombe Forsyth Franklin Gaston Gates Graham Granville Greene "
    "Guilford Halifax Harnett Haywood Henderson Hertford Hoke Hyde Iredell Jackson Johnston Jones Lee Lenoir "
    "Lincoln Macon Madison Martin McDowell Mecklenburg Mitchell Montgomery Moore Nash New_Hanover Northampton "
    "Onslow Orange Pamlico Pasquotank Pender Perquimans Person Pitt Polk Randolph Richmond Robeson Rockingham "
    "Rowan Rutherford Sampson Scotland Stanly Stokes Surry Swain Transylvania Tyrrell Union Vance Wake Warren "
    "Washington Watauga Wayne Wilkes Wilson Yadkin Yancey").split()))
COUNTIES = {k: v.replace("_", " ") for k, v in COUNTIES.items()}
COUNTIES.update({"901": "Georgia", "902": "South Carolina", "903": "Tennessee", "904": "Virginia"})
CLASSES = {"1": "Interstate", "2": "US Route", "3": "NC Route", "4": "Secondary Route", "5": "Non-System",
           "6": "Other State Agency Route", "7": "Federal Route", "9": "Projected Route",
           "80": "Ramp", "81": "Rest Area", "82": "Non-System Ramp", "89": "Non-Mainline"}
INVENTORY = {"0": "Inventory", "4": "Non-Inventory (Southbound)", "6": "Non-Inventory (Westbound)",
             "8": "Inventory (Clockwise)", "9": "Non-Inventory (Counterclockwise)"}
INCREASING = {"NB", "EB", "CW", "I"}  # travel directions in which the signed MM increases
DIRECTIONS = {"NB", "SB", "EB", "WB", "CW", "CCW"}
_DIR_WORDS = {"N": "NB", "NORTH": "NB", "NORTHBOUND": "NB", "S": "SB", "SOUTH": "SB", "SOUTHBOUND": "SB",
              "E": "EB", "EAST": "EB", "EASTBOUND": "EB", "W": "WB", "WEST": "WB", "WESTBOUND": "WB"}


def norm_dir(d):
    """Direction of travel -> NB/SB/EB/WB/CW/CCW. Device directions are stored in that form, so anything else
    (e.g. a bare "W") used to match no device and silently report "Warning DMS upstream: none"."""
    k = str(d).strip().upper()
    k = _DIR_WORDS.get(k, k)
    if k not in DIRECTIONS:
        raise ValueError("direction %r not understood; use NB, SB, EB, WB (or N/S/E/W)" % (d,))
    return k


def _ch(u):
    return "cloud fetcher OK" if len(u) <= FETCHER_MAX else "too long for the cloud fetcher: browser or shorten"


NEAR_FT = 1000  # see locate(): segments farther than this from the anchor are not from the printed box


def feats(path):
    d = json.load(open(path))
    if isinstance(d, list): return d
    if arcgis_error(d):
        # An error body has no "features", so reading it as a response would give an empty list: "nothing here",
        # which is wrong. Refuse it instead (the passing roads-layer fault looks exactly like this; locating.md section 8).
        raise SystemExit("%s: %s" % (path, arcgis_error(d)))
    out = []
    for f in d.get("features", []):
        a = dict(f.get("attributes", f))
        g = f.get("geometry") or {}
        if g.get("paths") and all(len(v) >= 3 for pth in g["paths"] for v in pth):
            a["_mpaths"] = g["paths"]  # [x, y, m] vertices: the roads query was made with returnM=true
        out.append(a)
    return out


def project_m(x, y, paths):
    """Nearest point on M-aware polylines -> (distance ft, measure there). Measure is interpolated along the segment."""
    best = (float("inf"), None)
    for pth in paths:
        for (ax, ay, am), (bx, by, bm) in zip(pth, pth[1:]):
            dx, dy = bx - ax, by - ay; l2 = dx * dx + dy * dy
            t = 0.0 if not l2 else max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / l2))
            d = math.hypot(ax + t * dx - x, ay + t * dy - y)
            if d < best[0]: best = (d, am + t * (bm - am))
    return best


def mi(a, b):  # straight-line miles between two (lat, lon)
    (x1, y1), (x2, y2) = to_sp(*a), to_sp(*b)
    return math.hypot(x1 - x2, y1 - y2) / 5280.0


# ---------------------------------------------------------------- RouteID
def decode(rid):
    """11-digit RouteID. Classes 1-9: class, qualifier, inventory, 5-digit number, county (checked on
    classes 1-4, e.g. 30600540032 = NC-540 WB in Durham). Ramps/rest areas start with 8: class = first two
    digits (80/82 ramp, 81 rest area), then inventory, number, county - read from RMP-/RST- examples and confirmed by
    NCDOT's NCRoutes field descriptions (read 2026-11-07). Inventory digit 4 is Southbound only on primary routes
    (classes 1-3); on other classes it means the non-inventory direction, whatever way the road runs (same source).
    BCnnnnnn / BSnnnnnn segment-end IDs mark a county / state boundary (inferred from where they occur)."""
    if rid.startswith("BC"): return {"boundary": "county", "county": rid[-3:], "name": COUNTIES.get(rid[-3:])}
    if rid.startswith("BS"): return {"boundary": "state", "code": rid[-3:], "name": COUNTIES.get(rid[-3:])}
    if not re.fullmatch(r"\d{11}", rid): return {"other": rid}
    if rid[0] == "8":
        c, q, inv, num = rid[:2], None, rid[2], rid[3:8]
    else:
        c, q, inv, num = rid[0], rid[1], rid[2], rid[3:8]
    return {"class": c, "class_name": CLASSES.get(c), "qualifier": q, "inventory": inv,
            "inventory_name": ("Non-Inventory" if inv == "4" and c not in ("1", "2", "3") else INVENTORY.get(inv)),
            "number": int(num), "county": rid[8:],
            "county_name": COUNTIES.get(rid[8:]), "is_inventory": inv in ("0", "8")}


# ---------------------------------------------------------------- device anchors
_PAT_DIV = re.compile(r"[-_ ]I-?0*(\d{1,3})-(\d+(?:\.\d+)?)([NSEWM]?)(?![\d.])")  # CCTV05-I40-289.5M_TRINITY
_PAT_MECK = re.compile(r"-0I0*(\d{1,3})([NS])0*(\d+\.\d+)")                     # CCTV-0I0077N0018.47
_PAT_DESC_MM = re.compile(r"\bmm\s*(\d+(?:\.\d+)?)", re.I)
_PAT_DESC_RT = re.compile(r"\bI-?(\d{2,3})(?!\d)")
_PAT_DESC_DIR = re.compile(r"\b(NB|SB|EB|WB)\b")
ROADWAY_TYPES = {"Encoder": "CCTV", "DMS": "DMS"}  # switches/radios mark cabinets and hubs, not the lane


def parse_anchor(a):
    name, desc = a.get("Name") or "", a.get("LocationDescr") or ""
    m = _PAT_MECK.search(name)
    if m: route, sfx, mm, src = int(m.group(1)), m.group(2), float(m.group(3)), "name (0I0077N0018.47 style)"
    else:
        m = _PAT_DIV.search(" " + name)
        if m: route, mm, sfx, src = int(m.group(1)), float(m.group(2)), m.group(3), "name (I40-289.5M style)"
        else:
            r, mmd = _PAT_DESC_RT.search(desc), _PAT_DESC_MM.search(desc)
            if not (r and mmd): return None
            route, mm, sfx, src = int(r.group(1)), float(mmd.group(1)), "", "LocationDescr"
    flags = []
    mmd, rds = _PAT_DESC_MM.search(desc), [int(x) for x in _PAT_DESC_RT.findall(desc)]
    if mmd and src != "LocationDescr" and abs(float(mmd.group(1)) - mm) > 1.0:
        flags.append("name MM %g but description says mm %s" % (mm, mmd.group(1)))
    if rds and route not in rds:  # "I-85 @ I-73 Far E Side" mentions both and is fine
        flags.append("name is I-%d but description names I-%s" % (route, "/I-".join(map(str, rds))))
    if re.match(r"P(CCTV|CMS|DMS)", name):
        flags.append("portable device (P prefix): may have been moved or removed since the inventory was published")
    dd = _PAT_DESC_DIR.search(desc)
    dirn = dd.group(1) if dd else ({"N": "NB", "S": "SB", "E": "EB", "W": "WB"}.get(sfx) if sfx else None)
    return {"route": route, "mm": mm, "suffix": sfx, "dir": dirn,
            "dir_source": "description" if dd else ("name suffix (inferred)" if dirn else None),
            "kind": ROADWAY_TYPES.get(a.get("DeviceType"), "OTHER"), "type": a.get("DeviceType"),
            "name": name, "desc": desc, "lat": a.get("Lat"), "lon": a.get("Long"), "source": src, "flags": flags}


def anchors_for(records, route):
    out = [p for p in (parse_anchor(r) for r in records) if p and p["route"] == route]
    out.sort(key=lambda p: p["mm"])
    # The device read (ncdot_tim.device_read): control-room equipment and records of cameras sited elsewhere are not
    # at their plotted point, so they can't anchor a location; an OFFLINE camera can anchor but can't verify or watch.
    for p in out:
        rd = device_read(p["name"], p["desc"], p["type"], route)
        p["counts"], p["position_ok"] = rd["counts"], rd["position_ok"]
        if p["kind"] != "OTHER" and not rd["counts"]:
            p["flags"].append("device read: does not count: " + rd["why"])
    road = [p for p in out if p["kind"] != "OTHER" and p["position_ok"]]
    # Position check: a roadway device should sit near others with a similar MM.
    # Tolerance: 25 % for curvature plus 1.0 mi because names built from exit numbers are rounded to the
    # mile (HPT-I85-111N and -112S sit 1.6 mi apart). A record 5.7 mi from its same-MM twin is still caught.
    near = {id(p): [q for q in road if q is not p and abs(q["mm"] - p["mm"]) <= 1.5] for p in out}
    bad = {id(p) for p in out if near[id(p)] and all(mi((p["lat"], p["lon"]), (q["lat"], q["lon"])) > abs(q["mm"] - p["mm"]) * 1.25 + 1.0
                                                     for q in near[id(p)])}
    for p in out:
        if id(p) not in bad: continue
        nb = near[id(p)]
        # Two records that are each other's only neighbour: one of them is misplaced, and this check can't say which
        # (found 2026-11-13: a sign moved off I-40 got the correctly placed Harrison Ave camera flagged with it).
        if len(nb) == 1 and id(nb[0]) in bad and len(near[id(nb[0])]) == 1 and near[id(nb[0])][0] is p:
            p["flags"].append("position disagrees with its only nearby device (%s MM %g): one of the two records is misplaced "
                              "and this check can't tell which; compare both with devices further along or with the road "
                              "(likely misplaced record, one of a pair)" % (nb[0]["name"], nb[0]["mm"]))
        else:
            p["flags"].append("position disagrees with every nearby device (%s): likely misplaced record" %
                              ", ".join("%s MM %g" % (q["name"], q["mm"]) for q in nb[:3]))
    return out


# ---------------------------------------------------------------- chain
def chain(records, route_hint=None):
    """Order the inventory-direction county routes from the 'last segment' query (EndMp1=MaxMp1):
    each last segment's EndFeatureID names the next county (its RouteID or BCnnnnnn) or BSnnn (state line)."""
    inv = {r["RouteID"]: r for r in records if decode(r["RouteID"]).get("is_inventory")}
    nxt = {}
    for rid, r in inv.items():
        e = r.get("EndFeatureID") or ""
        d = decode(e)
        nc = d.get("county") if ("county" in d) else None
        nxt[rid[8:]] = (nc if nc and nc != rid[8:] else None, e)
    counties = {rid[8:]: r for rid, r in inv.items()}
    pointed = {v[0] for v in nxt.values() if v[0]}
    starts = [c for c in counties if c not in pointed]
    notes = []

    def walk(c):
        o, s = [], set()
        while c and c in counties and c not in s:
            s.add(c); o.append(c); c = nxt.get(c, (None,))[0]
        return o
    walks = sorted((walk(c) for c in starts), key=len, reverse=True)
    order = walks[0] if walks else []
    if len(starts) != 1:
        notes.append("chain breaks into %d pieces %s (a county route is missing, often where two interstates share the road); "
                     "kept the longest, so signed-mile sums beyond the break are unreliable" % (len(walks), [[COUNTIES.get(c) for c in w] for w in walks]))
    seen = set(order)
    missing = set(counties) - seen
    if missing: notes.append("counties not reached by the chain: %s" % sorted(missing))
    cum, rows = 0.0, []
    for c in order:
        L = counties[c]["MaxMp1"]; rows.append({"county": c, "name": COUNTIES.get(c), "route": counties[c]["RouteID"],
                                               "start": round(cum, 3), "end": round(cum + L, 3), "len": L}); cum += L
    return rows, notes


# ---------------------------------------------------------------- locate
def on_route(s, route):
    """How a roads segment carries interstate `route`: (is_inventory side for that route, how) or None.
    own: its RouteID is I-route. shared: I-route is in one of Route2-6, and that slot's inventory digit gives the side
    (ways-of-working rule 3; live run 19 Dec 2026: I-85 NB MM 158 lies on I-40's RouteIDs 10000040068/10600040068).
    number: a road of the same number coded in another class (I-74 in Forsyth is coded NC-74; live run 19 Dec)."""
    d = decode(str(s.get("RouteID", "")))
    if d.get("class") == "1" and d.get("number") == route: return d["is_inventory"], "own"
    for k in (2, 3, 4, 5, 6):
        try:
            if str(s.get("Route%dClass" % k)) == "1" and int(s.get("Route%dNumber" % k) or -1) == route:
                return str(s.get("Route%dInventory" % k)) in ("0", "8"), "shared"
        except (TypeError, ValueError): pass
    if d.get("number") == route and d.get("class") in ("2", "3"): return d["is_inventory"], "number"
    return None


def roads_where(route):
    """Interstates, plus any road of the same number (a shared or differently coded stretch); URL-encoded for a GET."""
    return "RouteClass='1'%%20OR%%20RouteID%%20LIKE%%20'___%05d___'" % route


def locate(its_records, route, mm, direction, roads_records=None, chain_records=None, max_gap=3.0, box_ft=400):
    direction = norm_dir(direction)
    allp = anchors_for(its_records, route)
    A = [p for p in allp if p["kind"] != "OTHER" and p["position_ok"] and not any("misplaced" in f for f in p["flags"])]
    dropped = [p for p in allp if p["kind"] != "OTHER" and not p["position_ok"]]
    # Records left out because their position disagrees with their neighbours are reported too (before 2026-11-13
    # they were left out silently, so a run saw "no queue camera, no warning sign" with no reason given).
    dropped += [p for p in allp if p["kind"] != "OTHER" and p["position_ok"] and any("misplaced" in f for f in p["flags"])]
    if not A: return {"error": "no usable roadway device anchors for I-%d in this response" % route}
    best = min(A, key=lambda p: (abs(p["mm"] - mm), 0 if p["kind"] == "CCTV" else 1))
    lo = [p for p in A if p["mm"] <= mm]; hi = [p for p in A if p["mm"] >= mm]
    pt, how = (best["lat"], best["lon"]), "at anchor %s (MM %g)" % (best["name"], best["mm"])
    if lo and hi and lo[-1]["mm"] < mm < hi[0]["mm"] and hi[0]["mm"] - lo[-1]["mm"] <= max_gap:
        a, b = lo[-1], hi[0]; t = (mm - a["mm"]) / (b["mm"] - a["mm"])
        (x1, y1), (x2, y2) = to_sp(a["lat"], a["lon"]), to_sp(b["lat"], b["lon"])
        pt = to_ll(x1 + t * (x2 - x1), y1 + t * (y2 - y1))
        how = "straight-line interpolation between %s (MM %g) and %s (MM %g)" % (a["name"], a["mm"], b["name"], b["mm"])
    res = {"route": route, "mm": mm, "dir": direction, "anchor": best, "anchor_gap_mi": round(abs(best["mm"] - mm), 2),
           "point": [round(pt[0], 6), round(pt[1], 6)], "point_method": how, "warnings": []}
    if res["anchor_gap_mi"] > max_gap:
        res["warnings"].append("nearest anchor is %.1f mi of signed miles away: position is approximate" % res["anchor_gap_mi"])
    x, y = to_sp(best["lat"], best["lon"]); r = box_ft; near_ft = max(NEAR_FT, round(box_ft * 1.45))  # the box's corner, plus margin
    # returnM=true: the segments come back with their measure at every vertex, so the anchor's own LRS can be read
    # off the line instead of guessed from segment midpoints (215 chars, still under the fetcher limit).
    res["roads_url"] = ROADS_Q + "geometry=%d,%d,%d,%d&where=%s&outFields=*&returnM=true&f=json" % (x - r, y - r, x + r, y + r, roads_where(route))
    if roads_records is not None:
        # Use only segments near the anchor. A segment that crosses the printed box lies within ~570 ft of its centre;
        # anything past NEAR_FT came from a box larger than the one printed, or from a query whose location the server
        # ignored (unreadable geometry is answered statewide with no error; locating.md section 8). Say how many.
        near, far, far_on = [], 0, 0
        for s in roads_records:
            if "_mpaths" in s and project_m(x, y, s["_mpaths"])[0] > near_ft:
                far += 1; far_on += on_route(s, route) is not None
            else: near.append(s)
        if far:
            res["warnings"].append("%d of %d roads segments lie more than %d ft from the anchor, outside the %d-ft box "
                                   "this tool prints: the box sent was larger or a different one, or the server ignored the location. "
                                   "Only the %d near the anchor were used." % (far, len(roads_records), near_ft, 2 * r, len(near)))
        roads_records = near
        how_on = {id(s): on_route(s, route) for s in roads_records}
        on = [s for s in roads_records if how_on[id(s)] and how_on[id(s)][1] != "number"]
        if not on:
            on = [s for s in roads_records if how_on[id(s)]]
            if on: res["warnings"].append("no road coded I-%d near the anchor; a road numbered %d in another class is (%s): taken as I-%d, its RouteID and measure are that road's"
                                          % (route, route, ", ".join(sorted({str(s["RouteID"]) for s in on})), route))
        shared = sorted({str(s["RouteID"]) for s in on if how_on[id(s)][1] == "shared"})
        if shared:
            res["warnings"].append("I-%d runs on another route's RouteID here (shared pavement: %s); the RouteID and LRS are that route's, the side comes from I-%d's own slot"
                                   % (route, ", ".join(shared), route))
        if not on and far_on:
            # Every I-n segment in the reply was far from this anchor: the reply was made for another box, not this one.
            res["warnings"].append("the roads reply is not for this anchor's box (none of its segments lies within %d ft of "
                                   "%s): fetch this anchor's own box, roads_url above, and rerun" % (near_ft, best["name"]))
        elif not on:
            res["warnings"].append("envelope at the anchor holds no I-%d segment: the anchor record may sit off the mainline; use a different anchor or a wider box" % route)
        else:
            delta = mm - best["mm"]
            out = {}
            ax, ay = to_sp(best["lat"], best["lon"])
            for tag, want_inv, sign in (("inventory", True, 1), ("opposite", False, -1)):
                groups = {}
                for s in on:
                    if how_on[id(s)][0] == want_inv: groups.setdefault(s["RouteID"], []).append(s)
                if not groups: continue
                rng = {rid: (min(s["BeginMp1"] for s in ss), max(s["EndMp1"] for s in ss)) for rid, ss in groups.items()}
                if all("_mpaths" in s for ss in groups.values() for s in ss):
                    # Exact: read the anchor's measure off the line, then walk delta signed miles along this
                    # RouteID's measure (sign: the opposite RouteID counts the other way). Only cross into a
                    # neighbouring county when the walk actually passes the line, and only if that line is in the box.
                    pr = {rid: project_m(ax, ay, [p for s in ss for p in s["_mpaths"]]) for rid, ss in groups.items()}
                    rid = min(pr, key=lambda k: pr[k][0]); off_ft, m0 = pr[rid]; est = m0 + sign * delta
                    lo_, hi_ = rng[rid]; crossed = None
                    if est < lo_ or est > hi_:
                        # The walk leaves this RouteID's stretch in the box. Find where its line ends on that side and
                        # whether another county's line of the same carriageway starts there (endpoints within 100 ft).
                        # Read that line's own measure at the meeting point; do not assume it is 0 or the county end
                        # (I-26 WB in Buncombe resumes at 0.903 where Henderson's ends at 17.464).
                        end_m = hi_ if est > hi_ else lo_
                        verts = [v for s in groups[rid] for pth in s["_mpaths"] for v in pth]
                        ex, ey, _ = min(verts, key=lambda v: abs(v[2] - end_m))
                        meet = [(k, project_m(ex, ey, [p for s in groups[k] for p in s["_mpaths"]])) for k in groups if k != rid]
                        meet = [(k, d, m) for k, (d, m) in meet if d <= 100]
                        if meet:
                            k, _, m_line = min(meet, key=lambda t: t[1])
                            over = est - hi_ if est > hi_ else lo_ - est   # signed miles past the meeting point
                            # Beyond the line the neighbour's measure runs away from the meeting point, into its range.
                            k_lo, k_hi = rng[k]
                            est = m_line + over if abs(m_line - k_lo) <= abs(m_line - k_hi) else m_line - over
                            crossed = k
                    if crossed:
                        rid = crossed; lo_, hi_ = rng[rid]
                    if off_ft > 300:
                        res["warnings"].append("anchor is %d ft from the %s line: it may not sit on this carriageway" % (off_ft, tag))
                    out[tag] = {"RouteID": rid, "county": rid[8:], "county_name": COUNTIES.get(rid[8:]),
                                "anchor_lrs_range": [round(lo_, 3), round(hi_, 3)], "target_lrs_est": round(est, 3),
                                "anchor_lrs": round(m0, 3), "anchor_offset_ft": round(off_ft), "method": "measured",
                                "crossed_county_line": bool(crossed)}
                else:
                    # Approximate (response has no M values): midpoint of the segments touching the box, which can be
                    # off by half a segment. Across a county line in the box, the side is chosen by the direction of the
                    # offset alone, which is wrong when the target is still short of the line. Refetch roads_url.
                    cand = [(rid, lo_, hi_, (lo_ + hi_) / 2 + sign * delta) for rid, (lo_, hi_) in rng.items()]
                    ok_ = [c for c in cand if c[3] >= 0] or cand
                    forward = sign * delta >= 0
                    rid, lo_, hi_, est = (min(ok_, key=lambda c: c[1]) if forward else max(ok_, key=lambda c: c[2]))
                    out[tag] = {"RouteID": rid, "county": rid[8:], "county_name": COUNTIES.get(rid[8:]),
                                "anchor_lrs_range": [round(lo_, 3), round(hi_, 3)], "target_lrs_est": round(est, 3),
                                "method": "approximate (no M values; refetch roads_url)"}
                if len(groups) > 1:
                    out[tag]["also_in_box"] = [k for k in groups if k != out[tag]["RouteID"]]
            res["lrs"] = out
            cs = {v["county"] for v in out.values()}
            res["county"] = sorted(cs)
            if any(v["target_lrs_est"] < 0 for v in out.values()):
                res["warnings"].append("estimated LRS < 0: the target lies across a county line from the anchor; check the chain")
            if len({s["RouteID"][8:] for s in on}) > 1:
                box_c = sorted({s["RouteID"][8:] for s in on})
                if all(v.get("method") == "measured" for v in out.values()):
                    # Measured: the side was found by projecting onto the measured lines, not guessed.
                    res["warnings"].append("anchor box spans a county line (%s): side found from measures -> %s" % (
                        box_c, ", ".join("%s %s" % (k, v["county_name"]) for k, v in out.items())))
                else:
                    res["warnings"].append("anchor box spans a county line (%s): APPROXIMATE, the side was picked from the "
                                           "direction of offset; refetch roads_url (returnM=true) to measure it" % box_c)
    if chain_records is not None:
        rows, notes = chain(chain_records)
        hit = [r for r in rows if r["start"] <= mm < r["end"]]
        res["chain_estimate"] = {"county": hit[0]["county"] if hit else None, "county_name": hit[0]["name"] if hit else None,
                                 "lrs": round(mm - hit[0]["start"], 3) if hit else None, "notes": notes,
                                 "caution": "state-line sum; tested drift 0.85 mi over 11 counties, fails on I-73"}
    res["devices"] = device_roles(A, mm, direction)
    # Report what was left out and why, within the same reach the roles use (only printed when there is any).
    res["devices"]["not_counted"] = [p for p in dropped + [q for q in A if not q["counts"]] if abs(p["mm"] - mm) <= 6.0]
    return res


VERIFY_MI = 1.0  # a camera farther than this (signed miles) from the incident can't verify it


def device_roles(A, mm, direction, reach=6.0):
    inc = direction in INCREASING
    up = (lambda p: mm - reach <= p["mm"] < mm) if inc else (lambda p: mm < p["mm"] <= mm + reach)
    order = (lambda p: -p["mm"]) if inc else (lambda p: p["mm"])
    cams = [p for p in A if p["kind"] == "CCTV" and p.get("counts", True)]
    dms = [p for p in A if p["kind"] == "DMS" and p.get("counts", True)]
    # The verify camera must be close enough to see the incident: within VERIFY_MI signed miles. A farther camera is
    # reported as the nearest camera, not as the verify camera (before 2026-11-12 it was named the verify camera while
    # the gap line below said no camera was close enough; both 12 Nov test runs had to set the label aside).
    nearest = min(cams, key=lambda p: abs(p["mm"] - mm)) if cams else None
    # Two cameras can be equally near (MM 295 and 297 for MM 296). On a tie every equally near camera verifies
    # (verify_also below), so no convention picks one of them.
    tied = [p for p in cams if nearest and p is not nearest and abs(abs(p["mm"] - mm) - abs(nearest["mm"] - mm)) < 1e-9]
    verify = nearest if nearest and abs(nearest["mm"] - mm) <= VERIFY_MI else None
    # D1 "both": every camera tied with the verify camera also verifies (SOP manual §4.9.4: several views of the incident).
    verify_also = [p for p in tied] if verify else []
    # Each device gets one job: the verify camera is not listed again as a queue camera.
    queue = sorted([p for p in cams if up(p) and p is not verify and p not in verify_also], key=order)
    def serves(p):
        return p["dir"] == direction if p["dir"] else None
    warn = sorted([p for p in dms if up(p) and serves(p) is not False], key=order)
    other = [p for p in dms if p not in warn and abs(p["mm"] - mm) <= reach]
    gaps = []
    if not verify:
        gaps.append("no camera within %g signed mile of MM %g: the verify role is unfilled" % (VERIFY_MI, mm))
    if not [p for p in warn if serves(p)]:
        gaps.append("no DMS confirmed for %s traffic within %g mi upstream in this response" % (direction, reach))
    return {"verify": verify, "nearest_camera": nearest if verify is None else None, "tied_with": tied, "verify_also": verify_also, "queue": queue, "warn": warn,
            "not_for_this_incident": other, "gaps": gaps}


def brief(p):
    d = ""
    if p.get("dir"): d = ", " + p["dir"] + ("" if p["dir_source"] == "description" else " by name suffix")
    return "%s (MM %g, %s%s)" % (p["name"], p["mm"], p["type"], d)


# ---------------------------------------------------------------- commands
def cmd_urls(a):
    r = a.route
    blk = ("%d" % (int(a.mm) // 10)) if a.mm is not None and a.mm >= 10 else ""  # I40-28% = MM 280-289.9
    out = {"devices_div_style": ITS_Q + "where=Name+LIKE+'%%25I%d-%s%%25'&outFields=Name,LocationDescr,Lat,Long,DeviceType&f=json" % (r, blk),
           "devices_0I_style": ITS_Q + "where=Name+LIKE+'%%250I%04d%%25'&outFields=Name,LocationDescr,Lat,Long,DeviceType&f=json" % r,
           "chain_last_segments": ROADS_Q + "where=RouteName='I-%d'+AND+EndMp1=MaxMp1&outFields=RouteID,MaxMp1,EndFeatureID&returnGeometry=false&f=json" % r}
    if a.lat is not None:
        x, y = to_sp(a.lat, a.lon); d = a.half_ft
        out["roads_envelope"] = ROADS_Q + "geometry=%d,%d,%d,%d&where=%s&outFields=*&returnM=true&f=json" % (x - d, y - d, x + d, y + d, roads_where(r))
    # Near a block edge the nearest anchor is often in the next block (MM 39.9 -> the Exit 40 camera is I26-40E, not
    # I26-3*), so ask for the neighbouring block too when the target is within 1 mile of the edge.
    if a.mm is not None and a.mm >= 10:
        nb = None
        if a.mm % 10 >= 9: nb = int(a.mm) // 10 + 1
        elif a.mm % 10 < 1 and a.mm >= 20: nb = int(a.mm) // 10 - 1
        if nb is not None:
            out["devices_div_style_adjacent"] = ITS_Q + "where=Name+LIKE+'%%25I%d-%d%%25'&outFields=Name,LocationDescr,Lat,Long,DeviceType&f=json" % (r, nb)
    for k, u in out.items(): print("%-22s %3d chars  %s\n  %s" % (k, len(u), _ch(u), u))
    print("\nNotes: the 0I-style query covers Mecklenburg-type names (CCTV-0I0077N0018.47). If a query returns too many\n"
          "records, add +AND+Lat>..+AND+Lat<.. (stay under %d chars). Point queries need units=esriSRUnit_Foot,\n"
          "which pushes them over the limit; the envelope form above needs neither geometryType nor units." % FETCHER_MAX)


def cmd_anchors(a):
    A = anchors_for(feats(a.its), a.route)
    for p in A:
        print("%-7g %-5s %-4s %-32s %-34s %s" % (p["mm"], p["kind"], p["dir"] or "-", p["name"][:32], (p["desc"] or "")[:34],
                                                 "; ".join(p["flags"]) or ""))


_ROUTE = re.compile(r"^\s*(?:I(?:NTERSTATE)?[\s-]*)?(\d{1,3})\s*$", re.I)


def route_arg(v):
    """--route takes an interstate number in any common form: 40, I-40, I40, i 40, Interstate 40. Anything else (US-1,
    NC-54) is refused: the tool only reads interstate device names. Before 2026-11-13 only the bare number was
    accepted, and several test runs lost their first command to "invalid int value: 'I-40'"."""
    m = _ROUTE.match(str(v))
    if not m:
        raise argparse.ArgumentTypeError("route %r: give an interstate number such as 40 or I-40 (US and NC routes aren't "
                                         "supported here)" % v)
    return int(m.group(1))


def _dir_arg(v):
    try:
        return norm_dir(v)
    except ValueError as e:
        raise argparse.ArgumentTypeError(str(e))


def cmd_locate(a):
    res = locate(feats(a.its), a.route, a.mm, a.dir, feats(a.roads) if a.roads else None, feats(a.chain) if a.chain else None)
    if a.json: print(json.dumps(res, indent=1, default=str)); return
    report(res)


def report(res):
    if "error" in res: print("ERROR:", res["error"]); return
    print("I-%d %s MM %g" % (res["route"], res["dir"], res["mm"]))
    print("  Anchor: %s  [%s; %s]  gap %.2f signed mi" % (brief(res["anchor"]), res["anchor"]["desc"], res["anchor"]["source"], res["anchor_gap_mi"]))
    print("  Point:  %s, %s  (%s)" % (res["point"][0], res["point"][1], res["point_method"]))
    if "lrs" in res:
        for k, v in res["lrs"].items():
            how = ("anchor at LRS %.3f (%d ft off the line)%s" % (v["anchor_lrs"], v["anchor_offset_ft"], ", crossed a county line" if v["crossed_county_line"] else "")
                   if v.get("method") == "measured" else "anchor segments %s, APPROXIMATE (no M values)" % v["anchor_lrs_range"])
            print("  LRS %-9s %s  %s County  %s -> target ~%.2f" % (k, v["RouteID"], v["county_name"], how, v["target_lrs_est"]))
    else:
        print("  Roads envelope to fetch (%d chars): %s" % (len(res["roads_url"]), res["roads_url"]))
    if "chain_estimate" in res:
        c = res["chain_estimate"]
        head = ("%s County, LRS ~%s" % (c["county_name"], c["lrs"])) if c["county_name"] else \
            "no estimate: MM %g is not on the part of the chain that was kept" % res["mm"]
        print("  Chain cross-check: %s (%s)%s" % (head, c["caution"], "; " + "; ".join(c["notes"]) if c["notes"] else ""))
    d = res["devices"]
    if d["verify"]:
        print("  Verify camera: %s" % brief(d["verify"]))
        for p in d.get("verify_also") or []:
            print("  Verify camera (tied, equally near): %s" % brief(p))
    else:
        nc = d.get("nearest_camera")
        print("  Verify camera: none within %g signed mile%s" % (VERIFY_MI, "; nearest counting camera is %s, %.1f signed mi away "
              "(it can't confirm the incident)" % (brief(nc), abs(nc["mm"] - res["mm"])) if nc else ""))
        for p in (d.get("tied_with") or []) if nc else []:
            print("  Equally near, also unable to confirm: %s" % brief(p))
    print("  Queue cameras upstream: %s" % ("; ".join(brief(p) for p in d["queue"]) or "none"))
    print("  Warning DMS upstream: %s" % ("; ".join(brief(p) + ("" if p["dir"] else " [direction unknown]") for p in d["warn"]) or "none"))
    if d["not_for_this_incident"]: print("  DMS nearby that do not serve this incident: %s" % "; ".join(brief(p) for p in d["not_for_this_incident"]))
    for p in d.get("not_counted", []):
        print("  NOT COUNTED: %s: %s" % (brief(p), next((f[len("device read: does not count: "):] for f in p["flags"]
                                                         if f.startswith("device read:")),
                                                        next((f for f in p["flags"] if "misplaced" in f), ""))))
    for g in d["gaps"]: print("  GAP: " + g)
    for w in res["warnings"]: print("  WARNING: " + w)
    used = [res["anchor"]] + ([d["verify"]] if d["verify"] else []) + (d.get("verify_also") or []) + d["queue"] + d["warn"]
    seen = set()
    for p in used:
        if p["name"] in seen: continue
        seen.add(p["name"])
        for f in p["flags"]: print("  DATA: %s: %s" % (p["name"], f))


def cmd_chain(a):
    rows, notes = chain(feats(a.file))
    for r in rows: print("%s %-12s %s  signed ~%7.2f - %7.2f" % (r["county"], r["name"], r["route"], r["start"], r["end"]))
    for n in notes: print("NOTE:", n)
    if a.mm is not None:
        hit = [r for r in rows if r["start"] <= a.mm < r["end"]]
        print("MM %g -> %s" % (a.mm, ("%s County, inventory LRS ~%.2f (state-line sum; check against a device anchor)" % (hit[0]["name"], a.mm - hit[0]["start"])) if hit else "beyond the chain"))


def cmd_decode(a):
    for r in a.ids: print(r, json.dumps(decode(r)))


def cmd_selftest(_):
    ok = True
    def check(name, cond):
        nonlocal ok; ok &= bool(cond); print(("PASS " if cond else "FAIL ") + name)
    f = lambda n: feats(os.path.join(FIX, n))
    feats_list = lambda L: [dict(x["attributes"]) for x in L]
    def _refuses(fn, v):
        try: fn(v)
        except argparse.ArgumentTypeError: return True
        return False
    check("county table matches NCDOT's domain (065 New Hanover, 068 Orange, 076 Randolph, 080 Rowan, 100 Yancey)",
          [COUNTIES[c] for c in ("065", "068", "076", "080", "100")] == ["New Hanover", "Orange", "Randolph", "Rowan", "Yancey"] and len(COUNTIES) == 104)
    check("RouteID 30600540032 = NC-540 WB, Durham", decode("30600540032")["county_name"] == "Durham" and decode("30600540032")["inventory"] == "6")
    p = parse_anchor({"Name": "CCTV-0I0077N0018.47", "LocationDescr": "I-77 @ Harris Blvd", "Lat": 35.348, "Long": -80.848, "DeviceType": "Encoder"})
    check("0I-style name parsed (I-77 MM 18.47 NB)", p and p["route"] == 77 and p["mm"] == 18.47 and p["dir"] == "NB")
    p = parse_anchor({"Name": "PCCTV05-I440-4W_WADE", "LocationDescr": "D05-1037.5 I-40 @ mm 301", "Lat": 35.8, "Long": -78.7, "DeviceType": "Encoder"})
    check("contradictory description flagged (I440 name vs 'I-40 @ mm 301'), plus portable",
          p and sum("description" in x for x in p["flags"]) == 2 and any("portable" in x for x in p["flags"]))
    p = parse_anchor({"Name": "PCCTV05-I440-1M_JONESFRANKLIN", "LocationDescr": "I-40_White Oak Rd", "Lat": 35.77, "Long": -78.72, "DeviceType": "Encoder"})
    check("route mismatch found even when followed by an underscore ('I-40_White Oak Rd')", any("names I-40" in x for x in p["flags"]))
    p = parse_anchor({"Name": "CCTV07-I73-96N_I85S", "LocationDescr": "I-85 @ I-73 Far E Side", "Lat": 36.0, "Long": -79.8, "DeviceType": "Encoder"})
    check("a description naming both routes is not flagged ('I-85 @ I-73 Far E Side')", not p["flags"])
    A = anchors_for(f("its_I77.json"), 77)
    check("misplaced record flagged (SW-0I0077N0021.35 ~5.7 mi from its CCTV twin)",
          any(q["name"] == "SW-0I0077N0021.35" and any("misplaced" in x for x in q["flags"]) for q in A))
    r = locate(f("its_I95.json"), 95, 142, "NB", f("roads_S2_I95_142S.json"), f("chain_I95.json"))
    check("I-95 MM 142 is in Nash County (064)", r["county"] == ["064"])
    check("I-95 chain agrees: Nash", r["chain_estimate"]["county"] == "064")
    r = locate(f("its_I85.json"), 85, 111, "SB", f("roads_S3_I85_111N_MAIN.json"), f("chain_I85.json"))
    check("I-85 MM 111 is in Randolph County (076), not Orange", r["county"] == ["076"])
    check("rounded exit-number names are not flagged as misplaced (anchor is HPT-I85-111N_MAIN)", r["anchor"]["name"] == "HPT-I85-111N_MAIN")
    check("I-85 chain and device anchor agree within 0.5 mi (LRS %.2f vs %.2f)" % (r["chain_estimate"]["lrs"], r["lrs"]["inventory"]["target_lrs_est"]),
          abs(r["chain_estimate"]["lrs"] - r["lrs"]["inventory"]["target_lrs_est"]) < 0.5)
    rows, notes = chain(f("chain_I85.json"))
    check("I-85 chain starts in Cleveland County (023) at the SC line", rows[0]["county"] == "023")
    r = locate(f("its_I26.json"), 26, 44, "EB", f("roads_S5_I26_40E_AIRPORT.json"))
    check("I-26 Exit 40 anchor sits on the Buncombe/Henderson line (box spans 011 and 045)", set(r["county"]) == {"011", "045"} or any("spans a county line" in w for w in r["warnings"]))
    h = r["lrs"]["inventory"]
    check("I-26 MM 44 EB: inventory route at anchor is Henderson 10000026045 near LRS 0, so MM 44 is ~4 mi into Henderson",
          h["RouteID"] == "10000026045" and 3.5 < h["target_lrs_est"] < 4.5)
    r = locate(f("its_I77.json"), 77, 18, "SB", f("roads_S6_I77_N0018.47.json"))
    check("I-77 MM 18 SB: opposite-direction LRS ~12.2 (= 30.22 - 18, Mecklenburg length check)", abs(r["lrs"]["opposite"]["target_lrs_est"] - 12.3) < 0.4)
    r6 = locate(f("its_I77.json"), 77, 18.47, "NB", f("roads_S6_I77_SW18.47N_offline_1500ft.json"))
    check("anchor box with no I-77 segment is reported, not guessed", any("no I-77 segment" in w for w in r6["warnings"]))
    r = locate(f("its_I73.json"), 73, 96, "NB", f("roads_S10_I73_96N.json"), f("chain_I73.json"))
    ce = r["chain_estimate"]["lrs"]
    check("I-73 state-line chain fails (Guilford LRS from anchor ~7.3 vs chain %s)" % ce, ce is None or abs(ce - r["lrs"]["inventory"]["target_lrs_est"]) > 10)
    r = locate(f("its_I40.json"), 40, 303, "WB", f("roads_S8_I40_303W.json"))
    check("I-40 MM 303 WB: warning DMS upstream are 305W and 307.5W", [p["name"] for p in r["devices"]["warn"]] == ["DMS05-I40-305W", "DMS05-I40-307.5W"])
    w = [p["name"] for p in r["devices"]["warn"]]
    r = locate(f("its_I40.json"), 40, 303, "W", f("roads_S8_I40_303W.json"))
    check("--dir W is read as WB (it used to match no device and report no warning DMS)", [p["name"] for p in r["devices"]["warn"]] == w and r["dir"] == "WB")
    try:
        norm_dir("X"); bad = False
    except ValueError:
        bad = True
    check("an unknown direction is refused, not silently accepted", bad)
    # County-line crossing with measured lines (returnM=true responses, fetched 2026-11-05).
    m = lambda n: os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures", "scenarios_2026-11-02", "measured_2026-11-05", n)
    r = locate(f("its_I26.json"), 26, 39.9, "EB", feats(m("roadsM_S5_I26_40E_AIRPORT.json")))
    check("I-26 MM 39.9 EB is back in Buncombe: the anchor sits 0.009 mi into Henderson, so 0.1 mi back crosses the line "
          "(the old rule picked by direction of offset alone)", r["lrs"]["inventory"]["RouteID"] == "10000026011" and abs(r["lrs"]["inventory"]["target_lrs_est"] - 28.153) < 0.01)
    check("opposite carriageway crosses at the measured meeting point, not at 0 (Buncombe WB resumes at 0.903)",
          r["lrs"]["opposite"]["RouteID"] == "10600026011" and abs(r["lrs"]["opposite"]["target_lrs_est"] - 0.983) < 0.01)
    r = locate(f("its_I26.json"), 26, 40.05, "EB", feats(m("roadsM_S5_I26_40E_AIRPORT.json")))
    check("I-26 MM 40.05 EB stays in Henderson at ~0.06", r["lrs"]["inventory"]["RouteID"] == "10000026045" and abs(r["lrs"]["inventory"]["target_lrs_est"] - 0.059) < 0.01)
    wm = [w for w in r["warnings"] if "spans a county line" in w]
    wa = [w for w in locate(f("its_I26.json"), 26, 44, "EB", f("roads_S5_I26_40E_AIRPORT.json"))["warnings"] if "spans a county line" in w]
    check("county-line warning says 'side found from measures' when measured and APPROXIMATE only when it guessed",
          wm and "from measures" in wm[0] and "direction of offset" not in wm[0] and wa and "APPROXIMATE" in wa[0])
    r = locate(f("its_I95.json"), 95, 142, "SB", feats(m("roadsM_S2_I95_142S.json")))
    check("I-95 MM 142 measured LRS 16.89 NB / 9.32 SB (the rendered map's ticks read ~16.9 / ~9.3; old midpoint gave 16.82 / 9.21)",
          abs(r["lrs"]["inventory"]["target_lrs_est"] - 16.89) < 0.02 and abs(r["lrs"]["opposite"]["target_lrs_est"] - 9.32) < 0.02)
    r = locate(f("its_I95.json"), 95, 142, "SB", f("roads_S2_I95_142S.json"))
    check("a roads response without M values is labelled approximate", r["lrs"]["inventory"]["method"].startswith("approximate"))
    r = locate(f("its_I40.json"), 40, 289, "EB", f("roads_S1_I40_289M_WADE.json"))
    check("I-40 MM 289 EB: DMS 'I-40 EB MM 291' is downstream, not a warning sign",
          all(p["mm"] < 289 for p in r["devices"]["warn"]) and any(p["mm"] == 291 for p in r["devices"]["not_for_this_incident"]))
    # The device read in locating (shared with ncdot_tim.py). Built on the real I-40 fixture plus records of each kind.
    base = f("its_I40.json")
    wade = next(a for a in base if a["Name"] == "CCTV05-I40-289M_WADE")
    extra = [dict(wade, Name="D05-1041.5 I-40 EB MM 311", LocationDescr="D05-1041.5 I-40 EB MM 311"),
             dict(wade, Name="ENC-STOC-1 I40-311E", LocationDescr="STOC")]
    r = locate(base + extra, 40, 311, "EB")
    check("a Division-ID record and a STOC encoder can't anchor MM 311 (both plotted at Wade Ave)",
          r.get("anchor", {}).get("name") not in ("D05-1041.5 I-40 EB MM 311", "ENC-STOC-1 I40-311E")
          and {p["name"] for p in r["devices"]["not_counted"]} >= {"D05-1041.5 I-40 EB MM 311", "ENC-STOC-1 I40-311E"})
    r0 = locate(base, 40, 289, "EB", f("roads_S1_I40_289M_WADE.json"))
    off = [dict(a, Name=a["Name"] + "_OFFLINE") if a["Name"] == "CCTV05-I40-289M_WADE" else a for a in base]
    r1 = locate(off, 40, 289, "EB", f("roads_S1_I40_289M_WADE.json"))
    check("an OFFLINE camera still anchors the location but is not the verify camera",
          r1["anchor"]["name"] == "CCTV05-I40-289M_WADE_OFFLINE" and r1["point"] == r0["point"]
          and r1["devices"]["verify"]["name"] != "CCTV05-I40-289M_WADE_OFFLINE"
          and any(p["name"] == "CCTV05-I40-289M_WADE_OFFLINE" for p in r1["devices"]["not_counted"]))
    check("with no such records the device read changes nothing (#1 roles as before)",
          r0["devices"]["verify"]["name"] == "CCTV05-I40-289M_WADE" and not r0["devices"]["not_counted"])
    # Server error bodies and oversized boxes (2026-11-06, locating.md section 8). Before this, an error body read as
    # an empty roads response and the tool advised "use a different anchor or a wider box": the wrong fix.
    E = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures", "roads_error_2026-11-06")
    try:
        feats(os.path.join(E, "error_response.json")); refused = False
    except SystemExit as ex:
        refused = "send the same URL again" in str(ex) and "field name that does not exist" in str(ex)
    check("a saved 'Failed to execute query.' body is refused with the resend rule, not read as no roads", refused)
    tall = feats(os.path.join(E, "roads_U2_I40_300W_tallbox.json"))
    inbox = [s for s in tall if any(2114553 <= v[0] <= 2115353 and 730711 <= v[1] <= 731511 for pth in s["_mpaths"] for v in pth)]
    rt, rb = locate(f("its_I40.json"), 40, 296, "EB", tall), locate(f("its_I40.json"), 40, 296, "EB", inbox)
    check("a box larger than printed (U2 as returned, 15 segments) gives the same LRS as the 4 in the printed box",
          len(tall) == 15 and len(inbox) == 4 and rt["lrs"] == rb["lrs"] and rt["county"] == rb["county"] == ["092"]
          and rt["lrs"]["inventory"]["county_name"] == "Wake" and rt["lrs"]["inventory"]["target_lrs_est"] == 13.719)
    check("... and says how many far segments it dropped",
          any(w.startswith("11 of 15 roads segments") for w in rt["warnings"]) and not any("roads segments lie" in w for w in rb["warnings"]))
    # Device roles and a reply for another box (2026-11-12 test returns; locating.md section 5). Fixtures are NCDOT
    # replies collected through the test viewer on 12 Nov: the live I-40 MM 290-299 name block, the roads box at the
    # MM 295 camera, and the roads box at the I-95 MM 141 camera.
    N = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures", "returns_2026-11-12")
    r = locate(f("its_I40.json"), 40, 296, "EB")   # the 2 Nov inventory lacks the MM 290-299 block
    d = r["devices"]
    check("I-40 MM 296 with no camera within 1 mi: verify role unfilled, the MM 300 camera named only as the nearest",
          d["verify"] is None and d["nearest_camera"]["name"] == "CCTV05-I40-300W_ROCKQUARRY"
          and any("verify role is unfilled" in g for g in d["gaps"]))
    live = f("its_I40.json") + feats(os.path.join(N, "its_I40_block29_live.json"))
    r = locate(live, 40, 296, "EB", feats(os.path.join(N, "roads_I40_295E_TRAILWOOD.json")))
    d = r["devices"]
    check("I-40 MM 296 with the live block: verify is the MM 295 camera and it is not listed again as a queue camera",
          d["verify"]["name"] == "CCTV05-I40-295E_TRAILWOOD" and d["nearest_camera"] is None
          and [p["name"] for p in d["queue"]][:2] == ["CCTV05-I40-294W", "CCTV05-I40-293W_US1"]
          and all(p["name"] != "CCTV05-I40-295E_TRAILWOOD" for p in d["queue"]))
    check("... and its box gives Wake, EB 10000040092 at LRS ~13.88",
          r["lrs"]["inventory"]["RouteID"] == "10000040092" and abs(r["lrs"]["inventory"]["target_lrs_est"] - 13.88) < 0.01)
    r = locate(f("its_I95.json"), 95, 132, "NB", feats(os.path.join(N, "roads_I95_141M_NC43.json")))
    w = " | ".join(r["warnings"])
    check("a roads reply made for another anchor's box is reported as such, not as 'off the mainline'",
          "not for this anchor's box" in w and "off the mainline" not in w and "lrs" not in r)
    # 2026-11-19: direction digit 4 by route class (NCRoutes field descriptions, read 2026-11-07).
    check("inventory digit 4 reads Southbound on an interstate and non-inventory on a secondary route",
          decode("10400077060")["inventory_name"] == "Non-Inventory (Southbound)" and decode("40401828049")["inventory_name"] == "Non-Inventory")
    # 2026-11-13 additions, from the review of rounds 1 to 5.
    rd = locate(live, 40, 296, "WB")["devices"]; re_ = locate(live, 40, 296, "EB")["devices"]
    far = [x for x in live if x["Name"] not in ("CCTV05-I40-295E_TRAILWOOD", "CCTV05-I40-297W_LAKEWHEELER")]
    import io as _io, contextlib as _cl
    _b = _io.StringIO()
    with _cl.redirect_stdout(_b): report(locate(far, 40, 296, "EB"))
    check("a tie beyond 1 mile is printed: the line after 'nearest counting camera' names the other camera as equally near",
          "Equally near, also unable to confirm: CCTV05-I40-298E_US70" in _b.getvalue() and "nearest counting camera is CCTV05-I40-294W" in _b.getvalue())
    check("D1 both: on a tie both cameras verify (MM 295 and MM 297, EB and WB) and neither is listed as a queue camera",
          all(d_["verify"]["name"] == "CCTV05-I40-295E_TRAILWOOD" and [p["name"] for p in d_["verify_also"]] == ["CCTV05-I40-297W_LAKEWHEELER"]
              and not any(p["name"] in ("CCTV05-I40-295E_TRAILWOOD", "CCTV05-I40-297W_LAKEWHEELER") for p in d_["queue"]) for d_ in (rd, re_)))
    pair = [{"attributes": {"Name": "CCTV05-I40-289M_WADE", "LocationDescr": "I-40 @ Wade Ave", "Lat": 35.82013815, "Long": -78.74284387, "DeviceType": "Encoder"}},
            {"attributes": {"Name": "CCTV05-I40-287W_HARRISON", "LocationDescr": "I-40 @ Harrison Ave", "Lat": 35.83192192, "Long": -78.76355588, "DeviceType": "Encoder"}},
            {"attributes": {"Name": "DMS05-I40-286E", "LocationDescr": "I-40 @ Old Reedy Creek Rd", "Lat": 35.8178, "Long": -78.8073, "DeviceType": "DMS"}}]
    pa = {p["name"]: p for p in anchors_for(feats_list(pair), 40)}
    check("two records that are each other's only neighbour are both flagged as one of a pair, not each as 'the' misplaced record",
          all(any("one of the two records is misplaced" in x for x in pa[n]["flags"]) for n in ("CCTV05-I40-287W_HARRISON", "DMS05-I40-286E"))
          and not any("misplaced" in x for x in pa["CCTV05-I40-289M_WADE"]["flags"]))
    pr = locate(feats_list(pair), 40, 289, "EB")["devices"]
    check("... and both are listed as not counted, with the reason, instead of disappearing from the roles",
          {p["name"] for p in pr["not_counted"]} >= {"CCTV05-I40-287W_HARRISON", "DMS05-I40-286E"})
    check("--route accepts 40, I-40, I40, 'i 40' and 'Interstate 40', and refuses US-1",
          [route_arg(v) for v in ("40", "I-40", "I40", "i 40", "Interstate 40")] == [40] * 5 and _refuses(route_arg, "US-1"))
    u = locate(f("its_I40.json"), 40, 289, "EB")["roads_url"]   # the URL the tool actually prints, not a copy of it
    import io, contextlib
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        cmd_urls(argparse.Namespace(route=26, mm=39.9, lat=None, lon=None, half_ft=400))
    check("MM 39.9 also queries the next name block (I26-4*), where the Exit 40 camera is", "I26-4%25'" in buf.getvalue())
    check("envelope query asks for measures (returnM=true)", "returnM=true" in u and "returnGeometry=false" not in u)
    check("envelope query fits the fetcher (%d <= %d)" % (len(u), FETCHER_MAX), len(u) <= FETCHER_MAX)
    # shared and differently coded stretches (live run 19 Dec 2026: I-85 on I-40's RouteIDs in Alamance; I-74 coded NC-74 in Forsyth)
    sh_inv = {"RouteID": "10000040001", "Route2Class": "1", "Route2Number": "85", "Route2Inventory": "0"}
    sh_opp = {"RouteID": "10600040001", "Route2Class": "1", "Route2Number": "85", "Route2Inventory": "6"}
    check("on_route: I-85 in I-40's Route2 slot counts as I-85, the side from the slot's own inventory digit",
          on_route(sh_inv, 85) == (True, "shared") and on_route(sh_opp, 85) == (False, "shared") and on_route(sh_inv, 40) == (True, "own"))
    check("on_route: NC-74 counts for I-74 only as 'number', and US-1 never for I-40",
          on_route({"RouteID": "30000074067"}, 74) == (True, "number") and on_route({"RouteID": "20000001092"}, 40) is None)
    check("the roads box asks for interstates and any road of the route's number, with every field (Route2-6)",
          "where=RouteClass='1'%20OR%20RouteID%20LIKE%20'___00040___'" in u and "outFields=*" in u)
    # a box that holds only I-40 pieces carrying I-85 still locates I-85 (the anchor and measure from the saved I-40 reply)
    rM = [dict(s_, Route2Class="1", Route2Number="85", Route2Inventory=("0" if s_["RouteID"][2] == "0" else "6")) for s_ in f("measured_2026-11-05/roadsM_S1_I40_289M_WADE.json")]
    its85 = [dict(d_, Name=str(d_.get("Name", "")).replace("I40", "I85")) for d_ in f("its_I40.json")]
    r85 = locate(its85, 85, 289, "EB", rM)
    check("locate: an I-85 point on I-40's pavement gives I-40's RouteID and measure, with a shared-pavement warning",
          bool(rM) and (r85.get("lrs") or {}).get("inventory", {}).get("RouteID", "").startswith("100000400") and any("shared pavement" in w for w in r85["warnings"]))
    print("SELFTEST " + ("PASSED" if ok else "FAILED")); sys.exit(0 if ok else 1)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = p.add_subparsers(dest="cmd", required=True)
    s = sp.add_parser("urls"); s.add_argument("--route", type=route_arg, required=True); s.add_argument("--lat", type=float); s.add_argument("--lon", type=float)
    s.add_argument("--mm", type=float, help="narrow the device query to this ten-mile block (MM 289 -> names like I40-28*)")
    s.add_argument("--half-ft", type=int, default=400); s.set_defaults(f=cmd_urls)
    s = sp.add_parser("anchors"); s.add_argument("its"); s.add_argument("--route", type=route_arg, required=True); s.set_defaults(f=cmd_anchors)
    s = sp.add_parser("locate"); s.add_argument("its"); s.add_argument("--route", type=route_arg, required=True); s.add_argument("--mm", type=float, required=True)
    s.add_argument("--dir", required=True, type=_dir_arg, help="NB SB EB WB, or N/S/E/W (direction of travel of the affected lanes)")
    s.add_argument("--roads", help="saved roads-envelope response at the anchor"); s.add_argument("--chain", help="saved chain response")
    s.add_argument("--json", action="store_true"); s.set_defaults(f=cmd_locate)
    s = sp.add_parser("chain"); s.add_argument("file"); s.add_argument("--mm", type=float); s.set_defaults(f=cmd_chain)
    s = sp.add_parser("decode"); s.add_argument("ids", nargs="+"); s.set_defaults(f=cmd_decode)
    s = sp.add_parser("selftest"); s.set_defaults(f=cmd_selftest)
    a = p.parse_args(); a.f(a)


if __name__ == "__main__":
    main()
