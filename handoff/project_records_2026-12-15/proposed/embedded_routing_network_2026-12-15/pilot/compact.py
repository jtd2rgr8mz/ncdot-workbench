"""Compact, lossless encoding of a stored NCDOT road pull (pilot step 3).
segs: attribute columns, strings in one dictionary, geometry as integer deltas.
devs/bridges: attribute columns, strings in the dictionary, x/y kept exactly.
Usage: python3 -I compact.py <pilot .json.gz> <out dir>"""
import gzip, json, sys, base64, hashlib, os

def encode(store):
    D, ix = [], {}
    def s(v):
        if v is None: return -1
        if v not in ix: ix[v] = len(D); D.append(v)
        return ix[v]
    out = {"v": 1, "dict": D}
    for name in ("segs", "devs", "bridges"):
        feats = store[name]
        keys = list(feats[0]["attributes"].keys())
        assert all(list(f["attributes"].keys()) == keys for f in feats)
        kinds = {}
        for k in keys:
            vals = [f["attributes"][k] for f in feats]
            kinds[k] = "s" if any(isinstance(v, str) for v in vals) else "n"
            assert not (kinds[k] == "s" and any(v is not None and not isinstance(v, str) for v in vals))
        cols = {k: [s(f["attributes"][k]) if kinds[k] == "s" else f["attributes"][k] for f in feats] for k in keys}
        rec = {"keys": keys, "kinds": kinds, "cols": cols}
        if name == "segs":
            g = []
            for f in feats:
                (path,) = f["geometry"]["paths"]
                flat = [int(path[0][0]), int(path[0][1])]
                for a, b in zip(path, path[1:]):
                    flat += [int(b[0] - a[0]), int(b[1] - a[1])]
                g.append(flat)
            rec["geom"] = g
        else:
            rec["xy"] = [[f["geometry"]["x"], f["geometry"]["y"]] for f in feats]
        out[name] = rec
    return out

def decode(c):
    D = c["dict"]; res = {}
    for name in ("segs", "devs", "bridges"):
        r = c[name]; n = len(r["cols"][r["keys"][0]]); feats = []
        for i in range(n):
            a = {k: ((None if r["cols"][k][i] == -1 else D[r["cols"][k][i]]) if r["kinds"][k] == "s" else r["cols"][k][i]) for k in r["keys"]}
            if name == "segs":
                fl = r["geom"][i]; x, y = fl[0], fl[1]; pts = [[x, y]]
                for j in range(2, len(fl), 2):
                    x += fl[j]; y += fl[j + 1]; pts.append([x, y])
                feats.append({"attributes": a, "geometry": {"paths": [pts]}})
            else:
                feats.append({"attributes": a, "geometry": {"x": r["xy"][i][0], "y": r["xy"][i][1]}})
        res[name] = feats
    return res

if __name__ == "__main__":
    src, outdir = sys.argv[1], sys.argv[2]
    d = json.load(gzip.open(src)); st = d["store"]
    c = encode(st)
    same = json.dumps(decode(c), sort_keys=True) == json.dumps(st, sort_keys=True)
    raw = json.dumps(st, separators=(",", ":")).encode()
    comp = json.dumps(c, separators=(",", ":")).encode()
    gz = lambda b: gzip.compress(b, 9, mtime=0)
    n = len(st["segs"])
    os.makedirs(outdir, exist_ok=True)
    open(os.path.join(outdir, "store_compact.json.gz"), "wb").write(gz(comp))
    lines = [f"round trip identical: {same}",
             f"pieces {n}, devices {len(st['devs'])}, bridges {len(st['bridges'])}, dictionary strings {len(c['dict'])}",
             f"plain JSON: {len(raw):,} B ({len(raw)/n:.0f} B/piece); gzip {len(gz(raw)):,} B ({len(gz(raw))/n:.1f} B/piece)",
             f"compact JSON: {len(comp):,} B ({len(comp)/n:.0f} B/piece); gzip {len(gz(comp)):,} B ({len(gz(comp))/n:.1f} B/piece); gzip+base64 {len(base64.b64encode(gz(comp))):,} B",
             f"sha256 store_compact.json.gz {hashlib.sha256(gz(comp)).hexdigest()}"]
    print("\n".join(lines))
