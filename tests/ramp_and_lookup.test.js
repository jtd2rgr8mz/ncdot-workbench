// Workbench 1.9.20 (23 Dec 2026): the four changes from testing the "Duplicate jq coordinate positions" handoff. On the ten
// scenarios of the network stored in the page, with NCDOT's answers recorded 17-20 Dec (tests/roaddata_stub.js):
//  1. ramp wording: of the 18 movements 1.9.19 worded "continue straight", the 16 whose ramp leaves or joins at the right side of the
//     road say "bear right" (each checked on aerial imagery 23 Dec); Reames Rd to the I-77 ramp, straight across Sunset Rd, and
//     Brier Creek Pkwy to Globe Rd, no ramp, still say "continue straight"; with the map mirrored, the same 16 say "bear left";
//     every other movement has turnAt's own wording, so nothing else moved;
//  2. a failed look-up is asked for again: by a new search, by the connection returning and by "Try again"; the ordinance and
//     clearance sources each on their own (1.9.19 never asked for them again until the incident was reopened); no row is kept twice;
//  3. a failure is lookup_status "failed" with its reason in lookup_error, and evidence is null; what was read keeps its evidence;
//  4. also_in_detours names exactly the other detours whose own detour_road lines share a line piece with this one.
// Usage: node ramp_and_lookup.test.js <workbench page>
const {chromium} = require("playwright"), path = require("path"), stub = require("./roaddata_stub.js");
let fail = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fail++; };
const RIGHT = ["1 the ramp > N Harrison Ave", "1 Chapel Hill Rd > the ramp (Chapel Hill Rd To I 40 Ramp EB)", "2 N Halifax Rd > the ramp", "4 the ramp (I 440 Exit 2 Ramp EB) > Western Blvd", "4 Glenwood Ave > the ramp (Glenwood Ave To I 440 Ramp EB)", "4 the ramp > Hillsborough St",
  "5 Four Seasons Blvd > the ramp (Ramp)", "5 Four Seasons Blvd > the ramp (Ramp)", "8 the ramp (I 40 Exit 306 Ramp WB) > US 70 Hwy W", "8 the ramp (I 40 Exit 306 Ramp WB) > US 70 Hwy E", "9 the ramp (I 540 Exit 2 Ramp WB) > Aviation Pkwy", "9 the ramp (I 540 Exit 4 Ramp WB) > Glenwood Ave",
  "10 the ramp (US 29 On Ramp) > US-29", "10 US-29 > the ramp (Off Ramp I-85 S)", "10 the ramp (Off Ramp) > US-29", "10 High Point Rd > the ramp"];
const STRAIGHT = ["6 Reames Rd > the ramp (S I-77 Exit 16 Ra SB)", "9 Brier Creek Pkwy > Globe Rd"];
(async () => { const b = await chromium.launch(), errs = []; const net = {mode: "up", n: 0};   // up, down (nothing answers), side (only the ordinances and clearances fail)
  const p = await b.newPage(); p.on("pageerror", e => errs.push(String(e)));
  await p.route(/^https?:/, r => { const u = r.request().url(), body = net.mode === "down" ? null : stub.handle(u, net.mode === "side" ? {nctnDown: true, lowDown: true} : undefined); if (/NCTN_Truck|PIMSNetwork|RoadNC_RoadData|NCDOT_Structures/.test(u)) net.n++;
    if (body) r.fulfill({status: 200, contentType: "application/json", headers: {"access-control-allow-origin": "*"}, body: JSON.stringify(body)}); else r.abort(); });
  await p.goto("file://" + path.resolve(process.argv[2])); await p.waitForFunction(() => window.__t && window.__t.G, null, {timeout: 60000});
  const settle = i => p.waitForFunction(i => { const G = window.__t.G; return G && G.scen.id === i + 1 && G.wideState === "done" && window.__t.RESULT && G.qd && !G.qd.pending && !G.lookBusy; }, i, {timeout: 60000}).then(() => p.waitForTimeout(100));
  const load = async i => { await p.evaluate(i => window.__t.loadStored(i), i); await settle(i); };
  // 1 and 4
  const M = [], A = []; await settle(0);
  for (let i = 0; i < 10; i++) { await load(i);
    M.push(...await p.evaluate(() => { const t = window.__t, G = t.G, seen = new Set(), Q = t.RESULT.courses.flatMap(c => c.qs).filter(q => q.id.startsWith("m:") && !seen.has(q.id) && seen.add(q.id)), w = q => t.moveAt(q.ctx.a, q.ctx.aFrom, q.ctx.b, q.ctx.bFrom).dir, base = q => t.turnAt(q.ctx.a, q.ctx.aFrom, q.ctx.b, q.ctx.bFrom).dir;
      const out = Q.map(q => ({k: G.scen.id + " " + q.text.replace(/^Can traffic on (.*) (continue straight|bear right|bear left|turn left|turn right|make a U-turn) onto (.*) here\?$/, "$1 > $3"), dir: w(q), base: base(q), text: q.text}));
      const flip = () => { const done = new Set(); G.edges.forEach(e => [...e.pts, e.u.p, e.v.p].forEach(x => { if (!done.has(x)) { done.add(x); x[0] = -x[0]; } })); }; flip(); Q.forEach((q, k) => { out[k].mirror = w(q); }); flip(); return out; }));
    A.push(...await p.evaluate(() => { const g = window.__t.resultGeoJSON(), R = g.features.filter(f => f.properties.layer === "detour_road"), pcs = f => { const c = f.geometry.coordinates; return c.slice(1).map((x, i) => [c[i].join(), x.join()].sort().join("|")); }, by = new Map();
      R.forEach(f => pcs(f).forEach(k => (by.get(k) || by.set(k, new Set()).get(k)).add(f.properties.detour)));
      return R.map(f => { const o = new Set(pcs(f).flatMap(k => [...by.get(k)])); o.delete(f.properties.detour); return {want: [...o].sort((a, b) => a - b).join(", ") || null, got: f.properties.also_in_detours}; }); })); }
  const was = M.filter(m => m.base === "continue straight"), names = d => was.filter(m => m.dir === d).map(m => m.k).sort();
  ok(was.length === 18 && JSON.stringify(names("bear right")) === JSON.stringify([...RIGHT].sort()), "16 ramps at the right side of the road say \"bear right\" (" + names("bear right").length + " of " + was.length + ")");
  ok(JSON.stringify(names("continue straight")) === JSON.stringify([...STRAIGHT].sort()), "still \"continue straight\": " + names("continue straight").join("; "));
  ok(was.every(m => m.mirror === (m.dir === "bear right" ? "bear left" : "continue straight")), "with the map mirrored the same 16 say \"bear left\"");
  ok(M.length === 92 && M.filter(m => m.base !== "continue straight").every(m => m.dir === m.base) && M.every(m => m.text.includes(" " + m.dir + " onto ")), "the other " + (M.length - was.length) + " movements keep their wording, and every question says its own");
  ok(A.length > 0 && A.every(x => x.want === x.got), "also_in_detours is right on all " + A.length + " road pieces (" + A.filter(x => x.got).length + " shared)");
  // 2 and 3
  const look = () => p.evaluate(() => { const t = window.__t, G = t.G, D = G.qd, j = t.resultJSON(), g = t.resultGeoJSON(), Q = j.courses.flatMap(c => c.questions), n = s => Q.filter(q => q.lookupStatus === s).length, rows = [D.l16, D.l22, D.l23, D.l27, D.l9, D.l13, D.posted, D.low, D.nctn].map(m => [...m.values()].reduce((a, r) => a + r.length, 0)).join();
    return {st: [D.state, D.lowState, D.nctnState].join(), open: Q.filter(q => !q.answer).length, failed: n("failed"), clean: Q.filter(q => q.lookupStatus === "failed").every(q => q.evidence === null && /could not be reached/.test(q.lookupError)), read: Q.filter(q => q.lookupStatus === "answered").every(q => q.evidence && q.lookupError === null),
      leak: /"evidence":"[^"]*(could not be reached|not looked up|Looking up)/.test(JSON.stringify([j, g])), geo: g.features.filter(f => f.properties.layer === "detour_question" && f.properties.lookup_status === "failed").length, btn: !!document.getElementById("again"), rows}; });
  const idle = () => p.waitForFunction(() => !window.__t.G.lookBusy && !window.__t.G.qd.pending).then(() => p.waitForTimeout(100));
  // reopening keeps what was read, so each case drops it and starts as an incident just opened
  const fresh = async mode => { net.mode = mode; await p.evaluate(() => { const G = window.__t.G; G.qd = null; G.auto = null; G.autoNote = null; G.autoLook = null; window.__t.runSearch(); }); await p.waitForFunction(() => window.__t.G.qd); await idle(); await p.evaluate(() => window.__t.render()); return look(); };
  await load(0); const good = await fresh("up"); ok(good.st === "live,live,live" && !good.failed && !good.btn && good.read && !good.open, "all read: no failure, no button, every question answered with its evidence");
  const retry = {"a new search": () => p.evaluate(() => { window.__t.runSearch(); }), "the connection returning": () => p.evaluate(() => { window.dispatchEvent(new Event("online")); }), "\"Try again\"": () => p.click("#again")};
  for (const mode of ["side", "down"]) for (const [name, act] of Object.entries(retry)) { const x = await fresh(mode), what = mode === "side" ? "ordinances and clearances unreachable" : "NCDOT unreachable";
    const okBad = x.failed > 0 && x.clean && x.read && !x.leak && x.btn && (mode === "side" ? x.st === "live,failed,failed" : x.st.startsWith("failed") && x.geo > 0);
    net.mode = "up"; await act(); await p.waitForTimeout(50); await idle(); const y = await look();
    ok(okBad && y.st === good.st && y.open === good.open && !y.failed && !y.btn && y.rows === good.rows, `${what}: ${x.failed} questions "failed" with no evidence; ${name} answers them, no row twice` + (okBad ? "" : " BAD " + JSON.stringify(x)) + (y.rows === good.rows ? "" : " ROWS " + y.rows + " / " + good.rows + JSON.stringify(y))); }
  const x = await fresh("side"); await p.click("#again"); await p.waitForTimeout(50); await idle(); const z = await look(); ok(z.st === x.st && z.failed === x.failed && z.btn, "still unreachable: the button stays and the questions stay open");
  net.mode = "up"; await p.click("#again"); await p.waitForTimeout(50); await idle(); net.n = 0; await p.evaluate(() => { window.__t.runSearch(); window.dispatchEvent(new Event("online")); }); await p.waitForTimeout(200); ok(net.n === 0, "nothing is asked for again once it has been read");
  ok(!errs.length, "no page errors" + (errs.length ? ": " + errs[0] : "")); await b.close(); console.log(fail ? "FAILED " + fail : "ALL PASS"); process.exit(fail ? 1 : 0); })();
