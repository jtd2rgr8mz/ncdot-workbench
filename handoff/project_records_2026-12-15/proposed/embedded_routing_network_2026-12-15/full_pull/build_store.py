"""Build the compact network store from the verified full-pull parts (uses pilot/compact.py's lossless format).
Usage: python3 -I build_store.py   (run from anywhere; reads parts/, writes network_store_<date>.json.gz + build_store_output.txt)"""
import gzip, json, glob, os, sys, hashlib, base64
here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(here, "..", "pilot"))
from compact import encode, decode
P = os.path.join(here, "parts")
segs = []
for f in sorted(glob.glob(os.path.join(P, "segs_[0-9]*.json.gz")), key=lambda x: int(x.rsplit("_", 1)[1].split(".")[0])):
    segs += json.load(gzip.open(f))
m = json.load(gzip.open(os.path.join(P, "meta_devs_bridges.json.gz")))
inc = json.load(gzip.open(os.path.join(P, "segs_inc_8p5mi.json.gz")))
assert not ({f["attributes"]["OBJECTID"] for f in inc["segs"]} & {f["attributes"]["OBJECTID"] for f in segs})
inc2 = json.load(gzip.open(os.path.join(P, "segs_inc_icm_freeways.json.gz")))
assert not ({f["attributes"]["OBJECTID"] for f in inc2["segs"]} & ({f["attributes"]["OBJECTID"] for f in segs} | {f["attributes"]["OBJECTID"] for f in inc["segs"]}))
inc3 = json.load(gzip.open(os.path.join(P, "segs_inc_primary_statewide.json.gz")))
assert inc3["baseNow"] == len(segs) + len(inc["segs"]) + len(inc2["segs"])
segs = sorted(segs + inc["segs"] + inc2["segs"] + inc3["segs"], key=lambda f: f["attributes"]["OBJECTID"])
assert len({f["attributes"]["OBJECTID"] for f in segs}) == len(segs)
m["meta"]["extent"] = ("roads within 8.5 statute mi of any of the 170 RoadNC Interstates features (maxAllowableOffset 200; "
    "8.5 mi covers every corner of a 6-mile search box), roads within 8.5 mi of the ICM freeway corridors US-52 and US-421 "
    "(Forsyth, Yadkin, Stokes), plus 42 ICM-named US/NC routes whole, plus every primary-class piece (1,2,3,80,81,82) statewide; "
    "all devices; all structures")
m["meta"]["taken_increment_icm_freeways"] = inc2["taken"]
m["meta"]["taken_increment"] = inc["taken"]
store = {"segs": segs, "devs": m["devs"], "bridges": m["bridges"]}
c = encode(store); c["meta"] = m["meta"]
# NCDOT non-system (city) streets named in ICM detours but absent from the state road layer, kept apart from "segs" so the
# workbench's state-road input is unchanged; the search must not choose them on its own (class band, SOP 7.3.1)
ns = json.load(gzip.open(os.path.join(P, "nonsystem_icm_streets.json.gz")))
c["nonsystem"] = ns; m["meta"]["taken_nonsystem"] = ns["taken"]
# every interstate piece at the carriageway query's generalisation (offset 5), to answer the workbench's "main" query
m5 = json.load(gzip.open(os.path.join(P, "main5_interstates.json.gz")))
c["main5"] = m5["main5"]; m["meta"]["taken_main5"] = m5["taken"]
i60 = json.load(gzip.open(os.path.join(P, "ist60_interstates.json.gz")))   # the sign-area carriageway query's generalisation
c["ist60"] = i60["ist60"]; m["meta"]["taken_ist60"] = i60["taken"]; m["meta"]["taken_increment_primary"] = inc3["taken"]
same = json.dumps(decode(c), sort_keys=True) == json.dumps(store, sort_keys=True)
blob = gzip.compress(json.dumps(c, separators=(",", ":")).encode(), 9, mtime=0)
name = "network_store_" + m["meta"]["taken"][:10] + ".json.gz"
open(os.path.join(here, name), "wb").write(blob)
n = len(segs)
lines = [f"taken {m['meta']['taken']}, increments {inc['taken']}, {inc2['taken']}", f"extent {m['meta']['extent']}",
         f"road pieces {n:,}, devices {len(m['devs']):,}, bridges {len(m['bridges']):,}, dictionary strings {len(c['dict']):,}",
         f"round trip identical: {same}",
         f"{name}: {len(blob):,} bytes gzip ({len(blob)/n:.1f} B a road piece), {len(base64.b64encode(blob)):,} as base64",
         f"sha256 {hashlib.sha256(blob).hexdigest()}"]
open(os.path.join(here, "build_store_output.txt"), "w").write("\n".join(lines) + "\n")
print("\n".join(lines))
