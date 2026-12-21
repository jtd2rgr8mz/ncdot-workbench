const {chromium} = require("playwright"), path = require("path");
(async () => { const b = await chromium.launch(), p = await b.newPage(), errs = []; p.on("pageerror", e => errs.push(String(e))); await p.route(/^https?:/, r => r.abort());
  await p.goto("file://" + path.resolve(process.argv[2])); await p.waitForFunction(() => window.__t && window.__t.RESULT, null, {timeout: 120000});
  const cases = ["I-440 EB near Wade Ave", "I-540 WB near Aviation Pkwy", "I-40 EB MM 289", "I-40 eastbound mile 289", "I-40 W exit 289", "I-40 E at exit 287", "I-77 S near Reames Rd", "I-40 at Wade Ave", "I-40 EB at US-70", "I-85 NB at US 29", "i40 wb at Jones Sausage Road", "I-73 N at Old Randleman Rd", "I-40 EB at Nowhere Rd", "I-485 inner at Providence Rd", "I-95 nb exit 141"];
  for (const c of cases) { const t0 = Date.now(); const r = await p.evaluate(c => window.__t.placeWords(c), c);
    console.log(c, "|", (Date.now() - t0) + "ms |", r.err || r.found.map(f => `${f.rid} ${f.lrs} ${f.county} MM ${f.mm} :: ${f.how}`).join("\n    ")); }
  console.log("errors", errs); await b.close(); })();
