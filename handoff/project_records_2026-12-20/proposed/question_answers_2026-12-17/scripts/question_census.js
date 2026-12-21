// Every question of every course, for the ten scenarios on the network stored in the page, and how each was answered.
// Usage: node question_census.js <workbench page> <out.json> [<stub module>]
//   without a stub the network is blocked (offline); with one, gis11 RoadData/Structures queries are answered by the stub's
//   handle(url) (tests/roaddata_stub.js) and everything else is blocked.
const {chromium} = require("playwright"), fs = require("fs"), path = require("path");
const [page_, out_, stub_] = process.argv.slice(2), stub = stub_ ? require(path.resolve(stub_)) : null;
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = []; p.on("pageerror", e => errs.push(String(e)));
  await p.route(/^https?:/, r => { const u = r.request().url(), body = stub && stub.handle(u); if (body) r.fulfill({status: 200, contentType: "application/json", headers: {"access-control-allow-origin": "*"}, body: JSON.stringify(body)}); else r.abort(); });
  await p.goto("file://" + path.resolve(page_));
  await p.waitForFunction(() => window.__t && window.__t.G && window.__t.G.source === "store", null, {timeout: 120000});
  const out = {version: await p.evaluate(() => VERSION), scenarios: []};
  for (let i = 0; i < 10; i++) {
    await p.evaluate(i => window.__t.loadStored(i), i);
    await p.waitForFunction(i => { const t = window.__t, G = t.G; return G && G.scen.id === i + 1 && G.wideState === "done" && t.RESULT && (!G.qd || G.qd.state !== "reading"); }, i, {timeout: 120000});
    await p.waitForTimeout(300);
    out.scenarios.push(await p.evaluate(() => { const t = window.__t, R = t.RESULT, G = t.G, mi = ft => +(ft / 5280).toFixed(2);
      return {id: G.scen.id, summary: t.autoSummary(), courses: R.courses.map((c, n) => ({n: n + 1, mi: mi(c.len), turns: c.turns, roads: c.mainNames.join(" > "),
        qs: c.qs.map(q => ({id: q.id, key: q.key || null, dq: q.dq, text: q.text, a: t.answerOf(q.id), by: t.answeredBy(q.id), how: G.auto && G.auto.has(q.id) ? G.auto.get(q.id).how : (G.autoNote && G.autoNote.get(q.id)) || null}))}))}; }));
  }
  out.errors = errs; fs.writeFileSync(out_, JSON.stringify(out, null, 1));
  const S = out.scenarios.map(s => s.summary); const tot = k => S.reduce((a, s) => a + s[k], 0);
  console.log(out.version, "questions", tot("questions"), "data", tot("byData"), "review", tot("byReview"), "plan", tot("byPlan"), "open", tot("open"), "deciding open", tot("decidingOpen"), "errors", errs.length);
  await b.close(); })();
