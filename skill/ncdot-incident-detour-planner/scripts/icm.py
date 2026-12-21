#!/usr/bin/env python3
"""icm.py: does an agency ICM response apply? Looks the incident up in the center's ICM decision matrix.

  python3 scripts/icm.py --route I-40 --dir EB --mm 307
        the matrix segment(s) that hold that signed mile marker, each with its queue question and the choices it offers
  python3 scripts/icm.py --route I-40 --dir EB --mm 307 --lanes-closed 1 --duration ">0.5-2< hours" --queue Yes --when "2026-12-01 08:00"
        the decision: alternate route with turn-by-turn, sign scenario and panels, towing; or "None" (no ICM response)
  python3 scripts/icm.py selftest

The engine is icm_matrix.py (a restatement of the ICM Response Database front end's VBA and queries; each rule carries its
provenance). The rows in data/icm/ are five tables of the center's backend database as extracted on 2026-12-04, byte for
byte (data/icm/SHA256SUMS): tblDMRoutes (101 segments, phone numbers already removed at extraction), tblDMRouteDecisions
(14,009), tblAltDetourRouteInfo (256), tblSignDetails (3,539), tblCTB (222). Signal timing (tblSignalDetails) is out of scope
for this project and not shipped, so signal plans are never listed.
Coverage: I-26, I-40, I-85, I-95 on the segments listed by --list; anywhere else the answer is "no ICM segment".
"""
import argparse, datetime as dt, hashlib, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import icm_matrix as E

DATA = os.path.join(HERE, "data", "icm")


def norm_route(t):
    s = str(t).upper().replace(" ", "").replace("-", "")
    if not s.startswith("I") or not s[1:].isdigit(): raise SystemExit("route %r: give an interstate as I-40" % t)
    return "I-%d" % int(s[1:])


def norm_dir(d):
    d = str(d).strip().upper()
    return {"N": "NB", "S": "SB", "E": "EB", "W": "WB", "NORTH": "NB", "SOUTH": "SB", "EAST": "EB", "WEST": "WB"}.get(d, d)


def load():
    bad = []
    for line in open(os.path.join(DATA, "SHA256SUMS")):
        h, n = line.split()
        if hashlib.sha256(open(os.path.join(DATA, n), "rb").read()).hexdigest() != h: bad.append(n)
    if bad: raise SystemExit("ICM rows changed since extraction (checksum): %s" % ", ".join(bad))
    return E.load_dir(DATA)


def lookup(M, a):
    route, d = norm_route(a.route), norm_dir(a.dir)
    segs = M.find_segment(route, d, a.mm)
    out = {"route": route, "dir": d, "mm": a.mm, "mm_system": "signed (what is printed on the road and in device names)", "segments": []}
    if not segs:
        cov = ["%s %s %s" % (s.DMSections, s.Direction, s.label) for s in M.segments if s.DMSections == route and s.Direction == d]
        out["answer"] = "no ICM segment: %s %s MM %g is not in the matrix%s" % (route, d, a.mm, (" (this route and direction has %s)" % ", ".join(cov)) if cov else " (the matrix has no segments on this route and direction)")
        return out
    when = dt.datetime.strptime(a.when, "%Y-%m-%d %H:%M") if a.when else None
    for s in segs:
        r = {"segment": s.DecisionMatrixId, "label": s.label, "queue_question": s.QueueThresholdQuestion,
             "lanes_closed_choices": M.lanes_closed_options(s)}
        if a.lanes_closed is None:
            r["next"] = "give --lanes-closed (one of the choices)"; out["segments"].append(r); continue
        r["duration_choices"] = M.duration_options(s, a.lanes_closed)
        if a.duration is None:
            r["next"] = "give --duration (one of the choices)"; out["segments"].append(r); continue
        r["queue_choices"] = M.threshold_options(s, a.lanes_closed, a.duration)
        if a.queue is None or when is None:
            r["next"] = "give --queue (the answer to the queue question) and --when \"YYYY-MM-DD HH:MM\""; out["segments"].append(r); continue
        res = M.resolve(route, d, s.label, a.lanes_closed, a.duration, a.queue, when, a.weekend)
        r.update({"status": res["status"], "TimeOfDay": res.get("TimeOfDay"), "DayOfWeek": res.get("DayOfWeek")})
        if res["status"] == "no_icm_response":
            r["answer"] = res["message"]; r["basis"] = res["decision"].get("BasisOfDecision")
        elif res["status"] == "response":
            dec = res["decision"]; alt = res.get("alt_route") or {}
            r.update({"answer": "ICM response: alternate route %s" % dec.get("AltDetourRoute"), "basis": res.get("basis"),
                      "turn_by_turn": alt.get("TurnByTurn"), "additional_details": alt.get("AdditionalDetails"),
                      "sign_scenario": dec.get("SignScenario"),
                      "signs": [{k: v for k, v in sg.items() if k not in ("ID", "SignScenario") and v} for sg in res.get("signs", [])],
                      "trailblazer_scenario": dec.get("CTBScenario") or None, "heavy_towing": res.get("heavy_towing"), "light_towing": res.get("light_towing"),
                      "extra_matching_rows": res.get("extra_matches"),
                      "signal_timing": "out of scope (not shipped)" if dec.get("SigTimingActionSet") else None})
        else:
            r["answer"] = "no decision row matches these conditions (the original form shows an empty output)"
        out["segments"].append(r)
    if len(segs) > 1: out["note"] = "the mile marker is on %d segments (a shared end, or overlapping rows): all are shown" % len(segs)
    return out


def show(o):
    print("%s %s MM %g (%s)" % (o["route"], o["dir"], o["mm"], o["mm_system"]))
    if "answer" in o: print("  " + o["answer"]); return
    for r in o["segments"]:
        print("  segment %s (%s): queue question: %s" % (r["segment"], r["label"], r["queue_question"]))
        for k in ("lanes_closed_choices", "duration_choices", "queue_choices"):
            if k in r: print("    %s: %s" % (k, ", ".join(map(str, r[k]))))
        if "next" in r: print("    next: " + r["next"]); continue
        print("    %s, %s -> %s" % (r.get("TimeOfDay"), r.get("DayOfWeek"), r["answer"]))
        for k in ("basis", "turn_by_turn", "additional_details", "sign_scenario", "trailblazer_scenario", "heavy_towing", "light_towing", "signal_timing"):
            if r.get(k): print("    %s: %s" % (k, str(r[k]).replace("\r", " ").replace("\n", " | ")))
        for sg in r.get("signs", []): print("    sign: " + "; ".join("%s=%s" % kv for kv in sg.items()))
    if o.get("note"): print("  NOTE: " + o["note"])
    print("An ICM route that applies must still pass the detour rules on live data (detour.js); live NCDOT data wins over the matrix.")


def selftest():
    M = load(); bad = 0
    def ck(name, ok):
        nonlocal bad; bad += 0 if ok else 1; print(("ok   " if ok else "FAIL ") + name)
    ck("rows load byte-exact: 101 segments, 14,009 decisions; routes I-26, I-40, I-85, I-95", len(M.segments) == 101 and len(M.decisions) == 14009 and M.routes() == ["I-26", "I-40", "I-85", "I-95"])
    A = lambda **k: argparse.Namespace(**dict(dict(route="I-40", dir="EB", mm=307, lanes_closed=None, duration=None, queue=None, when=None, weekend=False), **k))
    o = lookup(M, A()); ck("I-40 EB MM 307 is segment DMI40E306-309 and offers its choices", [r["segment"] for r in o["segments"]] == ["DMI40E306-309"] and "1" in o["segments"][0]["lanes_closed_choices"])
    o = lookup(M, A(lanes_closed="1", duration=">0.5-2< hours", queue="Yes", when="2026-12-01 08:00"))
    r = o["segments"][0]
    ck("weekday AM peak, 1 lane, 0.5-2 h, queue past the exit: alternate route I40E283-328/298-309 with sign scenario I40E283-328Open (row 30950)",
       r.get("status") == "response" and "I40E283-328/298-309" in r["answer"] and r["sign_scenario"] == "I40E283-328Open" and r["signs"])
    o = lookup(M, A(lanes_closed="1", duration=">0.5-2< hours", queue="No", when="2026-12-01 02:00"))
    ck("the same at 2 AM with no queue: no ICM response (Overnight, Weekday)", o["segments"][0].get("status") == "no_icm_response" and o["segments"][0]["TimeOfDay"] == "Overnight")
    ck("I-40 WB MM 296 (record 937): no ICM segment", "no ICM segment" in lookup(M, A(dir="WB", mm=296)).get("answer", ""))
    ck("I-26 EB MM 10 is inside the exit-number jump: no ICM segment", "no ICM segment" in lookup(M, A(route="I-26", mm=10)).get("answer", ""))
    ck("I-40 EB MM 312.5 sits on two segments: both shown", [r["label"] for r in lookup(M, A(mm=312.5))["segments"]] == ["312-313", "312-319"])
    ck("I-77 has no segments: said so, not 'unchecked'", "no segments on this route" in lookup(M, A(route="I-77", dir="SB", mm=18)).get("answer", ""))
    print(bad and "%d FAILED" % bad or "ALL PASS"); sys.exit(1 if bad else 0)


def main():
    if sys.argv[1:2] == ["selftest"]: return selftest()
    if sys.argv[1:2] == ["--list"]:
        for s in load().segments: print(s.DMSections, s.Direction, s.label, s.DecisionMatrixId)
        return
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--route", required=True); ap.add_argument("--dir", required=True); ap.add_argument("--mm", type=float, required=True, help="signed mile marker")
    ap.add_argument("--lanes-closed"); ap.add_argument("--duration", help="<0.5 hour, >0.5-2< hours or >2 hours"); ap.add_argument("--queue", help="answer to the segment's queue question: Yes, No or -")
    ap.add_argument("--when", help="incident start, YYYY-MM-DD HH:MM local time"); ap.add_argument("--weekend", action="store_true", help="operator override: treat as weekend")
    ap.add_argument("--json", help="also write the answer to this file")
    a = ap.parse_args(); o = lookup(load(), a); show(o)
    if a.json: json.dump(o, open(a.json, "w"), indent=1)


if __name__ == "__main__":
    main()
