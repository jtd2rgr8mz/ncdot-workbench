// Workbench 1.9.11 (20 Dec 2026, ledger L115): the truck question checks the clearance under every structure over the course.
// Austin, 20 Dec 2026: check whether the workbench's "turn radii and clearances are not in NCDOT's data" holds against gis11.
// Clearance is served (NCDOTApp_PIMSPub/NCDOT_PIMSNetworkSourceUploaded layer 3, 2 Mar 2021); every row statewide under
// 13 ft 6 in was recorded live 20 Dec (tests/fixtures/roaddata/clearance_ncdot_pims_2026-12-20.json, via tests/roaddata_stub.js).
//  1. the ten scenarios: no recorded low structure lies over any course, so every truck answer is as in 1.9.10 (the 5 NOs of
//     scenarios 5 and 8 stay, nothing new); each YES now says no structure over the course is lower than 13 ft 6 in, gives
//     the 2021 date, and no longer says clearances are not in NCDOT's data;
//  2. a low structure added over a piece of scenario 1's first course (12.25 ft) makes the truck question NO, naming the
//     structure, 12 ft 3 in, the 13 ft 6 in legal height and the 2021 source; one at 13.5 ft or more is not a NO;
//  3. with the 2021 source unreachable the truck question stays open and says so.
// Usage: node truck_clearance.test.js <workbench page>
const {chromium} = require("playwright"), path = require("path"), stub = require("./roaddata_stub.js");
const page_ = process.argv[2];
let fail = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fail++; };
async function open(b, extra) { const p = await b.newPage(), errs = []; p.on("pageerror", e => errs.push(String(e)));
  await p.route(/^https?:/, r => { const body = stub.handle(r.request().url(), extra); if (body) r.fulfill({status: 200, contentType: "application/json", headers: {"access-control-allow-origin": "*"}, body: JSON.stringify(body)}); else r.abort(); });
  await p.goto("file://" + path.resolve(page_)); await p.waitForFunction(() => window.__t && window.__t.G && window.__t.G.source === "store", null, {timeout: 120000}); return {p, errs}; }
const settle = (p, i) => p.waitForFunction(i => { const t = window.__t, G = t.G; return G && G.scen.id === i + 1 && G.wideState === "done" && t.RESULT && G.qd && G.qd.state !== "reading" && !G.qd.pending; }, i, {timeout: 120000}).then(() => p.waitForTimeout(250));
const trucks = p => p.evaluate(() => { const t = window.__t, G = t.G; return t.RESULT.courses.map(c => c.qs.find(q => q.id.startsWith("c:truck"))).filter(Boolean).map(q => ({a: t.answerOf(q.id), how: G.auto.get(q.id) ? G.auto.get(q.id).how : "", note: G.autoNote.get(q.id) || ""})); });
(async () => {
  const b = await chromium.launch();
  let {p, errs} = await open(b); const all = [];
  for (let i = 0; i < 10; i++) { await p.evaluate(i => window.__t.loadStored(i), i); await settle(p, i); (await trucks(p)).forEach(x => all.push(Object.assign({s: i + 1}, x))); }
  const no = all.filter(x => x.a === "no"), yes = all.filter(x => x.a === "yes");
  ok(all.length === 34 && no.length === 5 && no.every(x => x.s === 5 || x.s === 8) && !no.some(x => /13 ft 6 in/.test(x.how)), `ten scenarios: 34 truck questions, the same 5 NOs (scenarios 5 and 8), none from clearance (${all.length}, ${no.length})`);
  ok(yes.length === 29 && yes.every(x => /no structure over them lower than 13 ft 6 in \(NCDOT routing source of 2 Mar 2021\)/.test(x.how)), "ten scenarios: every YES says no structure over the course is lower than 13 ft 6 in and gives the 2021 date");
  ok(!all.some(x => /clearances are not in NCDOT/.test(x.how)), "no answer says clearances are not in NCDOT's data");
  ok(yes.every(x => /Temporary work zone limits are not read: they are in DriveNC's WZDx feed, which needs a developer key\.$/.test(x.how)), "every YES says temporary work zone limits (DriveNC's WZDx feed) are not read (20 Dec, L116)");
  ok(errs.length === 0, "ten scenarios: no page errors" + (errs.length ? ": " + errs[0] : "")); await p.close();
  ({p} = await open(b)); await settle(p, 0);
  const pc = await p.evaluate(() => { const t = window.__t, q = t.RESULT.courses[0].qs.find(q => q.id.startsWith("c:truck")), e = q.ctx.pieces.find(e => /^\d{11}$/.test(e.rid || "") && e.mp0 != null); return {rid: e.rid, m: (e.mp0 + e.mp1) / 2}; });
  await p.close();
  ({p, errs} = await open(b, {low: [{BRDG_NBR: "TEST99", F_CARRIED: "TEST RR", FTR_INTRSC: "TEST", UNDERRTE_I: pc.rid, UNDER_MP: pc.m, MIN_VERT_UND_CLR: 12.25}]})); await settle(p, 0);
  let t = (await trucks(p))[0];
  ok(t.a === "no" && /TEST RR \(structure TEST99\)/.test(t.how) && /12 ft 3 in under it/.test(t.how) && /13 ft 6 in legal height/.test(t.how) && /2 Mar 2021/.test(t.how), "a 12.25 ft structure over the course is a NO naming it, 12 ft 3 in, the legal height and the 2021 source");
  ok(errs.length === 0, "low structure: no page errors"); await p.close();
  ({p, errs} = await open(b, {low: [{BRDG_NBR: "TEST98", F_CARRIED: "TEST RR", FTR_INTRSC: "TEST", UNDERRTE_I: pc.rid, UNDER_MP: pc.m, MIN_VERT_UND_CLR: 13.5}]})); await settle(p, 0);
  t = (await trucks(p))[0];
  ok(t.a !== "no" || !/TEST98/.test(t.how), "a 13.5 ft structure is not a NO"); await p.close();
  ({p, errs} = await open(b, {lowDown: true})); await settle(p, 0);
  t = (await trucks(p))[0];
  ok(t.a === null && /bridge clearances \(2021 routing source\) could not be reached/.test(t.note), "2021 source unreachable: the truck question stays open and says so");
  await p.close(); await b.close();
  console.log(fail ? "FAILED " + fail : "ALL PASS"); process.exit(fail ? 1 : 0);
})();
