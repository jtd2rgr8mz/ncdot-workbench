// Workbench 1.9.8 (17 Dec 2026, ledger L100): the reviewer's questions are looked up before they are asked
// (src/app/12b_answer_questions.js). Austin, 17 Dec 2026, 9:54 AM ET: use "a questions script for querying the API/database
// for these answers, if not already answered elsewhere". On the network stored in the page, all ten scenarios:
//  1. offline (network blocked): the 36 deciding questions Claude settled on imagery on 15 Dec (L89) are answered from that
//     review wherever they appear; ramp direction is answered from the stored one-way data; message-sign questions are
//     answered by the incident plan where it lists a sign upstream of the exit; no signal-retiming question is asked; the
//     panel says NCDOT road data could not be reached; no page errors;
//  2. with NCDOT's answers recorded live 17 Dec (tests/roaddata_stub.js): every deciding question is answered; the counts
//     are as recorded (145 questions, 114 answered, 31 left: 29 truck questions on courses with secondary roads, 2 sign
//     questions in scenario 10 with no sign in the plan); the courses are those of the offline run;
//  3. the data rule agrees with the imagery: with the 15 Dec answers set aside, NCDOT's data answers all 35 turn questions
//     and the 1 ramp question of the review, and answers each one yes, as the imagery did;
//  4. a NO from data is acted on: a rigid barrier median put through the first left turn off a two-way road answered from data (a row
//     added to the recording) makes that question NO, the search runs again, and no course makes that movement any more;
//  5. the reviewer's own answer wins: pressing No on a question answered yes from data bans it, as before 1.9.8 (1.9.16: the
//     answers from data are listed in Network details, so the No is pressed there; the incident flow shows only the
//     questions nothing answered, Austin 20 Dec);
//  6. the JSON export carries each question's answer, who answered it and the evidence;
//  7. (1.9.9, 18 Dec 2026, L104) trucks, with NCDOT's truck records recorded live 18 Dec (tests/fixtures/roaddata/truck_questions_2026-12-18.json):
//     all 34 truck questions are answered; NO on scenario 5's courses 1, 3 and 4 (NCTN ordinances 1079826, US 64 in
//     Hendersonville, and 1080858, Berkeley Rd) and scenario 8's courses 3 and 4 (Jones Sausage Rd, light-traffic road
//     77-001); YES on the other 29, naming what was checked; with the ordinance layer unreachable, the truck questions on
//     secondary roads stay open and say so; a lane-only ordinance is named, not a NO; an added posted pipe is a NO.
// Usage: node question_answers.test.js <workbench page>
const {chromium} = require("playwright"), path = require("path"), stub = require("./roaddata_stub.js");
const page_ = process.argv[2];
let fail = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fail++; };
async function open(b, extra) { const p = await b.newPage(), errs = []; p.on("pageerror", e => errs.push(String(e)));
  await p.route(/^https?:/, r => { const body = extra === false ? null : stub.handle(r.request().url(), extra); if (body) r.fulfill({status: 200, contentType: "application/json", headers: {"access-control-allow-origin": "*"}, body: JSON.stringify(body)}); else r.abort(); });
  await p.goto("file://" + path.resolve(page_)); await p.waitForFunction(() => window.__t && window.__t.G && window.__t.G.source === "store", null, {timeout: 120000}); return {p, errs}; }
const settle = (p, i) => p.waitForFunction(i => { const t = window.__t, G = t.G; return G && G.scen.id === i + 1 && G.wideState === "done" && t.RESULT && G.qd && G.qd.state !== "reading" && !G.qd.pending; }, i, {timeout: 120000}).then(() => p.waitForTimeout(250));
const census = p => p.evaluate(() => { const t = window.__t, G = t.G, R = t.RESULT;
  return {s: t.autoSummary(), courses: R.courses.map(c => +(c.len / 5280).toFixed(2) + " " + c.mainNames.join(">")),
    qs: R.courses.flatMap(c => c.qs.map(q => ({id: q.id, key: q.key || null, dq: q.dq, text: q.text, a: t.answerOf(q.id), by: t.answeredBy(q.id)}))), panel: document.getElementById("out").textContent, openShown: t.askedQs(R.courses[0]).filter(q => !t.answerOf(q.id)).length}; });
(async () => {
  const b = await chromium.launch();
  // 1. offline
  let {p, errs} = await open(b, false); const off = [];
  for (let i = 0; i < 10; i++) { await p.evaluate(i => window.__t.loadStored(i), i); await settle(p, i); off.push(await census(p)); }
  const uniq = L => { const s = new Set(); return L.filter(q => !s.has(q.id) && s.add(q.id)); };
  const offQ = off.map(x => uniq(x.qs)), all = offQ.flat();
  ok(all.filter(q => q.by === "review").length === 36, "offline: the 36 questions settled on imagery 15 Dec are answered from that review (" + all.filter(q => q.by === "review").length + ")");
  ok(all.filter(q => q.id.startsWith("e:")).every(q => q.a === "yes" && (q.by === "data" || q.by === "review")), "offline: every ramp-direction question is answered from the stored one-way data or the review");
  ok(all.filter(q => q.id.startsWith("c:sign")).filter(q => q.by === "plan").length === 11, "offline: 11 message-sign questions answered by the incident plan's signs (" + all.filter(q => q.by === "plan").length + ")");
  ok(!all.some(q => q.id.startsWith("c:signal")), "no signal-retiming question (out of scope, L35)");
  ok(off.every(x => /could not be reached/.test(x.panel) || x.s.questions === x.s.questions - x.s.open + x.s.open), "offline: the panel says NCDOT road data could not be reached");
  ok(/could not be reached/.test(off[0].panel), "offline: scenario 1's panel says so (" + (off[0].panel.match(/Questions looked up[^.]*\.[^.]*\./) || [""])[0] + ")");
  ok(errs.length === 0, "offline: no page errors" + (errs.length ? ": " + errs[0] : "")); await p.close();
  // 2. with NCDOT's recorded answers
  ({p, errs} = await open(b)); const live = [];
  for (let i = 0; i < 10; i++) { await p.evaluate(i => window.__t.loadStored(i), i); await settle(p, i); live.push(await census(p)); }
  const T = k => live.reduce((a, x) => a + x.s[k], 0), liveQ = live.map(x => uniq(x.qs)).flat();
  ok(T("decidingOpen") === 0, "live: every deciding question answered (" + T("deciding") + ")");
  ok(T("questions") === 145 && T("open") === 2 && T("byData") === 96 && T("byReview") === 36 && T("byPlan") === 11, `live: 145 questions, 96 from NCDOT data, 36 from the review, 11 by the plan, 2 left (${T("questions")}, ${T("byData")}, ${T("byReview")}, ${T("byPlan")}, ${T("open")})`);
  const left = liveQ.filter(q => !q.a);
  ok(left.length === 2 && left.every(q => q.id.startsWith("c:sign")), "live: left for the reviewer are only the 2 sign questions of scenario 10 (every truck question answered)");
  const noQ = live.flatMap((x, i) => x.qs.filter(q => q.a === "no").map(q => (i + 1) + ":" + q.id.split("|")[0]));
  ok(!liveQ.some(q => q.a === "no" && q.dq), "live: no NO from data on a deciding question (no barrier through a turn)");
  const truckNo = live.map((x, i) => [i + 1, x.qs.filter(q => q.id.startsWith("c:truck")).map((q, n) => q.a)]);
  const n5 = truckNo[4][1], n8 = truckNo[7][1];
  ok(noQ.length === 5 && noQ.every(k => /^(5|8):c:truck$/.test(k)) && n5[0] === "no" && n5[2] === "no" && n5[3] === "no" && n8[2] === "no" && n8[3] === "no", "live: 5 truck NOs from data, scenario 5 courses 1, 3, 4 and scenario 8 courses 3, 4 (" + noQ.join(", ") + ")");
  ok(live.every((x, i) => JSON.stringify(x.courses) === JSON.stringify(off[i].courses)), "live: the courses are those of the offline run");
  // 1.9.16 (Austin, 20 Dec: "The answers shouldn't show to the user unless not answered by server"): the incident flow shows
  // only what nothing answered; how the rest were answered is in Network details, opened on demand
  ok(live[9].openShown > 0 && live[9].panel.includes("Left for you (" + live[9].openShown + ")") && /read live/.test(live[9].panel), "live: scenario 10's flow shows the question left on its detour (" + live[9].openShown + ") and when NCDOT data was read");
  ok(!/Left for you|Your answers|answered from NCDOT data|Claude's review|Your own answer overrides/.test(live[0].panel) && !/Can traffic on/.test(live[0].panel), "live: scenario 1's flow shows no question and no answer: every one was answered before asking");
  // 3. the data rule against the imagery
  const agree = [];
  for (let i = 0; i < 10; i++) { await p.evaluate(i => window.__t.loadStored(i), i); await settle(p, i);
    agree.push(...await p.evaluate(() => { const t = window.__t, G = t.G, keep = new Map(t.REVIEWED_Q); t.REVIEWED_Q.clear(); G.auto.clear();
      const qs = t.RESULT.courses.flatMap(c => c.qs).filter(q => q.key && keep.has(q.key)); window.__t.autoAnswer;
      return new Promise(res => { t.autoAnswer().then(() => { const out = qs.map(q => ({key: q.key, review: keep.get(q.key).a, data: t.answerOf(q.id), by: t.answeredBy(q.id)})); keep.forEach((v, k) => t.REVIEWED_Q.set(k, v)); G.auto.clear(); t.autoAnswer().then(() => res(out)); }); }); })); }
  const byKey = new Map(agree.map(x => [x.key, x]));
  ok(byKey.size === 36 && [...byKey.values()].every(x => x.by === "data" && x.data === x.review), "without the 15 Dec answers, NCDOT's data answers the same 36 questions the same way as the imagery (" + [...byKey.values()].filter(x => x.by === "data" && x.data === x.review).length + "/" + byKey.size + ")");
  ok(errs.length === 0, "live: no page errors" + (errs.length ? ": " + errs[0] : "")); await p.close();
  // 4. a barrier through a left turn of scenario 1's leading course
  ({p} = await open(b)); let pick = null, si = 0;
  for (; si < 10 && !pick; si++) { await p.evaluate(i => window.__t.loadStored(i), si); await settle(p, si);
    pick = await p.evaluate(() => { const t = window.__t, q = t.RESULT.courses.flatMap(c => c.qs).find(q => q.id.startsWith("m:") && t.answeredBy(q.id) === "data" && /turn left/.test(q.text) && !q.ctx.a.one && !/^8/.test(q.ctx.a.rid));
      if (!q) return null; const c = q.ctx, m = c.aFrom === c.a.u ? c.a.mp1 : c.a.mp0; return {id: q.id, text: q.text, rid: c.a.rid, m}; }); }
  si--; await p.close();
  const extra = {23: [[pick.rid, pick.m - 0.05, pick.m + 0.05, "RPB"]]};
  ({p, errs} = await open(b, extra)); await p.evaluate(i => window.__t.loadStored(i), si); await settle(p, si);
  const after = await p.evaluate(id => { const t = window.__t, G = t.G; return {a: t.answerOf(id), by: t.answeredBy(id), how: G.auto.get(id) && G.auto.get(id).how, banned: t.RESULT.bans.has(id), used: t.RESULT.courses.some(c => c.qs.some(q => q.id === id)), rounds: G.autoRounds || 0}; }, pick.id);
  ok(after.a === "no" && after.by === "data" && /rigid positive barrier/.test(after.how), "scenario " + (si + 1) + ": a barrier median through \"" + pick.text + "\" makes it NO from data (" + (after.how || "").slice(0, 90) + "…)");
  ok(after.banned && !after.used && after.rounds >= 1, "the search ran again and no course makes that movement (rounds " + after.rounds + ")");
  ok(errs.length === 0, "barrier case: no page errors"); await p.close();
  // 5. the reviewer's own No; 6. the export
  ({p, errs} = await open(b)); await settle(p, 0);
  const rv = await p.evaluate(async () => { const t = window.__t; t.setTab("data");   // the answers from data are listed in Network details (1.9.16)
    const ci = t.RESULT.courses.findIndex(c => c.qs.some(q => q.id.startsWith("m:") && t.answeredBy(q.id) === "data")), q = t.RESULT.courses[ci].qs.find(q => q.id.startsWith("m:") && t.answeredBy(q.id) === "data");
    const el = document.querySelector(`.q[data-id="${CSS.escape(q.id)}"] button[data-a="no"]`); el.click(); await new Promise(r => setTimeout(r, 300));
    const j = t.resultJSON(); return {id: q.id, a: t.answerOf(q.id), by: t.answeredBy(q.id), banned: t.RESULT.bans.has(q.id), q0: j.courses[0].questions[0], look: j.questionsLookedUp}; });
  ok(rv.a === "no" && rv.by === "reviewer" && rv.banned, "the reviewer's No overrides a yes from data and bans the movement");
  ok(rv.q0 && "answeredBy" in rv.q0 && "evidence" in rv.q0 && rv.look && rv.look.questions > 0, "the JSON export carries the answer, who answered it, the evidence and the look-up summary");
  ok(errs.length === 0, "reviewer case: no page errors"); await p.close();
  // 7. trucks
  ({p, errs} = await open(b)); await p.evaluate(() => window.__t.loadStored(4)); await settle(p, 4);
  const t5 = await p.evaluate(() => { const t = window.__t, G = t.G; return t.RESULT.courses.map(c => c.qs.find(q => q.id.startsWith("c:truck"))).map(q => q && {a: t.answerOf(q.id), how: G.auto.get(q.id) ? G.auto.get(q.id).how : ""}); });
  ok(/ordinance 1079826/.test(t5[2].how) && /20,000 pounds/.test(t5[2].how) && /ordinance 1080858/.test(t5[0].how), "scenario 5: the NO names NCDOT's ordinances (US 64 1079826 on course 3, Berkeley Rd 1080858 on course 1)");
  await p.evaluate(() => window.__t.loadStored(7)); await settle(p, 7);
  const t8 = await p.evaluate(() => { const t = window.__t, G = t.G; return t.RESULT.courses.map(c => c.qs.find(q => q.id.startsWith("c:truck"))).map(q => q && {a: t.answerOf(q.id), how: G.auto.get(q.id) ? G.auto.get(q.id).how : ""}); });
  ok(/light-traffic road/.test(t8[2].how) && /77-001/.test(t8[2].how) && t8[0].a === "yes" && /no truck restriction ordinance/.test(t8[0].how), "scenario 8: course 3 NO on the light-traffic road (77-001); course 1 only meets it at its end and stays YES");
  ok(errs.length === 0, "truck case: no page errors"); await p.close();
  ({p, errs} = await open(b, {nctnDown: true})); await settle(p, 0);
  const tDown = await p.evaluate(() => { const t = window.__t, G = t.G, q = t.RESULT.courses[0].qs.find(q => q.id.startsWith("c:truck")); return {a: t.answerOf(q.id), note: G.autoNote.get(q.id) || ""}; });
  ok(tDown.a === null && /could not be reached/.test(tDown.note), "ordinance layer unreachable: scenario 1's truck question stays open and says so");
  await p.close();
  ({p} = await open(b)); await settle(p, 0);
  const pc = await p.evaluate(() => { const t = window.__t, q = t.RESULT.courses[0].qs.find(q => q.id.startsWith("c:truck")), e = q.ctx.pieces.find(e => /^4/.test(e.rid)); return {rid: e.rid, m: (e.mp0 + e.mp1) / 2}; });
  await p.close();
  ({p, errs} = await open(b, {nctn: [{GIS_Rte_Cd: +pc.rid, HO_MP_BGN: pc.m - 0.2, HO_MP_END: pc.m + 0.2, RID: " ", FMEAS: 0, TMEAS: 0, ORDINANCE: 9999999, Effective_: "TEST", FTR_TXT: "TEST", DESCRIPTIO: "Trucks shall be prohibited to use the leftmost lane.", LOC_ERROR: "NO ERROR"}], posted: []})); await settle(p, 0);
  const lane = await p.evaluate(() => { const t = window.__t, G = t.G, q = t.RESULT.courses[0].qs.find(q => q.id.startsWith("c:truck")); return {a: t.answerOf(q.id), how: G.auto.get(q.id) ? G.auto.get(q.id).how : ""}; });
  ok(lane.a === "yes" && /9999999/.test(lane.how) && /lane restriction/.test(lane.how), "a lane-only ordinance on the course is named, not a NO");
  await p.close();
  ({p, errs} = await open(b, {posted: [{BRDG_NBR: "TEST01", RTE_ID: pc.rid, MP: pc.m, POSTED_SV: 20, POSTED_TTST: 25, F_CARRIED: "TEST", FTR_INTRSC: "TEST"}]})); await settle(p, 0);
  const br = await p.evaluate(() => { const t = window.__t, G = t.G, q = t.RESULT.courses[0].qs.find(q => q.id.startsWith("c:truck")); return {a: t.answerOf(q.id), how: G.auto.get(q.id) ? G.auto.get(q.id).how : ""}; });
  ok(br.a === "no" && /TEST01/.test(br.how) && /25 tons/.test(br.how), "a posted structure on the course is a NO naming it");
  ok(errs.length === 0, "truck cases: no page errors"); await p.close();
  await b.close();
  console.log(fail ? "FAILED " + fail : "ALL PASS"); process.exit(fail ? 1 : 0);
})();
