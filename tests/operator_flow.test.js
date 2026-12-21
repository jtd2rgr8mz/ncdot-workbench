// Workbench 1.9.16 (20 Dec 2026): an operator app, not a prototype with tabs. Austin, 20 Dec 2026, 10:22 AM ET: "The answers
// shouldn't show to the user unless not answered by server, the tabs still show up". On the network stored in the page:
//  1. no tabs: the side panel is one incident flow; shortest routes, the router and network details open from the Tools
//     menu and each has a way back to the incident;
//  2. every scenario loads straight into the detour as turn-by-turn steps (first step leaves the interstate, last rejoins
//     it); scenario 1's steps are as checked by hand against its legs on 20 Dec;
//  3. the flow shows only questions nothing answered; an answer from data, the 15 Dec review or the plan is not in it;
//  4. "Copy for the log" gives the steps, the open questions, the signs and the cameras;
//  5. location in words: "I-40 EB MM 289" is scenario 1's place exactly; "I-440 EB near Wade Ave" and "I-540 WB near
//     Aviation Pkwy" (scenarios 4 and 9, whose cards name a place) land within 0.1 mi of their device anchors; an exit,
//     a route number and a missing direction or road are handled (1.9.17: a missing direction lists both; any road is placed); a typed incident loads into the flow, keeps its words
//     in its title, is listed under "Your incidents" and is the incident the page opens on next time.
// Usage: node operator_flow.test.js <workbench page>
const {chromium} = require("playwright"), path = require("path");
const page_ = process.argv[2];
let fail = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fail++; };
(async () => { const b = await chromium.launch(), ctx = await b.newContext({viewport: {width: 1366, height: 768}}), p = await ctx.newPage(), errs = [];
  p.on("pageerror", e => errs.push(String(e))); await ctx.route(/^https?:/, r => r.abort());
  await p.goto("file://" + path.resolve(page_)); await p.waitForFunction(() => window.__t && window.__t.G && window.__t.RESULT, null, {timeout: 120000});
  const wait = i => p.waitForFunction(i => window.__t.G && window.__t.G.scen.id === i + 1 && window.__t.RESULT, i, {timeout: 120000});
  // 1
  ok(await p.$$eval("#tabs, [role=tab]", x => x.length) === 0, "no tabs on the page");
  ok(JSON.stringify(await p.$$eval("#tools button[data-tool]", x => x.map(b => b.dataset.tool))) === '["quick","router","data"]', "the Tools menu offers shortest routes, the router and network details");
  for (const t of ["quick", "router", "data"]) { await p.click("#tools summary"); await p.click(`#tools button[data-tool="${t}"]`); await p.waitForTimeout(200);
    const s = await p.evaluate(() => ({tab: window.__t.TAB, back: !!document.getElementById("back"), open: document.getElementById("tools").open}));
    await p.click("#back"); await p.waitForTimeout(200); const back = await p.evaluate(() => window.__t.TAB);
    ok(s.tab === t && s.back && !s.open && back === "courses", `${t}: opens from Tools, shows "Back to the incident", and goes back to the flow`); }
  // 2, 3
  const all = [];
  for (let i = 0; i < 10; i++) { await p.evaluate(i => window.__t.loadStored(i), i); await wait(i); await p.waitForTimeout(300);
    all.push(await p.evaluate(() => { const t = window.__t, c = t.RESULT.courses[0], d = c ? t.directions(c) : [], panel = document.getElementById("out").innerText;
      const answered = t.RESULT.courses.flatMap(x => x.qs).filter(q => t.answeredBy(q.id) && t.answeredBy(q.id) !== "reviewer");
      return {id: t.G.scen.id, steps: d.map(x => x.text), n: t.RESULT.courses.length, panel, tbt: document.querySelectorAll("#out ol.tbt li").length,
        shownAnswered: answered.filter(q => document.querySelector(`#out .q[data-id="${CSS.escape(q.id)}"]`)).length, answered: answered.length,
        copy: t.summaryText()}; })); }
  ok(all.every(x => x.n > 0 && x.tbt === x.steps.length && /^Leave I-\d+ /.test(x.steps[0]) && /^Rejoin I-\d+ .* past the closure$/.test(x.steps[x.steps.length - 1])), "all ten scenarios open straight on the detour: turn-by-turn from leaving the interstate to rejoining it (" + all.map(x => x.steps.length).join(", ") + " steps)");
  const s1 = ["Leave I-40 eastbound by the exit ramp (I 40 Exit 287 Ramp EB)", "Continue onto N Harrison Ave (SR-1652)", "Turn left onto NE Maynard Rd (NC-54)", "Turn left onto Chapel Hill Rd (NC-54)", "Continue straight onto the ramp (Chapel Hill Rd To I 40 Ramp EB) back onto I-40 eastbound", "Rejoin I-40 eastbound past the closure"];
  ok(JSON.stringify(all[0].steps) === JSON.stringify(s1), "scenario 1's steps: " + all[0].steps.join(" / "));
  ok(all.every(x => x.shownAnswered === 0) && all.reduce((a, x) => a + x.answered, 0) > 0, "no question answered from data, the review or the plan is shown in the flow (" + all.reduce((a, x) => a + x.answered, 0) + " answered, none shown)");
  ok(all.every(x => !/Questions looked up|answered by Claude's review|answered from NCDOT data|answered by the incident plan/.test(x.panel)), "the flow carries no look-up summary and no answer text");
  // 4
  const c1 = all[0].copy;
  ok(s1.every((t, n) => c1.includes((n + 1) + ". " + t)) && /Open questions \(\d+\):/.test(c1) && /Message signs: 20 mi on I-40/.test(c1) && /Verify: CCTV05-I40-289M_WADE/.test(c1), "Copy for the log: the steps, the open questions, the signs and the cameras");
  // 5
  const W = await p.evaluate(async () => { const t = window.__t, r = {}; for (const w of ["I-40 EB MM 289", "I-440 EB near Wade Ave", "I-540 WB near Aviation Pkwy", "I-40 W exit 289", "I-95 nb exit 141", "I-26 EB exit 7", "I-85 NB at US 29", "I-40 at Wade Ave", "I-40 EB at Nowhere Rd", "US 1 S at Tryon Rd"]) r[w] = await t.placeWords(w); return r; });
  const f = (w, k) => (W[w].found || [])[k || 0];
  ok(f("I-40 EB MM 289") && f("I-40 EB MM 289").rid === "10000040092" && f("I-40 EB MM 289").lrs === 6.292, "\"I-40 EB MM 289\": scenario 1's RouteID and LRS (6.292)");
  ok(f("I-440 EB near Wade Ave") && f("I-440 EB near Wade Ave").rid === "10000440092" && Math.abs(f("I-440 EB near Wade Ave").lrs - 3.882) < 0.1, "\"I-440 EB near Wade Ave\": scenario 4's carriageway, LRS " + (f("I-440 EB near Wade Ave") || {}).lrs + " (device anchor 3.882)");
  ok(f("I-540 WB near Aviation Pkwy") && f("I-540 WB near Aviation Pkwy").rid === "10600540092" && Math.abs(f("I-540 WB near Aviation Pkwy").lrs - 23.675) < 0.1, "\"I-540 WB near Aviation Pkwy\": scenario 9's carriageway, LRS " + (f("I-540 WB near Aviation Pkwy") || {}).lrs + " (device anchor 23.675)");
  ok(f("I-40 W exit 289") && f("I-40 W exit 289").rid === "10600040092" && /ramp NCDOT names/.test(f("I-40 W exit 289").how), "\"I-40 W exit 289\": placed by the ramp NCDOT names for the exit, on the westbound carriageway");
  // 1.9.17: an exit with no ramp named for it is looked up in NCDOT's exit table before its number is taken as a mile marker
  ok(f("I-95 nb exit 141") && f("I-95 nb exit 141").rid === "10000095064" && /NCDOT's exit table/.test(f("I-95 nb exit 141").how), "an exit with no ramp named for it is placed from NCDOT's exit table (I-95 NB exit 141, NC-43)");
  ok(f("I-26 EB exit 7") && /^APPROXIMATE/.test(f("I-26 EB exit 7").how), "an exit in neither is taken as its mile marker and labelled APPROXIMATE");
  ok((W["I-85 NB at US 29"].found || []).length > 1 && W["I-85 NB at US 29"].found.every(x => x.county), "a road met at several places offers each, with its county (" + (W["I-85 NB at US 29"].found || []).map(x => x.county).join(", ") + ")");
  // 1.9.17: a missing direction lists each direction to pick from, and a road that is not an interstate is placed (any_route.test.js)
  ok(new Set((W["I-40 at Wade Ave"].found || []).map(x => x.dir)).size === 2 && /No direction was given/.test(W["I-40 at Wade Ave"].note || "") && /No road named "Nowhere Rd"/.test(W["I-40 EB at Nowhere Rd"].err || "") && f("US 1 S at Tryon Rd") && f("US 1 S at Tryon Rd").rid === "20400001092", "a missing direction lists both to pick from, an unknown road is said, and a US route is placed");
  await p.click("#inc summary"); await p.fill("#incwords", "I-440 EB near Wade Ave"); await p.click("#incwfind"); await p.waitForFunction(() => !document.getElementById("incgo").disabled, null, {timeout: 30000});
  await p.fill("#incwhat", "Fatal crash"); await p.click("#incgo"); await p.waitForFunction(() => window.__t.G && window.__t.G.scen.custom && window.__t.RESULT, null, {timeout: 120000}); await p.waitForTimeout(300);
  const typed = await p.evaluate(() => ({t: window.__t.G.scen.t, group: document.getElementById("sc").selectedOptions[0].parentNode.label, tbt: document.querySelectorAll("#out ol.tbt li").length}));
  ok(/I-440 EB at Wade Ave \(exit 4\) \(Wake\)$/.test(typed.t) && typed.group === "Your incidents" && typed.tbt > 2, "typed in words, the incident loads into the flow (" + typed.t + ", " + typed.tbt + " steps), listed under Your incidents");
  await p.reload(); await p.waitForFunction(() => window.__t && window.__t.G && window.__t.RESULT, null, {timeout: 120000});
  ok(await p.evaluate(() => window.__t.G.scen.custom && /at Wade Ave/.test(window.__t.G.scen.t)), "the page opens next time on the operator's newest incident");
  ok(errs.length === 0, "no page errors" + (errs.length ? ": " + errs[0] : ""));
  await b.close(); console.log(fail ? `FAILED ${fail}` : "ALL PASS"); process.exit(fail ? 1 : 0); })();
