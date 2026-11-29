const {chromium} = require('playwright'), path = require('path'), fs = require('fs');
const [page_, dir] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1440, height: 900}, deviceScaleFactor: 2, timezoneId: 'America/New_York'});
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:/, r => r.abort('namenotresolved'));
  await p.goto('file://' + path.resolve(page_));
  await p.waitForFunction(() => window.__t && window.__t.RESULT, null, {timeout: 60000});
  // unique deciding questions of scenario 1, with the data at each junction
  const qs = await p.evaluate(() => {
    const t = window.__t, G = t.G, runs = roadRuns(), seen = new Map();
    t.RESULT.courses.forEach((c, ci) => c.qs.filter(q => q.dq).forEach(q => {
      if (seen.has(q.id)) { seen.get(q.id).courses.push(ci + 1); return; }
      const [k, ea, eb] = q.id.slice(2).split('|'), A = G.edges.find(x => x.i === +ea), B = G.edges.find(x => x.i === +eb);
      const node = [A.u, A.v].find(n => String(n.k) === k) || [B.u, B.v].find(n => String(n.k) === k);
      const at = G.edges.filter(e => e.u === node || e.v === node).map(e => ({i: e.i, run: G.runOf.get(e).id, rn: e.rn, sn: e.sn, c: e.c, oneWay: e.one,
        drawn: e.v === node ? "into the junction" : "out of the junction", ft: e.L}));
      const near = (G.bridgeSplits || []).filter(s => s.at && Math.hypot(s.at[0] - node.p[0], s.at[1] - node.p[1]) < 300).map(s => ({bridge: s.nbr, with: s.with, over: s.over}));
      seen.set(q.id, {id: q.id, text: q.text, courses: [ci + 1], node: k, p: node.p, fromEdge: A.i, toEdge: B.i,
        fromRun: G.runOf.get(A).id, toRun: G.runOf.get(B).id, atJunction: at, bridgesWithin300ft: near});
    }));
    return [...seen.values()];
  });
  for (let n = 0; n < qs.length; n++) {
    const q = qs[n];
    await p.evaluate(q => {
      const G = window.__t.G, runs = roadRuns(), byId = new Map(runs.map(r => [r.id, r]));
      if (window.__ev) window.__ev.remove(); const g = window.__ev = L.layerGroup().addTo(MAP);
      const line = (pts, o) => L.polyline(lls(pts), Object.assign({lineCap: "round", lineJoin: "round", interactive: false}, o)).addTo(g);
      byId.get(q.fromRun).edges.forEach(e => line(e.pts, {color: "#d0342c", weight: 6, opacity: .55}));
      byId.get(q.toRun).edges.forEach(e => line(e.pts, {color: "#1f5fbf", weight: 6, opacity: .55}));
      const A = G.edges.find(x => x.i === q.fromEdge), B = G.edges.find(x => x.i === q.toEdge);
      line(A.pts, {color: "#d0342c", weight: 10, opacity: 1}); line(B.pts, {color: "#1f5fbf", weight: 10, opacity: 1});
      L.circleMarker(lls([q.p])[0], {radius: 9, color: "#111", weight: 3, fillColor: "#ffd400", fillOpacity: 1}).addTo(g);
      const tag = (e, txt, col) => { const m = e.pts[Math.floor(e.pts.length / 2)]; L.tooltip({permanent: true, direction: "top", className: ""}).setLatLng(lls([m])[0]).setContent(`<b style="color:${col}">${txt}</b>`).addTo(g); };
      tag(A, "leaving: " + (A.sn || A.rn), "#d0342c"); tag(B, "joining: " + (B.sn || B.rn), "#1f5fbf");
      const span = 900, P = q.p; fitTo([[P[0] - span, P[1] - span], [P[0] + span, P[1] + span]]);
    }, q);
    await p.waitForTimeout(700);
    await p.locator('#map').screenshot({path: `${dir}/q${n + 1}.png`});
  }
  fs.writeFileSync(`${dir}/questions.json`, JSON.stringify(qs, null, 1));
  console.log(JSON.stringify({n: qs.length, errs}));
  await b.close();
})();
