// Leading course of each scenario on the page's own positions (stored network, network blocked), with every question,
// the road pieces each sits on, and the course's road pieces: the input to the Claude-review pass.
const {chromium} = require("playwright"), fs = require("fs");
const [page_, out_] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); await p.route(/^https?:/, r => r.abort());
  await p.goto("file://" + page_);
  await p.waitForFunction(() => window.__t && window.__t.G && window.__t.G.source === "store" && window.__t.G.wideState === "done", null, {timeout: 120000});
  const out = [];
  for (let i = 0; i < 10; i++) out.push(await p.evaluate(async i => { const t = window.__t, s = Object.assign({}, t.SCEN[i], {lrsSource: "measured"}); let g, R, Q;
    for (let k = 0; k < t.TRIES.length; k++) { g = t.graphFromFeatures(await t.fetchNetwork(s, t.TRIES[k], {secondary: true}, t.STORED), "store"); t.useGraph(g, "q"); t.runSearch(); R = t.RESULT; Q = t.QUICK; if (Q.primary) break; }
    const E = g.edges, ed = i => { const e = E[+i]; return e && {rid: e.rid, sn: e.sn, rn: e.rn, c: e.c, one: e.one, mp0: e.mp0, mp1: e.mp1}; };
    const c = R.courses[0]; if (!c) return {id: s.id, none: true, labels: R.labels};
    return {id: s.id, lrs: s.lrs, mi: +(c.len / 5280).toFixed(2), legs: c.legs.map(l => l.nm), ncourses: R.courses.length,
      steps: c.steps.map(st => ({rid: st.e.rid, sn: st.e.sn, c: st.e.c, one: st.e.one, mp0: st.e.mp0, mp1: st.e.mp1, fwd: st.from === st.e.u, L: Math.round(st.e.L)})),
      qs: c.qs.map(q => { const parts = q.id.split(/[:|]/); return {id: q.id, dq: q.dq, text: q.text, p: q.p, cam: q.cam && q.cam.name,
        edges: q.id.startsWith("m:") ? [ed(parts[parts.length - 2]), ed(parts[parts.length - 1])] : q.id.startsWith("e:") ? [ed(parts[1])] : []}; })}; }, i));
  fs.writeFileSync(out_, JSON.stringify(out)); await b.close();
  out.forEach(r => console.log("#" + r.id, r.none ? "no course" : r.mi + " mi, " + r.qs.filter(q => q.dq).length + " deciding questions"));
})();
