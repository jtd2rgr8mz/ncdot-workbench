"""Check 3 (run 15 Dec 2026): can every ICM detour be followed on the stored roads?
For each row of icm_engine/data/tblAltDetourRouteInfo.csv: locate the detour's first exit on its corridor (exit number
from the row id, exit measure from NCDOT HighwayExitsER as read on 14 Dec, point from the store), then look for every
road the TurnByTurn text names (numbered routes, and street names with a street-type word) among the store's pieces
within 20 mi of that exit. A road named in the text but absent there is reported. This tests presence near the
detour, not the full turn sequence (that needs the graph; see README). Usage: python3 -I check_icm_detours.py"""
import csv, gzip, json, math, os, re, sys, collections, difflib
here = os.path.dirname(os.path.abspath(__file__)); K = os.path.join(here, "..", "..", "..")
sys.path.insert(0, os.path.join(here, "..", "pilot"))
from compact import decode
_c = json.load(gzip.open(os.path.join(here, "network_store_2026-12-15.json.gz")))
st = decode(_c)["segs"]; ns = _c.get("nonsystem", {"routes": [], "labels": []})
ex = json.load(open(os.path.join(K, "proposed", "live_data_review_2026-12-14", "checks", "agol_exits_and_interstate_mile_markers_2026-12-14.json")))["ex"]
rows = list(csv.DictReader(open(os.path.join(K, "icm_engine", "data", "tblAltDetourRouteInfo.csv"), newline="")))
# NCDOT StreetName abbreviations (read from the store: BV, PW/PY, AV, ...); both sides are reduced to one form
ABBR = [(".", ""), ("-", " "), ("STREET", "ST"), ("ROAD", "RD"), ("AVENUE", "AV"), ("AVE", "AV"), ("PARKWAY", "PW"), ("PKWY", "PW"),
        ("PY", "PW"), ("DRIVE", "DR"), ("BOULEVARD", "BV"), ("BLVD", "BV"), ("LANE", "LN"), ("HIGHWAY", "HWY"), ("CROSSROADS", "CROSSRDS"),
        ("TRAIL", "TR"), ("TRL", "TR")]
def nm(s):
    s = " " + (s or "").upper() + " "
    for a, b in ABBR: s = re.sub(r"(?<=[ ])" + re.escape(a) + r"(?=[ ])", b, s) if a.isalpha() else s.replace(a, b)
    s = re.sub(r"\s+", " ", s).strip()
    s = re.sub(r"^(USE|THE) ", "", s)       # words the text puts before a name ("right on Use Cox Rd")
    return re.sub(r"^(N|S|E|W|NORTH|SOUTH|EAST|WEST) ", "", s)   # a leading direction is often left off in the text
CLS = {"I": "1", "US": "2", "NC": "3"}
def routes_of(a):
    out = {(a["RouteClass"], (a["RouteName"] or "").split("-")[-1])}
    for k in range(2, 7):
        if a.get(f"Route{k}Class") and a.get(f"Route{k}Number"): out.add((str(a[f"Route{k}Class"]), str(int(a[f"Route{k}Number"]))))
    return out
pieces = []
for f in st:
    a = f["attributes"]; p = f["geometry"]["paths"][0]
    pieces.append((p[len(p)//2], {(c, n.lstrip("0")) for c, n in routes_of(a)}, nm(a["StreetName"]), a))
lab = {}
for l in ns["labels"]: lab.setdefault(l["attributes"]["RouteID"], set()).add(l["attributes"]["FullName"])
for r in ns["routes"]:
    p = r["geometry"]["paths"][0]
    for name in lab.get(r["attributes"]["MilePoint_ID"], []): pieces.append(([p[len(p)//2][0], p[len(p)//2][1]], set(), nm(name), r["attributes"]))
def locate(route, num, exit_label):
    cls = CLS[route]
    cands = [e for e in ex if e[0][0] == cls and int(e[0][3:8]) == int(num) and re.match(r"\d+", str(e[2] or "")) and re.match(r"\d+", str(e[2])).group() == re.match(r"\d+", exit_label).group()]
    for e in cands:
        for f in st:
            a = f["attributes"]
            if a["RouteID"] == e[0] and a["BeginMp1"] <= e[1] <= a["EndMp1"]: return f["geometry"]["paths"][0][0], e
    return None, None
RT = re.compile(r"\b(I|US|NC)[- ]?(\d{1,3})\b")
STT = r"(?:Street|St|Road|Rd|Avenue|Ave|Parkway|Pkwy|Drive|Dr|Boulevard|Blvd|Lane|Ln|Highway|Hwy|Way|Expressway|Pike|Trail|Trl|Circle|Cir)\b\.?"
SN = re.compile(r"\b(?:onto|on|to|Follow|left on|right on)\s+((?:[NSEW]\.? )?(?:[A-Z][\w'.-]*\s){1,4}?" + STT + ")")
R, RR = 20 * 5280, 60 * 5280   # streets within 20 mi of the exit; numbered routes within 60 mi (alternates run far)
res = collections.Counter(); misses = []
for r in rows:
    m = re.match(r"(I|US)-?(\d+)([NSEW])(\d+[A-Z]?)", r["AltDetourRoute"])
    if not m: res["row id not parsed"] += 1; misses.append((r["AltDetourRoute"], "row id not parsed", "")); continue
    P, e = locate(m.group(1), m.group(2), m.group(4))
    if P is None: res["exit not found"] += 1; misses.append((r["AltDetourRoute"], "exit not located", m.group(4))); continue
    d = [(math.hypot(x[0][0]-P[0], x[0][1]-P[1]), x) for x in pieces]
    have_r = set().union(*(x[1] for dd, x in d if dd <= RR)); have_s = {x[2] for dd, x in d if dd <= R}
    text = r["TurnByTurn"]
    ok = True
    for c, n in {(CLS[a], b) for a, b in RT.findall(text)}:
        if (c, n) not in have_r: ok = False; misses.append((r["AltDetourRoute"], "route not within 60 mi", f"{c}:{n}"))
    for s in {nm(x) for x in SN.findall(text)}:
        if s in have_s or any(s in h for h in have_s if len(s) > 5): continue
        close = difflib.get_close_matches(s, list(have_s), 1, 0.88)
        if close: res["street spelled differently (accepted)"] += 1; misses.append((r["AltDetourRoute"], "street spelled differently", f"{s} ~ {close[0]}")); continue
        ok = False; misses.append((r["AltDetourRoute"], "street not within 20 mi", s))
    res["all named roads found" if ok else "something missing"] += 1
print(f"rows {len(rows)}: " + ", ".join(f"{k} {v}" for k, v in res.items()))
for x in misses: print("  ", " | ".join(x))
