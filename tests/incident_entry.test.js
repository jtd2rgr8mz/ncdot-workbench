// Workbench 1.9.15 (20 Dec 2026, ledger L122): an operator starts from any interstate place, not only the ten scenarios.
// Austin, 20 Dec 2026: the workbench should be a purpose-built operator app; step 1 is "start anywhere".
//  1. the seven scenarios placed by mile-marker signs (#1, 2, 3, 5, 6, 7, 8) come out of the form's mile-marker lookup at the
//     scenario's own RouteID and LRS, to the thousandth of a mile (the same signs and rules as 1.9.6);
//  2. scenarios #1 and #8 typed into "New incident" (route, direction, mile marker, Find, Load incident) give the same search
//     window, courses, quick routes and sign-area signs as the scenario loaded from the list;
//  3. a click on each of the ten scenarios' points on the map places the same RouteID and LRS (and the mile marker where
//     the signs give one);
//  4. a mile marker no sign places is refused with a pointer to the map; a place off the interstate is refused;
//  5. entered incidents are kept in the browser after a reload, and a network file saved for one carries it into a fresh
//     browser.
// Usage: node incident_entry.test.js <workbench page> [<scratch folder>]
const {chromium} = require("playwright"), path = require("path"), fs = require("fs"), os = require("os");
const page_ = process.argv[2], tmp = process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), "inc-"));
let fail = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fail++; };
const SIGNED = {1: ["I-40", "Eastbound", 289], 2: ["I-95", "Northbound", 142], 3: ["I-85", "Southbound", 111], 5: ["I-26", "Eastbound", 44], 6: ["I-77", "Southbound", 18], 7: ["I-95", "Southbound", 10], 8: ["I-40", "Westbound", 303]};
(async () => { const b = await chromium.launch(), errs = []; let ctx = await b.newContext({viewport: {width: 1366, height: 768}}), p = await ctx.newPage();
  const watch = q => { q.on("pageerror", e => errs.push(String(e))); return q.route(/^https?:/, r => r.abort()); };
  const ready = () => p.waitForFunction(() => window.__t && window.__t.G && window.__t.G.source === "store" && window.__t.G.wideState === "done", null, {timeout: 180000});
  await watch(p); await p.goto("file://" + path.resolve(page_)); await ready();
  // 1
  const placed = await p.evaluate(S => Object.entries(S).map(([id, c]) => { const t = window.__t, s = t.SCEN[id - 1], g = t.placeMM(c[0], c[1], c[2]);
    return {id, want: [s.rid, s.lrs], got: g.map(x => [x.rid, x.lrs])}; }), SIGNED);
  placed.forEach(x => ok(x.got.length === 1 && x.got[0][0] === x.want[0] && x.got[0][1] === x.want[1], `#${x.id} ${SIGNED[x.id].join(" ")}: ${JSON.stringify(x.got)} (scenario ${x.want.join(" ")})`));
  // 2
  const snap = () => p.evaluate(() => { const t = window.__t, G = t.G, R = t.RESULT, Q = t.QUICK, mi = ft => +(ft / 5280).toFixed(2), view = q => q && [mi(q.ft), q.path.map(e => e.rn).join(">")];
    return {box: G.raw.box, cw: G.cw && [G.cw.upMi, G.cw.downMi, G.cw.short], courses: R.courses.map(c => [mi(c.len), c.turns, c.legs.map(l => l.nm).join(">")]),
      quick: [Q.normal && mi(Q.normal.ft), view(Q.primary), view(Q.alternate)], signs: (G.wide && G.wide.dms || []).map(d => d.name).sort()}; });
  for (const id of [1, 8]) { const c = SIGNED[id];
    await p.evaluate(i => { document.getElementById("sc").value = i; document.getElementById("sc").dispatchEvent(new Event("change")); }, id - 1);
    await p.waitForFunction(i => window.__t.G && window.__t.G.scen.id === i && window.__t.G.wideState === "done", id, {timeout: 180000}); const a = await snap();
    await p.click("#inc summary"); await p.selectOption("#incroute", c[0]); await p.selectOption("#incdir", c[1]); await p.fill("#incmm", String(c[2])); await p.fill("#incwhat", "test " + id);
    await p.click("#incfind"); await p.click("#incgo");
    await p.waitForFunction(i => window.__t.G && window.__t.G.scen.what === "test " + i && window.__t.G.wideState === "done", id, {timeout: 180000}); const e = await snap();
    const t = await p.evaluate(() => window.__t.G.scen.t);
    ok(JSON.stringify(a) === JSON.stringify(e), `#${id} typed in as "${t}": window, ${e.courses.length} courses, quick routes and ${e.signs.length} sign-area signs as the scenario's`); }
  // 3
  const picks = await p.evaluate(async () => { const t = window.__t, out = [];
    for (const s of t.SCEN.slice(0, 10)) { const raw = await t.fetchNetwork(s, t.TRIES[0], {secondary: false}, t.STORED), f = raw.main.find(x => x.attributes.BeginMp1 <= s.lrs && x.attributes.EndMp1 >= s.lrs), a = f.attributes, pts = f.geometry.paths[0];
      let L = 0; for (let k = 1; k < pts.length; k++) L += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
      let want = L * (s.lrs - a.BeginMp1) / (a.EndMp1 - a.BeginMp1), P = pts[0];
      for (let k = 1; k < pts.length; k++) { const d = Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); if (want <= d) { const u = want / d; P = [pts[k - 1][0] + u * (pts[k][0] - pts[k - 1][0]), pts[k - 1][1] + u * (pts[k][1] - pts[k - 1][1])]; break; } want -= d; }
      await t.pickIncident(P); out.push({id: s.id, rid: s.rid, lrs: s.lrs, text: document.getElementById("incres").textContent}); }
    await t.pickIncident([0, 0]); out.push({off: document.getElementById("incres").textContent}); return out; });
  picks.slice(0, 10).forEach(x => ok(x.text.includes("RouteID " + x.rid + " LRS " + x.lrs) && (!SIGNED[x.id] || x.text.includes(" MM " + SIGNED[x.id][2] + ",")), `#${x.id} clicked on the map: ${x.text.replace(/\s+/g, " ").slice(0, 90)}`));
  ok(/No road with an NCDOT RouteID within 300 ft/.test(picks[10].off), "a click away from any road is refused");   // 1.9.17: a click takes any road, so the refusal names roads
  // 4
  await p.evaluate(() => { document.getElementById("inc").open = true; }); await p.selectOption("#incroute", "I-74"); await p.selectOption("#incdir", "Eastbound"); await p.fill("#incmm", "300"); await p.click("#incfind");
  ok(await p.isDisabled("#incgo") && /do not place I-74 EB MM 300.*On the map/.test(await p.textContent("#incres")), "a mile marker no sign places (I-74 EB MM 300) is refused, pointing to the map");
  // 5
  const raw = await p.evaluate(() => window.__t.SESS && [...window.__t.SESS.values()].map(s => s.G).find(g => g.scen.custom).raw);
  await p.reload(); await ready(); const kept = await p.evaluate(() => window.__t.SCEN.filter(s => s.custom).map(s => s.t));
  ok(kept.length === 2 && /^11 test 1, I-40 EB MM 289 \(Wake\)$/.test(kept[0]) && /^12 test 8, I-40 WB MM 303 \(Wake\)$/.test(kept[1]), "entered incidents kept after a reload: " + kept.join("; "));
  fs.writeFileSync(path.join(tmp, "incident_network.json"), JSON.stringify(raw)); await ctx.close();
  ctx = await b.newContext(); p = await ctx.newPage(); await watch(p); await p.goto("file://" + path.resolve(page_)); await ready();
  await p.setInputFiles("#file", path.join(tmp, "incident_network.json")); await p.waitForFunction(() => window.__t.G && window.__t.G.source === "file", null, {timeout: 120000});
  const f = await p.evaluate(() => [window.__t.G.scen.t, !!window.__t.G.scen.custom, window.__t.G.scen.rid, window.__t.G.scen.lrs]);
  ok(f[1] && /I-40 EB MM 289 \(Wake\)$/.test(f[0]) && f[2] === "10000040092" && f[3] === 6.292, "a network file saved for an incident opens it in a fresh browser: " + f[0]);
  ok(errs.length === 0, "no page errors" + (errs.length ? ": " + errs.slice(0, 3).join(" | ") : ""));
  await b.close(); console.log(fail ? `FAILED ${fail}` : "ALL PASS"); process.exit(fail ? 1 : 0); })();
