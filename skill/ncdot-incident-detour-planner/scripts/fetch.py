#!/usr/bin/env python3
"""fetch.py: the detour skill's own requests to NCDOT's public ArcGIS services. Standard library only (Python 3.8+).
Read-only: every request is a query (GET or POST of query parameters); nothing is edited, signed in to or submitted.

Each subcommand writes NCDOT's replies to a file the other scripts read:

  python3 scripts/fetch.py place --lat 35.78 --lon -78.70 --expect-route I-40 --expect-dir EB --out place.json
        the incident's RouteID and LRS from a point: GeometryServer project (4326 to 2264), then Identify Route Milepost
        on that one point; refused when the tool answered another road or direction (it answers the nearest route)
  python3 scripts/fetch.py network --rid 10000040092 --lrs 6.292 --out net.json [--box-mi 3 --up 2 --down 1.5] [--no-secondary]
        the network around an incident (affected carriageway, roads, ramps, secondary roads, cameras and signs, bridge
        records): input to node scripts/detour.js. rid and lrs come from `place`, a log row or report that gives them, or any tool that located the incident.
  python3 scripts/fetch.py questions --rids rids.txt --out q.json
        NCDOT road data for the RouteIDs of every course (RoadData 16, 22, 23, 27, 9, 13; weight-posted structures;
        truck restriction ordinances; structures lower than 13 ft 6 in over the course, from NCDOT's routing source of
        2 Mar 2021): input to node scripts/detour.js --questions. rids.txt: node scripts/detour.js net.json --rids
  python3 scripts/fetch.py gpjob "<submitJob URL>" --out job.json [--result-params "env:outSR=2264&returnM=true"]
        a geoprocessing job (Identify Route Milepost, Return Route): submit, poll every 2 s up to 3 min, read every result;
        the submitJob URL is one of NCDOT's task URLs (the Project's ncdot-data.md section 1)
  python3 scripts/fetch.py get "<query URL>" --out reply.json
        any one query, with the resend rule below
  python3 scripts/fetch.py selftest
        the subcommands against a local server that answers with the saved fixtures (no network)

Where NCDOT cannot be reached from where this runs (a sandbox whose proxy refuses gis11.services.ncdot.gov or
services.arcgis.com), add --browser FILE.js to network or questions: the same requests are written
as a script for the console of a browser tab open on https://gis11.services.ncdot.gov/arcgis/rest/services. It saves the
same file (a download named as --out). Never copy the data by hand (the Project's browser-and-routines.md).

The rules every request follows (measured on these services, the Project's locating.md section 8, ncdot-services.md):
- "Failed to execute query." with HTTP 200 is a passing fault on the roads layer's spatial queries (about one in three on
  2026-11-06): the same request is sent again, up to 5 times. Five failures mean the request itself is wrong.
- Results are paged (resultOffset, 1,000 at a time) until exceededTransferLimit is false.
- Comparisons and measures ask for outSR 2264 (NC State Plane, feet), never 4326 (ways-of-working rules 1 and 2).
- The NCTN ordinance layer's id field is FID: ordering by OBJECTID is refused there (18 Dec 2026).
"""
import argparse, json, os, re, sys, time, urllib.parse, urllib.request, urllib.error, math, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
HOST = os.environ.get("NCDOT_HOST", "https://gis11.services.ncdot.gov/arcgis/rest/services/")
AGOL = os.environ.get("NCDOT_AGOL", "https://services.arcgis.com/NuWFvHYDMVmmxMeM/ArcGIS/rest/services/")
ROADS = HOST + "NCDOT_StateMaintainedRoadsQtr/MapServer/0/query"
ITS = HOST + "NCDOT_ITSDevices/NCDOT_ITSDevices/MapServer/0/query"
STRUCT = HOST + "NCDOT_Structures/MapServer/%d/query"
PIMS = HOST + "NCDOTApp_PIMSPub/NCDOT_PIMSNetworkSourceUploaded/MapServer/3/query"   # structures with the clearance under them (2 Mar 2021)
LEGAL_FT = 13.5   # G.S. 20-116(c): 13 ft 6 in
ROADDATA = HOST + "NCDOT_RoadNC/RoadNC_RoadData/MapServer/%d/query"
NCTN = AGOL + "NCTN_Truck_Restricted_Routes_View/FeatureServer/0/query"
RESEND, RESEND_LIMIT = "Failed to execute query.", 5
ALT_FIELDS = ",".join("Route%d%s" % (k, f) for k in (2, 3, 4, 5, 6) for f in ("Class", "Number", "Qualifier", "Inventory"))
SEG_FIELDS = "RouteID,RouteName,StreetName,RouteClass,TravelDirection,BeginMp1,EndMp1," + ALT_FIELDS
STRUCT_LAYERS = [(0, "bridge"), (1, "pipe"), (2, "culvert"), (4, "tunnel"), (7, "structure")]
LOG = []


def note(s):
    LOG.append(s); print(s, file=sys.stderr)


# ------------------------------------------------------------------ one request, then all pages
def ask(url, params=None, timeout=60):
    """POST the query parameters (GET when params is None: the URL carries them). Resend on the passing fault."""
    data = urllib.parse.urlencode(dict({"f": "json"}, **params)).encode() if params is not None else None
    for tr in range(1, RESEND_LIMIT + 1):
        req = urllib.request.Request(url, data=data, headers={"User-Agent": "ncdot-incident-detour-planner"})
        with urllib.request.urlopen(req, timeout=timeout) as r:
            j = json.loads(r.read().decode("utf-8"))
        err = j.get("error") if isinstance(j, dict) else None
        if not err:
            return j
        msg = str(err.get("message", "")).strip() if isinstance(err, dict) else str(err)
        if msg != RESEND:
            raise RuntimeError("ArcGIS error %s for %s" % (json.dumps(err), url))
        note("resend %d/%d: %s  %s" % (tr, RESEND_LIMIT, RESEND, url[-80:]))
        time.sleep(0.3)
    raise RuntimeError("%s came back on all %d attempts, so the request itself is wrong (check where and outFields): %s" % (RESEND, RESEND_LIMIT, url))


def ask_all(url, params, order="OBJECTID"):
    out, off = [], 0
    while True:
        p = dict(params, resultOffset=off, resultRecordCount=1000)
        if order: p["orderByFields"] = order
        j = ask(url, p); fs = j.get("features") or []
        out += fs; note("POST %s  -> %d features" % (url.replace(HOST, ".../").replace(AGOL, "agol/")[:110], len(fs)))
        if not j.get("exceededTransferLimit") or not fs:
            return out
        off += len(fs)


def env(box):
    return {"geometry": ",".join("%d" % round(v) for v in box), "geometryType": "esriGeometryEnvelope", "inSR": 2264, "outSR": 2264}


# ------------------------------------------------------------------ the network for detour.js
def plen(p): return sum(math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) for i in range(1, len(p)))


def point_at(pts, frac):
    L, acc = plen(pts) * frac, 0.0
    for i in range(1, len(pts)):
        d = math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
        if acc + d >= L:
            t = (L - acc) / d if d else 0
            return [pts[i - 1][0] + t * (pts[i][0] - pts[i - 1][0]), pts[i - 1][1] + t * (pts[i][1] - pts[i - 1][1])]
        acc += d
    return pts[-1]


def network(a):
    """Same requests, same order, same fields as the method's network pull (diversion-method.md, "search area"):
    1. the affected carriageway's pieces around the incident (to place the incident point);
    2. in a square box around it (3 mi each way, then 6 mi on a retry): interstates, US and NC routes, ramps and rest
       areas, and (unless --no-secondary) secondary roads, at 15 ft generalisation;
    3. cameras and message signs in the box; 4. bridge records in the box (without them, roads that pass over one
       another cannot be told from junctions: detour.js says so)."""
    box_ft, lo, hi = round(a.box_mi * 5280), a.lrs - a.up - 0.3, a.lrs + a.down + 0.3
    main = ask_all(ROADS, {"where": "RouteID='%s' AND EndMp1>=%.2f AND BeginMp1<=%.2f" % (a.rid, lo, hi),
                           "outFields": "RouteID,BeginMp1,EndMp1,StreetName,RouteName", "returnGeometry": "true", "outSR": 2264, "maxAllowableOffset": 5})
    if not main:
        raise SystemExit("no segments on %s near LRS %s: check the RouteID (11 digits; the Project's ncdot-data.md section 8) and the measure" % (a.rid, a.lrs))
    inc = next((f for f in main if f["attributes"]["BeginMp1"] <= a.lrs <= f["attributes"]["EndMp1"]), main[0]); ia = inc["attributes"]
    P = point_at(inc["geometry"]["paths"][0], (a.lrs - ia["BeginMp1"]) / max(1e-9, ia["EndMp1"] - ia["BeginMp1"]))
    box = [P[0] - box_ft, P[1] - box_ft, P[0] + box_ft, P[1] + box_ft]
    segs = ask_all(ROADS, dict(env(box), where="RouteClass IN ('1','2','3','80','81','82')", returnGeometry="true", maxAllowableOffset=15, outFields=SEG_FIELDS))
    if a.secondary:
        segs += ask_all(ROADS, dict(env(box), where="RouteClass='4'", returnGeometry="true", maxAllowableOffset=15, outFields=SEG_FIELDS))
    devs = [f for f in ask_all(ITS, dict(env(box), where="1=1", outFields="Name,LocationDescr,DeviceType", returnGeometry="true"))
            if any(k in str(f["attributes"].get("DeviceType")) for k in ("Encoder", "DMS"))]
    try:
        bridges = ask_all(STRUCT % 0, dict(env(box), where="1=1", outFields="BRDG_NBR,F_CARRIED,FTR_INTRSC,RTE_ID,SERVICEUNDER", returnGeometry="true"))
    except Exception as e:
        bridges = None; note("bridge records could not be read (%s): detour.js will say roads that pass over one another are not separated" % e)
    return {"kind": "ncdot-detour-workbench-network", "v": 1, "taken": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "scenId": 0,
            "rid": a.rid, "lrs": a.lrs, "lrsSource": a.lrs_source, "box": box_ft, "up": a.up, "down": a.down, "secondary": bool(a.secondary),
            "main": main, "segs": segs, "devs": devs, "bridges": bridges, "fetched_by": "scripts/fetch.py network", "requests": LOG}


# ------------------------------------------------------------------ road data for the questions
def questions(rids):
    out = {"rids": rids, "roaddata": {}, "structures": {}, "nctn": [], "low": [], "taken": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}
    layers = [(16, "Direction,TravelDirection"), (22, "LeftTurnLaneType"), (23, "MedianType"), (27, "RightTurnLaneType"), (9, "PostedRoute"), (13, "TruckRoute")]
    for i in range(0, len(rids), 60):
        part = rids[i:i + 60]; lst = ",".join("'%s'" % r for r in part)
        for L, f in layers:
            out["roaddata"].setdefault(str(L), []).extend(ask_all(ROADDATA % L, {"where": "RouteID IN (%s)" % lst, "outFields": "RouteID,FromMeasure,ToMeasure," + f, "returnGeometry": "false"}))
        for L, kind in STRUCT_LAYERS:
            out["structures"].setdefault(str(L), []).extend(ask_all(STRUCT % L, {"where": "RTE_ID IN (%s) AND (POSTED_TTST<40 OR POSTED_SV=0)" % lst,
                                                                                  "outFields": "BRDG_NBR,RTE_ID,MP,POSTED_SV,POSTED_TTST,F_CARRIED,FTR_INTRSC", "returnGeometry": "false"}))
        if out["nctn"] is not None:
            try:
                out["nctn"].extend(ask_all(NCTN, {"where": "GIS_Rte_Cd IN (%s) OR RID IN (%s)" % (",".join(part), lst),
                                                  "outFields": "GIS_Rte_Cd,HO_MP_BGN,HO_MP_END,RID,FMEAS,TMEAS,ORDINANCE,Effective_,FTR_TXT,DESCRIPTIO,LOC_ERROR", "returnGeometry": "false"}, order="FID"))
            except Exception as e:
                out["nctn"] = None; out["nctn_error"] = str(e); note("truck restriction ordinances (ArcGIS Online) not read: %s; truck answers stay open" % e)
        if out["low"] is not None:
            try:
                out["low"].extend(ask_all(PIMS, {"where": "UNDERRTE_I IN (%s) AND MIN_VERT_UND_CLR>0 AND MIN_VERT_UND_CLR<%s" % (lst, LEGAL_FT),
                                                 "outFields": "BRDG_NBR,F_CARRIED,FTR_INTRSC,UNDERRTE_I,UNDER_MP,MIN_VERT_UND_CLR", "returnGeometry": "false"}))
            except Exception as e:
                out["low"] = None; out["low_error"] = str(e); note("bridge clearances (2021 routing source) not read: %s; truck answers stay open" % e)
    out["requests"] = LOG
    return out


def save(obj, path):
    d = os.path.dirname(os.path.abspath(path)); os.makedirs(d, exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh: json.dump(obj, fh)
    note("wrote %s (%d bytes)" % (path, os.path.getsize(path)))


# ------------------------------------------------------------------ the browser route
BROWSER_JS = r"""// Paste into the console of a tab open on https://gis11.services.ncdot.gov/arcgis/rest/services (read-only queries).
// Written by scripts/fetch.py %(cmd)s; it saves %(out)s as a download, the same file fetch.py would write.
(async () => {
const A = %(args)s, HOST = "https://gis11.services.ncdot.gov/arcgis/rest/services/", AGOL = "https://services.arcgis.com/NuWFvHYDMVmmxMeM/ArcGIS/rest/services/";
const LOG = [], note = s => { LOG.push(s); console.log(s); };
async function ask(url, params) { for (let tr = 1; tr <= 5; tr++) { const j = await (await fetch(url, {method: "POST", body: new URLSearchParams(Object.assign({f: "json"}, params))})).json();
  if (!j.error) return j; if (String(j.error.message || "").trim() !== "Failed to execute query.") throw new Error(JSON.stringify(j.error)); note("resend " + tr); }
  throw new Error("Failed to execute query. on all 5 attempts: the request is wrong"); }
async function askAll(url, params, order) { let out = [], off = 0; for (;;) { const j = await ask(url, Object.assign({resultOffset: off, resultRecordCount: 1000, orderByFields: order || "OBJECTID"}, params));
  out = out.concat(j.features || []); note(url.slice(-60) + " -> " + (j.features || []).length); if (!j.exceededTransferLimit || !(j.features || []).length) return out; off += j.features.length; } }
const env = b => ({geometry: b.map(Math.round).join(","), geometryType: "esriGeometryEnvelope", inSR: 2264, outSR: 2264});
const ROADS = HOST + "NCDOT_StateMaintainedRoadsQtr/MapServer/0/query";
%(body)s
const blob = new Blob([JSON.stringify(OUT)], {type: "application/json"}), a = document.createElement("a");
a.href = URL.createObjectURL(blob); a.download = %(name)s; document.body.appendChild(a); a.click(); a.remove();
note("saved " + %(name)s);
})();
"""
BODY_NETWORK = r"""const plen = p => p.reduce((s, q, i) => i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0, 0);
function pointAt(p, fr) { const L = plen(p) * fr; let acc = 0; for (let i = 1; i < p.length; i++) { const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  if (acc + d >= L) { const t = d ? (L - acc) / d : 0; return [p[i - 1][0] + t * (p[i][0] - p[i - 1][0]), p[i - 1][1] + t * (p[i][1] - p[i - 1][1])]; } acc += d; } return p[p.length - 1]; }
const boxFt = Math.round(A.box_mi * 5280);
const main = await askAll(ROADS, {where: `RouteID='${A.rid}' AND EndMp1>=${(A.lrs - A.up - 0.3).toFixed(2)} AND BeginMp1<=${(A.lrs + A.down + 0.3).toFixed(2)}`, outFields: "RouteID,BeginMp1,EndMp1,StreetName,RouteName", returnGeometry: true, outSR: 2264, maxAllowableOffset: 5});
const inc = main.find(f => f.attributes.BeginMp1 <= A.lrs && f.attributes.EndMp1 >= A.lrs) || main[0], ia = inc.attributes;
const P = pointAt(inc.geometry.paths[0], (A.lrs - ia.BeginMp1) / Math.max(1e-9, ia.EndMp1 - ia.BeginMp1)), box = [P[0] - boxFt, P[1] - boxFt, P[0] + boxFt, P[1] + boxFt];
let segs = await askAll(ROADS, Object.assign(env(box), {where: "RouteClass IN ('1','2','3','80','81','82')", returnGeometry: true, maxAllowableOffset: 15, outFields: A.seg_fields}));
if (A.secondary) segs = segs.concat(await askAll(ROADS, Object.assign(env(box), {where: "RouteClass='4'", returnGeometry: true, maxAllowableOffset: 15, outFields: A.seg_fields})));
const devs = (await askAll(HOST + "NCDOT_ITSDevices/NCDOT_ITSDevices/MapServer/0/query", Object.assign(env(box), {where: "1=1", outFields: "Name,LocationDescr,DeviceType", returnGeometry: true}))).filter(f => /Encoder|DMS/.test(f.attributes.DeviceType));
let bridges = null; try { bridges = await askAll(HOST + "NCDOT_Structures/MapServer/0/query", Object.assign(env(box), {where: "1=1", outFields: "BRDG_NBR,F_CARRIED,FTR_INTRSC,RTE_ID,SERVICEUNDER", returnGeometry: true})); } catch (e) { note("bridge records not read: " + e.message); }
const OUT = {kind: "ncdot-detour-workbench-network", v: 1, taken: new Date().toISOString(), scenId: 0, rid: A.rid, lrs: A.lrs, lrsSource: A.lrs_source, box: boxFt, up: A.up, down: A.down, secondary: !!A.secondary, main, segs, devs, bridges, fetched_by: "fetch.py network --browser", requests: LOG};"""
BODY_QUESTIONS = r"""const OUT = {rids: A.rids, roaddata: {}, structures: {}, nctn: [], low: [], taken: new Date().toISOString()};
const layers = [[16, "Direction,TravelDirection"], [22, "LeftTurnLaneType"], [23, "MedianType"], [27, "RightTurnLaneType"], [9, "PostedRoute"], [13, "TruckRoute"]];
for (let i = 0; i < A.rids.length; i += 60) { const part = A.rids.slice(i, i + 60), list = part.map(r => "'" + r + "'").join(",");
  for (const [L, f] of layers) OUT.roaddata[L] = (OUT.roaddata[L] || []).concat(await askAll(HOST + "NCDOT_RoadNC/RoadNC_RoadData/MapServer/" + L + "/query", {where: "RouteID IN (" + list + ")", outFields: "RouteID,FromMeasure,ToMeasure," + f, returnGeometry: false}));
  for (const L of [0, 1, 2, 4, 7]) OUT.structures[L] = (OUT.structures[L] || []).concat(await askAll(HOST + "NCDOT_Structures/MapServer/" + L + "/query", {where: "RTE_ID IN (" + list + ") AND (POSTED_TTST<40 OR POSTED_SV=0)", outFields: "BRDG_NBR,RTE_ID,MP,POSTED_SV,POSTED_TTST,F_CARRIED,FTR_INTRSC", returnGeometry: false}));
  if (OUT.nctn) try { OUT.nctn = OUT.nctn.concat(await askAll(AGOL + "NCTN_Truck_Restricted_Routes_View/FeatureServer/0/query", {where: "GIS_Rte_Cd IN (" + part.join(",") + ") OR RID IN (" + list + ")", outFields: "GIS_Rte_Cd,HO_MP_BGN,HO_MP_END,RID,FMEAS,TMEAS,ORDINANCE,Effective_,FTR_TXT,DESCRIPTIO,LOC_ERROR", returnGeometry: false}, "FID")); }
    catch (e) { OUT.nctn = null; OUT.nctn_error = e.message; }
  if (OUT.low) try { OUT.low = OUT.low.concat(await askAll(HOST + "NCDOTApp_PIMSPub/NCDOT_PIMSNetworkSourceUploaded/MapServer/3/query", {where: "UNDERRTE_I IN (" + list + ") AND MIN_VERT_UND_CLR>0 AND MIN_VERT_UND_CLR<13.5", outFields: "BRDG_NBR,F_CARRIED,FTR_INTRSC,UNDERRTE_I,UNDER_MP,MIN_VERT_UND_CLR", returnGeometry: false})); }
    catch (e) { OUT.low = null; OUT.low_error = e.message; } }
OUT.requests = LOG;"""
def browser(path, cmd, out, args, body):
    js = BROWSER_JS % {"cmd": cmd, "out": out, "args": json.dumps(args), "body": body, "name": json.dumps(os.path.basename(out))}
    with open(path, "w", encoding="utf-8") as fh: fh.write(js)
    print("wrote %s: paste it into the console of a tab on https://gis11.services.ncdot.gov/arcgis/rest/services; it saves %s" % (path, os.path.basename(out)))


# ------------------------------------------------------------------ commands
def cmd_get(a): save(ask(a.url), a.out)


def gpjob(url, result_params="", wait=180):
    """submitJob, then poll jobs/<id> until it ends, then each result. The polling is what the forms do; a job that
    fails says so in its messages (saved with the result: read them before using it)."""
    sub = json.loads(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "ncdot-incident-detour-planner"}), timeout=60).read().decode())
    if "jobId" not in sub: raise RuntimeError("submitJob gave no job: %s" % json.dumps(sub)[:300])
    base = url.split("/submitJob")[0] + "/jobs/" + sub["jobId"]; t0 = time.time()
    while True:
        st = json.loads(urllib.request.urlopen(base + "?f=json", timeout=60).read().decode())
        if st.get("jobStatus") in ("esriJobSucceeded", "esriJobFailed", "esriJobCancelled", "esriJobTimedOut") or time.time() - t0 > wait: break
        time.sleep(2)
    out = {"request": url, "job": st, "results": {}}
    for name, ref in (st.get("results") or {}).items():
        u = base + "/" + ref.get("paramUrl", "results/" + name) + "?f=json" + ("&" + result_params if result_params else "")
        out["results"][name] = json.loads(urllib.request.urlopen(u, timeout=60).read().decode())
    note("gpjob %s: %s, %d results" % (sub["jobId"], st.get("jobStatus"), len(out["results"])))
    return out


def cmd_gpjob(a): save(gpjob(a.url, a.result_params), a.out)


# ------------------------------------------------------------------ a point to RouteID + LRS (place)
GEOM_PROJECT = HOST + "Utilities/Geometry/GeometryServer/project"
MILEPOST_TASK = HOST + "NCDOT_Tools/IdentifyRouteMilepostUsingPointTool/GPServer/Identify%20Route%20Milepost%20Using%20Point%20Tool"
_CLS = {"1": "I", "2": "US", "3": "NC", "4": "SR", "5": "NS", "8": "RMP"}
_DIR = {"N": "NB", "S": "SB", "E": "EB", "W": "WB", "INNER": "CW", "OUTER": "CC"}


def route_label(rid):
    """11-digit RouteID -> 'I-77' (class digit, number in digits 4-8); a qualifier other than 0 is added as '/q<n>'
    (the Project's ncdot-data.md section 8)."""
    rid = str(rid or "")
    if len(rid) != 11 or not rid.isdigit(): return rid
    return "%s-%d%s" % (_CLS.get(rid[0], rid[0]), int(rid[3:8]), "" if rid[1] == "0" else "/q" + rid[1])


def norm_route(t):
    import re
    m = re.match(r"^\s*(I|US|NC|SR)[\s-]*(\d+)", str(t or ""), re.I)
    return "%s-%d" % (m.group(1).upper(), int(m.group(2))) if m else str(t or "").strip().upper()


# NCDOT county codes 001-100 are the counties in alphabetical order (the Return Route tool's CountyName order); this
# skill's own copy of the incident skill's table (copied 2026-12-19).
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
ROUTE_TASK = HOST + "NCDOT_Tools/NCDOTReturnRouteTool/GPServer/NCDOT%20Return%20Route%20Tool"
CLASS_NAME = {"I": "Interstate", "US": "US Route", "NC": "NC Route", "SR": "Secondary Route"}


def milepost_job(x, y):
    fs = json.dumps({"geometryType": "esriGeometryPoint", "spatialReference": {"wkid": 2264},
                     "features": [{"geometry": {"x": round(x, 2), "y": round(y, 2)}, "attributes": {"OBJECTID": 1}}]}, separators=(",", ":"))
    job = gpjob(MILEPOST_TASK + "/submitJob?" + urllib.parse.urlencode({"PointLocations": fs, "env:outSR": 2264, "f": "json"}), "env:outSR=2264")
    res = next(iter(job["results"].values()), {}); feats = (res.get("value") or res).get("features") or []
    return job, (feats[0]["attributes"] if feats and job["job"].get("jobStatus") == "esriJobSucceeded" else None)


def on_named(at, want, wdir):
    """(ok, why): the answer is on the named road and, when given, its direction. On shared pavement the answer's Direction
    follows the recorded route (I-85 NB on I-40 reads EB), so the side comes from the inventory digit of the slot holding
    the named route; a road of the same number coded US/NC (I-74 in Forsyth is coded NC-74) counts, and says so. Live run
    7, 19 Dec 2026: both were refused before (ways-of-working rule 3)."""
    own = route_label(at.get("RouteID")); d = str(at.get("Direction") or "").upper()
    if own == want:
        if wdir and d in _DIR.values() and d != wdir: return False, "it is on the %s carriageway, not %s" % (d, wdir)
        return True, ""
    for k in range(2, 7):
        lab = route_label(at.get("Route%d" % k)) if at.get("Route%d" % k) else (
            "%s-%s" % (_CLS.get(str(at.get("Route%dClass" % k)), "?"), int(at.get("Route%dNumber" % k))) if str(at.get("Route%dNumber" % k) or "").isdigit() else None)
        if lab == want:
            inv = str(at.get("Route%dInventory" % k) or "")
            if inv and wdir in ("NB", "SB", "EB", "WB") and (inv in ("0", "8")) != (wdir in ("NB", "EB")):
                return False, "it is on the other carriageway of %s (its Route%d inventory digit %s)" % (want, k, inv)
            return True, "%s runs on %s's pavement here: side from Route%d's inventory digit %s, not from Direction %s" % (want, own, k, inv or "(none)", d)
    w, o = re.match(r"^(\w+)-(\d+)", want or ""), re.match(r"^(\w+)-(\d+)", own or "")
    if w and o and w.group(2) == o.group(2) and w.group(1) != o.group(1) and o.group(1) in ("US", "NC"):
        if wdir and d in _DIR.values() and d != wdir: return False, "it is on the %s carriageway, not %s" % (d, wdir)
        return True, "coded %s in the roads layer (the same number in another class): taken as %s" % (own, want)
    on = [own] + [route_label(at.get("Route%d" % k)) for k in range(2, 7) if at.get("Route%d" % k)]
    return False, "the point matched %s, not %s" % (" ".join(on), want)


def near_on_paths(paths, x, y):
    """Every part of a Return Route result (read with returnM=true): nearest spot to (x, y), its distance and measure."""
    out = []
    for i, p in enumerate(paths):
        best = None
        for k in range(1, len(p)):
            (ax, ay), (bx, by) = p[k - 1][:2], p[k][:2]; dx, dy = bx - ax, by - ay; L2 = dx * dx + dy * dy
            t = 0 if L2 == 0 else max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / L2))
            px, py = ax + t * dx, ay + t * dy; d = math.hypot(x - px, y - py)
            m = (p[k - 1][2] + t * (p[k][2] - p[k - 1][2])) if len(p[k]) > 2 and len(p[k - 1]) > 2 and p[k][2] is not None and p[k - 1][2] is not None else None
            if best is None or d < best[0]: best = (d, px, py, m)
        if best: out.append({"part": i, "ft": best[0], "x": best[1], "y": best[2], "m": best[3]})
    return sorted(out, key=lambda r: r["ft"])


def cmd_place(a):
    """Identify Route Milepost answers for the nearest route of any class within about 100 ft, one point per job. So the
    answer at the point is kept only when it is the named road (or a route sharing it) and direction. Otherwise, as the
    incident skill does (fixed here after the live run of 19 Dec 2026, where an I-40 point matched SR-1655 first):
    Return Route for the named road in that county (outSR 2264, returnM), the point projected onto each part, and the
    milepost tool asked at each projected spot within 200 ft. A point over 100 ft from the named road is NOT PLACED."""
    pr = ask(GEOM_PROJECT + "?" + urllib.parse.urlencode({"geometries": json.dumps({"geometryType": "esriGeometryPoint", "geometries": [{"x": a.lon, "y": a.lat}]}, separators=(",", ":")),
                                                         "inSR": 4326, "outSR": 2264, "f": "json"}))
    g = (pr.get("geometries") or [{}])[0]
    if "x" not in g: raise SystemExit("GeometryServer project gave no point: %s" % json.dumps(pr)[:300])
    x, y = g["x"], g["y"]
    want = norm_route(a.expect_route); dw = str(a.expect_dir or "").strip().upper(); wdir = _DIR.get(dw) or (_DIR.get(dw[:1]) if dw[:1] in ("N", "S", "E", "W") else None)
    job, at = milepost_job(x, y); job["point_2264"] = [x, y]
    if at:
        print("milepost tool at the point: RouteID %s (%s), measure %s, %s ft away, direction %s" % (at.get("RouteID"), route_label(at.get("RouteID")), at.get("Milepost"), at.get("Distance"), at.get("Direction")))
        ok, why = on_named(at, want, wdir)
    else:
        ok, why = False, "the milepost tool found no route within about 100 ft"
    if ok:
        job["how"] = "Identify Route Milepost at the point" + ("; " + why if why else ""); save(job, a.out)
        if why: print("NOTE: " + why)
    else:
        print("not on %s%s at the point: %s. Trying Return Route for %s." % (want, " " + wdir if wdir else "", why, want))
        save(job, a.out.replace(".json", "_at_point.json"))
        county = COUNTIES.get(str((at or {}).get("RouteID") or "")[-3:]) if not a.county else a.county
        m = re.match(r"^(I|US|NC|SR)-(\d+)$", want)
        if not county or not m: raise SystemExit("NOT PLACED: %s, and no county for Return Route (give --county)." % why)
        # an interstate can be coded under its number in another class (live run 9, 19 Dec 2026: I-74 in Forsyth is coded
        # NC-74, and Return Route for Interstate 74 gave pieces 31,821 ft away from a point 50 ft off the road)
        spots = []
        for k, cls in enumerate([m.group(1)] + (["NC", "US"] if m.group(1) == "I" else [])):
            rj = gpjob(ROUTE_TASK + "/submitJob?" + urllib.parse.urlencode({"CountyName": county, "RouteClass": CLASS_NAME[cls], "RouteNumber": int(m.group(2)),
                                                                             "RouteQualifier": "Normal Route", "env:outSR": 2264, "f": "json"}), "env:outSR=2264&returnM=true")
            save(rj, a.out.replace(".json", "_return_route.json" if k == 0 else "_return_route_%s.json" % cls))
            rr = next(iter(rj["results"].values()), {}); paths = [pt for f in (rr.get("value") or rr).get("features") or [] for pt in (f.get("geometry") or {}).get("paths") or []]
            sp = near_on_paths(paths, x, y)
            if sp and (not spots or sp[0]["ft"] < spots[0]["ft"]): spots = sp
            if spots and spots[0]["ft"] <= 100:
                if cls != m.group(1): print("%s is coded %s-%s here in the roads layer: placed on that coding" % (want, cls, m.group(2)))
                break
        if not spots: raise SystemExit("NOT PLACED: Return Route gave no %s in %s County." % (want, county))
        if spots[0]["ft"] > 100: raise SystemExit("NOT PLACED: the point is %s ft from %s: not on it (never moved)." % (format(round(spots[0]["ft"]), ","), want))
        for s_ in [s_ for s_ in spots if s_["ft"] <= 200]:
            j2, at2 = milepost_job(s_["x"], s_["y"])
            if at2 and on_named(at2, want, wdir)[0]:
                at = at2; j2["point_2264"] = [x, y]; j2["how"] = "Return Route %s County, point projected %.1f ft onto part %d, then Identify Route Milepost there" % (county, s_["ft"], s_["part"])
                save(j2, a.out); print(j2["how"]); break
        else:
            raise SystemExit("NOT PLACED: no projected spot on %s within 200 ft answers %s%s." % (want, want, " " + wdir if wdir else ""))
    dtxt = at.get("Direction")
    if route_label(at.get("RouteID")) != want and wdir:      # shared or recoded piece: the event's direction, not the piece's (live run 8)
        dtxt = "%s on %s (the piece's own Direction %s is %s's)" % (wdir, want, at.get("Direction"), route_label(at.get("RouteID")))
    print("PLACED: RouteID %s at LRS %.3f, direction %s. Next: python3 scripts/fetch.py network --rid %s --lrs %.3f --lrs-source \"Identify Route Milepost at %s, %s\" --out net.json"
          % (at.get("RouteID"), float(at.get("Milepost")), dtxt, at.get("RouteID"), float(at.get("Milepost")), a.lat, a.lon))


def cmd_network(a):
    if a.browser:
        return browser(a.browser, "network", a.out, {"rid": a.rid, "lrs": a.lrs, "box_mi": a.box_mi, "up": a.up, "down": a.down, "secondary": a.secondary,
                                                     "lrs_source": a.lrs_source, "seg_fields": SEG_FIELDS}, BODY_NETWORK)
    save(network(a), a.out)


def cmd_questions(a):
    rids = sorted({l.strip() for l in open(a.rids) if l.strip()})
    if a.browser: return browser(a.browser, "questions", a.out, {"rids": rids}, BODY_QUESTIONS)
    save(questions(rids), a.out)


def cmd_selftest(_):
    """A local server stands in for NCDOT: it answers each request from the saved network (the same replies NCDOT gave),
    including one "Failed to execute query." first, so the resend is tested too. Then detour.js runs on what was fetched,
    and place is run against a stand-in GeometryServer and milepost tool."""
    import threading, http.server, tempfile, shutil
    F = os.path.join(HERE, "fixtures")
    import gzip
    net = json.load(gzip.open(os.path.join(F, "network_2026-11-18", "s01.json.gz"), "rt", encoding="utf-8"))
    asked, state = [], {"fault": 1}

    def pick(path, q):
        w = q.get("where", "")
        if "ITSDevices" in path:
            return net["devs"]
        if "StateMaintainedRoads" in path:
            if w.startswith("RouteID="): return net["main"]
            if "RouteClass='4'" in w: return [f for f in net["segs"] if f["attributes"].get("RouteClass") == "4"]
            return [f for f in net["segs"] if f["attributes"].get("RouteClass") != "4"]
        if "NCDOT_Structures/MapServer/0" in path and "geometry" in q: return net["bridges"]
        return []

    class H(http.server.BaseHTTPRequestHandler):
        def log_message(self, *a): pass
        def reply(self, q):
            path = urllib.parse.urlparse(self.path).path; asked.append((path, q))
            gp = {"/gp/T/submitJob": {"jobId": "j1", "jobStatus": "esriJobSubmitted"},
                  "/gp/T/jobs/j1": {"jobId": "j1", "jobStatus": "esriJobSucceeded" if state.setdefault("polls", 0) >= 1 else "esriJobExecuting", "results": {"Out": {"paramUrl": "results/Out"}}},
                  "/gp/T/jobs/j1/results/Out": {"paramName": "Out", "value": {"features": [{"attributes": {"RouteID": "10000040092", "Milepost": 6.29}}]}, "asked": q}}
            mp = "/arcgis/rest/services/NCDOT_Tools/IdentifyRouteMilepostUsingPointTool/GPServer/Identify%20Route%20Milepost%20Using%20Point%20Tool"
            gp.update({mp + "/submitJob": {"jobId": "j2", "jobStatus": "esriJobSubmitted"},
                       mp + "/jobs/j2": {"jobId": "j2", "jobStatus": "esriJobSucceeded", "results": {"IdentifyRouteMPResults": {"paramUrl": "results/IdentifyRouteMPResults"}}},
                       mp + "/jobs/j2/results/IdentifyRouteMPResults": {"paramName": "IdentifyRouteMPResults", "value": {"features": [{"attributes": {
                           "RouteID": "10000040092", "Milepost": 6.292, "Distance": 12.4, "Direction": "EB", "Route2": None}}]}},
                       "/arcgis/rest/services/Utilities/Geometry/GeometryServer/project": {"geometries": [{"x": 2101234.5, "y": 742345.6}]}})
            rr = "/arcgis/rest/services/NCDOT_Tools/NCDOTReturnRouteTool/GPServer/NCDOT%20Return%20Route%20Tool"   # no such route in that county
            gp.update({rr + "/submitJob": {"jobId": "j3", "jobStatus": "esriJobSubmitted"},
                       rr + "/jobs/j3": {"jobId": "j3", "jobStatus": "esriJobSucceeded", "results": {"ReturnRouteResult": {"paramUrl": "results/ReturnRouteResult"}}},
                       rr + "/jobs/j3/results/ReturnRouteResult": {"paramName": "ReturnRouteResult", "value": {"features": []}}})
            if path in gp:
                if path.endswith("/j1"): state["polls"] += 1
                b = json.dumps(gp[path]).encode(); self.send_response(200); self.send_header("Content-Type", "application/json"); self.end_headers(); self.wfile.write(b); return
            if "StateMaintainedRoads" in path and "geometry" in q and state["fault"]:
                state["fault"] -= 1; body = {"error": {"code": 400, "message": RESEND, "details": []}}
            else:
                fs = pick(path, q); off, n = int(q.get("resultOffset", 0)), int(q.get("resultRecordCount", 10 ** 9))
                body = {"features": fs[off:off + n], "exceededTransferLimit": off + n < len(fs)}
            b = json.dumps(body).encode(); self.send_response(200); self.send_header("Content-Type", "application/json"); self.end_headers(); self.wfile.write(b)
        def do_GET(self): self.reply({k: v[0] for k, v in urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query).items()})
        def do_POST(self): n = int(self.headers.get("Content-Length", 0)); self.reply({k: v[0] for k, v in urllib.parse.parse_qs(self.rfile.read(n).decode()).items()})

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = "http://127.0.0.1:%d/arcgis/rest/services/" % srv.server_address[1]
    tmp = tempfile.mkdtemp(); env_ = dict(os.environ, NCDOT_HOST=base, NCDOT_AGOL=base + "agol/"); bad = 0
    def run(args):
        return subprocess.run([sys.executable, os.path.join(HERE, "fetch.py")] + args, capture_output=True, text=True, env=env_)
    def check(name, ok, why=""):
        nonlocal bad; bad += 0 if ok else 1; print(("ok   " if ok else "FAIL ") + name + ("" if ok else "  -> " + why))
    try:
        r = run(["network", "--rid", net["rid"], "--lrs", str(net["lrs"]), "--out", os.path.join(tmp, "net.json")])
        got = json.load(open(os.path.join(tmp, "net.json"))) if r.returncode == 0 else {}
        check("network: carriageway, roads (with secondary), devices and bridges fetched, paged", r.returncode == 0 and len(got.get("main", [])) == len(net["main"])
              and len(got.get("segs", [])) == len(net["segs"]) and len(got.get("devs", [])) == len(net["devs"]) and len(got.get("bridges") or []) == len(net["bridges"]), r.stderr[-400:])
        check("network: the passing fault was sent again", "resend 1/5" in r.stderr, r.stderr[-300:])
        check("network: every spatial request asks in and out in EPSG 2264, never 4326", all(q.get("inSR") == "2264" and q.get("outSR") == "2264" for p, q in asked if "geometry" in q)
              and not any("4326" in json.dumps(q) for p, q in asked), "")
        d = subprocess.run(["node", os.path.join(HERE, "detour.js"), os.path.join(tmp, "net.json"), "--digest"], capture_output=True, text=True)
        want = json.load(open(os.path.join(F, "network_2026-11-18", "expected.json")))["s01.json.gz"]["result"]
        check("detour.js on the fetched network gives the saved result for scenario 1", d.returncode == 0 and json.loads(d.stdout or "{}") == want, (d.stderr or d.stdout)[-300:])
        r = run(["place", "--lat", "35.78", "--lon", "-78.70", "--expect-route", "I-40", "--expect-dir", "EB", "--out", os.path.join(tmp, "p.json")])
        check("place: projected to 2264, one-point milepost job, answer on the named road and direction gives the network command",
              r.returncode == 0 and "--rid 10000040092 --lrs 6.292" in r.stdout and any(p.endswith("/project") and q.get("outSR") == "2264" for p, q in asked), (r.stderr + r.stdout)[-300:])
        r = run(["place", "--lat", "35.78", "--lon", "-78.70", "--expect-route", "I-85", "--out", os.path.join(tmp, "p2.json")])
        check("place: an answer on another road is refused, not used", r.returncode != 0 and "NOT PLACED" in (r.stderr + r.stdout), (r.stderr + r.stdout)[-300:])
        r = run(["place", "--lat", "35.78", "--lon", "-78.70", "--expect-route", "I 40", "--expect-dir", "WB", "--out", os.path.join(tmp, "p3.json")])
        check("place: the other carriageway is refused", r.returncode != 0 and "carriageway" in (r.stderr + r.stdout), (r.stderr + r.stdout)[-300:])
        r = run(["network", "--rid", net["rid"], "--lrs", str(net["lrs"]), "--out", os.path.join(tmp, "n2.json"), "--browser", os.path.join(tmp, "n2.js")])
        js = open(os.path.join(tmp, "n2.js")).read() if r.returncode == 0 else ""
        check("--browser writes a console script with the same requests and no data in it", r.returncode == 0 and "NCDOT_StateMaintainedRoadsQtr" in js and "outSR: 2264" in js and len(js) < 20000, r.stderr[-300:])
        r = run(["gpjob", "http://127.0.0.1:%d/gp/T/submitJob?PointLocations=x&f=json" % srv.server_address[1], "--out", os.path.join(tmp, "job.json")])
        jb = json.load(open(os.path.join(tmp, "job.json"))) if r.returncode == 0 else {}
        check("gpjob: submitted, polled until it ended, result read with outSR 2264 and returnM", jb.get("job", {}).get("jobStatus") == "esriJobSucceeded"
              and jb["results"]["Out"]["asked"].get("env:outSR") == "2264" and jb["results"]["Out"]["asked"].get("returnM") == "true", r.stderr[-300:])
        # live run 7 (19 Dec 2026): I-85 NB on I-40's pavement and I-74 EB coded NC-74 were refused
        sh = lambda inv: {"RouteID": "10000040068", "Direction": "EB", "Route2": "10000085068", "Route2Class": "1", "Route2Number": "85", "Route2Inventory": inv}
        check("on_named: I-85 NB on I-40 EB pavement is on I-85 when I-85's slot is its inventory side; the non-inventory slot is the other carriageway",
              on_named(sh("0"), "I-85", "NB")[0] is True and on_named(sh("6"), "I-85", "NB")[0] is False)
        check("on_named: I-74 EB on a piece coded NC-74 EB counts and says so; NC-74 WB does not; US-29 never for I-85",
              on_named({"RouteID": "30000074034", "Direction": "EB"}, "I-74", "EB") == (True, "coded NC-74 in the roads layer (the same number in another class): taken as I-74")
              and on_named({"RouteID": "30000074034", "Direction": "WB"}, "I-74", "EB")[0] is False and on_named({"RouteID": "20000029034", "Direction": "NB"}, "I-85", "NB")[0] is False)
    finally:
        srv.shutdown(); shutil.rmtree(tmp, ignore_errors=True)
    print(bad and "%d FAILED" % bad or "ALL PASS"); sys.exit(1 if bad else 0)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0]); sp = ap.add_subparsers(dest="cmd", required=True)
    s = sp.add_parser("gpjob"); s.add_argument("url"); s.add_argument("--out", required=True); s.add_argument("--result-params", default="env:outSR=2264&returnM=true"); s.set_defaults(f=cmd_gpjob)
    s = sp.add_parser("get"); s.add_argument("url"); s.add_argument("--out", required=True); s.set_defaults(f=cmd_get)
    s = sp.add_parser("place"); s.add_argument("--lat", type=float, required=True); s.add_argument("--lon", type=float, required=True)
    s.add_argument("--expect-route", required=True, help="the road the incident is on: I-40, US 64, NC 54, SR 1720"); s.add_argument("--expect-dir", help="NB, SB, EB, WB, Inner or Outer")
    s.add_argument("--county", help="for Return Route when the point matched another road; default: that road's county"); s.add_argument("--out", required=True); s.set_defaults(f=cmd_place)
    s = sp.add_parser("network"); s.add_argument("--rid", required=True); s.add_argument("--lrs", type=float, required=True); s.add_argument("--out", required=True)
    s.add_argument("--box-mi", type=float, default=3.0, help="half-width of the square area (3; the retry is 6 with --up 4 --down 5)")
    s.add_argument("--up", type=float, default=2.0); s.add_argument("--down", type=float, default=1.5)
    s.add_argument("--no-secondary", dest="secondary", action="store_false"); s.add_argument("--lrs-source", default="given on the command line")
    s.add_argument("--browser"); s.set_defaults(f=cmd_network)
    s = sp.add_parser("questions"); s.add_argument("--rids", required=True); s.add_argument("--out", required=True); s.add_argument("--browser"); s.set_defaults(f=cmd_questions)
    s = sp.add_parser("selftest"); s.set_defaults(f=cmd_selftest)
    a = ap.parse_args()
    try:
        a.f(a)
    except (urllib.error.URLError, OSError) as e:
        raise SystemExit("could not reach NCDOT (%s). If a proxy refuses the host, run the same command with --browser out.js "
                         "and paste out.js into a browser tab on gis11 (see the top of this file)." % e)


if __name__ == "__main__":
    main()
