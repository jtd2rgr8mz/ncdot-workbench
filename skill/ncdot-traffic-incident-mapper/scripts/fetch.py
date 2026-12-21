#!/usr/bin/env python3
"""fetch.py: the incident skill's own requests to NCDOT's public ArcGIS services. Standard library only (Python 3.8+).
Read-only: every request is a query (GET or POST of query parameters); nothing is edited, signed in to or submitted.

Each subcommand writes NCDOT's replies to a file the other scripts read:

  python3 scripts/fetch.py devices --route 40 --mm 289 --out its.json
        ITS devices named for that ten-mile block (and the next one near a block edge): input to locate.py anchors/locate
  python3 scripts/fetch.py chain --route 40 --out chain.json
        the last segment of the route in every county: input to locate.py chain and locate --chain
  python3 scripts/fetch.py roads --lat 35.8 --lon -78.7 --out roads.json [--half-ft 400]
        interstate segments in a box with M values (returnM=true): input to locate.py locate --roads
  python3 scripts/fetch.py locate --route 40 --mm 289 --dir EB --out-dir run1
        the three above in order (devices, chain, then the roads box at the anchor locate.py picks), then the
        locate.py report; run1/ keeps every reply
  python3 scripts/fetch.py gpjob "<submitJob URL>" --out job.json [--result-params "env:outSR=2264&returnM=true"]
        a geoprocessing job (Identify Route Milepost, Return Route): submit, poll every 2 s up to 3 min, read every result;
        the submitJob URL is what ncdot_tim.py testplan or snap prints. Grade the saved file with ncdot_tim.py check gpjob
  python3 scripts/fetch.py get "<query URL>" --out reply.json
        any one query, with the resend rule below
  python3 scripts/fetch.py selftest
        the subcommands against a local server that answers with the saved fixtures (no network)

Where NCDOT cannot be reached from where this runs (a sandbox whose proxy refuses gis11.services.ncdot.gov),
add --browser FILE.js to devices, chain or roads: the same requests are written
as a script for the console of a browser tab open on https://gis11.services.ncdot.gov/arcgis/rest/services. It saves the
same file (a download named as --out). Never copy the data by hand (the Project's browser-and-routines.md).

The rules every request follows (measured on these services, the Project's locating.md section 8, ncdot-services.md):
- "Failed to execute query." with HTTP 200 is a passing fault on the roads layer's spatial queries (about one in three on
  2026-11-06): the same request is sent again, up to 5 times. Five failures mean the request itself is wrong.
- Results are paged (resultOffset, 1,000 at a time) until exceededTransferLimit is false.
- Comparisons and measures ask for outSR 2264 (NC State Plane, feet), never 4326 (ways-of-working rules 1 and 2).
"""
import argparse, json, os, sys, time, urllib.parse, urllib.request, urllib.error, math, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
HOST = os.environ.get("NCDOT_HOST", "https://gis11.services.ncdot.gov/arcgis/rest/services/")
ROADS = HOST + "NCDOT_StateMaintainedRoadsQtr/MapServer/0/query"
RESEND, RESEND_LIMIT = "Failed to execute query.", 5
LOG = []


def note(s):
    LOG.append(s); print(s, file=sys.stderr)


# ------------------------------------------------------------------ one request, then all pages
def ask(url, params=None, timeout=60):
    """POST the query parameters (GET when params is None: the URL carries them). Resend on the passing fault."""
    data = urllib.parse.urlencode(dict({"f": "json"}, **params)).encode() if params is not None else None
    for tr in range(1, RESEND_LIMIT + 1):
        req = urllib.request.Request(url, data=data, headers={"User-Agent": "ncdot-traffic-incident-mapper"})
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
        out += fs; note("POST %s  -> %d features" % (url.replace(HOST, ".../")[:110], len(fs)))
        if not j.get("exceededTransferLimit") or not fs:
            return out
        off += len(fs)


# ------------------------------------------------------------------ stage L requests (the URLs locate.py builds)
def url_set(route, mm=None, lat=None, lon=None, half_ft=400):
    out = subprocess.run([sys.executable, os.path.join(HERE, "locate.py"), "urls", "--route", str(route)] + (["--mm", str(mm)] if mm is not None else [])
                         + (["--lat", str(lat), "--lon", str(lon), "--half-ft", str(half_ft)] if lat is not None else []), capture_output=True, text=True, check=True).stdout
    urls, key = {}, None
    for line in out.splitlines():
        if line and not line.startswith(" ") and " chars " in line: key = line.split()[0]
        elif key and line.strip().startswith("http"): urls[key] = line.strip(); key = None
    return {k: u.replace("https://gis11.services.ncdot.gov/arcgis/rest/services/", HOST) for k, u in urls.items()}


def merge(replies):
    seen, fs = set(), []
    for j in replies:
        for f in j.get("features") or []:
            k = json.dumps(f["attributes"], sort_keys=True)
            if k not in seen: seen.add(k); fs.append(f)
    return {"features": fs}


def devices(route, mm):
    U = url_set(route, mm)
    return merge([ask(u) for k, u in U.items() if k.startswith("devices")])


def save(obj, path):
    d = os.path.dirname(os.path.abspath(path)); os.makedirs(d, exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh: json.dump(obj, fh)
    note("wrote %s (%d bytes)" % (path, os.path.getsize(path)))


# ------------------------------------------------------------------ the browser route
BROWSER_JS = r"""// Paste into the console of a tab open on https://gis11.services.ncdot.gov/arcgis/rest/services (read-only queries).
// Written by scripts/fetch.py %(cmd)s; it saves %(out)s as a download, the same file fetch.py would write.
(async () => {
const A = %(args)s, HOST = "https://gis11.services.ncdot.gov/arcgis/rest/services/";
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
BODY_URLS = r"""const OUT = {features: []}, seen = new Set();
for (const u of A.urls) { for (let tr = 1; tr <= 5; tr++) { const j = await (await fetch(u)).json();
  if (j.error) { if (String(j.error.message || "").trim() === "Failed to execute query." && tr < 5) continue; throw new Error(JSON.stringify(j.error)); }
  (j.features || []).forEach(f => { const k = JSON.stringify(f.attributes); if (!seen.has(k)) { seen.add(k); OUT.features.push(f); } }); note(u.slice(-70) + " -> " + (j.features || []).length); break; } }"""


def browser(path, cmd, out, args, body):
    js = BROWSER_JS % {"cmd": cmd, "out": out, "args": json.dumps(args), "body": body, "name": json.dumps(os.path.basename(out))}
    with open(path, "w", encoding="utf-8") as fh: fh.write(js)
    print("wrote %s: paste it into the console of a tab on https://gis11.services.ncdot.gov/arcgis/rest/services; it saves %s" % (path, os.path.basename(out)))


# ------------------------------------------------------------------ commands
def cmd_get(a): save(ask(a.url), a.out)


def gpjob(url, result_params="", wait=180):
    """submitJob, then poll jobs/<id> until it ends, then each result. The polling is what the forms do; a job that
    fails says so in its messages (ncdot_tim.py check gpjob reads them)."""
    sub = json.loads(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "ncdot-traffic-incident-mapper"}), timeout=60).read().decode())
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


def cmd_devices(a):
    if a.browser: return browser(a.browser, "devices", a.out, {"urls": [u for k, u in url_set(a.route, a.mm).items() if k.startswith("devices")]}, BODY_URLS)
    save(devices(a.route, a.mm), a.out)


def cmd_chain(a):
    u = url_set(a.route)["chain_last_segments"]
    if a.browser: return browser(a.browser, "chain", a.out, {"urls": [u]}, BODY_URLS)
    save(ask(u), a.out)


def cmd_roads(a):
    u = url_set(40, None, a.lat, a.lon, a.half_ft)["roads_envelope"]
    if a.browser: return browser(a.browser, "roads", a.out, {"urls": [u]}, BODY_URLS)
    save(ask(u), a.out)


def point_at_m(paths, m):
    """(x, y) where the measure along [x, y, m] paths equals m; None if no vertex pair spans it."""
    for pth in paths:
        for i in range(1, len(pth)):
            (x1, y1, m1), (x2, y2, m2) = pth[i - 1][:3], pth[i][:3]
            if m1 is None or m2 is None: continue
            if min(m1, m2) - 1e-6 <= m <= max(m1, m2) + 1e-6:
                t = 0 if m2 == m1 else (m - m1) / (m2 - m1); return x1 + t * (x2 - x1), y1 + t * (y2 - y1)
    return None


def on_road_point(rid, lrs):
    """[lat, lon] on RouteID rid at measure lrs, from the roads layer (EPSG 2264, returnM), or None."""
    import ncdot_tim as T
    fs = ask(ROADS, {"where": "RouteID='%s' AND BeginMp1<=%.4f AND EndMp1>=%.4f" % (rid, lrs, lrs), "outFields": "RouteID,BeginMp1,EndMp1",
                     "returnGeometry": "true", "returnM": "true", "outSR": 2264}).get("features") or []
    for f in fs:
        q = point_at_m((f.get("geometry") or {}).get("paths") or [], lrs)
        if q: lat, lon = T.to_ll(*q); return [round(lat, 6), round(lon, 6)]
    return None


def continue_on(route, rid, est, want_inv, hops=3):
    """Follow the carriageway past the end of RouteID rid when the walked measure est falls outside it: the route goes on
    under another RouteID that meets rid's end (live run 7, 19 Dec 2026: I-440 WB MM 15 lies on I-87's RouteID
    10000087092, which ends at 2.7047 where I-440's own 10600440092 begins at 2.705). Returns (rid, est, notes) or None."""
    import locate as L
    notes = []
    for _ in range(hops):
        segs = ask_all(ROADS, {"where": "RouteID='%s'" % rid, "outFields": "RouteID,BeginMp1,EndMp1", "returnGeometry": "true", "returnM": "true", "outSR": 2264})
        if not segs: return None
        lo, hi = min(f["attributes"]["BeginMp1"] for f in segs), max(f["attributes"]["EndMp1"] for f in segs)
        if lo - 1e-4 <= est <= hi + 1e-4: return rid, est, notes
        end_m, over = (lo, lo - est) if est < lo else (hi, est - hi)
        q = point_at_m([p for f in segs for p in (f.get("geometry") or {}).get("paths", [])], end_m)
        if not q: return None
        ex, ey = q; b = 300
        near = ask_all(ROADS, {"where": "RouteClass='1' OR RouteID LIKE '___%05d___'" % route, "geometry": "%d,%d,%d,%d" % (ex - b, ey - b, ex + b, ey + b),
                               "geometryType": "esriGeometryEnvelope", "inSR": 2264, "outSR": 2264, "outFields": "*", "returnGeometry": "true", "returnM": "true"})
        best = None
        for f in near:
            at = dict(f["attributes"]); at["_mpaths"] = (f.get("geometry") or {}).get("paths") or []
            if str(at.get("RouteID")) == rid or not at["_mpaths"]: continue
            how = L.on_route(at, route)
            if not how or how[0] != want_inv: continue
            dft, m = L.project_m(ex, ey, at["_mpaths"])
            if dft <= 100 and (best is None or dft < best[1]): best = (at, dft, m, how[1])
        if not best: return None
        at, dft, m, how = best
        up = abs(m - at["BeginMp1"]) <= abs(m - at["EndMp1"])      # the measure runs away from the meeting point upward
        notes.append("the carriageway goes on past the end of %s (LRS %.4f) as %s (%s, meets it %.0f ft away at LRS %.4f): %.3f mi further"
                     % (rid, end_m, at["RouteID"], "I-%d's own" % route if how == "own" else "I-%d shared" % route if how == "shared" else "numbered %d" % route, dft, m, over))
        rid, est = str(at["RouteID"]), m + over if up else m - over
    return None


def cmd_locate(a):
    import locate as L
    a.route = L.route_arg(a.route)  # 40, I-40, I40: locate.py takes the number (18c and 18d passed the text: fixed 2026-12-19)
    os.makedirs(a.out_dir, exist_ok=True); p = lambda n: os.path.join(a.out_dir, n)
    save(devices(a.route, a.mm), p("its.json"))
    save(ask(url_set(a.route)["chain_last_segments"]), p("chain.json"))
    first = L.locate(L.feats(p("its.json")), a.route, a.mm, a.dir, None, L.feats(p("chain.json")))
    if "error" in first: raise SystemExit("locate: " + first["error"])
    res = None
    for box in (400, 1000, 1600):
        # The anchor's own box, 400 ft each way, then wider: a camera can sit more than 400 ft from the interstate's line
        # (live run 19 Dec 2026: CCTV05-I440-4E_WADE gave no I-440 segment at 400 ft; both carriageways at 1,500 ft).
        first = L.locate(L.feats(p("its.json")), a.route, a.mm, a.dir, None, L.feats(p("chain.json")), box_ft=box)
        u = first["roads_url"].replace("https://gis11.services.ncdot.gov/arcgis/rest/services/", HOST)
        save(ask(u), p("roads.json"))
        res = L.locate(L.feats(p("its.json")), a.route, a.mm, a.dir, L.feats(p("roads.json")), L.feats(p("chain.json")), box_ft=box)
        if res.get("lrs"): break
        note("no I-%d segment within %d ft of the anchor: asking again with a wider box" % (a.route, box))
    if box != 400: res.setdefault("warnings", []).append("roads box widened to %d ft each way around the anchor (the 400 ft box held no I-%d segment)" % (box, a.route))
    inv = (res.get("lrs") or {}).get("inventory" if L.norm_dir(a.dir) in L.INCREASING else "opposite") or {}
    if inv.get("RouteID"):
        # put the point on the road at that measure: the straight line between two anchors cuts every curve (live run
        # 19 Dec 2026: the I-440 WB MM 15 point was 1,155 ft off the road)
        on = on_road_point(inv["RouteID"], inv["target_lrs_est"])
        if not on:
            c = continue_on(a.route, inv["RouteID"], inv["target_lrs_est"], L.norm_dir(a.dir) in L.INCREASING)
            if c:
                inv["walked_from"] = {"RouteID": inv["RouteID"], "target_lrs_est": inv["target_lrs_est"]}
                inv["RouteID"], inv["target_lrs_est"] = c[0], round(c[1], 3); inv["county"] = c[0][8:]; inv["county_name"] = L.COUNTIES.get(c[0][8:])
                res.setdefault("warnings", []).extend(c[2]); on = on_road_point(inv["RouteID"], inv["target_lrs_est"])
        if on:
            res["point_interpolated"] = res["point"]; res["point_interpolated_method"] = res["point_method"]
            res["point"] = on; res["point_method"] = "on the road: RouteID %s at LRS %s, read live (was: %s)" % (inv["RouteID"], inv["target_lrs_est"], res["point_interpolated_method"])
        else:
            raise_after = "NOT LOCATED: no segment of %s holds LRS %s, and no RouteID carrying I-%d on that carriageway meets its end: the measure walk left the road. Report it; do not estimate one." % (inv["RouteID"], inv["target_lrs_est"], a.route)
            save(res, p("locate.json")); L.report(res); raise SystemExit(raise_after)
    save(res, p("locate.json")); L.report(res)
    if inv.get("RouteID"):
        print("\nAffected carriageway (for the log row, or a detour search): RouteID %s at LRS %s" % (inv["RouteID"], inv["target_lrs_est"]))
    else:
        raise SystemExit("NOT LOCATED: no I-%d segment came back within 1,600 ft of the anchor %s, so there is no RouteID or LRS. "
                         "Report it; do not estimate one." % (a.route, (res.get("anchor") or {}).get("name")))


def cmd_selftest(_):
    """A local server stands in for NCDOT: it answers each request from the saved fixtures (the same replies NCDOT gave),
    including one "Failed to execute query." first on the roads box, so the resend is tested too."""
    import threading, http.server, tempfile, shutil
    F = os.path.join(HERE, "fixtures", "scenarios_2026-11-02")
    its = json.load(open(os.path.join(F, "its_I40.json")))
    roadsM = json.load(open(os.path.join(F, "measured_2026-11-05", "roadsM_S1_I40_289M_WADE.json")))
    asked, state = [], {"fault": 1}

    def pick(path, q):
        w = q.get("where", "")
        if "ITSDevices" in path: return its.get("features", its)
        if "StateMaintainedRoads" in path:
            if "MaxMp1" in w: return []
            return roadsM.get("features", [])
        return []

    class H(http.server.BaseHTTPRequestHandler):
        def log_message(self, *a): pass
        def reply(self, q):
            path = urllib.parse.urlparse(self.path).path; asked.append((path, q))
            gp = {"/gp/T/submitJob": {"jobId": "j1", "jobStatus": "esriJobSubmitted"},
                  "/gp/T/jobs/j1": {"jobId": "j1", "jobStatus": "esriJobSucceeded" if state.setdefault("polls", 0) >= 1 else "esriJobExecuting", "results": {"Out": {"paramUrl": "results/Out"}}},
                  "/gp/T/jobs/j1/results/Out": {"paramName": "Out", "value": {"features": [{"attributes": {"RouteID": "10000040092", "Milepost": 6.29}}]}, "asked": q}}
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
    tmp = tempfile.mkdtemp(); env_ = dict(os.environ, NCDOT_HOST=base); bad = 0
    def run(args):
        return subprocess.run([sys.executable, os.path.join(HERE, "fetch.py")] + args, capture_output=True, text=True, env=env_)
    def check(name, ok, why=""):
        nonlocal bad; bad += 0 if ok else 1; print(("ok   " if ok else "FAIL ") + name + ("" if ok else "  -> " + why))
    try:
        r = run(["locate", "--route", "40", "--mm", "289", "--dir", "EB", "--out-dir", os.path.join(tmp, "run1")])
        check("locate: devices, chain and the measured roads box fetched and kept, then the report", r.returncode == 0
              and all(os.path.exists(os.path.join(tmp, "run1", n)) for n in ("its.json", "chain.json", "roads.json", "locate.json")), (r.stderr + r.stdout)[-400:])
        check("locate: ends with the affected carriageway's RouteID and LRS", "Affected carriageway" in r.stdout and "RouteID 1" in r.stdout, r.stdout[-300:])
        check("locate: the roads box's passing fault was sent again", "resend 1/5" in r.stderr, r.stderr[-300:])
        lj = json.load(open(os.path.join(tmp, "run1", "locate.json"))) if os.path.exists(os.path.join(tmp, "run1", "locate.json")) else {}
        check("locate: the point is put on the road at the found LRS (read from the road's measures), the straight-line point kept beside it",
              str(lj.get("point_method", "")).startswith("on the road: RouteID 10000040092") and lj.get("point_interpolated"), json.dumps({k: lj.get(k) for k in ("point", "point_method", "point_interpolated", "warnings")}))
        rq = [q for p, q in asked if "StateMaintainedRoads" in p and "geometry" in q]
        check("roads: the box asks for measures (returnM=true) and never 4326", bool(rq) and all(q.get("returnM") == "true" for q in rq)
              and not any("4326" in json.dumps(q) for p, q in asked), json.dumps(rq)[:300])
        r = run(["devices", "--route", "40", "--mm", "289", "--out", os.path.join(tmp, "its.json")])
        check("devices: the ten-mile block query is answered and saved", r.returncode == 0 and len(json.load(open(os.path.join(tmp, "its.json")))["features"]) == len(its.get("features", its)), r.stderr[-300:])
        r = run(["roads", "--lat", "35.8", "--lon", "-78.7", "--out", os.path.join(tmp, "r.json"), "--browser", os.path.join(tmp, "r.js")])
        js = open(os.path.join(tmp, "r.js")).read() if r.returncode == 0 else ""
        check("--browser writes a console script with the same request and no data in it", r.returncode == 0 and "NCDOT_StateMaintainedRoadsQtr" in js and "returnM=true" in js and len(js) < 20000, r.stderr[-300:])
        r = run(["gpjob", "http://127.0.0.1:%d/gp/T/submitJob?PointLocations=x&f=json" % srv.server_address[1], "--out", os.path.join(tmp, "job.json")])
        jb = json.load(open(os.path.join(tmp, "job.json"))) if r.returncode == 0 else {}
        check("gpjob: submitted, polled until it ended, result read with outSR 2264 and returnM", jb.get("job", {}).get("jobStatus") == "esriJobSucceeded"
              and jb["results"]["Out"]["asked"].get("env:outSR") == "2264" and jb["results"]["Out"]["asked"].get("returnM") == "true", r.stderr[-300:])
    finally:
        srv.shutdown(); shutil.rmtree(tmp, ignore_errors=True)
    print("-- the jobs (place, devices-at, test, map, connect, county-chain, logrow): scripts/test_jobs.py")
    r = subprocess.run([sys.executable, os.path.join(HERE, "test_jobs.py")], capture_output=True, text=True)
    print("\n".join(l for l in r.stdout.splitlines() if l.startswith(("ok", "FAIL"))) or (r.stdout + r.stderr)[-800:]); bad += r.returncode != 0
    print(bad and "%d FAILED" % bad or "ALL PASS"); sys.exit(1 if bad else 0)


# ================================================================== jobs that run end to end (added 2026-12-19, L111)
# Each job below is one command that asks NCDOT, grades what comes back with the offline checks in ncdot_tim.py and
# locate.py, keeps every reply in --out-dir and prints the answer. They replace the hand steps the earlier builds
# described in prose (place a point, devices at a point, tool tests, map export, road connections, log rows).
GIS11 = "https://gis11.services.ncdot.gov/arcgis/rest/services/"


def H(u):
    """The same URL on NCDOT_HOST (the self-tests point it at a local server)."""
    return u.replace(GIS11, HOST)


def outdir(d):
    os.makedirs(d, exist_ok=True)
    return lambda n: os.path.join(d, n)


def project_point(lat, lon):
    """GeometryServer project, WGS84 lat/lon -> EPSG 2264 (the server's datum handling, not a local formula)."""
    import ncdot_tim as T
    r = ask(H(T.GEOM + "project"), {"geometries": json.dumps({"geometryType": "esriGeometryPoint", "geometries": [{"x": lon, "y": lat}]}, separators=(",", ":")),
                                    "inSR": 4326, "outSR": 2264})
    g = (r.get("geometries") or [{}])[0]
    if "x" not in g: raise SystemExit("GeometryServer project gave no point: %s" % json.dumps(r)[:300])
    return r, (g["x"], g["y"])


def milepost_job(x, y):
    """Identify Route Milepost on one point (one point per job: a multi-point job fills the segment fields for one only)."""
    import ncdot_tim as T
    fs = json.dumps({"geometryType": "esriGeometryPoint", "spatialReference": {"wkid": 2264},
                     "features": [{"geometry": {"x": round(x, 2), "y": round(y, 2)}, "attributes": {"OBJECTID": 1}}]}, separators=(",", ":"))
    job = gpjob(H(T.MILEPOST_TASK) + "/submitJob?" + urllib.parse.urlencode({"PointLocations": fs, "env:outSR": 2264, "f": "json"}), "env:outSR=2264")
    res = next(iter(job["results"].values()), {})
    return job, res


def first_feature(res):
    fs = (res.get("value") or res).get("features") or [] if isinstance(res, dict) else []
    return fs[0]["attributes"] if fs else {}


_RTE = __import__("re").compile(r"^\s*(I|US|NC|SR)[\s-]*(\d+)\s*([A-Z]*)\s*$", __import__("re").I)
CLASS_NAME = {"I": "Interstate", "US": "US Route", "NC": "NC Route", "SR": "Secondary Route"}


def parse_route(t):
    """'I-77', 'US 1', 'NC-540', 'SR 1720' -> (prefix, number). Anything else is refused."""
    m = _RTE.match(str(t or ""))
    if not m: raise SystemExit("route %r: give it as I-40, US 1, NC 540 or SR 1720" % t)
    return m.group(1).upper(), int(m.group(2))


def cmd_place(a):
    """Job P: a lat/lon on the road the incident names. Project, ask Identify Route Milepost at the point, and if it answered
    another road, ask Return Route for the named road in that county, project the point onto it and ask the milepost tool at
    each projected spot. A point over about 100 ft from the named road is reported, never moved."""
    import ncdot_tim as T, locate as L
    p = outdir(a.out_dir); pre, num = parse_route(a.route)
    pr, (x, y) = project_point(a.lat, a.lon); save(pr, p("project.json"))
    print("point %.6f, %.6f -> EPSG 2264 x %.2f y %.2f (GeometryServer project)" % (a.lat, a.lon, x, y))
    job, res = milepost_job(x, y); save(job, p("milepost_at_point.json"))
    ok, lines = T.milepost_against(res, a.route, a.dir)
    print("Identify Route Milepost at the point:"); [print(l) for l in lines]
    at = first_feature(res); answer = None
    if ok and at:
        answer = dict(at, how="Identify Route Milepost at the point")
    else:
        county = a.county
        if not county and at.get("RouteID") and len(str(at["RouteID"])) == 11:
            county = L.COUNTIES.get(str(at["RouteID"])[-3:]); print("county for Return Route: %s (from the RouteID the tool answered)" % county)
        if not county:
            raise SystemExit("NOT PLACED: the milepost tool answered no road near the point and no --county was given for Return Route.")
        qual = a.qualifier
        # an interstate can be coded under its number in another class (live run 9, 19 Dec 2026: I-74 in Forsyth is coded
        # NC-74, so Return Route for Interstate 74 gave pieces 31,821 ft away from a point 50 ft off the road)
        for k, cls in enumerate([pre] + (["NC", "US"] if pre == "I" else [])):
            rj = gpjob(H(T.ROUTE_TASK) + "/submitJob?" + urllib.parse.urlencode({"CountyName": county, "RouteClass": CLASS_NAME[cls], "RouteNumber": num,
                                                                                   "RouteQualifier": qual, "env:outSR": 2264, "f": "json"}), "env:outSR=2264&returnM=true")
            save(rj, p("return_route.json" if k == 0 else "return_route_%s.json" % cls))
            okq, lq = T.sql_against(T.route_sql(rj["job"]), "%s|%s|%d|%s" % (county, CLASS_NAME[cls], num, qual))
            print("Return Route %s %s %d %s:" % (county, CLASS_NAME[cls], num, qual)); [print("  " + l) for l in lq]
            if okq is False: raise SystemExit("NOT PLACED: Return Route searched something other than what was asked (above).")
            rr = next(iter(rj["results"].values()), {})
            placed, ls, spots = T.snap_report(rr, x, y); [print("  " + l) for l in ls]
            if placed:
                if cls != pre: print("  %s %d is coded %s %d here in the roads layer: placed on that coding" % (pre, num, cls, num))
                break
        if not placed: raise SystemExit("NOT PLACED.")
        for i, s in enumerate(spots):
            jb, rs = milepost_job(s["x"], s["y"]); save(jb, p("milepost_at_spot%d.json" % i))
            ok2, l2 = T.milepost_against(rs, a.route, a.dir)
            print("  milepost tool at part %d spot (%.2f, %.2f):" % (s["part"], s["x"], s["y"])); [print("  " + l) for l in l2]
            if ok2 and first_feature(rs):
                answer = dict(first_feature(rs), how="Return Route + projection (%.1f ft from the point), then Identify Route Milepost" % s["ft"], from_point_ft=s["ft"]); break
    if not answer:
        raise SystemExit("NOT PLACED: no answer on %s%s near the point." % (a.route, " " + a.dir if a.dir else ""))
    d = L.decode(str(answer.get("RouteID")))
    out = {"lat": a.lat, "lon": a.lon, "x_2264": round(x, 2), "y_2264": round(y, 2), "RouteID": answer.get("RouteID"), "LRS": answer.get("Milepost"),
           "direction": answer.get("Direction"), "distance_ft": round(abs(float(answer.get("from_point_ft", answer.get("Distance") or 0))), 1),
           "tool_distance_ft": answer.get("Distance"), "county": d.get("county_name"), "county_code": d.get("county"),
           "routes_on_piece": [answer.get("Route%d" % k) for k in range(2, 7) if answer.get("Route%d" % k)], "how": answer["how"]}
    import ncdot_tim as T
    own, want = T.route_label(answer.get("RouteID")), T._norm_route(a.route)
    dw = str(a.dir or "").strip().upper(); wdir = T._DIR.get(dw) or (T._DIR.get(dw[:1]) if dw[:1] in "NSEW" and dw else None)
    if own != want and wdir:
        # live run 8 (19 Dec 2026): on shared pavement the line printed the recorded route's direction (I-440 WB as NB)
        out["piece_direction"] = out["direction"]; out["direction"] = wdir
        dtxt = "%s on %s (the piece's own Direction %s is %s's)" % (wdir, want, out["piece_direction"], own)
    else: dtxt = str(out["direction"])
    save(out, p("place.json"))
    print("\nPLACED: %s County, RouteID %s, LRS %.3f (not the signed milepost), direction %s, the point given is %s ft from the road.\nHow: %s"
          % (out["county"], out["RouteID"], float(out["LRS"]), dtxt, out["distance_ft"], out["how"]))
    if pre == "I":
        print("Signed mile marker: run devices --lat %s --lon %s --route %d; the nearest camera names carry it (locate.py anchors)." % (a.lat, a.lon, num))


def cmd_devices_at(a):
    """Job D: cameras and signs around a point, with the device read applied (references/devices.md)."""
    import ncdot_tim as T, locate as L
    p = outdir(a.out_dir); x, y = T.to_sp(a.lat, a.lon); r = a.radius_ft
    resp = {"features": ask_all(H(T.ITS) + "/query", {"geometry": "%d,%d,%d,%d" % (x - r, y - r, x + r, y + r), "geometryType": "esriGeometryEnvelope",
                                                      "inSR": 2264, "outFields": "*", "returnGeometry": "false"})}
    save(resp, p("its.json"))
    sites, flags, n = T.parse_devices(resp, (x, y), 50.0, a.route)
    print("%d records within %s ft; %d sites" % (n, format(r, ","), len(sites)))
    for s in sites:
        if s["cls"] not in ("CCTV", "DMS"): continue
        r0 = s["records"][0]
        print("%-4s %-4s %-3s %7.0f ft %-3s %s%s" % (s["id"], s["cls"], "yes" if s["counts"] else "NO", s["dist_ft"],
              T.bearing_word(s["x"] - x, s["y"] - y), r0["name"], ("  (" + r0["why"] + ")") if not s["counts"] else ""))
    for f in flags: print("flag: " + f)
    em = [{"id": s["id"], "cls": s["cls"], "counts": s["counts"], "x": round(s["x"], 2), "y": round(s["y"], 2),
           "records": [{k: q[k] for k in ("objectid", "name", "desc", "type", "lat", "lon", "counts", "why")} for q in s["records"]]}
          for s in sites if s["cls"] in ("CCTV", "DMS") and s["counts"]]
    save(em, p("devices.json"))
    print("devices.json: the %d cameras and signs that count, ready for the map config's 'devices' key." % len(em))
    if a.route is None: print("(no --route: signs naming another interstate were not checked)")


def _magic(b):
    return "png" if b[:8] == b"\x89PNG\r\n\x1a\n" else "pdf" if b[:4] == b"%PDF" else "jpg" if b[:3] == b"\xff\xd8\xff" else "unknown"


def export_map(wm, fmt, layout, path):
    """Export Web Map Task (execute, POST): returns (response, downloaded path, file kind, bytes)."""
    import ncdot_tim as T
    resp = ask(H(T.EXPORT), {"Web_Map_as_JSON": json.dumps(wm, separators=(",", ":")), "Format": fmt, "Layout_Template": layout})
    url = ((resp.get("results") or [{}])[0].get("value") or {}).get("url", "")
    if not url: raise SystemExit("Export Web Map gave no file: %s" % json.dumps(resp)[:400])
    url = url.replace("https://gis11.services.ncdot.gov/", HOST.split("/arcgis/")[0] + "/")
    b = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "ncdot-traffic-incident-mapper"}), timeout=120).read()
    with open(path, "wb") as fh: fh.write(b)
    return resp, url, _magic(b), len(b)


def png_size(path):
    b = open(path, "rb").read(24)
    return (int.from_bytes(b[16:20], "big"), int.from_bytes(b[20:24], "big")) if b[:8] == b"\x89PNG\r\n\x1a\n" else None


def cmd_map(a):
    """Job M: build the web map (config file, or a point), check it, export it and download the image."""
    import ncdot_tim as T
    p = outdir(a.out_dir)
    if a.config:
        cfg = json.load(open(a.config))
        if isinstance(cfg.get("devices"), str): cfg["devices"] = json.load(open(os.path.join(os.path.dirname(os.path.abspath(a.config)), cfg["devices"])))
    else:
        if a.lat is None: raise SystemExit("give --config or --lat/--lon")
        cfg = {"center": {"lat": a.lat, "lon": a.lon}, "width_ft": a.width_ft, "layers": {"roads": True, "shields": True, "mileposts": True},
               "points": [{"lat": a.lat, "lon": a.lon, "label": a.label or "incident", "style": "crash"}]}
        if a.devices:
            cfg["devices"] = json.load(open(a.devices))
            # widen to show every device given (live run 19 Dec 2026: a camera 5,126 ft away fell outside the 6,000 ft map)
            cx, cy = T.to_sp(a.lat, a.lon); half = max([0.0] + [max(abs(d["x"] - cx), abs(d["y"] - cy) * 1200 / 900) for d in cfg["devices"]])
            for d in cfg["devices"]:   # a device at the incident: its label below, so the incident's label doesn't cover it
                if math.hypot(d["x"] - cx, d["y"] - cy) < 300: d.setdefault("dy", -16)
            if 2 * half + 1000 > cfg["width_ft"]:
                cfg["width_ft"] = round(2 * half + 1000); print("map widened to %s ft so every device in %s is inside it" % (format(cfg["width_ft"], ","), a.devices))
    wm = T.build_webmap(cfg); save(wm, p("webmap.json"))
    errs, warns, info = T.validate(wm)
    for m in info: print("info: " + m)
    for m in warns: print("WARN: " + m)
    for m in errs: print("ERROR: " + m)
    if errs: raise SystemExit("not exported: fix the errors above")
    ext = {"PNG32": "png", "PNG8": "png", "PDF": "pdf", "JPG": "jpg"}[a.format]
    resp, url, kind, n = export_map(wm, a.format, a.layout, p("map." + ext)); save(resp, p("export_response.json"))
    print("Export Web Map: %s -> %s (%s bytes, file is %s)" % (url.rsplit("/", 1)[-1], p("map." + ext), format(n, ","), kind))
    if kind != ext: raise SystemExit("FAIL: asked for %s, got %s (Format left at its default gives PDF)" % (ext, kind))
    if kind == "png": print("image %d x %d px" % png_size(p("map." + ext)))
    print("Now open %s and look at it before saying what it shows." % p("map." + ext))


def cmd_test(a):
    """Job T: run NCDOT's tools on one point and grade every reply (the test plan ncdot_tim.py testplan prints, run)."""
    import ncdot_tim as T
    p = outdir(a.out_dir); rows = []
    def grade(tid, name, kind, resp, **kw):
        ns = argparse.Namespace(expect=kw.get("expect"), tol=kw.get("tol", 5.0), radius=kw.get("radius", a.buffer_ft), ext=kw.get("ext"),
                                expect_request=kw.get("expect_request"), expect_route=kw.get("expect_route"), expect_dir=kw.get("expect_dir"))
        ok, lines = T.check_response(kind, resp, ns)
        rows.append((tid, name, {True: "PASS", False: "FAIL", None: "PENDING"}[ok], lines[:3])); print("%s %s: %s" % (tid, name, rows[-1][2])); [print("   " + l) for l in lines[:6]]
    def safe(tid, name, f):
        try: return f()
        except (RuntimeError, SystemExit, ValueError) as e:
            rows.append((tid, name, "FAIL", [str(e)[:300]])); print("%s %s: FAIL %s" % (tid, name, str(e)[:300])); return None
    d = safe("T0", "service discovery", lambda: ask(H(GIS11) + "?f=json"))
    if d is not None:
        save(d, p("T0_discovery.json")); fold = d.get("folders") or []
        ok = "NCDOT_Tools" in fold and "Utilities" in fold
        rows.append(("T0", "service discovery", "PASS" if ok else "FAIL", ["folders: " + ", ".join(fold)[:200]])); print("T0 service discovery: %s" % rows[-1][2])
    loc = T.to_sp(a.lat, a.lon)
    r = safe("T1", "GeometryServer project", lambda: project_point(a.lat, a.lon))
    if r: save(r[0], p("T1_project.json")); grade("T1", "GeometryServer project", "project", r[0], expect=list(loc), tol=5.0); x, y = r[1]
    else: x, y = loc
    b = safe("T2", "GeometryServer buffer", lambda: ask(H(T.GEOM + "buffer"), {"geometries": json.dumps({"geometryType": "esriGeometryPoint", "geometries": [{"x": round(x, 2), "y": round(y, 2)}]}),
                                                                                "inSR": 2264, "outSR": 2264, "bufferSR": 2264, "distances": a.buffer_ft, "unit": 9003, "unionResults": "false", "geodesic": "false"}))
    if b: save(b, p("T2_buffer.json")); grade("T2", "GeometryServer buffer %g ft" % a.buffer_ft, "buffer", b, radius=a.buffer_ft)
    m = safe("T3", "Identify Route Milepost", lambda: milepost_job(x, y))
    snapped = None
    if m:
        save(m[0], p("T3_milepost.json")); grade("T3", "Identify Route Milepost (job)", "gpjob", m[0]["job"])
        grade("T3", "Identify Route Milepost (answer)", "milepost", m[1], expect_route=a.route, expect_dir=a.dir)
        fs = (m[1].get("value") or m[1]).get("features") or []
        g = fs[0].get("geometry") if fs else None
        if g and "x" in g: snapped = (g["x"], g["y"]); dist_tool = first_feature(m[1]).get("Distance")
    if a.county and a.route:
        pre, num = parse_route(a.route)
        req = "%s|%s|%d|%s" % (a.county, CLASS_NAME[pre], num, a.qualifier)
        rr = safe("T4", "Return Route", lambda: gpjob(H(T.ROUTE_TASK) + "/submitJob?" + urllib.parse.urlencode({"CountyName": a.county, "RouteClass": CLASS_NAME[pre], "RouteNumber": num,
                                                                                                          "RouteQualifier": a.qualifier, "env:outSR": 2264, "f": "json"}), "env:outSR=2264&returnM=true"))
        if rr:
            save(rr, p("T4_return_route.json")); grade("T4", "Return Route (job and its SQL)", "gpjob", rr["job"], expect_request=req)
            res = next(iter(rr["results"].values()), {}); grade("T4", "Return Route (result)", "route", res)
            placed, ls, spots = T.snap_report(res, x, y)
            rows.append(("T4", "point projected onto the named route", "PASS" if placed else "FAIL", ls[:3])); print("T4 point on the named route: %s" % rows[-1][2]); [print("   " + l) for l in ls]
            if placed and m and first_feature(m[1]).get("Milepost") is not None and spots and spots[0]["m"] is not None:
                d_m = abs(float(first_feature(m[1])["Milepost"]) - spots[0]["m"])
                rows.append(("T4", "Return Route measure = milepost tool's LRS", "PASS" if d_m < 0.01 else "FAIL", ["difference %.4f mi" % d_m])); print("T4 measure cross-check: %s (%.4f mi)" % (rows[-1][2], d_m))
    else:
        rows.append(("T4", "Return Route", "NOT RUN", ["give --county and --route to run it"])); print("T4 Return Route: NOT RUN (give --county and --route)")
    lay = safe("T5", "layout templates", lambda: ask(H(T.LAYOUTS_TASK) + "/execute", {}))
    if lay: save(lay, p("T5_layouts.json")); grade("T5", "Get Layout Templates Info", "layouts", lay)
    if snapped:
        pt = lambda gx, gy: json.dumps({"geometryType": "esriGeometryPoint", "geometry": {"x": gx, "y": gy}}, separators=(",", ":"))
        dd = safe("T6", "GeometryServer distance", lambda: ask(H(T.GEOM + "distance"), {"sr": 2264, "geometry1": pt(round(x, 2), round(y, 2)), "geometry2": pt(snapped[0], snapped[1])}))
        if dd: save(dd, p("T6_distance.json")); grade("T6", "distance point -> snapped point = the tool's Distance", "distance", dd, expect=[abs(float(dist_tool)) if dist_tool is not None else math.hypot(x - snapped[0], y - snapped[1])], tol=0.5)
    else:
        rows.append(("T6", "GeometryServer distance", "NOT RUN", ["Identify Route Milepost gave no snapped point"]))
    h = a.extent_ft / 2; bare = {"mapOptions": {"extent": {"xmin": round(x - h), "ymin": round(y - h), "xmax": round(x + h), "ymax": round(y + h), "spatialReference": {"wkid": 2264}}},
                                 "operationalLayers": [{"url": T.ROADS}], "exportOptions": {"outputSize": [1200, 900], "dpi": 96}}
    for tid, fmt, layout, ext in (("T7", "PNG32", "MAP_ONLY", "png"), ("T8", "PDF", "Letter ANSI A Landscape", "pdf")):
        e = safe(tid, "Export Web Map " + fmt, lambda: export_map(bare, fmt, layout, p("%s_map.%s" % (tid, ext))))
        if e:
            save(e[0], p("%s_export.json" % tid)); grade(tid, "Export Web Map %s %s (response)" % (fmt, layout), "export", e[0], ext=ext)
            ok = e[2] == ext and e[3] > 1000
            rows.append((tid, "downloaded file is a real %s" % ext.upper(), "PASS" if ok else "FAIL", ["%s, %s bytes, %s" % (e[2], format(e[3], ","), p("%s_map.%s" % (tid, ext)))]))
            print("%s file: %s" % (tid, rows[-1][2]))
    with open(p("results.md"), "w") as fh:
        fh.write("# NCDOT tool tests at %.6f, %.6f (EPSG 2264 x %.2f y %.2f)\n\n| Test | What | Result | Detail |\n|---|---|---|---|\n" % (a.lat, a.lon, x, y))
        for tid, name, res, det in rows: fh.write("| %s | %s | %s | %s |\n" % (tid, name, res, "; ".join(det).replace("|", "/")[:300]))
        fh.write("\nA PASS on an export only proves a file was made: open T7_map.png and T8_map.pdf and look at them.\n")
    bad = [r for r in rows if r[2] == "FAIL"]
    print("\n%d checks: %d PASS, %d FAIL, %d not run. Table: %s" % (len(rows), sum(r[2] == "PASS" for r in rows), len(bad), sum(r[2] == "NOT RUN" for r in rows), p("results.md")))
    sys.exit(1 if bad else 0)


# ------------------------------------------------------------------ Job C: where two roads connect, and county chains
FT_PER_M = 3.280833


def _paths(f): return (f.get("geometry") or {}).get("paths") or []


def _seg_d(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay; L2 = dx * dx + dy * dy
    t = 0 if L2 == 0 else max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / L2))
    return math.hypot(px - ax - t * dx, py - ay - t * dy)


class Near:
    """Grid index of a feature set's segments: distance from a point to the nearest one, and which feature."""
    def __init__(self, feats, cell=2000.0):
        self.c, self.g = cell, {}
        for i, f in enumerate(feats):
            for pth in _paths(f):
                for k in range(1, len(pth)):
                    (ax, ay), (bx, by) = pth[k - 1][:2], pth[k][:2]
                    for gx in range(int(min(ax, bx) // cell), int(max(ax, bx) // cell) + 1):
                        for gy in range(int(min(ay, by) // cell), int(max(ay, by) // cell) + 1):
                            self.g.setdefault((gx, gy), []).append((ax, ay, bx, by, i))
    def nearest(self, x, y):
        best = (float("inf"), None); gx, gy = int(x // self.c), int(y // self.c)
        for i in (gx - 1, gx, gx + 1):
            for j in (gy - 1, gy, gy + 1):
                for ax, ay, bx, by, k in self.g.get((i, j), ()):
                    d = _seg_d(x, y, ax, ay, bx, by)
                    if d < best[0]: best = (d, k)
        return best


def route_where(t, county=None):
    pre, num = parse_route(t)
    cls = {"I": "1", "US": "2", "NC": "3", "SR": "4"}[pre]
    w = "RouteID LIKE '%s__%05d%%'" % (cls, num)
    if county: w += " AND RouteID LIKE '%%%s'" % county
    return w


def county_code(name):
    import locate as L
    if name is None: return None
    if str(name).isdigit(): return "%03d" % int(name)
    c = {v.lower(): k for k, v in L.COUNTIES.items()}.get(str(name).strip().lower())
    if not c: raise SystemExit("county %r is not one of NC's 100 counties" % name)
    return c


FIELDS = "OBJECTID,RouteID,StreetName,RouteClass,BeginMp1,EndMp1,BeginFeatureID,EndFeatureID,LocCntyCode"


def pull(where, extra=None):
    q = dict({"where": where, "outFields": FIELDS, "returnGeometry": "true", "outSR": 2264}, **(extra or {}))
    return ask_all(ROADS, q)


def trace(A_ix, B_ix, ramps, tol):
    """Ramp chains that start on road A (first point within tol of A) and end on road B (last point within tol of B).
    A chain may branch onto a ramp that begins at any vertex of the one before it (entrances off exit ramps), or that its
    end lands on. A ramp that only touches B and continues is a crossing, not a connection."""
    ends = [(_paths(r)[0][0][:2], _paths(r)[-1][-1][:2]) if _paths(r) else None for r in ramps]
    verts = [[tuple(v[:2]) for pth in _paths(r) for v in pth] for r in ramps]
    starts_ix = {}
    for i, e in enumerate(ends):
        if e: starts_ix.setdefault((int(e[0][0] // 100), int(e[0][1] // 100)), []).append(i)
    def begins_near(x, y):
        out = []
        for gx in (int(x // 100) - 1, int(x // 100), int(x // 100) + 1):
            for gy in (int(y // 100) - 1, int(y // 100), int(y // 100) + 1):
                out += [i for i in starts_ix.get((gx, gy), ()) if math.hypot(ends[i][0][0] - x, ends[i][0][1] - y) <= tol]
        return out
    found = []
    for s, e in enumerate(ends):
        if not e or A_ix.nearest(*e[0])[0] > tol: continue
        stack = [[s]]
        while stack:
            ch = stack.pop(); last = ch[-1]
            on_b = B_ix.nearest(*ends[last][1])[0] <= tol
            if on_b: found.append(ch)
            if len(ch) >= 16: continue   # pieces, not ramps: one ramp RouteID is often several segments
            nxt = set()
            for (vx, vy) in (verts[last][1:-1] if on_b else verts[last][1:]): nxt.update(begins_near(vx, vy))
            for n in nxt:
                if n not in ch: stack.append(ch + [n])
    return found


def contacts(A, B_ix):
    """Points every 100 ft along road A, not only at its vertices (a crossing can fall between two), that lie within 50 m
    of road B: (index in A, x, y, index in B)."""
    out = []
    for i, f in enumerate(A):
        for pth in _paths(f):
            for k in range(1, len(pth)):
                (ax, ay), (bx, by) = pth[k - 1][:2], pth[k][:2]; steps = max(1, int(math.hypot(bx - ax, by - ay) // 100))
                for j in range(steps + 1):
                    vx, vy = ax + (bx - ax) * j / steps, ay + (by - ay) * j / steps
                    d_, kb = B_ix.nearest(vx, vy)
                    if d_ <= 50 * FT_PER_M: out.append((i, vx, vy, kb))
    return out


def not_in_county(a, cc, p):
    """--county found no contact: say so, and where statewide the two roads do meet (live run 19 Dec 2026: I-40 and I-540
    meet on Durham County RouteIDs, so --county Wake found nothing and said nothing)."""
    import locate as L
    A2, B2 = pull(route_where(a.a)), pull(route_where(a.b)); where = set()
    if A2 and B2:
        B2_ix = Near(B2)
        for i, vx, vy, k in contacts(A2, B2_ix):
            where.add(str(A2[i]["attributes"]["RouteID"])[-3:]); where.add(str(B2[k]["attributes"]["RouteID"])[-3:])
    save([], p("connections.json"))
    raise SystemExit("NONE IN %s COUNTY: %s and %s do not come within 50 m on %s County RouteIDs. Statewide they meet on RouteIDs of %s: "
                     "run again with --county <that county>, or without --county." % (L.COUNTIES[cc].upper(), a.a, a.b, L.COUNTIES[cc],
                     ", ".join("%s County (%s)" % (L.COUNTIES.get(c, c), c) for c in sorted(where)) or "no county (they never meet)"))


def mark_both_way(moves):
    """A ramp listed in both directions can only run one way: every chain through it is in doubt, not only the chain whose
    end touches both roads (live run 19 Dec 2026: 3 chains through 80002342032 at I-40/I-540 were left unmarked)."""
    moves = list(moves); way = {}
    for m in moves:
        for r in m["ramps"]: way.setdefault(r, set()).add(m["from"])
    both = sorted(r for r, w in way.items() if len(w) > 1)
    for m in moves:
        hit = [r for r in m["ramps"] if r in both]
        if hit and not m.get("ambiguous"):
            m["ambiguous"] = "ramp %s is listed in both directions here, and a ramp runs one way: which chain is real needs RoadData 16 or imagery" % ", ".join(hit)
    return both


def cmd_connect(a):
    """Job C: every ramp movement between road A and road B (both orders), from NCDOT's road geometry."""
    import locate as L
    p = outdir(a.out_dir); cc = county_code(a.county); tol = a.tol_m * FT_PER_M
    A = pull(route_where(a.a, cc)); B = pull(route_where(a.b, cc)); save({"features": A}, p("road_a.json")); save({"features": B}, p("road_b.json"))
    print("%s: %d segments, %s: %d segments%s" % (a.a, len(A), a.b, len(B), (" in " + L.COUNTIES[cc] + " County") if cc else " statewide"))
    if (not A or not B) and cc: not_in_county(a, cc, p)
    if not A or not B: raise SystemExit("one road has no segments%s: nothing to connect (an empty result means nothing matched the where clause)" % (" in that county" if cc else ""))
    A_ix, B_ix = Near(A), Near(B)
    cand = []
    cand += [(vx, vy) for i, vx, vy, k in contacts(A, B_ix)]
    for e in a.extra or []:
        import ncdot_tim as T; lat, lon = map(float, e.split(",")); cand.append(T.to_sp(lat, lon))
    clusters = []
    for x, y in cand:
        for c in clusters:
            if math.hypot(c[0] - x, c[1] - y) <= 1500 * FT_PER_M: break
        else: clusters.append((x, y))
    print("%d contact place(s) where the roads come within 50 m (clustered at 1.5 km)%s" % (len(clusters), ", plus --extra points" if a.extra else ""))
    if not clusters and cc: not_in_county(a, cc, p)
    report = []
    for k, (cx, cy) in enumerate(clusters, 1):
        hb = 11800.0
        R = pull("RouteID LIKE '8%'", {"geometry": "%d,%d,%d,%d" % (cx - hb, cy - hb, cx + hb, cy + hb), "geometryType": "esriGeometryEnvelope", "inSR": 2264,
                                       "spatialRel": "esriSpatialRelIntersects"})
        save({"features": R}, p("ramps_place%d.json" % k))
        moves = []
        for src, dst, Si, Di, sn, dn in ((A, B, A_ix, B_ix, a.a, a.b), (B, A, B_ix, A_ix, a.b, a.a)):
            for ch in trace(Si, Di, R, tol):
                r0, r1 = R[ch[0]], R[ch[-1]]
                fs = src[Si.nearest(*_paths(r0)[0][0][:2])[1]]["attributes"]; ft = dst[Di.nearest(*_paths(r1)[-1][-1][:2])[1]]["attributes"]
                d0, d1 = L.decode(str(fs["RouteID"])), L.decode(str(ft["RouteID"]))
                ids = [R[i]["attributes"]["RouteID"] for i in ch]; ids = [r for j, r in enumerate(ids) if j == 0 or r != ids[j - 1]]  # pieces of one ramp count once
                amb = ""
                if Di.nearest(*_paths(r0)[0][0][:2])[0] <= tol or Si.nearest(*_paths(r1)[-1][-1][:2])[0] <= tol:
                    # live run 19 Dec 2026: where one road ends at the other (I-540 at I-40), a ramp end touches both roads,
                    # so the same ramp traced in both directions; geometry alone can't say which way it runs
                    amb = "a ramp end touches both roads here (one road ends at the other): its direction needs RoadData 16 or imagery"
                moves.append({"ambiguous": amb, "from": sn, "from_rid": fs["RouteID"], "from_inventory": d0.get("inventory_name"), "to": dn, "to_rid": ft["RouteID"],
                              "to_inventory": d1.get("inventory_name"), "ramps": ids,
                              "ramp_names": [n for j, n in enumerate([R[i]["attributes"].get("StreetName") for i in ch]) if j == 0 or n != [R[i]["attributes"].get("StreetName") for i in ch][j - 1]]})
        uniq = {json.dumps([m["from_rid"], m["to_rid"], m["ramps"]]): m for m in moves}
        mark_both_way(uniq.values())
        lat, lon = __import__("ncdot_tim").to_ll(cx, cy)
        report.append({"place": k, "lat": round(lat, 6), "lon": round(lon, 6), "counties": sorted({L.COUNTIES.get(str(r["attributes"]["RouteID"])[-3:]) for r in R if r["attributes"].get("RouteID")} - {None}) if R else [],
                       "movements": list(uniq.values()), "traced": bool(uniq)})
        print("\nplace %d at %.5f, %.5f: %d movement(s)%s" % (k, lat, lon, len(uniq), "" if uniq else "  UNTRACED (the roads touch here but no ramp chain joins them: an overpass, or a ramp-only link to check)"))
        pairs = {}
        for m in uniq.values(): pairs.setdefault((m["from"], m["from_rid"], m["from_inventory"], m["to"], m["to_rid"], m["to_inventory"]), []).append(m)
        for (fn, fr, fi, tn, tr, ti), ms in pairs.items():
            print("  %s (%s, %s) -> %s (%s, %s): %d ramp chain(s)" % (fn, fr, fi, tn, tr, ti, len(ms)))
            for m in ms: print("      by %s%s" % (" + ".join(m["ramps"]), "  AMBIGUOUS: " + m["ambiguous"] if m.get("ambiguous") else ""))
    save(report, p("connections.json"))
    print("\nFrom map line geometry (ramp ends within %.0f m), not from signs. Directions are the RouteID inventory sides; name travel directions from them per route." % a.tol_m)


def cmd_county_chain(a):
    """Counties a route runs through, in order, with coded miles per county and every measure hole over 0.01 mi."""
    import locate as L
    p = outdir(a.out_dir); fs = pull(route_where(a.route) + " AND RouteID LIKE '__0%'"); save({"features": fs}, p("route_inventory.json"))
    by = {}
    for f in fs: by.setdefault(str(f["attributes"]["RouteID"]), []).append(f["attributes"])
    rows = []
    for rid, segs in by.items():
        segs.sort(key=lambda s: s.get("BeginMp1") or 0)
        miles = sum((s.get("EndMp1") or 0) - (s.get("BeginMp1") or 0) for s in segs)
        holes = [(segs[i - 1]["EndMp1"], segs[i]["BeginMp1"]) for i in range(1, len(segs)) if (segs[i].get("BeginMp1") or 0) - (segs[i - 1].get("EndMp1") or 0) > 0.01]
        ends = [str(s.get(k) or "") for s in segs for k in ("BeginFeatureID", "EndFeatureID")]
        rows.append({"RouteID": rid, "county": L.COUNTIES.get(rid[-3:]), "coded_miles": round(miles, 3), "first": segs[0].get("BeginMp1"), "last": segs[-1].get("EndMp1"),
                     "holes": [[round(h[0], 3), round(h[1], 3)] for h in holes], "boundaries": sorted({e for e in ends if e[:2] in ("BC", "BS")})})
    # order: follow county-line codes (BCnnnnnn names the neighbouring county), starting where a state line or dead end is
    nb = {r["county"]: {L.COUNTIES.get(b[-3:]) for b in r["boundaries"] if b.startswith("BC")} for r in rows}
    start = next((r["county"] for r in rows if any(b.startswith("BS") for b in r["boundaries"]) or len(nb[r["county"]]) <= 1), rows[0]["county"] if rows else None)
    order, seen = [], set(); cur = start
    while cur and cur not in seen:
        order.append(cur); seen.add(cur); cur = next((c for c in sorted(nb.get(cur, ()) - {None}) if c in nb and c not in seen), None)
    rest = [r["county"] for r in rows if r["county"] not in seen]
    byc = {r["county"]: r for r in rows}; out = [byc[c] for c in order + rest]
    save(out, p("county_chain.json"))
    for r in out:
        print("%-12s %s  coded %7.3f mi  LRS %s-%s%s" % (r["county"], r["RouteID"], r["coded_miles"], r["first"], r["last"], ("  holes " + str(r["holes"])) if r["holes"] else ""))
    if rest: print("NOTE: %s not reached by following county-line codes; listed after the chain" % ", ".join(map(str, rest)))
    print("Coded miles are each segment's own length summed (not last minus first). Inventory side only.")


# ------------------------------------------------------------------ a TMC log row
_DIRS = {"N": "NB", "NB": "NB", "NORTH": "NB", "S": "SB", "SB": "SB", "SOUTH": "SB", "E": "EB", "EB": "EB", "EAST": "EB", "W": "WB", "WB": "WB", "WEST": "WB"}
_TYPES = {"I": "I", "INTERSTATE": "I", "US": "US", "US ROUTE": "US", "NC": "NC", "NC ROUTE": "NC", "SR": "SR", "SECONDARY": "SR"}


def cmd_logrow(a):
    """A TMC log row (county, route type, route number, direction, signed MM, cross street) placed and checked."""
    import locate as L
    cc = county_code(a.county); typ = _TYPES.get(str(a.rte_type).strip().upper())
    d = _DIRS.get(str(a.dir).strip().upper())
    if not typ: raise SystemExit("route type %r not understood (give I, US, NC or SR)" % a.rte_type)
    if not d: raise SystemExit("direction %r not understood" % a.dir)
    print("log row as logged: %s County (code %s), %s %s %s, MM %s%s" % (L.COUNTIES[cc], cc, typ, a.rte, d, a.mm, (", cross street " + a.cross_st) if a.cross_st else ""))
    if typ != "I":
        raise SystemExit("NOT LOCATED: signed mile markers are converted from device names, which exist for interstates only in this skill. "
                         "For a %s route give the incident's lat/lon to place instead." % typ)
    a2 = argparse.Namespace(route=a.rte, mm=a.mm, dir=d, out_dir=a.out_dir); cmd_locate(a2)
    res = json.load(open(os.path.join(a.out_dir, "locate.json")))
    side = "inventory" if L.norm_dir(d) in L.INCREASING else "opposite"
    got = str(((res.get("lrs") or {}).get(side) or {}).get("RouteID") or "")[-3:] or None
    if got and got != cc:
        print("\nFINDING: the log says %s County; the mile marker computes to %s County. Report it, do not overwrite the log value." % (L.COUNTIES[cc], L.COUNTIES.get(got)))
    elif got: print("\ncounty agrees with the log (%s)" % L.COUNTIES[cc])
    pt = res.get("point") or [None, None]
    if a.cross_st and pt[0] is not None:
        import ncdot_tim as T; x, y = T.to_sp(pt[0], pt[1]); r = 2640
        nm = a.cross_st.replace("'", "''").upper()
        fs = ask_all(ROADS, {"where": "UPPER(StreetName) LIKE '%%%s%%'" % nm, "geometry": "%d,%d,%d,%d" % (x - r, y - r, x + r, y + r), "geometryType": "esriGeometryEnvelope",
                             "inSR": 2264, "outFields": "RouteID,StreetName", "returnGeometry": "false"})
        save({"features": fs}, os.path.join(a.out_dir, "cross_street.json"))
        print("cross street %r within half a mile of the computed point: %s" % (a.cross_st, ("yes, " + ", ".join(sorted({f["attributes"]["StreetName"] for f in fs}))) if fs else "NOT FOUND (a finding: check the MM or the street)"))



def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0]); sp = ap.add_subparsers(dest="cmd", required=True)
    s = sp.add_parser("gpjob"); s.add_argument("url"); s.add_argument("--out", required=True); s.add_argument("--result-params", default="env:outSR=2264&returnM=true"); s.set_defaults(f=cmd_gpjob)
    s = sp.add_parser("get"); s.add_argument("url"); s.add_argument("--out", required=True); s.set_defaults(f=cmd_get)
    s = sp.add_parser("devices"); s.add_argument("--route", required=True); s.add_argument("--mm", type=float, required=True); s.add_argument("--out", required=True); s.add_argument("--browser"); s.set_defaults(f=cmd_devices)
    s = sp.add_parser("chain"); s.add_argument("--route", required=True); s.add_argument("--out", required=True); s.add_argument("--browser"); s.set_defaults(f=cmd_chain)
    s = sp.add_parser("roads"); s.add_argument("--lat", type=float, required=True); s.add_argument("--lon", type=float, required=True); s.add_argument("--half-ft", type=int, default=400)
    s.add_argument("--out", required=True); s.add_argument("--browser"); s.set_defaults(f=cmd_roads)
    s = sp.add_parser("locate"); s.add_argument("--route", required=True); s.add_argument("--mm", type=float, required=True); s.add_argument("--dir", required=True); s.add_argument("--out-dir", required=True); s.set_defaults(f=cmd_locate)
    s = sp.add_parser("place", help="job P: a lat/lon on the road the incident names")
    s.add_argument("--lat", type=float, required=True); s.add_argument("--lon", type=float, required=True); s.add_argument("--route", required=True, help="I-77, US 1, NC 540, SR 1720")
    s.add_argument("--dir", help="N/S/E/W or NB/SB/EB/WB"); s.add_argument("--county", help="for Return Route when the point is off the road; default: the county the milepost tool answered")
    s.add_argument("--qualifier", default="Normal Route"); s.add_argument("--out-dir", required=True); s.set_defaults(f=cmd_place)
    s = sp.add_parser("devices-at", help="job D: cameras and signs around a point, device read applied")
    s.add_argument("--lat", type=float, required=True); s.add_argument("--lon", type=float, required=True); s.add_argument("--route", type=int, help="the affected interstate number")
    s.add_argument("--radius-ft", type=int, default=5280); s.add_argument("--out-dir", required=True); s.set_defaults(f=cmd_devices_at)
    s = sp.add_parser("test", help="job T: run NCDOT's tools on one point and grade every reply")
    s.add_argument("--lat", type=float, required=True); s.add_argument("--lon", type=float, required=True); s.add_argument("--route"); s.add_argument("--dir"); s.add_argument("--county")
    s.add_argument("--qualifier", default="Normal Route"); s.add_argument("--buffer-ft", type=float, default=500); s.add_argument("--extent-ft", type=float, default=6000)
    s.add_argument("--out-dir", required=True); s.set_defaults(f=cmd_test)
    s = sp.add_parser("map", help="job M: build, check and export a map, and download the image")
    s.add_argument("--config"); s.add_argument("--lat", type=float); s.add_argument("--lon", type=float); s.add_argument("--label"); s.add_argument("--devices", help="devices.json from devices-at")
    s.add_argument("--width-ft", type=float, default=6000); s.add_argument("--format", default="PNG32", choices=["PNG32", "PNG8", "PDF", "JPG"]); s.add_argument("--layout", default="MAP_ONLY")
    s.add_argument("--out-dir", required=True); s.set_defaults(f=cmd_map)
    s = sp.add_parser("connect", help="job C: every ramp movement between two roads")
    s.add_argument("--a", required=True); s.add_argument("--b", required=True); s.add_argument("--county", help="limit to one county (name or code)")
    s.add_argument("--tol-m", type=float, default=8.0); s.add_argument("--extra", action="append", help="lat,lon of a ramp-only interchange to add"); s.add_argument("--out-dir", required=True); s.set_defaults(f=cmd_connect)
    s = sp.add_parser("county-chain", help="job C: counties a route runs through, in order, with holes")
    s.add_argument("--route", required=True); s.add_argument("--out-dir", required=True); s.set_defaults(f=cmd_county_chain)
    s = sp.add_parser("logrow", help="job L: a TMC log row placed and checked against its county and cross street")
    s.add_argument("--county", required=True); s.add_argument("--rte-type", required=True); s.add_argument("--rte", required=True); s.add_argument("--dir", required=True)
    s.add_argument("--mm", type=float, required=True); s.add_argument("--cross-st"); s.add_argument("--out-dir", required=True); s.set_defaults(f=cmd_logrow)
    s = sp.add_parser("selftest"); s.set_defaults(f=cmd_selftest)
    a = ap.parse_args()
    try:
        a.f(a)
    except (urllib.error.URLError, OSError) as e:
        raise SystemExit("could not reach NCDOT (%s). If a proxy refuses the host, run the same command with --browser out.js "
                         "and paste out.js into a browser tab on gis11 (see the top of this file)." % e)


if __name__ == "__main__":
    main()
