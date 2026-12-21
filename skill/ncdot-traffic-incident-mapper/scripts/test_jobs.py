#!/usr/bin/env python3
"""test_jobs.py: runs every fetch.py job (place, devices-at, test, map, connect, county-chain, logrow) against a local
server that stands in for NCDOT. No network. Where a saved NCDOT reply exists it is what the server answers with:
  place   the I-77 Yadkin southbound event of 15 Dec 2026 (fixtures/milepost_events_2026-12-15.json, i77_sb_on_nb, and
          fixtures/return_route_events_2026-12-15.json, i77_yadkin_sb_event): the milepost tool answered the northbound
          carriageway at the pin, so place must go through Return Route and come back with the southbound RouteID
          10400077099 at LRS 0.496 that the tool gave at the projected spot that day;
  devices-at, logrow   the I-40 device and measured roads replies of 2 and 5 Nov 2026 (fixtures/scenarios_2026-11-02/).
Made up here, and said so: the GeometryServer and print replies (computed from the request), and the road geometry for
connect and county-chain (a small drawn interchange with a known answer).
Run: python3 scripts/test_jobs.py   (fetch.py selftest runs it too)
"""
import http.server, json, math, os, shutil, subprocess, sys, tempfile, threading, urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import ncdot_tim as T
import fetch

FX = os.path.join(HERE, "fixtures")
MP = json.load(open(os.path.join(FX, "milepost_events_2026-12-15.json")))
RR = json.load(open(os.path.join(FX, "return_route_events_2026-12-15.json")))["i77_yadkin_sb_event"]
ITS = json.load(open(os.path.join(FX, "scenarios_2026-11-02", "its_I40.json")))
ROADSM = json.load(open(os.path.join(FX, "scenarios_2026-11-02", "measured_2026-11-05", "roadsM_S1_I40_289M_WADE.json")))
PIN = RR["pin_2264"]
LAT, LON = ["%.8f" % v for v in T.to_ll(*PIN)]
SPOTS = T.route_snap({"value": RR["return_route"]}, PIN[0], PIN[1])


def line(rid, pts, name="", b="", e=""):
    return {"attributes": {"RouteID": rid, "StreetName": name, "BeginFeatureID": b, "EndFeatureID": e, "BeginMp1": 0, "EndMp1": 1},
            "geometry": {"paths": [[list(p) for p in pts]]}}


# a drawn interchange: road A (I-40, both carriageways) east-west, road B (I-540) north-south, crossing at (10000, 0)
A = [line("10000040092", [(0, 0), (20000, 0)], "I-40"), line("10600040092", [(20000, -80), (0, -80)], "I-40")]
B = [line("10000540092", [(10000, -10000), (10000, 10000)], "I-540")]
RAMPS = [line("80000001092", [(9000, 0), (9500, 500), (10000, 1000)], "RMP A to B"),        # A -> B
         line("80000002092", [(9500, 500), (9800, 1800), (10000, 2500)], "RMP branch"),       # branches off the first, also to B
         line("80000003092", [(10000, -1000), (10500, -500), (11000, -80)], "RMP B to A"),     # B -> A
         line("80000004092", [(5000, 0), (5000, 3000), (5000, 6000)], "RMP crossing"),
         line("80000005092", [(12000, 0), (12300, 600)], "RMP two pieces"), line("80000005092", [(12300, 600), (10000, 1500)], "RMP two pieces")]   # one ramp, two segments         # leaves A, never ends on B
CHAIN = [dict(line("10000026011", [(0, 0), (1, 1)], "I-26", "BS000903", "BC000057"), attributes=dict(RouteID="10000026011", BeginMp1=0.0, EndMp1=10.0, BeginFeatureID="BS000903", EndFeatureID="BC000057")),
         dict(line("10000026011", [(1, 1), (2, 2)]), attributes=dict(RouteID="10000026011", BeginMp1=10.5, EndMp1=12.0, BeginFeatureID="", EndFeatureID="BC000057")),
         dict(line("10000026057", [(2, 2), (3, 3)]), attributes=dict(RouteID="10000026057", BeginMp1=0.0, EndMp1=20.0, BeginFeatureID="BC000011", EndFeatureID="DEAD-END"))]


def png(w=1200, h=900):
    return b"\x89PNG\r\n\x1a\n" + b"\x00\x00\x00\rIHDR" + w.to_bytes(4, "big") + h.to_bytes(4, "big") + b"\x08\x06\x00\x00\x00" + b"\x00" * 2000


class S:
    asked = []; polls = {}; jobs = {}; port = 0


def milepost_answer(fs_json):
    g = json.loads(fs_json)["features"][0]["geometry"]
    if math.hypot(g["x"] - PIN[0], g["y"] - PIN[1]) < 1: return MP["i77_sb_on_nb"]
    sp = min(SPOTS, key=lambda s: math.hypot(s["x"] - g["x"], s["y"] - g["y"]))
    at = RR["identify_at_snap"][str(sp["part"])]
    return {"value": {"features": [{"attributes": dict(at, Route2=None), "geometry": {"x": sp["x"], "y": sp["y"]}}]}}


class Hd(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass

    def send(self, body, ctype="application/json"):
        b = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(200); self.send_header("Content-Type", ctype); self.end_headers(); self.wfile.write(b)

    def reply(self, q):
        path = urllib.parse.urlparse(self.path).path; S.asked.append((path, q)); w = q.get("where", "")
        if path.rstrip("/").endswith("/rest/services"): return self.send({"folders": ["NCDOT_Tools", "Utilities", "NCDOT_RoadNC"]})
        if path.endswith("GeometryServer/project"):
            return self.send({"geometries": [{"x": PIN[0], "y": PIN[1]}]})
        if path.endswith("GeometryServer/buffer"):
            g = json.loads(q["geometries"])["geometries"][0]; r = float(q["distances"])
            return self.send({"geometries": [{"rings": [[[g["x"] + r * math.cos(t * math.pi / 180), g["y"] + r * math.sin(t * math.pi / 180)] for t in range(0, 361)]]}]})
        if path.endswith("GeometryServer/distance"):
            g1, g2 = json.loads(q["geometry1"])["geometry"], json.loads(q["geometry2"])["geometry"]
            return self.send({"distance": math.hypot(g1["x"] - g2["x"], g1["y"] - g2["y"])})
        if path.endswith("/submitJob"):
            jid = "j%d" % (len(S.jobs) + 1); S.jobs[jid] = (path, q); return self.send({"jobId": jid, "jobStatus": "esriJobSubmitted"})
        if "/jobs/" in path:
            jid = path.split("/jobs/")[1].split("/")[0]; tpath, tq = S.jobs[jid]; rr = "ReturnRoute" in tpath
            if "/results/" in path:
                if rr:
                    # I-74 stands in for an interstate coded under another class: none as Interstate, the pieces as NC Route
                    val = {"features": []} if tq.get("RouteNumber") == "74" and tq.get("RouteClass") == "Interstate" else RR["return_route"]
                    return self.send({"paramName": "ReturnRouteResult", "value": val, "asked": q})
                return self.send(dict(milepost_answer(tq["PointLocations"]), paramName="IdentifyRouteMPResults", asked=q))
            S.polls[jid] = S.polls.get(jid, 0) + 1
            msgs = []
            if rr:
                cls = T.ROUTE_CLASS_CODE[tq["RouteClass"]]; qual = T.ROUTE_QUAL_CODE[tq["RouteQualifier"]]
                import locate as L
                cty = {v: k for k, v in L.COUNTIES.items()}[tq["CountyName"]]
                msgs = [{"type": "esriJobMessageTypeInformative", "description": "MaintCntyCode = '%s' AND ( ( RouteClass = '%s' AND RouteNumber = '%s' AND RouteQualifier = '%s' ) )" % (cty, cls, tq["RouteNumber"], qual)}]
            name = "ReturnRouteResult" if rr else "IdentifyRouteMPResults"
            return self.send({"jobId": jid, "jobStatus": "esriJobSucceeded" if S.polls[jid] > 1 else "esriJobExecuting", "messages": msgs,
                              "results": {name: {"paramUrl": "results/" + name}}})
        if "Get%20Layout" in self.path or "Get Layout" in path:
            return self.send({"results": [{"paramName": "Output_JSON", "value": [{"layoutTemplate": "MAP_ONLY"}, {"layoutTemplate": "Letter ANSI A Landscape"}]}]})
        if "Export" in path and path.endswith("/execute"):
            ext = "pdf" if q.get("Format") == "PDF" else "png"; S.asked.append(("export", {"webmap": json.loads(q["Web_Map_as_JSON"])}))
            return self.send({"results": [{"paramName": "Output_File", "value": {"url": "http://127.0.0.1:%d/arcgis/rest/directories/arcgisoutput/_ags_test.%s" % (S.port, ext)}}]})
        if "arcgisoutput" in path:
            return self.send(b"%PDF-1.4\n" + b"%" * 3000 if path.endswith(".pdf") else png(), "application/octet-stream")
        if "ITSDevices" in path: return self.send({"features": ITS.get("features", ITS)})
        if "StateMaintainedRoads" in path:
            if "StreetName" in w: return self.send({"features": [{"attributes": {"RouteID": "40001286092", "StreetName": "WADE AVE"}}]})
            if "MaxMp1" in w: return self.send({"features": []})
            if "1__00040" in w: fs = A
            elif "1__00540" in w: fs = B
            elif "1__00026" in w: fs = CHAIN
            elif "'8%'" in w: fs = RAMPS
            else: fs = ROADSM.get("features", [])
            import re as _re
            cm = _re.search(r"RouteID LIKE '%(\d{3})'", w)
            if cm: fs = [f for f in fs if str(f["attributes"]["RouteID"]).endswith(cm.group(1))]
            off, n = int(q.get("resultOffset", 0)), int(q.get("resultRecordCount", 10 ** 9))
            return self.send({"features": fs[off:off + n], "exceededTransferLimit": off + n < len(fs)})
        return self.send({"error": {"code": 404, "message": "test server has no answer for " + path}})

    def do_GET(self): self.reply({k: v[0] for k, v in urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query).items()})

    def do_POST(self):
        n = int(self.headers.get("Content-Length", 0)); self.reply({k: v[0] for k, v in urllib.parse.parse_qs(self.rfile.read(n).decode()).items()})


def main():
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Hd); S.port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    env = dict(os.environ, NCDOT_HOST="http://127.0.0.1:%d/arcgis/rest/services/" % S.port); tmp = tempfile.mkdtemp(); bad = 0
    run = lambda *a: subprocess.run([sys.executable, os.path.join(HERE, "fetch.py")] + list(a), capture_output=True, text=True, env=env)
    d = lambda *n: os.path.join(tmp, *n)
    def check(name, ok, out=""):
        nonlocal bad; bad += 0 if ok else 1; print(("ok   " if ok else "FAIL ") + name + ("" if ok else "\n" + out[-1500:]))
    try:
        r = run("place", "--lat", "36.1", "--lon", "-80.7", "--route", "I-77", "--dir", "S", "--out-dir", d("place"))
        pl = json.load(open(d("place", "place.json"))) if os.path.exists(d("place", "place.json")) else {}
        check("place: the pin answered I-77 NB, so place went through Return Route and came back SB 10400077099 at LRS 0.496 (the tool's answer on 15 Dec), distance from the point given, not from the projected spot",
              r.returncode == 0 and pl.get("RouteID") == "10400077099" and abs(pl.get("LRS", 0) - 0.4964) < 0.001 and "Return Route" in pl.get("how", "")
              and abs(pl.get("distance_ft", 0) - min(sp["ft"] for sp in SPOTS if sp["part"] == 1)) < 0.2, r.stdout + r.stderr)
        rq = [q for p, q in S.asked if p.endswith("/submitJob") and "CountyName" in q]
        check("place: Return Route asked for Yadkin (the county of the RouteID the tool answered), Interstate 77, outSR 2264",
              rq and rq[-1]["CountyName"] == "Yadkin" and rq[-1]["RouteClass"] == "Interstate" and rq[-1]["env:outSR"] == "2264", json.dumps(rq))
        r = run("place", "--lat", "36.1", "--lon", "-80.7", "--route", "I-77", "--dir", "N", "--out-dir", d("place_n"))
        pl = json.load(open(d("place_n", "place.json"))) if os.path.exists(d("place_n", "place.json")) else {}
        check("place: northbound is answered at the pin itself (no Return Route needed)", r.returncode == 0 and pl.get("RouteID") == "10000077099" and "at the point" in pl.get("how", ""), r.stdout + r.stderr)
        r = run("place", "--lat", "36.1", "--lon", "-80.7", "--route", "US 601", "--dir", "S", "--county", "Yadkin", "--out-dir", d("place_bad"))
        check("place: a road the point is not on is NOT PLACED (exit 1), nothing guessed", r.returncode != 0 and "NOT PLACED" in (r.stdout + r.stderr), r.stdout + r.stderr)

        n0 = len(S.asked)
        r = run("place", "--lat", "36.1", "--lon", "-80.7", "--route", "I-74", "--dir", "W", "--county", "Yadkin", "--out-dir", d("place_74"))
        rq = [q["RouteClass"] for p, q in S.asked[n0:] if p.endswith("/submitJob") and "CountyName" in q]
        check("place: when Return Route has no Interstate 74 near the point, it asks again for NC Route 74 (I-74 coded NC-74 in Forsyth, live run 9)",
              rq[:2] == ["Interstate", "NC Route"] and "Return Route Yadkin NC Route 74" in r.stdout, json.dumps(rq) + r.stdout[-800:])
        r = run("devices-at", "--lat", "35.79", "--lon", "-78.70", "--route", "40", "--radius-ft", "5280", "--out-dir", d("dev"))
        dv = json.load(open(d("dev", "devices.json"))) if r.returncode == 0 else []
        check("devices-at: the ITS reply read, device read applied, cameras and signs that count written", r.returncode == 0 and dv and all(x["counts"] for x in dv) and "C1" in r.stdout, r.stdout + r.stderr)

        r = run("test", "--lat", LAT, "--lon", LON, "--route", "I-77", "--dir", "N", "--county", "Yadkin", "--out-dir", d("test"))
        md = open(d("test", "results.md")).read() if os.path.exists(d("test", "results.md")) else ""
        check("test: T0-T8 all run and graded PASS (project, buffer, milepost, Return Route + measure cross-check, layouts, distance, PNG and PDF downloaded)",
              r.returncode == 0 and "FAIL" not in md and md.count("PASS") >= 14 and os.path.exists(d("test", "T7_map.png")) and os.path.exists(d("test", "T8_map.pdf")), r.stdout + r.stderr)
        r = run("test", "--lat", "36.1", "--lon", "-80.7", "--route", "I-77", "--dir", "S", "--out-dir", d("test_s"))
        check("test: the milepost answer on the other carriageway is graded FAIL, and Return Route without --county is NOT RUN", r.returncode == 1 and "T3 Identify Route Milepost (answer): FAIL" in r.stdout and "NOT RUN" in r.stdout, r.stdout + r.stderr)

        r = run("map", "--lat", "35.79", "--lon", "-78.70", "--devices", d("dev", "devices.json"), "--out-dir", d("map"))
        wm = next((q["webmap"] for p, q in reversed(S.asked) if p == "export"), {})
        check("map: web map built, validated, exported and the PNG downloaded (1200 x 900)", r.returncode == 0 and "1200 x 900" in r.stdout and os.path.exists(d("map", "map.png"))
              and any(o.get("id") == "overlay" for o in wm.get("operationalLayers", [])), r.stdout + r.stderr)

        r = run("connect", "--a", "I-40", "--b", "I-540", "--county", "Wake", "--out-dir", d("conn"))
        cj = json.load(open(d("conn", "connections.json"))) if r.returncode == 0 else []
        mv = sorted(tuple(m["ramps"]) for c in cj for m in c["movements"])
        check("connect: A->B, the branch off it, B->A, and a ramp in two pieces listed once; the ramp that only crosses away is not a connection",
              mv == sorted([("80000001092",), ("80000001092", "80000002092"), ("80000003092",), ("80000005092",)]), r.stdout + r.stderr + json.dumps(mv))
        mv19 = [{"from": "I-540", "ramps": ["80002342032"], "ambiguous": "a ramp end touches both roads"},
                {"from": "I-540", "ramps": ["80002342032"], "ambiguous": ""}, {"from": "I-540", "ramps": ["80002342032", "80006122032"], "ambiguous": ""},
                {"from": "I-40", "ramps": ["80006757032", "80002342032", "80006121032"], "ambiguous": ""}, {"from": "I-40", "ramps": ["80000009032"], "ambiguous": ""}]
        # live run 7 (19 Dec 2026): I-440 WB MM 15 lies on I-87's RouteID 10000087092 (ends at 2.7047) before I-440's own
        # 10600440092 begins at 2.705; the walk to LRS 2.091 must continue onto I-87's RouteID, not stop on a measure that isn't there
        A440 = {"attributes": {"RouteID": "10600440092", "BeginMp1": 2.705, "EndMp1": 4.705}, "geometry": {"paths": [[[0, 0, 2.705], [10560, 0, 4.705]]]}}
        B87 = {"attributes": {"RouteID": "10000087092", "BeginMp1": -0.2953 + 0.2953, "EndMp1": 2.7047, "Route2Class": "1", "Route2Number": "440", "Route2Inventory": "6"},
               "geometry": {"paths": [[[-14256, 0, 0.0], [0, 0, 2.7047]]]}}
        real = fetch.ask_all
        def fake(url, params, order="OBJECTID"):
            w = params.get("where", "")
            return [A440] if w == "RouteID='10600440092'" else [B87] if w == "RouteID='10000087092'" else [B87, A440] if "'___00440___'" in w else []
        fetch.ask_all = fake
        try: c = fetch.continue_on(440, "10600440092", 2.091, False)
        finally: fetch.ask_all = real
        check("locate: a measure before the start of I-440's own RouteID continues onto I-87's RouteID that carries I-440 (2.7047 - 0.614 = 2.091)",
              c and c[0] == "10000087092" and abs(c[1] - 2.0907) < 0.001 and "10000087092" in c[2][0], json.dumps(c))
        both = fetch.mark_both_way(mv19)
        check("connect: every chain through a ramp listed both ways is marked AMBIGUOUS (the 3 unmarked chains of live run 19 Dec through 80002342032), others not",
              both == ["80002342032"] and all(m["ambiguous"] for m in mv19[:4]) and not mv19[4]["ambiguous"], json.dumps(mv19))
        r = run("connect", "--a", "I-40", "--b", "I-540", "--county", "Durham", "--out-dir", d("conn2"))
        check("connect: none in the county asked is said (exit 1), naming the county where the roads do meet (live run 19 Dec: I-40/I-540 is on Durham RouteIDs)",
              r.returncode != 0 and "NONE IN DURHAM COUNTY" in (r.stdout + r.stderr) and "Wake County (092)" in (r.stdout + r.stderr), r.stdout + r.stderr)
        r = run("county-chain", "--route", "I-26", "--out-dir", d("chain"))
        ch = json.load(open(d("chain", "county_chain.json"))) if r.returncode == 0 else []
        check("county-chain: Buncombe first (state line), then Madison; coded miles summed per segment (11.5, not 12); the 10.0-10.5 hole listed",
              [c["county"] for c in ch] == ["Buncombe", "Madison"] and ch[0]["coded_miles"] == 11.5 and ch[0]["holes"] == [[10.0, 10.5]], r.stdout + r.stderr)

        r = run("logrow", "--county", "Wake", "--rte-type", "I", "--rte", "40", "--dir", "E", "--mm", "289", "--cross-st", "Wade", "--out-dir", d("log"))
        check("logrow: located, county agrees with the log, cross street found", r.returncode == 0 and "county agrees" in r.stdout and "WADE AVE" in r.stdout, r.stdout + r.stderr)
        r = run("logrow", "--county", "Durham", "--rte-type", "I", "--rte", "40", "--dir", "E", "--mm", "289", "--out-dir", d("log2"))
        check("logrow: a logged county that disagrees is a FINDING, not overwritten", r.returncode == 0 and "FINDING" in r.stdout, r.stdout + r.stderr)
        r = run("logrow", "--county", "Durham", "--rte-type", "NC", "--rte", "540", "--dir", "W", "--mm", "70", "--out-dir", d("log3"))
        check("logrow: a non-interstate row is refused with the reason (no device names to convert its MM)", r.returncode != 0 and "NOT LOCATED" in (r.stdout + r.stderr), r.stdout + r.stderr)
    finally:
        srv.shutdown(); shutil.rmtree(tmp, ignore_errors=True)
    print(bad and "%d FAILED" % bad or "ALL PASS"); sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
