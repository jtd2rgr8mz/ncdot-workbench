// probe 4: map click at each scenario's own point places the same carriageway, LRS and mile marker; form screenshot
const {chromium} = require("playwright"), path = require("path");
(async () => { const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1366, height: 768}}), errs = []; p.on("pageerror", e => errs.push(String(e))); await p.route(/^https?:/, r => r.abort());
  await p.goto("file://" + path.resolve(process.argv[2])); await p.waitForFunction(() => window.__t && window.__t.G && window.__t.G.source === "store", null, {timeout: 180000});
  const r = await p.evaluate(async () => { const t = window.__t, out = [];
    for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) { const s = t.SCEN[i], raw = await t.fetchNetwork(s, t.TRIES[0], {secondary: false}, t.STORED);
      const inc = raw.main.find(f => f.attributes.BeginMp1 <= s.lrs && f.attributes.EndMp1 >= s.lrs), pts = inc.geometry.paths[0], a = inc.attributes;
      let L = 0; for (let k = 1; k < pts.length; k++) L += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
      const want = L * (s.lrs - a.BeginMp1) / (a.EndMp1 - a.BeginMp1); let acc = 0, P = pts[0];
      for (let k = 1; k < pts.length; k++) { const d = Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); if (acc + d >= want) { const u = (want - acc) / d; P = [pts[k - 1][0] + u * (pts[k][0] - pts[k - 1][0]), pts[k - 1][1] + u * (pts[k][1] - pts[k - 1][1])]; break; } acc += d; }
      await t.pickIncident(P); const res = document.getElementById("incres").textContent.replace(/\s+/g, " ");
      out.push([s.id, s.rid, s.lrs, res.slice(0, 170)]); }
    return out; });
  r.forEach(x => console.log(x.join(" | ")));
  await p.evaluate(() => { document.getElementById("inc").open = true; }); await p.selectOption("#incroute", "I-40"); await p.selectOption("#incdir", "Westbound"); await p.fill("#incmm", "303"); await p.fill("#incwhat", "Fallen tree"); await p.fill("#inclanes", "Center and right closed");
  await p.click("#incfind"); await p.screenshot({path: "inc_form.png"});
  console.log("errors", errs.length, errs.slice(0, 3)); await b.close(); })();
