// ---------- graph source 4: the prebuilt graph of the stored network (1.9.14, 20 Dec 2026, L121) ----------
// The page carries the junctions of the whole stored network, made once by this page's own join rules (joinNetwork,
// then applyBridgeRecords) with scripts/prebuild_graph.js and cut down by scripts/make_prebuilt_embed.py
// (PREBUILT_B64: gzip, then base64). A load from the stored network takes its junctions from it instead of joining the
// box's pieces anew, so a box gets the same junctions whatever its size: a road crossing a highway near the box edge
// stays apart where the bridge record that shows it lies outside the box, and a junction of several piece ends a little
// more than 6 ft apart is one junction whatever order the pieces come in. Checked on the ten scenarios and both search
// areas (proposed/embedded_routing_network_2026-12-15/prebuilt_graph_2026-12-20/). A live load or a saved file joins its
// own pieces as before (joinNetwork), since NCDOT's pieces may have changed since the store was pulled.
let PREBUILT = null;
async function openPrebuilt() {
  if (PREBUILT) return PREBUILT;
  const E = await openStore(), bin = Uint8Array.from(atob(PREBUILT_B64), ch => ch.charCodeAt(0));
  const J = JSON.parse(await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream("gzip"))).text());
  const idx = new Int32Array(E.segs.n).fill(-1); let r = 0; J.rows.forEach((d, i) => { r += d; idx[r] = i; });
  const pos = new Array(J.n), tag = new Map(); J.placed.forEach(([i, t, x, y]) => { pos[i] = [x, y]; if (t) tag.set(i, t); });
  J.rows.reduce((r, d, i) => { r += d; const fl = E.segs.geom[r]; let x = fl[0], y = fl[1]; const a = [x, y]; for (let j = 2; j < fl.length; j += 2) { x += fl[j]; y += fl[j + 1]; }
    if (!pos[J.u[i]]) pos[J.u[i]] = a; if (!pos[J.v_[i]]) pos[J.v_[i]] = [x, y]; return r; }, 0);
  PREBUILT = {idx, u: J.u, v: J.v_, pos, tag, crossings: J.crossings, countyJoins: J.countyJoins, bridgeSplits: J.bridgeSplits, built: J.built, version: J.version};
  return PREBUILT;
}
// The junctions of a stored box from the prebuilt graph: null when a piece is not one of its rows (then the box is joined anew).
function prebuiltJoin(segs) {
  const P = PREBUILT; if (!P) return null;
  const xpts = f => (f.geometry && f.geometry.paths && f.geometry.paths[0]) || null, made = new Map(), nodes = [], edges = [];
  const nodeOf = id => { let n = made.get(id); if (!n) { n = {k: "p" + id, p: P.pos[id], tag: P.tag.get(id) || "", out: []}; made.set(id, n); nodes.push(n); } return n; };
  for (const f of segs) { const pts = xpts(f); if (!pts || pts.length < 2) continue; const r = ROWOF.get(f), i = r == null ? -1 : P.idx[r]; if (i < 0) return null;
    edges.push(makeEdge(f.attributes, nodeOf(P.u[i]), nodeOf(P.v[i]), pts, edges.length)); }
  const rids = new Set(edges.map(e => e.rid)), at = new Set(nodes.map(n => n.tag + "|" + Math.round(n.p[0]) + "," + Math.round(n.p[1])));
  const xnodes = nodes.filter(n => n.tag.startsWith("#x"));   // a crossing's point is one of the ramp's two ends there, within 6 ft
  return {nodes, edges, countyJoins: [], prebuilt: true,
    crossings: P.crossings.filter(x => rids.has(x.rid) && xnodes.some(n => n.tag === "#x" + x.rid && Math.hypot(n.p[0] - x.at[0], n.p[1] - x.at[1]) <= 7)),
    bridgeSplits: P.bridgeSplits.filter(b => at.has("#bridge" + b.nbr + "|" + b.at[0] + "," + b.at[1]))};
}
