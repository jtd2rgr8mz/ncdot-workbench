// The site lookup screen (app/), offline: the app is served at https://app.local/ from this folder and NCDOT's replies come
// from the recordings in tests/fixtures/site/, in order. Any request that is neither must not happen.
//
//   node tests/site/screen.test.js [<out dir>]
//
// For each recording: the screen runs the lookup from its form, shows every junction and the named answers, says the map
// could not be drawn (the recordings stop before the drawing, which the live check covers), remembers the lookup in this
// browser, and exports the same result as JSON. Exit 0 only if all pass.
const {chromium} = require("playwright"), fs = require("fs"), path = require("path");
const HERE = path.resolve(__dirname, "../.."), FIX = path.join(HERE, "tests/fixtures/site"), OUT = process.argv[2];
const NCDOT = "https://gis11.services.ncdot.gov/", TYPES = {".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".json": "application/json"};
const KNOWN = {   // as in site.test.mjs: one answer per recording is enough here, the screen only shows what the lookup gives
  s1_junction4: ["Can traffic on Chapel Hill Rd [NC-54] continue straight onto ramp RMP-1112 (Chapel Hill Rd To I 40 Ramp EB) here?", "YES"],
  s1_junction1: ["Can traffic on ramp RMP-1222 make a U-turn onto N Harrison Ave [SR-1652] here?", "OPEN"],
  s6_bridge590972: ["Can traffic on ramp RMP-6024 (I-485 Ra) turn right onto Statesville Rd [US-21] here?", "YES"],
};
let fail = 0, n = 0;
const ok = (c, text) => { n++; console.log((c ? "ok   " : "FAIL ") + text); if (!c) fail++; };
(async () => {
  const browser = await chromium.launch();
  for (const f of fs.readdirSync(FIX).filter(f => f.endsWith(".json")).sort()) {
    const fx = JSON.parse(fs.readFileSync(path.join(FIX, f), "utf8")), name = fx.name;
    const ctx = await browser.newContext({viewport: {width: 1366, height: 900}, acceptDownloads: true}), page = await ctx.newPage();
    const errs = [], strange = [];
    let i = 0, beyond = 0;
    page.on("pageerror", e => errs.push(e.message));
    await page.route(/^https?:/, r => {
      const u = r.request().url();
      if (u.startsWith("https://app.local/")) { const file = path.join(HERE, new URL(u).pathname.replace(/\/$/, "/index.html"));
        return fs.existsSync(file) ? r.fulfill({status: 200, contentType: TYPES[path.extname(file)] || "text/plain", body: fs.readFileSync(file)}) : r.fulfill({status: 404, body: ""}); }
      if (u.startsWith(NCDOT)) {
        const c = fx.calls[i];
        if (c && c.url === u && c.body === (r.request().postData() || "")) { i++; return r.fulfill({status: 200, contentType: "application/json", body: fx.replies[c.reply]}); }
        if (i < fx.calls.length) strange.push(`request ${i + 1} differs: ${u.replace(fx.base, "")}`);
        beyond++;   // past the recording (the drawing): answered as an ArcGIS error, so the screen has to say the map failed
        return r.fulfill({status: 200, contentType: "application/json", body: JSON.stringify({error: {code: 0, message: "not in the recording"}})});
      }
      strange.push("outside request: " + u); return r.abort();
    });
    await page.goto("https://app.local/app/#site");   // the Site lookup screen; the app opens on Incidents
    const ll = fx.input.lat !== undefined;
    if (ll) await page.check("input[name=mode][value=ll]");
    await page.fill("#a1", String(ll ? fx.input.lat : fx.input.x)); await page.fill("#a2", String(ll ? fx.input.lon : fx.input.y));
    await page.click("#go");
    await page.waitForFunction(() => /^(Done|The lookup stopped)/.test(document.getElementById("status").textContent), null, {timeout: 60000});
    const status = await page.textContent("#status");
    ok(/^Done/.test(status), `${name}: lookup finished from the form (${status.trim()})`);
    ok(i === fx.calls.length && !strange.length, `${name}: the ${fx.calls.length} recorded requests, in order, and nothing else${strange.length ? " (" + strange.slice(0, 2).join("; ") + ")" : ""}`);
    const shown = await page.$$eval("[data-testid^=junction-]", els => els.length);
    ok(shown === fx.expected.junctions.length, `${name}: ${shown} of ${fx.expected.junctions.length} junctions shown`);
    const [q, want] = KNOWN[name] || [];
    if (q) { const got = await page.evaluate(q => { const tr = [...document.querySelectorAll(".junction tr")].find(t => t.querySelector("td:nth-child(2)") && t.querySelector("td:nth-child(2)").firstChild.textContent === q); return tr ? tr.querySelector(".ans").textContent : null; }, q);
      ok(got === want, `${name}: shows ${want} for "${q}"${got !== want ? " (got " + got + ")" : ""}`); }
    ok(beyond > 0 && await page.isVisible("[data-testid=draw-error]"), `${name}: says the map could not be drawn, and keeps the results`);
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem("ncdw.app.site.recent") || "[]"));
    ok(kept.length === 1 && JSON.stringify(kept[0].input) === JSON.stringify(fx.input), `${name}: the lookup is remembered in this browser`);
    const [dl] = await Promise.all([page.waitForEvent("download"), page.click("#exp")]);
    const exported = JSON.parse(fs.readFileSync(await dl.path(), "utf8")), strip = r => { const c = JSON.parse(JSON.stringify(r)); delete c.trace; delete c.calls; return c; };
    ok(JSON.stringify(strip(exported)) === JSON.stringify(strip(fx.expected)), `${name}: Export JSON gives the recorded result (${dl.suggestedFilename()})`);
    ok(!errs.length, `${name}: no page errors${errs.length ? " (" + errs[0] + ")" : ""}`);
    if (OUT) { fs.mkdirSync(OUT, {recursive: true}); await page.screenshot({path: path.join(OUT, name + ".png"), fullPage: true}); }
    await ctx.close();
  }
  await browser.close();
  console.log(fail ? `FAILED ${fail} of ${n}` : `ALL PASS ${n}`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error("screen test stopped: " + e.message); process.exit(1); });
