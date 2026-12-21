#!/usr/bin/env python3
"""test_jobs.py: runs plan.py (all seven steps), signs.py and plan_map.py --export against a local server that stands in for
NCDOT. No network. The server answers with saved NCDOT replies: the scenario 1 network of 18 Nov 2026
(fixtures/network_2026-11-18/s01.json.gz) for the roads, devices and bridges, and the I-40 device reply of 2 Nov 2026
(fixtures/its_I40_2026-11-02.json) for the message signs. Made up here, and said so: empty road-data and structure replies
for the questions (so every question stays open), the print service's reply and image, two signs named for I-95 placed in
Raleigh (as the live inventory had them on 19 Dec 2026), and the interstate lines for the signs' inventory check: each
interstate drawn through the fixture's own signs that name it, and I-95 drawn along longitude -78.0.
Run: python3 scripts/test_jobs.py   (run_detours.sh runs it too)
"""
import gzip, http.server, json, os, shutil, subprocess, sys, tempfile, threading, urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
NET = json.load(gzip.open(os.path.join(HERE, "fixtures", "network_2026-11-18", "s01.json.gz"), "rt", encoding="utf-8"))
ITS = json.load(open(os.path.join(HERE, "fixtures", "its_I40_2026-11-02.json")))
PORT = [0]; ASKED = []; JOBS = {}
MP = json.load(open(os.path.join(HERE, "fixtures", "milepost_events_2026-12-15.json")))
RR = json.load(open(os.path.join(HERE, "fixtures", "return_route_events_2026-12-15.json")))["i77_yadkin_sb_event"]
PIN = RR["pin_2264"]
sys.path.insert(0, HERE)
from signs import read_name
from plan_map import to_sp
FAKE_I95 = [{"attributes": {"Name": "NCDIV04-DMS-I95 NB MM 103", "LocationDescr": "", "DeviceType": "DMS", "Lat": 35.7900, "Long": -78.6700}},
            {"attributes": {"Name": "NCDIV04-DMS-I-95 SB MM 158", "LocationDescr": "", "DeviceType": "DMS", "Lat": 35.8200, "Long": -78.6600}}]


def interstate(n):
    if n == 95: pts = [to_sp(35.0 + i * 0.1, -78.0) for i in range(16)]
    else:
        rows = [(read_name(f["attributes"].get("Name"), f["attributes"].get("LocationDescr"))[1] or 0, to_sp(f["attributes"]["Lat"], f["attributes"]["Long"]))
                for f in ITS["features"] if f["attributes"].get("Lat") and read_name(f["attributes"].get("Name"), f["attributes"].get("LocationDescr"))[0] == n]
        if n == 40: rows.append((289.0, to_sp(35.8030, -78.7090)))   # the incident is on I-40
        pts = [p for _, p in sorted(rows, key=lambda t: t[0])]
    return [{"attributes": {"RouteID": "1000%05d092" % n}, "geometry": {"paths": [[list(p) for p in pts]]}}] if len(pts) > 1 else []


def spot_answer(fs):
    """The milepost tool's answers of 15 Dec 2026 at the I-77 Yadkin pin (NB) and at the two projected spots (NB, SB)."""
    import math
    g = json.loads(fs)["features"][0]["geometry"]
    if math.hypot(g["x"] - PIN[0], g["y"] - PIN[1]) < 1: return MP["i77_sb_on_nb"]
    sys.path.insert(0, HERE); import fetch
    paths = [p for f in RR["return_route"]["features"] for p in f["geometry"]["paths"]]
    part = fetch.near_on_paths(paths, g["x"], g["y"])[0]["part"]   # the part the spot lies on
    return {"value": {"features": [{"attributes": RR["identify_at_snap"][str(part)]}]}}


class Hd(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass

    def send(self, body, ctype="application/json"):
        b = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(200); self.send_header("Content-Type", ctype); self.end_headers(); self.wfile.write(b)

    def reply(self, q):
        path = urllib.parse.urlparse(self.path).path; w = q.get("where", ""); ASKED.append((path, q))
        if "Export" in path and path.endswith("/execute"):
            return self.send({"results": [{"paramName": "Output_File", "value": {"url": "http://127.0.0.1:%d/arcgis/rest/directories/arcgisoutput/_ags_plan.png" % PORT[0]}}]})
        if "arcgisoutput" in path:
            return self.send(b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR" + (1200).to_bytes(4, "big") + (900).to_bytes(4, "big") + b"\x08\x06\x00\x00\x00" + b"\x00" * 2000, "image/png")
        if path.endswith("GeometryServer/project"): return self.send({"geometries": [{"x": PIN[0], "y": PIN[1]}]})
        if path.endswith("/submitJob"):
            jid = "j%d" % (len(JOBS) + 1); JOBS[jid] = (path, q); return self.send({"jobId": jid, "jobStatus": "esriJobSubmitted"})
        if "/jobs/" in path:
            jid = path.split("/jobs/")[1].split("/")[0]; tp, tq = JOBS[jid]; name = "ReturnRouteResult" if "ReturnRoute" in tp else "IdentifyRouteMPResults"
            if "/results/" in path:
                if "ReturnRoute" in tp:   # I-74 stands in for an interstate coded under another class: none as Interstate
                    return self.send({"paramName": name, "value": {"features": []} if tq.get("RouteNumber") == "74" and tq.get("RouteClass") == "Interstate" else RR["return_route"]})
                return self.send(dict(spot_answer(tq["PointLocations"]), paramName=name))
            return self.send({"jobId": jid, "jobStatus": "esriJobSucceeded", "results": {name: {"paramUrl": "results/" + name}}})
        fs = []
        if "ITSDevices" in path: fs = ITS["features"] + FAKE_I95 if "DeviceType" in w else NET["devs"]
        elif "StateMaintainedRoads" in path:
            if w.startswith("RouteID LIKE '1__"): fs = interstate(int(w.split("'1__")[1][:5]))
            elif w.startswith("RouteID LIKE '___"): fs = interstate(int(w.split("'___")[1][:5]))
            elif w.startswith("RouteID="): fs = NET["main"]
            elif "RouteClass='4'" in w: fs = [f for f in NET["segs"] if f["attributes"].get("RouteClass") == "4"]
            else: fs = [f for f in NET["segs"] if f["attributes"].get("RouteClass") != "4"]
        elif "NCDOT_Structures/MapServer/0" in path and "geometry" in q: fs = NET["bridges"]
        off, n = int(q.get("resultOffset", 0)), int(q.get("resultRecordCount", 10 ** 9))
        return self.send({"features": fs[off:off + n], "exceededTransferLimit": off + n < len(fs)})

    def do_GET(self): self.reply({k: v[0] for k, v in urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query).items()})

    def do_POST(self):
        n = int(self.headers.get("Content-Length", 0)); self.reply({k: v[0] for k, v in urllib.parse.parse_qs(self.rfile.read(n).decode()).items()})


def main():
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Hd); PORT[0] = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = "http://127.0.0.1:%d/arcgis/rest/services/" % PORT[0]
    env = dict(os.environ, NCDOT_HOST=base, NCDOT_AGOL=base + "agol/"); tmp = tempfile.mkdtemp(); bad = 0
    def check(name, ok, out=""):
        nonlocal bad; bad += 0 if ok else 1; print(("ok   " if ok else "FAIL ") + name + ("" if ok else "\n" + out[-2000:]))
    try:
        o = os.path.join(tmp, "run1")
        r = subprocess.run([sys.executable, os.path.join(HERE, "plan.py"), "--rid", NET["rid"], "--lrs", str(NET["lrs"]), "--route", "40", "--dir", "EB", "--mm", "289",
                            "--lat", "35.8030", "--lon", "-78.7090", "--lanes-closed", "1", "--duration", ">0.5-2< hours", "--queue", "Yes", "--when", "2026-12-01 08:00",
                            "--out-dir", o], capture_output=True, text=True, env=env)
        md = open(os.path.join(o, "plan.md")).read() if os.path.exists(os.path.join(o, "plan.md")) else ""
        res = json.load(open(os.path.join(o, "result.json"))) if os.path.exists(os.path.join(o, "result.json")) else {}
        check("plan.py: network, courses, questions, ICM, signs and the exported map all ran (exit 0), files kept", r.returncode == 0
              and all(os.path.exists(os.path.join(o, f)) for f in ("net.json", "result.json", "rids.txt", "q.json", "report.txt", "icm.json", "signs/sign_set.json", "webmap.json", "map.png")), r.stdout + r.stderr)
        rep = open(os.path.join(o, "report.txt")).read().strip() if os.path.exists(os.path.join(o, "report.txt")) else "?"
        check("plan.md holds each step's whole output (live run 19 Dec: a tail cut dropped course 1)", rep in md and len(rep) > 2500, md[:500])
        check("plan.py: courses found on the scenario 1 network, and their RouteIDs asked for road data", bool(res.get("courses")) and any("RoadNC_RoadData" in p for p, q in ASKED), md)
        qj = json.load(open(os.path.join(o, "q.json"))) if os.path.exists(os.path.join(o, "q.json")) else {}
        check("plan.py: the questions step asked NCDOT's 2021 routing source for structures under 13 ft 6 in over the courses' RouteIDs, and saved them (20 Dec)",
              any("PIMSNetworkSourceUploaded/MapServer/3" in p and "UNDERRTE_I IN (" in q.get("where", "") and "MIN_VERT_UND_CLR<13.5" in q.get("where", "") for p, q in ASKED) and qj.get("low") == [], json.dumps(qj)[:400])
        ij = json.load(open(os.path.join(o, "icm.json"))) if os.path.exists(os.path.join(o, "icm.json")) else {}
        check("plan.py: ICM says I-40 EB MM 289 has no ICM segment (the matrix has 259-270 and 298-319)", "no ICM segment" in ij.get("answer", ""), json.dumps(ij))
        ss = json.load(open(os.path.join(o, "signs", "sign_set.json"))) if os.path.exists(os.path.join(o, "signs", "sign_set.json")) else {}
        check("plan.py: the sign set picks the upstream EB signs (286E first, item 2)", ss.get("selected") and ss["selected"][0]["name"] == "DMS05-I40-286E", json.dumps(ss)[:800])
        bad95 = [r for r in ss.get("not_selected", []) if r["name"].startswith("NCDIV04")]
        check("plan.py: the two I-95-named signs in Raleigh are flagged 'inventory error' and not chosen (live 19 Dec: 19d chose them)",
              len(bad95) == 2 and all(r["position"] == "inventory error" for r in bad95) and not any(r["name"].startswith("NCDIV04") for r in ss.get("selected", [])), json.dumps(ss)[:1500])
        check("plan.py: the incident point is on I-40, so the sign set has no point WARNING", not any(n.startswith("WARNING") for n in ss.get("notes", [])), json.dumps(ss.get("notes")))
        check("plan.py: no I-40 sign is flagged by the inventory check", not any(r["route"] == 40 and r["position"] == "inventory error" for r in ss.get("not_selected", [])), json.dumps(ss)[:1500])
        check("plan.py: the map went to Export Web Map with the course as corridors, and a 1200 x 900 PNG came back", "1200 x 900" in md and any("Export" in p for p, q in ASKED), md[-1500:])
        r = subprocess.run([sys.executable, os.path.join(HERE, "plan.py"), "--rid", NET["rid"], "--lrs", str(NET["lrs"]), "--out-dir", os.path.join(tmp, "run2")], capture_output=True, text=True, env=env)
        md2 = open(os.path.join(tmp, "run2", "plan.md")).read() if os.path.exists(os.path.join(tmp, "run2", "plan.md")) else ""
        check("plan.py without --route/--dir/--mm: ICM and signs say they did not run and why", r.returncode == 0 and "## 5 ICM\nnot run" in md2 and "## 6 signs\nnot run" in md2, r.stdout + r.stderr)
        r = subprocess.run([sys.executable, os.path.join(HERE, "fetch.py"), "place", "--lat", "36.24", "--lon", "-80.82", "--expect-route", "I-77", "--expect-dir", "S",
                            "--out", os.path.join(tmp, "place.json")], capture_output=True, text=True, env=env)
        jb = json.load(open(os.path.join(tmp, "place.json"))) if os.path.exists(os.path.join(tmp, "place.json")) else {}
        at = ((next(iter(jb.get("results", {}).values()), {}).get("value") or {}).get("features") or [{}])[0].get("attributes", {})
        rq2 = [q for p, q in JOBS.values() if "ReturnRoute" in p]
        check("place: the I-77 Yadkin pin answered NB, so place went through Return Route (Yadkin, the answered road's county) and kept SB 10400077099 at LRS 0.496",
              r.returncode == 0 and at.get("RouteID") == "10400077099" and rq2 and rq2[-1]["CountyName"] == "Yadkin" and "Return Route" in jb.get("how", ""), r.stdout + r.stderr)
        r = subprocess.run([sys.executable, os.path.join(HERE, "plan.py"), "--lat", "36.24", "--lon", "-80.82", "--route", "77", "--dir", "SB", "--out-dir", os.path.join(tmp, "run3")],
                           capture_output=True, text=True, env=env)
        md3 = open(os.path.join(tmp, "run3", "plan.md")).read() if os.path.exists(os.path.join(tmp, "run3", "plan.md")) else ""
        import re as _re
        lr = _re.findall(r"network --rid (\d+) --lrs ([0-9.]+)", md3)
        check("plan.py from a point: places it, then runs the network at the placed LRS rounded to 3 decimals (live 19 Dec: 5.95070987580101)",
              lr and lr[0][0] == "10400077099" and len(lr[0][1].split(".")[1]) <= 3, md3[:1500] + r.stderr[-800:])
        n0 = len(JOBS)
        r = subprocess.run([sys.executable, os.path.join(HERE, "fetch.py"), "place", "--lat", "36.24", "--lon", "-80.82", "--expect-route", "I-74", "--expect-dir", "W", "--county", "Yadkin",
                            "--out", os.path.join(tmp, "place74.json")], capture_output=True, text=True, env=env)
        cl = [q.get("RouteClass") for k, (p, q) in sorted(JOBS.items(), key=lambda t: int(t[0][1:])) if int(k[1:]) > n0 and "ReturnRoute" in p]
        check("place: no Interstate 74 near the point, so Return Route is asked again for NC Route 74 (I-74 coded NC-74 in Forsyth, live run 9)",
              cl[:2] == ["Interstate", "NC Route"], json.dumps(cl) + r.stdout[-600:] + r.stderr[-600:])
        rq = [q for p, q in ASKED if "ITSDevices" in p and "DeviceType" in q.get("where", "")]
        check("signs.py: asks the ITS layer for DMS/CMS/VMS in a 30 x H mile box, in EPSG 2264", rq and rq[0]["inSR"] == "2264" and "DMS" in rq[0]["where"], json.dumps(rq)[:400])
    finally:
        srv.shutdown(); shutil.rmtree(tmp, ignore_errors=True)
    print(bad and "%d FAILED" % bad or "ALL PASS"); sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
