#!/usr/bin/env python3
"""Patch 1.9.2 -> 1.9.3 of the NCDOT Detour Workbench.
Adds roadway runs (connected components within each route-name + street-name group, as in route_runs.jq)
to the Data tab: pick a run, step through its road segments, click a road line to pick it, and the
existing map capture names each image by the run and segment on screen.
Every edit is anchored on exact text of 1.9.2 and fails loudly if the anchor is missing or not unique."""
import sys
src, dst = sys.argv[1], sys.argv[2]
s = open(src, encoding="utf-8").read()

def edit(old, new, label):
    global s
    n = s.count(old)
    assert n == 1, f"{label}: anchor found {n} times"
    s = s.replace(old, new)

# 1. version
edit('const VERSION = "1.9.2";   // 1.9.2 (2026-11-27):',
     'const VERSION = "1.9.3";   // 1.9.3 (2026-11-28): roadway runs on the Data tab (pick a run, step through its road segments, press a road line to pick it); the map capture names each image by the run and segment on screen. 1.9.2 (2026-11-27):',
     "version")

# 2. runs: built from the graph's own edges, cached on the graph
RUNS_JS = r'''
// ---------- roadway runs ----------
// A run is a connected component of road segments sharing one route name and one street name (the grouping in route_runs.jq).
// Built from the graph's own segments and junctions, so it follows whatever network is loaded. Ids are numbered in the order
// the roadway_runs.csv uses (route name, street name, lowest junction number) so a run can be matched to its row there.
const RUNCLS = c => CLASS[c] || c;
function roadRuns() {
  if (!G) return [];
  if (G.runs) return G.runs;
  const groups = new Map(), nidx = new Map(G.nodes.map((n, i) => [n, i]));
  G.edges.forEach(e => { const k = e.rn + "\u0000" + e.sn; (groups.get(k) || groups.set(k, []).get(k)).push(e); });
  const runs = [];
  groups.forEach(es => {
    const par = new Map(), find = n => { while (par.has(n) && par.get(n) !== n) { par.set(n, par.get(par.get(n))); n = par.get(n); } return n; };
    es.forEach(e => { [e.u, e.v].forEach(n => { if (!par.has(n)) par.set(n, n); }); par.set(find(e.u), find(e.v)); });
    const comp = new Map(); es.forEach(e => { const r = find(e.u); (comp.get(r) || comp.set(r, []).get(r)).push(e); });
    comp.forEach(list => {
      const nodes = new Set(); list.forEach(e => { nodes.add(e.u); nodes.add(e.v); });
      const ft = list.reduce((t, e) => t + e.L, 0), deg = new Map(); list.forEach(e => { deg.set(e.u, (deg.get(e.u) || 0) + 1); deg.set(e.v, (deg.get(e.v) || 0) + 1); });
      const dv = [...deg.values()], shape = dv.every(d => d === 2) ? "loop" : dv.some(d => d > 2) ? "branched" : "chain";
      runs.push({rn: list[0].rn, sn: list[0].sn, c: list[0].c, edges: list.sort((a, b) => a.i - b.i), ft, nodes: nodes.size, shape, nlow: Math.min(...[...nodes].map(n => nidx.get(n)))});
    });
  });
  runs.sort((a, b) => a.rn < b.rn ? -1 : a.rn > b.rn ? 1 : a.sn < b.sn ? -1 : a.sn > b.sn ? 1 : a.nlow - b.nlow);
  runs.forEach((r, n) => { r.n = n + 1; r.id = "roadway_" + String(n + 1).padStart(3, "0"); });
  const byEdge = new Map(); runs.forEach(r => r.edges.forEach(e => byEdge.set(e, r)));
  G.runs = runs; G.runOf = byEdge; G.run = G.run || {r: null, seg: -1};
  return runs;
}
const runName = r => r.id + " · " + (r.rn || "(no route name)") + " — " + (r.sn || "(street name not supplied)");
function runPick(r, seg) { if (!G) return; roadRuns(); G.run.r = r; G.run.seg = seg == null ? -1 : seg; render();
  if (r) fitTo((G.run.seg >= 0 ? [r.edges[G.run.seg]] : r.edges).flatMap(e => e.pts)); }
function runStage(LEG) {
  if (!(G && TAB === "data" && G.run && G.run.r)) return;
  const r = G.run.r, sg = G.run.seg, ov = {pane: "over", interactive: false};
  r.edges.forEach((e, k) => { if (k !== sg) L.polyline(lls(e.pts), Object.assign({color: "#d0342c", weight: 6, opacity: sg >= 0 ? .45 : .9, lineCap: "round", lineJoin: "round"}, ov)).addTo(LAY.over); });
  if (sg >= 0) { const e = r.edges[sg];
    L.polyline(lls(e.pts), Object.assign({color: "#fff", weight: 11, opacity: .95, lineCap: "round", lineJoin: "round"}, ov)).addTo(LAY.over);
    L.polyline(lls(e.pts), Object.assign({color: "#d0342c", weight: 7, opacity: 1, lineCap: "round", lineJoin: "round"}, ov)).addTo(LAY.over); }
  LEG.push(["runs", true, `<i style="border-top:5px solid #d0342c"></i>${esc(r.id)}${sg >= 0 ? ", segment " + (sg + 1) + " of " + r.edges.length : ""}`]);
}
function runLabel() { if (!(G && TAB === "data" && G.run && G.run.r)) return ""; const r = G.run.r, sg = G.run.seg;
  return r.id + " " + [r.rn, r.sn].filter(Boolean).join(" ") + (sg >= 0 ? " seg " + (sg + 1) + " of " + r.edges.length : ""); }
function panelRuns() {
  const runs = roadRuns(), st = G.run, r = st.r, by = new Map();
  runs.forEach(x => (by.get(x.c) || by.set(x.c, []).get(x.c)).push(x));
  const opts = [...by.entries()].sort((a, b) => a[1][0].n - b[1][0].n).map(([c, list]) => `<optgroup label="${esc(RUNCLS(c))}">${list.map(x => `<option value="${x.n}"${r === x ? " selected" : ""}>${esc(runName(x))}</option>`).join("")}</optgroup>`).join("");
  let h = `<details class="sec"><summary>Roadway runs (${runs.length})</summary><p class="note">Connected road segments with the same route name and street name. Pick one to show it on the map, then step through its segments; the capture button names the image by what is shown. Pressing a road line on this tab picks its run and segment.</p>`
    + `<p><select id="runSel" aria-label="Roadway run"><option value="0">None</option>${opts}</select></p>`;
  if (r) { const e = st.seg >= 0 ? r.edges[st.seg] : null, n = r.edges.length;
    h += `<p class="row"><button id="runPrev">◀ Run</button><button id="runNext">Run ▶</button><button id="runClear">Clear</button></p>`
      + `<table><tr><td>Run</td><td>${esc(runName(r))}</td></tr><tr><td>Class</td><td>${esc(RUNCLS(r.c))}</td></tr><tr><td>Segments</td><td>${n}</td></tr><tr><td>Length</td><td>${r.ft.toLocaleString()} ft · ${(r.ft / 5280).toFixed(3)} mi</td></tr><tr><td>Junctions</td><td>${r.nodes}</td></tr><tr><td>Shape</td><td>${r.shape}</td></tr></table>`
      + `<p class="row"><button id="segPrev">◀ Segment</button><button id="segAll">All</button><button id="segNext">Segment ▶</button></p>`
      + (e ? `<table><tr><td>Segment</td><td>${st.seg + 1} of ${n} (segment ${e.i})</td></tr><tr><td>Length</td><td>${e.L.toLocaleString()} ft</td></tr><tr><td>Direction</td><td>${e.one ? "one-way" : "two-way"}</td></tr><tr><td>Junctions</td><td>${esc(String(e.u.k))} → ${esc(String(e.v.k))}</td></tr></table>` : `<p class="note">All ${n} segments shown. Use the segment buttons to show one at a time.</p>`); }
  return h + `</details>`;
}
function bindRuns() {
  const on = (id, f) => { const el = $(id); if (el) el.onclick = f; };
  if (!(G && $("runSel"))) return;
  const runs = roadRuns(), st = G.run, i = runs.indexOf(st.r);
  $("runSel").onchange = ev => { const n = +ev.target.value; runPick(n ? runs[n - 1] : null); };
  on("runPrev", () => runPick(runs[(i + runs.length - 1) % runs.length])); on("runNext", () => runPick(runs[(i + 1) % runs.length]));
  on("runClear", () => runPick(null));
  const nSeg = st.r ? st.r.edges.length : 0;
  on("segPrev", () => runPick(st.r, st.seg <= 0 ? nSeg - 1 : st.seg - 1)); on("segNext", () => runPick(st.r, st.seg + 1 >= nSeg ? 0 : st.seg + 1));
  on("segAll", () => runPick(st.r));
}
'''
edit('\nconst capLabel = () => {', RUNS_JS + '\nconst capLabel = () => {', "runs block")

# 3. capture label: the run on screen
edit('const c = G && RESULT && RESULT.courses[SEL];\n  return "S" + s.id + " " + (TAB === "courses"',
     'const c = G && RESULT && RESULT.courses[SEL];\n  if (runLabel()) return "S" + s.id + " " + runLabel();\n  return "S" + s.id + " " + (TAB === "courses"', "capLabel")

# 4. Data tab section (first thing after the table of counts, before the log)
edit('  return h + `<details class="sec"><summary>Request log</summary>',
     '  if (G) h += panelRuns();\n  return h + `<details class="sec"><summary>Request log</summary>', "panelData")

# 5. wiring after each render
edit('on("copyLog", () => copyText(LOG.join("\\n"), "Log copied"));',
     'bindRuns(); on("copyLog", () => copyText(LOG.join("\\n"), "Log copied"));', "bind")

# 6. draw: the run, above the lines, and its legend row
edit('  showLegend(LEG.sort(', '  runStage(LEG);\n  showLegend(LEG.sort(', "draw stage")
edit('const STEPNAME = {quick: "Shortest",', 'const STEPNAME = {runs: "Roadway run", quick: "Shortest",', "stepname")

# 7. press a road line on the Data tab: pick its run and segment
edit('    l.bindTooltip(`${esc(e.sn || "")} ${esc(e.rn || "")} (${CLASS[e.c] || e.c})',
     '    if (TAB === "data") l.on("click", ev => { L.DomEvent.stopPropagation(ev); const r = (roadRuns(), G.runOf.get(e)); if (r) { G.run.r = r; G.run.seg = r.edges.indexOf(e); OPEN.add("data:Roadway runs (" + G.runs.length + ")"); keepOpen(); render(); } });\n    l.bindTooltip(`${esc(e.sn || "")} ${esc(e.rn || "")} (${CLASS[e.c] || e.c})', "line click")

open(dst, "w", encoding="utf-8", newline="").write(s)
print("patched", len(s), "bytes")
