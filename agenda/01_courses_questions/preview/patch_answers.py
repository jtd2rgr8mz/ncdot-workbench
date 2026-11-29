#!/usr/bin/env python3
"""PREVIEW, on top of 1.9.3 (patch_193.py): answer the Courses tab's deciding questions from road data.
A deciding question is answered Yes only when every check below passes; a question any check fails stays open
and says which check failed. A reviewer's own Yes or No always replaces an answer from road data.
  turn questions (m:): the two roads share the junction; no bridge record within 300 ft of it; each one-way segment
    is drawn in the direction of the movement; a ramp named "A To B" names the road on the other side of the turn.
  ramp-direction questions (e:): the ramp is one-way and drawn in the direction of the course.
The evidence (the two roads' runs and the junction) can be shown on the map, and a capture then names it.
Every edit is anchored on exact text of 1.9.3 and fails loudly if the anchor is missing or not unique."""
import sys
src, dst = sys.argv[1], sys.argv[2]
s = open(src, encoding="utf-8").read()

def edit(old, new, label):
    global s
    n = s.count(old)
    assert n == 1, f"{label}: anchor found {n} times"
    s = s.replace(old, new)

edit('const VERSION = "1.9.3";   // 1.9.3 (2026-11-28):',
     'const VERSION = "1.9.4-preview";   // 1.9.4-preview (2026-11-28): deciding questions answered from road data where the roadway runs settle them (shared junction, no bridge record within 300 ft, one-way drawing, "A To B" ramp names), with the evidence on the map. 1.9.3 (2026-11-28):',
     "version")

EV_JS = r'''
// ---------- answers from road data ----------
const AUTO = new Map();   // question id -> the evidence that answered it Yes
let EVQ = null;           // question whose evidence is on the map
const EV_BRIDGE_FT = 300;
const normName = x => String(x || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ")
  .replace(/\b(RD|ROAD|AVE|AVENUE|ST|STREET|BLVD|DR|DRIVE|HWY|PKWY|EXPY|FWY|N|S|E|W|NE|NW|SE|SW|EB|WB|NB|SB|RAMP)\b/g, " ").replace(/\s+/g, " ").trim();
const rampEnds = sn => { const m = /^(.+?) To (.+?)(?: Ramp\b.*)?$/i.exec(String(sn || "")); return m ? {from: m[1], to: m[2]} : null; };
const sameRoad = (name, e) => { const x = normName(name); return !!x && [e.sn, e.rn].some(n => { const y = normName(n); return !!y && (y === x || y.includes(x) || x.includes(y)); }); };
function evidenceFor(q) {
  if (!G || !q.dq) return null; roadRuns();
  const checks = [], notes = [], check = (ok, text) => checks.push({ok, text});
  if (q.id.startsWith("m:")) {
    const [k, ea, eb] = q.id.slice(2).split("|"), A = G.edges.find(e => e.i === +ea), B = G.edges.find(e => e.i === +eb);
    if (!A || !B) return null;
    const node = [A.u, A.v].find(n => String(n.k) === k);
    if (!node || !(B.u === node || B.v === node)) return null;
    const ra = G.runOf.get(A), rb = G.runOf.get(B);
    check(true, `${nm(A)} and ${nm(B)} meet at this junction (${ra.id}, ${rb.id})`);
    // a bridge record matters only if it carries one of these two roads over the other (exact names, case and spacing aside)
    const key = x => String(x || "").toUpperCase().replace(/\s+/g, " ").trim(), is = (list, e) => (list || []).some(n => key(n) && (key(n) === key(e.sn) || key(n) === key(e.rn)));
    const near = (G.bridgeSplits || []).map(x => Object.assign({ft: Math.hypot(x.at[0] - node.p[0], x.at[1] - node.p[1])}, x)).filter(x => x.ft < EV_BRIDGE_FT).sort((a, b) => a.ft - b.ft);
    const under = x => [...(x.over || []), ...(x.rampsBelow || [])];
    const sep = near.find(x => (is(x.with, A) && is(under(x), B)) || (is(x.with, B) && is(under(x), A)));
    const say = x => `bridge ${x.nbr}, ${Math.round(x.ft)} ft away, carries ${x.with.join(" / ")} over ${under(x).join(" / ")}`;
    check(!sep, sep ? say(sep) + ", one of these roads over the other" : near.length ? `no bridge record within ${EV_BRIDGE_FT} ft carries one of these roads over the other (nearest: ${say(near[0])})` : `no bridge record within ${EV_BRIDGE_FT} ft`);
    if (A.one) check(A.v === node, `${nm(A)} is one-way, drawn ${A.v === node ? "toward" : "away from"} the junction`); else notes.push(`${nm(A)} is two-way`);
    if (B.one) check(B.u === node, `${nm(B)} is one-way, drawn ${B.u === node ? "away from" : "toward"} the junction`); else notes.push(`${nm(B)} is two-way`);
    [[A, "to", B], [B, "from", A]].forEach(([R, side, O]) => { if (!link(R.c)) return; const r = rampEnds(R.sn);
      if (!r) { notes.push(`${nm(R)} has no "A To B" name`); return; }
      const ok = sameRoad(r[side], O); check(ok, `the ramp's name "${R.sn}" ${ok ? "names" : "does not name"} ${O.sn || O.rn}`); });
    return {checks, notes, ok: checks.every(c => c.ok), A, B, node, runs: [ra, rb]};
  }
  if (q.id.startsWith("e:")) {
    const [, ei, k] = q.id.split(":"), e = G.edges.find(x => x.i === +ei); if (!e) return null;
    const from = [e.u, e.v].find(n => String(n.k) === k); if (!from) return null;
    if (e.one) check(e.u === from, `${nm(e)} is one-way, drawn ${e.u === from ? "in" : "against"} the direction of the course`);
    else check(false, `${nm(e)} is drawn two-way, so its direction is not in the data`);
    const r = rampEnds(e.sn); if (!r) notes.push(`${nm(e)} has no "A To B" name`); else notes.push(`its name reads from ${r.from} to ${r.to}`);
    return {checks, notes, ok: checks.every(c => c.ok), A: e, B: null, node: from, runs: [G.runOf.get(e)]};
  }
  return null;
}
function autoAnswer() {
  if (!RESULT) return;
  [...AUTO.keys()].forEach(id => { if (answers.get(id) !== "yes") AUTO.delete(id); });
  RESULT.courses.forEach(c => c.qs.forEach(q => { if (!q.dq) return; const ev = evidenceFor(q); if (!ev) return; q.ev = ev;
    if (ev.ok && (!answers.has(q.id) || AUTO.has(q.id))) { answers.set(q.id, "yes"); AUTO.set(q.id, ev); } }));
}
function evNow() { if (!(G && RESULT && EVQ && TAB === "courses")) return null; const c = RESULT.courses[SEL]; const q = c && c.qs.find(x => x.id === EVQ); return q && q.ev ? q : null; }
function evStage(LEG) {
  const q = evNow(); if (!q) return; const ev = q.ev, ov = {pane: "over", interactive: false, lineCap: "round", lineJoin: "round"};
  const cols = ["#d0342c", "#1f5fbf"];
  ev.runs.forEach((r, i) => r && r.edges.forEach(e => L.polyline(lls(e.pts), Object.assign({color: cols[i], weight: 6, opacity: .45}, ov)).addTo(LAY.over)));
  [ev.A, ev.B].forEach((e, i) => { if (!e) return; L.polyline(lls(e.pts), Object.assign({color: "#fff", weight: 13, opacity: .95}, ov)).addTo(LAY.over);
    L.polyline(lls(e.pts), Object.assign({color: cols[i], weight: 9, opacity: 1}, ov)).addTo(LAY.over); });
  L.circleMarker(lls([ev.node.p])[0], {pane: "over", interactive: false, radius: 9, color: "#111", weight: 3, fillColor: "#ffd400", fillOpacity: 1}).addTo(LAY.over);
  LEG.push(["evidence", true, `<i style="border-top:5px solid #d0342c"></i>leaving ${esc(ev.A.sn || ev.A.rn)}` + (ev.B ? ` <i style="border-top:5px solid #1f5fbf"></i>joining ${esc(ev.B.sn || ev.B.rn)}` : "")]);
}
function evFit() { const q = evNow(); if (!q) return; const P = q.ev.node.p, d = 900; fitTo([[P[0] - d, P[1] - d], [P[0] + d, P[1] + d]]); }
function evLabel() { const q = evNow(); if (!q) return ""; return "evidence junction " + q.ev.node.k + " " + q.ev.runs.filter(Boolean).map(r => r.id).join(" "); }
'''
edit('\nconst capLabel = () => {', EV_JS + '\nconst capLabel = () => {', "evidence block")
edit('  if (runLabel()) return "S" + s.id + " " + runLabel();',
     '  if (evLabel()) return "S" + s.id + " " + evLabel();\n  if (runLabel()) return "S" + s.id + " " + runLabel();', "capLabel")

# answer after every search
edit('RESULT.ms = Math.round(performance.now() - t0); SEL = 0;',
     'RESULT.ms = Math.round(performance.now() - t0); SEL = 0; autoAnswer();', "runSearch")

# Courses tab: the evidence under each deciding question
EV_HTML = r'''${q.ev ? `<div class="ev" style="font-size:12px;margin:4px 0 6px;color:${q.ev.ok ? "#1b5e20" : "#8a4b00"}"><b>${AUTO.has(q.id) ? "Answered from road data" : q.ev.ok ? "Road data supports Yes" : "Left open"}:</b> ${q.ev.checks.map(c => (c.ok ? "✓ " : "✗ ") + esc(c.text)).join("; ")}${q.ev.notes.length ? "; " + q.ev.notes.map(esc).join("; ") : ""}. <button class="evb" data-ev="${esc(q.id)}">${EVQ === q.id ? "Hide evidence" : "Show evidence"}</button></div>` : ""}'''
edit('\n      <button data-a="yes" class="${a === "yes" ? "on" : ""}">Yes</button>',
     '\n      ' + EV_HTML + '\n      <button data-a="yes" class="${a === "yes" ? "on" : ""}">Yes</button>', "question html")
edit('out.querySelectorAll(".q button").forEach(b => b.onclick', 'out.querySelectorAll(".q button[data-a]").forEach(b => b.onclick', "answer buttons only")
edit('const id = b.closest(".q").dataset.id, was = answers.get(id);', 'const id = b.closest(".q").dataset.id, was = answers.get(id); AUTO.delete(id);', "reviewer replaces")
edit('  on("find", () => { flash("Searching…");',
     '  out.querySelectorAll(".evb").forEach(b => b.onclick = ev => { ev.stopPropagation(); EVQ = EVQ === b.dataset.ev ? null : b.dataset.ev; render(); evFit(); });\n  on("find", () => { flash("Searching…");', "evidence button")

# map
edit('  runStage(LEG);\n  showLegend(LEG.sort(', '  runStage(LEG); evStage(LEG);\n  showLegend(LEG.sort(', "draw stage")
edit('const STEPNAME = {runs: "Roadway run",', 'const STEPNAME = {evidence: "Evidence", runs: "Roadway run",', "stepname")

# exports: who answered, and on what evidence
edit('answer: answers.get(q.id) || null, at:',
     'answer: answers.get(q.id) || null, answeredBy: answers.has(q.id) ? (AUTO.has(q.id) ? "road data" : "reviewer") : null, evidence: q.ev ? q.ev.checks.map(c => (c.ok ? "pass: " : "fail: ") + c.text).concat(q.ev.notes) : null, at:', "json")
edit('L.push("   " + q.answer.toUpperCase() + ": " + q.text)',
     'L.push("   " + q.answer.toUpperCase() + ": " + q.text + (q.answeredBy === "road data" ? " (answered from road data)" : ""))', "text")

open(dst, "w", encoding="utf-8", newline="").write(s)
print("patched", len(s), "bytes")
