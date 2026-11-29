const {chromium} = require("playwright"), fs = require("fs"), path = require("path"), {pathToFileURL} = require("url");
const [page_, script_, outDir] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({acceptDownloads: true, viewport: {width: 1366, height: 900}}), p = await ctx.newPage();
  const blocked = new Set(); let ncdot = 0;
  await ctx.route(/^https?:/, r => { const h = new URL(r.request().url()).host; if (h === "gis11.services.ncdot.gov") { ncdot++; return r.continue(); } blocked.add(h); return r.abort(); });
  const errs = []; p.on("pageerror", e => errs.push(e.message));
  p.on("console", m => { if (m.type() === "table" || /questions|states/.test(m.text())) console.log("console:", m.text().slice(0, 300)); });
  await p.goto(pathToFileURL(page_).href);
  await p.waitForFunction(() => window.__t && __t.G, null, {timeout: 120000});
  const t0 = Date.now();
  const dl = p.waitForEvent("download", {timeout: 0});
  const res = await p.evaluate(fs.readFileSync(script_, "utf8"));
  const d = await dl; const out = path.join(outDir, d.suggestedFilename()); await d.saveAs(out);
  console.log(JSON.stringify(res));
  console.log("saved", out, fs.statSync(out).size, "bytes;", ((Date.now() - t0) / 60000).toFixed(1), "min;", ncdot, "NCDOT requests; blocked:", [...blocked].join(","), "; page errors:", errs.length, errs.slice(0, 2).join(" | "));
  await b.close();
})().catch(e => { console.error("stopped: " + e.message); process.exit(1); });
