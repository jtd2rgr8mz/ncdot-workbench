"""Reassemble the full pull from javascript_tool result files (CHUNK i name offset len data|END|), check SHA-256
of each gzip part against parts_manifest.json, write the parts. Usage: python3 -I reassemble.py <results dir> <out dir>"""
import json, sys, os, glob, base64, hashlib
rdir, out = sys.argv[1], sys.argv[2]
here = os.path.dirname(os.path.abspath(__file__))
man = json.load(open(os.path.join(here, "parts_manifest.json")))
chunks = {}
for fn in glob.glob(os.path.join(rdir, "*javascript_tool*.txt")):
    try: t = json.load(open(fn))[0]["text"]
    except Exception: continue
    first = t.split("\n", 1)[0]
    if not first.startswith('"CHUNK '): continue
    try: t = json.loads(first)
    except Exception: continue  # truncated read

    h = t.split(" ", 5)
    i, name, off = int(h[1]), h[2], int(h[3])
    if i == 0:  # first read used: CHUNK 0 name offset count data
        data = h[5]
    else:
        n = int(h[4]); data = h[5][:n]; assert h[5][n:n+5] == "|END|", fn
    chunks.setdefault(i, (name, off, data))
assert sorted(chunks) == list(range(man["chunks"])), sorted(chunks)
os.makedirs(out, exist_ok=True)
for name, raw, gzb, b64n, sha in man["parts"]:
    s = "".join(d for (nm, o, d) in sorted((v for v in chunks.values() if v[0] == name), key=lambda v: v[1]))
    assert len(s) == b64n, (name, len(s), b64n)
    b = base64.b64decode(s)
    assert len(b) == gzb and hashlib.sha256(b).hexdigest() == sha, name
    open(os.path.join(out, name + ".json.gz"), "wb").write(b)
    print(name, gzb, sha[:12], "OK")
