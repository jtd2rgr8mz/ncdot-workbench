// Workbench 1.9.17 (20 Dec 2026, ledger L124): a new incident is placed and detoured on any road, not only an interstate.
// Austin, 20 Dec 2026: 'I input "NC-540 to NC-54" should identify the NC-540 / Triangle Expressway ... meets NC-54 in western
// Cary/RTP at Exit 69'. His example stands for the method: every route class and every usual phrasing. On the network and
// the tables stored in the page (nothing is fetched):
//  1. "NC-540 to NC-54" gives NC-540 where NC-54 crosses it, both directions offered, each named exit 69 from NCDOT's exit
//     table; the eastbound place is the exit table's own point (measure 32.541 on RouteID 30000540092 as the store measures it);
//  2. the same place is found from every phrasing: "at", "&", "/", "@", "near", "x", "and", the exit number, the route
//     written "NC 540" or "NC540", the direction as EB, east, eastbound, before or after the route;
//  3. other route classes and streets: a US freeway, a US surface road by its street name, a secondary road by its street
//     name, an undivided road in both directions, an exit and a mile marker off the interstates, a bypass NCDOT does not
//     record, a road that does not meet the route, words with no road in them;
//  4. interstates read as in 1.9.16 (the same places as operator_flow.test.js checks);
//  5. the incidents load and get a detour: NC-540 is treated as a freeway (left and rejoined by ramps, the carriageway
//     followed onto I-540), Capital Blvd as a surface road (left at a junction), Six Forks Rd northbound against its
//     county route's measure; the turn-by-turn starts by leaving the incident's own route and ends by rejoining it;
//  6. a map click on a road that is not an interstate offers its directions.
// Usage: node any_route.test.js <workbench page>
const {chromium} = require("playwright"), path = require("path");
const page_ = process.argv[2];
let fail = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fail++; };
(async () => { const b = await chromium.launch(), ctx = await b.newContext({viewport: {width: 1366, height: 768}}), p = await ctx.newPage(), errs = [];
  p.on("pageerror", e => errs.push(String(e))); await ctx.route(/^https?:/, r => r.abort());
  await p.goto("file://" + path.resolve(page_)); await p.waitForFunction(() => window.__t && window.__t.G && window.__t.RESULT, null, {timeout: 180000});
  const place = ws => p.evaluate(async ws => { const o = {}; for (const w of ws) { const r = await window.__t.placeWords(w).catch(e => ({err: "THROW " + e.message})); o[w] = r.err ? {err: r.err} : {note: r.note || "", f: r.found.map(f => ({route: f.route, dir: f.dir, rid: f.rid, lrs: f.lrs, mm: f.mm, place: f.place, county: f.county, against: !!f.against, how: f.how}))}; } return o; }, ws);
  const near = (f, rid, lrs, tol) => f && f.rid === rid && Math.abs(f.lrs - lrs) <= (tol == null ? 0.02 : tol);
  // 1
  const A = (await place(["NC-540 to NC-54"]))["NC-540 to NC-54"], eb = (A.f || []).find(f => f.dir === "Eastbound"), wb = (A.f || []).find(f => f.dir === "Westbound");
  ok(!A.err && A.f.length === 2 && eb && wb, '"NC-540 to NC-54" is found, each direction offered' + (A.err ? ": " + A.err : ""));
  ok(eb && near(eb, "30000540092", 32.541) && /exit 69/.test(eb.place) && eb.county === "Wake" && eb.mm === 69, "eastbound: RouteID 30000540092 at 32.541 (the exit table's point for exit 69), Wake County, mile marker 69 by NCDOT's signs");
  ok(wb && near(wb, "30600540092", 0.67) && /exit 69/.test(wb.place), "westbound: RouteID 30600540092 at 0.67, named exit 69 (NC-54, Cary, Chapel Hill)");
  ok(/No direction was given/.test(A.note || ""), "the answer says no direction was given and asks for a pick");
  // 2
  const same = ["NC-540 at NC-54", "NC-540 & NC-54", "NC-540/NC-54", "NC-540 @ NC-54", "NC-540 near NC-54", "NC-540 x NC-54", "NC-540 and NC-54", "NC 540 to NC 54", "NC540 to NC54", "nc-540 at nc-54", "NC-540 EB at NC-54", "NC-540 east at NC-54", "NC-540 eastbound at NC-54", "Eastbound NC-540 at NC-54", "NC-540 EB at Chapel Hill Rd", "on NC-540 EB near the NC-54 interchange"];
  const B = await place(same); same.forEach(w => { const f = (B[w].f || []).find(x => x.dir === "Eastbound"); ok(near(f, "30000540092", 32.541), `"${w}" is the same place` + (B[w].err ? ": " + B[w].err : f ? "" : " (not found)")); });
  const X = await place(["NC-540 EB exit 69", "exit 69 on NC-540", "NC-540 WB exit 69", "NC-540 EB MM 69", "NC-540 exit 99"]);
  ok(near((X["NC-540 EB exit 69"].f || [])[0], "30000540092", 32.541, 0.001) && (X["exit 69 on NC-540"].f || []).length === 2, "exit 69 on NC-540 comes from NCDOT's exit table, with or without a direction");
  ok(near((X["NC-540 WB exit 69"].f || [])[0], "30600540092", 0.32, 0.001), "westbound exit 69 is the exit table's westbound point");
  ok(near((X["NC-540 EB MM 69"].f || [])[0], "30000540092", 32.251, 0.01), "mile marker 69 on NC-540 eastbound is placed by NCDOT's signs there");
  ok(/no exit 99 on NC-540/.test(X["NC-540 exit 99"].err || "") && /69/.test(X["NC-540 exit 99"].err), "an exit number NCDOT does not list is refused, and the route's exits are named");
  // 3
  const C = await place(["US-1 N at Tryon Rd", "US-1 S near Ten Ten Rd", "Capital Blvd NB at Spring Forest Rd", "Capital Blvd & Spring Forest Rd", "Six Forks Rd at I-440", "NC-147 N exit 12B", "NC-55 Bypass at US-1", "NC-540 at Glenwood Ave", "somewhere bad", "US-64 E at NC-50", "US-70 E MM 310"]);
  ok(near((C["US-1 N at Tryon Rd"].f || [])[0], "20000001092", 12.541) && /exit 98A/.test(C["US-1 N at Tryon Rd"].f[0].place), "a US freeway: US-1 N at Tryon Rd (exit 98A, the exit NCDOT names for Tryon Road)");
  ok(near((C["US-1 S near Ten Ten Rd"].f || [])[0], "20400001092", 31.738) && /exit 96/.test(C["US-1 S near Ten Ten Rd"].f[0].place), "the other carriageway: US-1 S near Ten Ten Rd (exit 96)");
  ok(near((C["Capital Blvd NB at Spring Forest Rd"].f || [])[0], "20000001092", 30.503) && /Capital Blvd \(US-1\)/.test(C["Capital Blvd NB at Spring Forest Rd"].f[0].route), "a street name: Capital Blvd is US-1, placed at Spring Forest Rd");
  ok((C["Capital Blvd & Spring Forest Rd"].f || []).length === 2, "with no direction both carriageways of Capital Blvd are offered");
  const six = C["Six Forks Rd at I-440"].f || [];
  ok(six.length === 2 && six.every(f => f.rid === "40001005092") && six.filter(f => f.against).length === 1 && new Set(six.map(f => f.dir)).size === 2, "an undivided secondary road: Six Forks Rd (SR-1005) at I-440, both directions on one RouteID, one against its measure");
  ok(near((C["NC-147 N exit 12B"].f || [])[0], "30000147032", 2.575, 0.001), "an exit on an NC route: NC-147 N exit 12B, from the exit table");
  ok(/holds? NC-55 but no NC-55 BYP/.test(C["NC-55 Bypass at US-1"].err || ""), "a bypass NCDOT records under the plain number is said so");
  ok(/within 300 ft of NC-540/.test(C["NC-540 at Glenwood Ave"].err || ""), "a road that does not meet the route is refused, not guessed");
  ok(/Name the road and where on it/.test(C["somewhere bad"].err || ""), "words with no road in them are refused with examples");
  ok(near((C["US-64 E at NC-50"].f || [])[0], "10000040092", 15.538) && /I-40 numbering/.test(C["US-64 E at NC-50"].f[0].how), "a route on shared pavement: US-64 E at NC-50 is on I-40's RouteID, and the answer says the numbering is I-40's");
  ok(/do not place US-70 EB MM 310/.test(C["US-70 E MM 310"].err || ""), "a mile marker with no sign near is refused");
  // 4
  const D = await place(["I-40 EB MM 289", "I-440 EB near Wade Ave", "I-540 WB near Aviation Pkwy", "I-40 W exit 289", "I-40/I-440"]);
  ok(near((D["I-40 EB MM 289"].f || [])[0], "10000040092", 6.292, 0.001), "I-40 EB MM 289 is scenario 1's place, as before");
  ok(near((D["I-440 EB near Wade Ave"].f || [])[0], "10000440092", 3.813, 0.001) && near((D["I-540 WB near Aviation Pkwy"].f || [])[0], "10600540092", 23.655, 0.001), "I-440 EB near Wade Ave and I-540 WB near Aviation Pkwy are where 1.9.16 placed them");
  ok(near((D["I-40 W exit 289"].f || [])[0], "10600040092", 20.746, 0.001), "I-40 W exit 289 is placed by the ramps NCDOT names for it, as before");
  ok((D["I-40/I-440"].f || []).length === 4, "I-40/I-440 with no direction lists both ends of the shared stretch on both carriageways");
  // 5
  const load = async (w, k) => { await p.evaluate(() => { document.getElementById("inc").open = true; }); await p.fill("#incwords", w); await p.click("#incwfind");
    await p.waitForFunction(() => !document.getElementById("incgo").disabled, null, {timeout: 30000});
    await p.evaluate(k => { document.querySelectorAll('input[name="incpick"]')[k].checked = true; }, k);
    const id = await p.evaluate(() => window.__t.G.scen.id); await p.click("#incgo");
    await p.waitForFunction(id => window.__t.G && window.__t.G.scen.id !== id && window.__t.RESULT && window.__t.RESULT.courses, id, {timeout: 180000}); await p.waitForTimeout(500);
    return p.evaluate(() => { const t = window.__t, G = t.G, c = t.RESULT.courses[0], d = c ? t.directions(c) : [];
      return {t: G.scen.t, label: G.routeLabel, cwC: G.cwC, fw: G.cw.freeway, rids: G.cw.rids, n: t.RESULT.courses.length, exitC: c ? c.legs[0].c : "", reC: c ? c.legs[c.legs.length - 1].c : "", first: d[0] ? d[0].text : "", last: d.length ? d[d.length - 1].text : "", against: !!G.cw.against,
        closed: G.edges.filter(e => e.closed).length, opp: G.edges.filter(e => e.rf === 2).length}; }); };
  const L1 = await load("NC-540 EB to NC-54", 0);
  ok(/NC-540 EB at NC-54 \(exit 69\) \(Wake\)$/.test(L1.t) && L1.label === "NC-540", "NC-540 EB at NC-54 loads: " + L1.t);
  ok(L1.fw && L1.cwC === "1" && L1.n >= 1 && /^8[0-2]$/.test(L1.exitC) && /^8[0-2]$/.test(L1.reC), `NC-540 is treated as a freeway: ${L1.n} detours, left and rejoined by ramps`);
  ok(L1.rids.includes("10000540032") && L1.opp > 0 && L1.closed > 0, "its carriageway is followed onto I-540 past I-40, and the opposite carriageway is kept out");
  ok(/^Leave NC-540 eastbound/.test(L1.first) && /NC-540 eastbound/.test(L1.last), "turn-by-turn: " + L1.first + " … " + L1.last);
  const L2 = await load("Capital Blvd NB at Spring Forest Rd", 0);
  ok(!L2.fw && L2.cwC === "1s" && L2.n >= 1 && !/^8[0-2]$/.test(L2.exitC) && /^Leave Capital Blvd \(US-1\) northbound onto /.test(L2.first), `Capital Blvd is a surface road: ${L2.n} detours, left at a junction (${L2.first})`);
  const L3 = await load("Six Forks Rd at I-440", 1);
  ok(L3.against && L3.n >= 1 && /^Leave Six Forks Rd \(SR-1005\) northbound/.test(L3.first), `Six Forks Rd northbound runs against its county route's measure and gets a detour (${L3.first})`);
  // 6
  const pick = await p.evaluate(async () => { const t = window.__t, G = t.G, e = G.edges.find(x => x.rf === 1 && x.closed), P = e.pts[Math.floor(e.pts.length / 2)]; await t.pickIncident(P);
    return [...document.querySelectorAll("#incres label.incpick")].map(l => l.innerText); });
  ok(pick.length === 2 && pick.every(x => /SR-1005/.test(x) && /40001005092/.test(x)) && /NB/.test(pick.join(" ")) && /SB/.test(pick.join(" ")), "a map click on Six Forks Rd offers SR-1005 northbound and southbound");
  ok(errs.length === 0, "no page errors" + (errs.length ? ": " + errs[0] : ""));
  await b.close(); console.log(fail ? `FAILED ${fail}` : "ALL PASS"); process.exit(fail ? 1 : 0); })();
