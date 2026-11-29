// The single-file app (app/dist/ncdot_operator_app.html), opened from disk with every outside request refused, in Demo
// mode: one incident carried from the Incidents screen to the incident log and the detour workbench, kept across a reload.
//
//   node tests/app/app.test.js [<app.html>] [<out dir>]       (build it first: npm run build:app)
//
// Exit 0 only if all pass.
const {chromium} = require("playwright"), fs = require("fs"), path = require("path"), {pathToFileURL} = require("url");
const HERE = path.resolve(__dirname, "../.."), FILE = path.resolve(process.argv[2] || path.join(HERE, "app/dist/ncdot_operator_app.html")), OUT = process.argv[3];
let fail = 0, n = 0;
const ok = (c, text) => { n++; console.log((c ? "ok   " : "FAIL ") + text); if (!c) fail++; };
const shot = async (page, name) => { if (OUT) { fs.mkdirSync(OUT, {recursive: true}); await page.screenshot({path: path.join(OUT, name + ".png"), fullPage: true}); } };

(async () => {
  // the app's lists of the incident log's values must still be the log's
  const {LOG_KINDS, LOG_SOURCES} = await import(pathToFileURL(path.join(HERE, "app/lib/incident.js")));
  const cfg = fs.readFileSync(path.join(HERE, "incident_log/src/log/01_config.js"), "utf8");
  const kinds = JSON.parse(/INCIDENT_TYPES=(\[\[.*?\]\]);/.exec(cfg)[1]), sources = JSON.parse(/DETECTION_SOURCES=(\[.*?\]);/.exec(cfg)[1]).slice(1);
  ok(JSON.stringify(kinds) === JSON.stringify(LOG_KINDS) && JSON.stringify(sources) === JSON.stringify(LOG_SOURCES), "the app's incident kinds and detection sources are the incident log's");

  const html = fs.readFileSync(FILE, "utf8"), top = html.replace(/<script>window\.__APP_DATA = .*?;<\/script>/s, "");
  ok(!/<script[^>]+src=|<link[^>]+href=/i.test(top), `one file: no script or stylesheet loaded from elsewhere (${(html.length / 1e6).toFixed(2)} MB)`);

  const browser = await chromium.launch();
  const ctx = await browser.newContext({viewport: {width: 1366, height: 900}, acceptDownloads: true}), page = await ctx.newPage();
  const errs = [];
  let outside = 0;
  page.on("pageerror", e => errs.push(e.message));
  await ctx.route(/^https?:/, r => { outside++; return r.abort(); });
  await page.goto(pathToFileURL(FILE).href);
  ok(await page.inputValue("#mode") === "demo", "starts in Demo mode");

  await page.click("#inew");
  const opt = await page.$$eval("#idemo option", os => os.map(o => [o.value, o.textContent]));
  const pick = opt.find(o => /I-40 Eastbound, Wake/.test(o[1]));
  ok(!!pick, "the recorded scenario 1 point is offered: " + (pick ? pick[1] : opt.map(o => o[1]).join(" | ")));
  await page.selectOption("#idemo", pick[0]);
  await page.waitForFunction(() => /^(Found|The lookup stopped)/.test(document.getElementById("iwstatus").textContent), null, {timeout: 60000});
  const where = await page.textContent("[data-testid=where]").catch(() => "");
  ok(/I-40/.test(where) && /Eastbound/.test(where) && /Wake County/.test(where), `1. Where: ${(await page.textContent("#iwstatus")).trim()} ${where.replace(/\s+/g, " ").slice(0, 90)}`);

  await page.selectOption("#isrc", "SHP");
  ok(/VERIFIED/.test(await page.textContent("[data-testid=confirmation]")), "2. SHP without a unit on scene: verified");
  await page.check("#iunit");
  ok(/CONFIRMED/.test(await page.textContent("[data-testid=confirmation]")), "2. SHP with a unit on scene: confirmed");
  await page.fill("#iclosed", "2"); await page.press("#iclosed", "Tab"); await page.fill("#itotal", "3"); await page.press("#itotal", "Tab");
  const opts = await page.$$eval("#icrosslist option", o => o.map(x => x.value));
  ok(opts.includes("Wade Ave (SR 1728)"), "2. cross streets offered from the junctions: " + opts.join(", "));
  await page.fill("#icross", "Wade Ave (SR 1728)"); await page.press("#icross", "Tab");
  const tims = () => page.$$eval("[data-testid=tims] tr", rows => Object.fromEntries(rows.map(r => [r.cells[0].textContent, r.cells[1].textContent])));
  let t = await tims();
  ok(t["Incident type"] === "Vehicle Accident" && t["Impact level"] === "HIGH" && t["Condition"] === "Lanes Closed" && t["Reason"] === "2 of 3 lanes are closed near Wade Ave (SR 1728) due to a crash." && t["DOT Notes"] === "Detected via SHP. Confirmed via SHP (unit on scene). [initials]",
    "3. TIMS draft for 2 of 3 lanes on I-40, confirmed: " + JSON.stringify(t));
  const badge = id => page.textContent(`[data-testid=${id}] .ans`).catch(() => "");
  ok(await badge("rule-route") === "NONE" && await badge("rule-alert") === "NO", "3. no detour and no Special Alert for 2 of 3 lanes off peak");
  await page.fill("#iclosed", "3"); await page.press("#iclosed", "Tab"); await page.fill("#iroad", "150"); await page.press("#iroad", "Tab");
  await page.check("[data-feat=overturnedCommercial]");
  const cls = await badge("rule-class"), route = await badge("rule-route"), alert = await badge("rule-alert");
  t = await tims();
  ok(cls === "MAJOR" && route === "DETOUR" && alert === "YES" && t["Condition"] === "Road Closed" && /^All lanes are closed/.test(t["Reason"]),
    `3. all 3 lanes for 150 min with an overturned truck: major, detour, Special Alert, ${t["Condition"]}`);
  await shot(page, "1_incident");
  await page.fill("#iclosed", "0"); await page.press("#iclosed", "Tab");
  ok((await tims())["Impact level"] === "HIGH", "3. lanes reopened: the impact level stays HIGH (SOP 5.9.2)");
  await page.fill("#iclosed", "2"); await page.press("#iclosed", "Tab"); await page.uncheck("[data-feat=overturnedCommercial]"); await page.fill("#iroad", ""); await page.press("#iroad", "Tab");

  await page.click("#tolog");
  await page.waitForSelector("[data-screen=log]:not([hidden])");
  const logFrame = await (await page.$("[data-testid=frame-log]")).contentFrame();
  const entry = await logFrame.evaluate(() => { const i = IncidentLog.state.incidents.slice(-1)[0]; return i && {n: i.n, base: i.base, ev: i.events[0].patch, stored: JSON.parse(localStorage.getItem("tmc-incident-log-v1")).incidents.length, count: IncidentLog.state.incidents.length}; });
  ok(entry && entry.base.prefix === "I-" && entry.base.number === "40" && entry.base.direction === "East" && entry.base.county === "Wake" && entry.ev.source === "SHP",
    `3. incident log entry #${entry && entry.n}: ${entry && [entry.base.prefix + entry.base.number, entry.base.direction, entry.base.county, "detected via " + entry.ev.source].join(", ")}`);
  ok(entry && entry.stored === entry.count, "3. the entry is saved in the incident log's own storage");
  await shot(page, "2_log");

  await page.click("#tabs a[data-tab=incidents]");
  ok(/Entry #/.test(await page.textContent("#logmsg")), "3. the incident shows its log entry");
  await page.click("#towb");
  await page.waitForSelector("[data-screen=workbench]:not([hidden])", {timeout: 60000});
  const wbFrame = await (await page.$("[data-testid=frame-workbench]")).contentFrame();
  await wbFrame.waitForFunction(() => window.__t && __t.G && __t.RESULT && __t.RESULT.courses && __t.RESULT.courses.length, null, {timeout: 60000});
  const wb = await wbFrame.evaluate(() => ({id: __t.G.scen.id, courses: __t.RESULT.courses.length}));
  const scale = (await wbFrame.textContent(".leaflet-control-scale")).trim();   // the roads are drawn on a canvas; a map started at no size shows thousands of miles
  ok(/\bft\b|^[1-5] mi/.test(scale), `3. the workbench map is at the incident's scale (${scale}), though it was loaded behind the Incidents screen`);
  ok(wb.id === 1 && wb.courses > 0, `3. the workbench opens at scenario ${wb.id}, ${wb.courses} course(s) found`);
  await shot(page, "3_workbench");

  await page.reload();
  ok(await page.isVisible("[data-screen=workbench]"), "a reload returns to the screen that was open");
  await page.click("#tabs a[data-tab=incidents]");
  await page.waitForSelector("#ilist .pick");
  const kept = await page.$$eval("#ilist .pick", b => b.map(x => x.textContent));
  ok(kept.length === 1 && /I-40 Eastbound, Wake/.test(kept[0]) && /log #/.test(kept[0]), "kept across a reload: " + kept.join(" | ").replace(/\s+/g, " "));
  await page.click("#tolog");
  const logFrame2 = await (await page.$("[data-testid=frame-log]")).contentFrame();
  await logFrame2.waitForFunction(() => window.IncidentLog);
  ok(await logFrame2.evaluate(() => IncidentLog.state.incidents.length) === entry.count, "asked again, the incident opens its entry instead of making a second one");

  await page.click("#tabs a[data-tab=incidents]");
  await page.click("#isite");
  await page.waitForFunction(() => /^(Done|The lookup stopped)/.test(document.getElementById("status").textContent), null, {timeout: 60000});
  ok(/^Done/.test(await page.textContent("#status")) && await page.$$eval("[data-testid^=junction-]", e => e.length) > 0, "Site details: " + (await page.textContent("#status")).trim());
  await shot(page, "4_site");

  const [dl] = await Promise.all([page.waitForEvent("download"), (async () => { await page.click("#tabs a[data-tab=incidents]"); await page.click("#iexp"); })()]);
  const exp = JSON.parse(fs.readFileSync(await dl.path(), "utf8"));
  ok(exp.where.road === "I-40" && exp.what.source === "SHP" && exp.what.lanesClosed === 2 && exp.links.log && exp.links.workbench && exp.assessment && exp.assessment.tims.condition === "Lanes Closed" && exp.timsImpact === "HIGH", "Export gives the incident with its links: " + dl.suggestedFilename());
  ok(!errs.length, `no page errors${errs.length ? " (" + errs.slice(0, 2).join("; ") + ")" : ""}; ${outside} outside requests refused`);
  await browser.close();
  console.log(fail ? `FAILED ${fail} of ${n}` : `ALL PASS ${n}`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error("app test stopped: " + e.message); process.exit(1); });
