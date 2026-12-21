#!/usr/bin/env python3
"""plan.py: the whole detour plan in one command. Every step is one of this skill's own scripts, run in order, with every
file kept in --out-dir:

  python3 scripts/plan.py --rid 10000040092 --lrs 5.95 --out-dir run1 [--route 40 --dir EB --mm 289 --lat .. --lon ..]
                          [--hours 1] [--lanes-closed 1 --duration ">0.5-2< hours" --queue Yes --when "2026-12-01 08:00"]
  python3 scripts/plan.py --lat 35.80 --lon -78.70 --route 40 --dir EB --mm 289 --out-dir run1      (place it first)

  1 place      fetch.py place (only from --lat/--lon without --rid/--lrs): Identify Route Milepost at the point, kept only on
               the named road and direction
  2 network    fetch.py network: the area around the affected carriageway (EPSG 2264); widened once to 6 mi if no course
  3 courses    detour.js: every course that passes the rules, ranked
  4 questions  detour.js --rids, fetch.py questions, detour.js --questions: turns, ramp direction and trucks from NCDOT data
  5 ICM        icm.py (needs --route, --dir and --mm, the signed mile marker; decision too with --lanes-closed ... --when)
  6 signs      signs.py: the manual's sign set (needs --route, --dir, --mm and a point)
  7 map        plan_map.py from-plan --export: course 1 (and 2) mapped by Export Web Map and the PNG downloaded
Writes plan.md: what each step gave, and which steps did not run and why.
"""
import argparse, json, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--rid"); ap.add_argument("--lrs", type=float); ap.add_argument("--lat", type=float); ap.add_argument("--lon", type=float)
    ap.add_argument("--route", type=int, help="affected interstate number"); ap.add_argument("--dir"); ap.add_argument("--mm", type=float, help="signed mile marker")
    ap.add_argument("--hours", type=float); ap.add_argument("--lanes-closed"); ap.add_argument("--duration"); ap.add_argument("--queue"); ap.add_argument("--when")
    ap.add_argument("--out-dir", required=True)
    a = ap.parse_args(); os.makedirs(a.out_dir, exist_ok=True); p = lambda n: os.path.join(a.out_dir, n); md = ["# Detour plan (planning sketch)\n"]
    def run(step, cmd, out=None, ok_codes=(0,)):
        print("== %s: %s" % (step, " ".join(cmd)), flush=True)
        r = subprocess.run(cmd, capture_output=True, text=True)
        if out: open(out, "w").write(r.stdout)
        txt = (r.stdout if not out or not out.endswith(".json") else "") + r.stderr
        print(txt[-3000:], flush=True)
        # the whole output, never a tail (live run 19 Dec 2026: a 2,500-character tail dropped course 1 and signs)
        md.append("## %s\n`%s` -> exit %d\n\n```\n%s\n```\n" % (step, " ".join(os.path.relpath(c, HERE) if c.startswith(HERE) else c for c in cmd), r.returncode, txt.strip()))
        if r.returncode not in ok_codes: finish(); raise SystemExit("%s failed (exit %d): see %s" % (step, r.returncode, p("plan.md")))
        return r
    def finish(): open(p("plan.md"), "w").write("\n".join(md))
    py, node = sys.executable, "node"
    rid, lrs = a.rid, a.lrs
    if rid is None or lrs is None:
        if a.lat is None or a.route is None: raise SystemExit("give --rid and --lrs, or --lat, --lon and --route to place the incident first")
        run("1 place", [py, os.path.join(HERE, "fetch.py"), "place", "--lat", str(a.lat), "--lon", str(a.lon), "--expect-route", "I-%d" % a.route]
            + (["--expect-dir", a.dir] if a.dir else []) + ["--out", p("place.json")])
        job = json.load(open(p("place.json"))); res = next(iter(job["results"].values()), {}); at = ((res.get("value") or res).get("features") or [{}])[0].get("attributes", {})
        rid, lrs = at["RouteID"], round(float(at["Milepost"]), 3)   # 3 decimals = 5 ft (live 19 Dec: report showed 5.95070987580101)
    else:
        md.append("## 1 place\nnot run: --rid %s --lrs %s given\n" % (rid, lrs))
    net = p("net.json")
    run("2 network", [py, os.path.join(HERE, "fetch.py"), "network", "--rid", rid, "--lrs", str(lrs), "--out", net])
    r = run("3 courses", [node, os.path.join(HERE, "detour.js"), net, "--json"], p("result.json"))
    if not json.load(open(p("result.json"))).get("courses"):
        md.append("No course in the 3-mile area: widened once (6 mi, up 4, down 5), as the method says.\n")
        run("2b network, widened", [py, os.path.join(HERE, "fetch.py"), "network", "--rid", rid, "--lrs", str(lrs), "--box-mi", "6", "--up", "4", "--down", "5", "--out", net])
        run("3b courses", [node, os.path.join(HERE, "detour.js"), net, "--json"], p("result.json"))
    run("4a RouteIDs of the courses", [node, os.path.join(HERE, "detour.js"), net, "--rids"], p("rids.txt"))
    run("4b questions from NCDOT data", [py, os.path.join(HERE, "fetch.py"), "questions", "--rids", p("rids.txt"), "--out", p("q.json")])
    run("4c courses with the questions answered", [node, os.path.join(HERE, "detour.js"), net, "--questions", p("q.json"), "--json"], p("result.json"))
    run("4d report", [node, os.path.join(HERE, "detour.js"), net, "--questions", p("q.json")], p("report.txt"))
    md.append("Report: report.txt\n")
    if a.route and a.dir and a.mm is not None:
        icm = [py, os.path.join(HERE, "icm.py"), "--route", "I-%d" % a.route, "--dir", a.dir, "--mm", str(a.mm), "--json", p("icm.json")]
        for k in ("lanes_closed", "duration", "queue", "when"):
            if getattr(a, k): icm += ["--" + k.replace("_", "-"), getattr(a, k)]
        run("5 ICM", icm)
    else:
        md.append("## 5 ICM\nnot run: give --route, --dir and --mm (the signed mile marker)\n")
    if a.route and a.dir and a.mm is not None and a.lat is not None:
        res = json.load(open(p("result.json")))
        run("6 signs", [py, os.path.join(HERE, "signs.py"), "--lat", str(a.lat), "--lon", str(a.lon), "--route", str(a.route), "--dir", a.dir, "--mm", str(a.mm),
                        "--out-dir", p("signs")] + (["--hours", str(a.hours)] if a.hours else []))
    else:
        md.append("## 6 signs\nnot run: give --route, --dir, --mm and --lat/--lon\n")
    res = json.load(open(p("result.json")))
    if res.get("courses"):
        run("7 map", [py, os.path.join(HERE, "plan_map.py"), "from-plan", net, p("result.json"), "--course", "1", "--out", p("webmap.json"), "--export", p("map.png")]
            + (["--alt", "2"] if len(res["courses"]) > 1 else []))
    else:
        md.append("## 7 map\nnot run: no course passed the rules, even in the widened area\n")
    finish(); print("\nwrote %s" % p("plan.md"))


if __name__ == "__main__":
    main()
