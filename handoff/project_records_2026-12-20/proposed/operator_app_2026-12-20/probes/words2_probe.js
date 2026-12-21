const {chromium} = require("playwright"), path = require("path");
(async () => { const b = await chromium.launch(), p = await b.newPage(); await p.route(/^https?:/, r => r.abort());
  p.on("pageerror", e => console.log("PAGEERR", e.message));
  await p.goto("file://" + path.resolve(process.argv[2])); await p.waitForFunction(() => window.__t && window.__t.RESULT, null, {timeout: 180000});
  const W = JSON.parse(process.argv[3]);
  const out = await p.evaluate(async W => { const t = window.__t, o = []; for (const w of W) { const t0 = performance.now(); const r = await t.placeWords(w).catch(e => ({err: "THROW " + e.message}));
    o.push({w, parse: t.wordsParse(w), ms: Math.round(performance.now() - t0), r: r.err ? r.err : (r.note ? "[" + r.note + "] " : "") + r.found.map(f => `${f.route} ${f.dir} ${f.place || ""} | ${f.rid} ${f.lrs}${f.against ? " AGAINST" : ""} MM ${f.mm} ${f.county} | ${f.how}`).join("\n   ")}); } return o; }, W);
  out.forEach(x => console.log("> " + x.w + "  (" + x.ms + " ms)  " + JSON.stringify(x.parse) + "\n   " + x.r)); await b.close(); })();
