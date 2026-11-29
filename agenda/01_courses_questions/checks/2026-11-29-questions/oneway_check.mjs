// The one-way direction check (D17's third check) on every exported question: is each one-way piece the movement uses
// drawn in the direction of the movement? Reads questions_all_scenarios.json and networks_all_scenarios.json from this
// folder and writes oneway_check.json. It answers nothing: the questions file's answers stay null.
//
//   node oneway_check.mjs
//
// A turn "m:<node>|<a>|<b>" leaves on edge a into <node> and joins edge b out of it. A ramp question "e:<edge>:<node>"
// travels <edge> starting at <node>. An edge with one = 1 is drawn one-way from u to v (export_networks.js).
// Per piece: "with" (drawn the way the movement goes), "against" (drawn the other way), "two-way" (not drawn one-way),
// or "unclear" (the piece starts and ends at the node, so the drawing can't say). A question is "against" if any piece is,
// otherwise "unclear" if any piece is, otherwise "with" if any piece is one-way, otherwise "two-way".
import {readFileSync, writeFileSync} from "node:fs";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";
const HERE = dirname(fileURLToPath(import.meta.url));
const Q = JSON.parse(readFileSync(join(HERE, "questions_all_scenarios.json"), "utf8")).questions;
const N = JSON.parse(readFileSync(join(HERE, "networks_all_scenarios.json"), "utf8")).networks;
const nets = new Map(N.map(n => [n.s, new Map(n.edges.map(e => [e.i, e]))]));
// dir: "in" = the movement arrives at the node along this piece; "out" = it leaves the node along it
const piece = (e, node, dir) => {
  if (!e) return {state: "missing"};
  const base = {edge: e.i, rn: e.rn, sn: e.sn, one: e.one, u: e.u, v: e.v};
  if (!e.one) return {...base, state: "two-way"};
  if (e.u === node && e.v === node) return {...base, state: "unclear"};
  const withIt = dir === "in" ? e.v === node : e.u === node, againstIt = dir === "in" ? e.u === node : e.v === node;
  return {...base, state: withIt ? "with" : againstIt ? "against" : "unclear"};
};
const out = [], tally = {};
for (const q of Q) {
  const g = nets.get(q.s); let node, pieces;
  if (q.id.startsWith("m:")) { const [nk, a, b] = q.id.slice(2).split("|"); node = nk; pieces = [piece(g.get(+a), nk, "in"), piece(g.get(+b), nk, "out")]; }
  else { const [, ei, nk] = q.id.split(":"); node = nk; pieces = [piece(g.get(+ei), nk, "out")]; }
  const st = pieces.map(p => p.state);
  const result = st.includes("missing") ? "missing" : st.includes("against") ? "against" : st.includes("unclear") ? "unclear" : st.includes("with") ? "with" : "two-way";
  out.push({s: q.s, id: q.id, kind: q.kind, q: q.q, node, pieces, result});
  const k = `${q.s}`; tally[k] = tally[k] || {with: 0, against: 0, "two-way": 0, unclear: 0, missing: 0}; tally[k][result]++;
}
const total = out.reduce((t, o) => (t[o.result] = (t[o.result] || 0) + 1, t), {});
writeFileSync(join(HERE, "oneway_check.json"), JSON.stringify({rule: "each one-way piece is drawn in the direction of the movement (D17)", total, byScenario: tally, questions: out}, null, 1) + "\n");
console.log(JSON.stringify({total, byScenario: tally}));
