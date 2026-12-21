"""Workbench 1.9.14 (20 Dec 2026, L121): the prebuilt routing graph the page carries, cut down to what the page needs.
Reads the prebuilt graph (proposed/embedded_routing_network_2026-12-15/prebuilt_graph_2026-12-20/prebuilt_graph.json.gz,
made by scripts/prebuild_graph.js from the page's own stored network) and keeps:
  rows     the stored network's row of each piece in the graph, as steps from the previous row
  u, v     the junction at each piece's start and end
  n        the number of junctions
  placed   [junction, tag, x, y] for every junction with a tag (a ramp-crossing end or a bridge split) and every junction
           that does not lie at the first piece end naming it (where a bridge record moved that end to its own junction);
           every other junction lies at the first piece end that names it, in row order, as the join step made it
  crossings, countyJoins, bridgeSplits   the lists the page shows
It checks that the junction points rebuilt this way equal the prebuilt graph's own. gzip, then base64, one line.
Usage: python3 -I scripts/make_prebuilt_embed.py <prebuilt_graph.json.gz> <network_store.b64> <out .b64>"""
import sys, json, gzip, base64, hashlib
src, store_b64, out = sys.argv[1:]
G = json.load(gzip.open(src))
E = json.loads(gzip.decompress(base64.b64decode(open(store_b64).read())))
geom = E["segs"]["geom"]
rows = G["pieces"]; steps = [rows[0]] + [rows[i] - rows[i - 1] for i in range(1, len(rows))]
pos = [None] * len(G["nodes"])
for i, r in enumerate(rows):
    fl = geom[r]; x, y = fl[0], fl[1]; first = (x, y)
    for j in range(2, len(fl), 2): x += fl[j]; y += fl[j + 1]
    for nid, p in ((G["u"][i], first), (G["v"][i], (x, y))):
        if pos[nid] is None: pos[nid] = p
placed = [[i, n[2], n[0], n[1]] for i, n in enumerate(G["nodes"]) if n[2] or pos[i] is None or list(pos[i]) != n[:2]]
for p in placed: pos[p[0]] = (p[2], p[3])
same = all(pos[i] is not None and list(pos[i]) == n[:2] for i, n in enumerate(G["nodes"]))
C = {"v": 1, "version": G["version"], "built": G["built"], "taken": G["taken"], "rows": steps, "u": G["u"], "v_": G["v"], "n": len(G["nodes"]), "placed": placed,
     "crossings": G["crossings"], "countyJoins": G["countyJoins"], "bridgeSplits": G["bridgeSplits"]}
blob = gzip.compress(json.dumps(C, separators=(",", ":")).encode(), 9, mtime=0); b64 = base64.b64encode(blob).decode()
open(out, "w").write(b64 + "\n")
print(f"source {src.rsplit('/', 1)[-1]} sha256 {hashlib.sha256(open(src, 'rb').read()).hexdigest()}")
print(f"pieces {len(rows):,}; junctions {len(G['nodes']):,} ({len(placed):,} placed by position: tagged or moved by a bridge record); junction points rebuilt = prebuilt: {same}")
print(f"gzip {len(blob):,} bytes, sha256 {hashlib.sha256(blob).hexdigest()}; base64 {len(b64):,} characters -> {out.rsplit('/', 1)[-1]}")
sys.exit(0 if same else 1)
