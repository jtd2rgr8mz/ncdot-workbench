// Offline check of the geometry map's "input point on a named route" steps (6b, 6c; ledger L94).
// Every request to gis11 is answered from the stored live run (data/run_2026-12-15.json of this folder and the 15 Dec
// Identify run), so the page does exactly what it did live, without the network.
//   node tests/geometry_map_place.test.js <geometry map html>
// Cases: #8 I-77 SB in Yadkin (pin on the NB carriageway), #3 US-421 N in Forsyth (the milepost tool alone answers a
// ramp), #17 I-587 in Pitt (pin 2,190 ft past the route's recorded end), #6 I-77 in Mecklenburg with the route box left
// empty (the route is taken from the milepost tool's answer). L96: each Return Route job's status carries the SQL line the
// live tool writes, built from the codes read live on 16 Dec (data/return_route_codes_2026-12-15.json), so the page's
// check of that SQL and its qualified-route fill are tested against NCDOT's own codes, not the page's copy of them.
const fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const H = path.join(__dirname, "..");
const RUN = JSON.parse(fs.readFileSync(path.join(H, "data/run_2026-12-15.json")));
const L92 = JSON.parse(fs.readFileSync(path.join(H, "../identify_route_milepost_events_2026-12-15/data/run_2026-12-15.json")));
const page_file = path.resolve(process.argv[2]);
const SR = { wkid: 102719, latestWkid: 2264 };
let fails = 0;
const check = (name, ok) => { console.log((ok ? "PASS " : "FAIL ") + name); if (!ok) fails++; };

function identifyAnswer(x, y, n) {
  // the pin itself: the 15 Dec single-point answer; a snapped point: the stored answer for that spot
  const pin = RUN.pins[n - 1];
  if (Math.hypot(x - pin[1], y - pin[2]) < 0.05) return L92.per_point[n - 1].features[0];
  let best = null;
  for (const [k, r] of Object.entries(RUN.snapped_identify)) {
    if (!k.startsWith(n + ":") || !r.a) continue;
    const q = RUN.analysis[n - 1].near.find(z => z.i === +k.split(":")[1]);
    const d = Math.hypot(x - q.x, y - q.y);
    if (!best || d < best.d) best = { d, a: r.a };
  }
  if (!best || best.d > 0.05) throw new Error(`no stored answer for ${x},${y} (case ${n})`);
  return { attributes: best.a, geometry: { x: best.a.gx, y: best.a.gy } };
}

const TASK = JSON.parse(fs.readFileSync(path.join(H, "data/return_route_task_2026-12-15.json")));
// choice -> code, from the live jobs' SQL lines (Wake jobs: each class with US... number 1, each qualifier with US Route 1)
const CODES = JSON.parse(fs.readFileSync(path.join(H, "data/return_route_codes_2026-12-15.json")));
const CLASS_CODE = {}, QUAL_CODE = {};
for (const j of CODES.jobs) {
  const g = (j.sql || "").replace(/\s+/g, " ").match(/RouteClass = '(\d+)' AND RouteNumber = '(\d+)' AND RouteQualifier = '(\d+)'/);
  if (!g || j.county !== "Wake") continue;
  CLASS_CODE[j.cls] = g[1]; QUAL_CODE[j.qual] = g[3];
}
const COUNTIES = TASK.parameters.find(q => q.name === "CountyName").choiceList;
function liveSQL(c, cls, num, qual) {
  const cc = String(COUNTIES.indexOf(c) + 1).padStart(3, "0"), k = CLASS_CODE[cls], q = QUAL_CODE[qual];
  const one = i => `( Route${i}Class = '${k}' AND Route${i}Number = '${num}' AND Route${i}Qualifier = '${q}')`;
  return `SQL:MaintCntyCode = '${cc}' AND ( ( RouteClass = '${k}' AND RouteNumber = '${num}' \n                    AND RouteQualifier = '${q}') OR ` + [2, 3, 4, 5, 6].map(one).join(" \n                    OR ") + ")";
}
// L97: the county is a choice list and the routes are rows (class, number, qualifier) behind the hidden "routes" box;
// older pages had free text, so the form is set the way the page offers.
async function setForm(page, county, routes) {
  if (await page.evaluate(() => document.getElementById("county").tagName === "SELECT")) await page.selectOption("#county", county);
  else await page.fill("#county", county);
  if (await page.evaluate(() => typeof setRoutes === "function")) await page.evaluate(r => setRoutes(r.split("\n").map(s => s.trim()).filter(Boolean)), routes);
  else await page.fill("#routes", routes);
}
// the form alone: lists, rows, numbers offered from the roads layer (stubbed), notes, pasted coordinates
async function formCase(browser) {
  const page = await browser.newPage(); const errors = [], asked = [];
  page.on("pageerror", e => errors.push(String(e)));
  const HAVE = { "099|1|Route": [[77, "0"]], "099|2|Route2": [[21, "0"]], "099|2|Route": [[421, "0"], [601, "0"]], "045|2|Route2": [[74, "1"]], "045|2|Route": [[64, "0"], [74, "0"]] };
  await page.route("**/*", async route => {
    const url = route.request().url();
    if (url.startsWith("file:")) return route.continue();
    if (!url.includes("gis11.services.ncdot.gov")) return route.abort();
    const json = o => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(o) });
    if (/NCDOTReturnRouteTool\/GPServer\/NCDOT%20Return%20Route%20Tool\?f=json/.test(url)) return json(TASK);
    const w = decodeURIComponent((url.match(/where=([^&]*)/) || [])[1] || "");
    const m = w.match(/MaintCntyCode='(\d+)' AND (Route\d?)Class='(\d+)'/);
    if (m && m[1] === "092" && m[3] === "4" && m[2] === "Route") {   // Wake secondary routes: more than one page
      const off = +((url.match(/resultOffset=(\d+)/) || [])[1] || 0);
      return json(off ? { features: [{ attributes: { RouteNumber: "6700", RouteQualifier: "0" } }] }
                      : { exceededTransferLimit: true, features: [1001, 1002].map(n => ({ attributes: { RouteNumber: String(n), RouteQualifier: "0" } })) });
    }
    if (m) { asked.push(w); const slot = m[2];
      return json({ features: (HAVE[`${m[1]}|${m[3]}|${slot}`] || []).map(([n, q]) => ({ attributes: { [slot + "Number"]: String(n), [slot + "Qualifier"]: q } })) }); }
    return json({ features: [] });
  });
  await page.goto("file://" + page_file, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(300);
  const out = {};
  out.counties = await page.$$eval("#county option", o => o.map(x => x.value));
  out.selected = await page.$eval("#county", e => e.value);
  out.rows = await page.$$eval("#routeRows .rrow", r => r.length);
  out.rampDisabled = await page.$$eval("#routeRows .rrow:first-child .rcls option", o => o.filter(x => x.disabled).map(x => x.value));
  await page.selectOption("#county", "Yadkin");
  await page.evaluate(() => setRoutes(["Interstate | 77 | Normal Route", "US Route | 21 | Normal Route", "US Route | 70 | Normal Route"]));
  await page.waitForTimeout(500);
  out.nums = await page.$$eval("#routeRows .rrow", rs => rs.map(r => [...r.querySelectorAll("datalist option")].map(o => o.value + "=" + o.textContent)));
  out.note = await page.$eval("#routeNote", e => e.textContent);
  await page.selectOption("#county", "Henderson");
  await page.evaluate(() => setRoutes(["US Route | 74 | Business Route"]));
  await page.waitForTimeout(500);
  out.note2 = await page.$eval("#routeNote", e => e.textContent);
  await page.selectOption("#county", "Wake");
  await page.evaluate(() => setRoutes(["Secondary Route | 6700 | Normal Route"]));
  await page.waitForTimeout(500);
  out.wakeSR = await page.$$eval("#routeRows .rrow datalist option", o => o.map(x => x.value));
  out.note3 = await page.$eval("#routeNote", e => e.textContent);
  await page.selectOption("#county", "Henderson");
  await page.evaluate(() => setRoutes(["US Route | 74 | Business Route"]));
  await page.click("#addRoute");
  await page.selectOption("#routeRows .rrow:last-child .rcls", "NC Route");
  await page.fill("#routeRows .rrow:last-child .rnum", "9");
  await page.dispatchEvent("#routeRows .rrow:last-child .rnum", "change");
  out.routes = await page.$eval("#routes", e => e.value);
  await page.click("#routeRows .rrow:first-child .rdel");
  out.routesAfterDel = await page.$eval("#routes", e => e.value);
  await page.fill("#lat", "36.1234, -80.5678");
  out.latlon = [await page.$eval("#lat", e => e.value), await page.$eval("#lon", e => e.value)];
  out.errors = errors; out.asked = asked.length;
  await page.close();
  return out;
}
async function runCase(browser, n, routes, county, sqlEdit) {
  const ev = RUN.events[n - 1], pin = RUN.pins[n - 1];
  const page = await browser.newPage(); const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  const jobs = {}; let seq = 0;
  await page.route("**/*", async route => {
    const req = route.request(), url = req.url();
    if (url.startsWith("file:")) return route.continue();
    if (!url.includes("gis11.services.ncdot.gov")) return route.abort();
    const json = o => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(o) });
    if (/NCDOTReturnRouteTool\/GPServer\/NCDOT%20Return%20Route%20Tool\?f=json/.test(url)) return json(TASK);
    if (url.includes("/GeometryServer/project")) return json({ geometries: [{ x: pin[1], y: pin[2] }] });
    if (url.includes("/GeometryServer/buffer")) return json({ geometries: [{ rings: [[[pin[1] - 10, pin[2] - 10], [pin[1] + 10, pin[2] - 10], [pin[1] + 10, pin[2] + 10], [pin[1] - 10, pin[2] - 10]]] }] });
    if (url.includes("/query?")) return json({ features: [], spatialReference: SR });
    if (url.includes("/submitJob")) {
      const body = new URLSearchParams(req.postData() || ""), id = "j" + (++seq);
      if (url.includes("NCDOTReturnRouteTool")) {
        const q = body.get("RouteQualifier");
        const key = [body.get("CountyName"), body.get("RouteClass"), body.get("RouteNumber")].join("|") + (q === "Normal Route" ? "" : "|" + q);
        let sql = liveSQL(body.get("CountyName"), body.get("RouteClass"), body.get("RouteNumber"), q);
        if (sqlEdit) sql = sqlEdit(sql);
        jobs[id] = { kind: "route", key, outSR: body.get("env:outSR"), sql };
      } else {
        const g = JSON.parse(body.get("PointLocations")).features[0].geometry;
        jobs[id] = { kind: "mp", f: identifyAnswer(g.x, g.y, n) };
      }
      return json({ jobId: id, jobStatus: "esriJobSubmitted" });
    }
    const m = url.match(/\/jobs\/(j\d+)(\/results\/(\w+))?\?(.*)$/);
    if (m) {
      const j = jobs[m[1]];
      if (!m[2]) return json({ jobId: m[1], jobStatus: "esriJobSucceeded", messages: j.kind === "route" ? [{ type: "esriJobMessageTypeInformative", description: "Submitted." }, { type: "esriJobMessageTypeInformative", description: j.sql }] : [] });
      if (j.kind === "mp") return json({ paramName: "IdentifyRouteMPResults", value: { geometryType: "esriGeometryPoint", spatialReference: SR, features: [j.f] } });
      const rr = RUN.return_route[j.key];
      if (!rr) return json({ paramName: "ReturnRouteResult", value: { features: [], spatialReference: SR } });
      const v = JSON.parse(JSON.stringify(rr.res.value));
      if (!/returnM=true/.test(m[4])) v.features.forEach(f => f.geometry.paths = f.geometry.paths.map(p => p.map(q => q.slice(0, 2))));
      j.served = { outSR: j.outSR, returnM: /returnM=true/.test(m[4]) };
      return json({ paramName: "ReturnRouteResult", value: v });
    }
    return json({ features: [] });
  });
  await page.goto("file://" + page_file, { waitUntil: "domcontentloaded" });
  await setForm(page, county === undefined ? ev[1] : county, routes);
  await page.click("#run");
  await page.waitForFunction(() => !document.getElementById("run").disabled, null, { timeout: 60000 });
  const log = await page.evaluate(() => [...document.querySelectorAll("#log .step")].map(d => d.querySelector("b").textContent + " => " + d.querySelector("span").className + ": " + d.querySelector("span").textContent));
  const rjob = Object.values(jobs).find(j => j.kind === "route");
  const form = await page.evaluate(() => ({ county: document.getElementById("county").value, routes: document.getElementById("routes").value }));
  await page.close();
  return { log, errors, rjob, form, rkeys: Object.values(jobs).filter(j => j.kind === "route").map(j => j.key) };
}

(async () => {
  const browser = await chromium.launch();
  const step = (log, re) => log.filter(l => re.test(l));

  let r = await runCase(browser, 8, "Interstate | 77 | Normal Route");
  check("#8: no page errors", r.errors.length === 0);
  check("#8: Return Route asked in 2264 with measures", r.rjob && r.rjob.served && r.rjob.served.outSR === "2264" && r.rjob.served.returnM);
  check("#8: step 6 reads the job's SQL back: county 099, class 1, number 77, qualifier 0, as asked", step(r.log, /^6\. Whole route/).some(l => /=> ok: worked: .*the tool searched MaintCntyCode 099, class 1, number 77, qualifier 0, as asked$/.test(l)));
  check("#8: 6b lists both carriageways (25.8 ft, 92.4 ft) with their measures", step(r.log, /^6b\./).some(l => /=> ok: .*25\.8 ft, measure 13\.261.*92\.4 ft, measure 0\.496/.test(l)));
  check("#8: 6c places the SB carriageway: I-77 SB 10400077099 milepost 0.496", step(r.log, /^6c\./).some(l => /=> ok: I-77 SB \(10400077099\), milepost 0\.496$/.test(l)));
  check("#8: 6c places the NB carriageway: I-77 NB 10000077099 milepost 13.261", step(r.log, /^6c\./).some(l => /=> ok: I-77 NB \(10000077099\), milepost 13\.261$/.test(l)));

  r = await runCase(browser, 3, "US Route | 421 | Normal Route");
  check("#3: no page errors", r.errors.length === 0);
  check("#3: step 5 alone answers the ramp", step(r.log, /^5\./).some(l => /RMP-7069/.test(l)));
  check("#3: 6c places it on US-421 NB 20000421034 at 18.600 (exit 240 is 18.599)", step(r.log, /^6c\./).some(l => /=> ok: US-421 NB \(20000421034\), milepost 18\.600$/.test(l)));

  r = await runCase(browser, 3, "");
  check("#3, box empty: the ramp is not sent to Return Route", step(r.log, /^6a\./).some(l => /not sent: 80007069034/.test(l)) && !r.rjob);

  r = await runCase(browser, 17, "Interstate | 587 | Normal Route");
  check("#17: no page errors", r.errors.length === 0);
  check("#17: reported 2,190 ft from I-587 and not placed", step(r.log, /^6b\./).some(l => /=> warn: the input point is 2,190 ft from Interstate 587 in Pitt: it is not on this route/.test(l)) && !step(r.log, /^6c\./).length);

  r = await runCase(browser, 6, "");
  check("#6, box empty: Return Route asked for the milepost tool's route (Interstate 77)", r.rjob && r.rjob.key === "Mecklenburg|Interstate|77");
  check("#6, box empty: SB placed at 23.632 and NB at 6.605", step(r.log, /^6c\./).some(l => /I-77 SB \(10400077060\), milepost 23\.632$/.test(l)) && step(r.log, /^6c\./).some(l => /I-77 NB \(10000077060\), milepost 6\.605$/.test(l)));

  // form fields filled from the milepost tool's answer (county from MaintCntyCode, routes from RouteID and Route2-6)
  r = await runCase(browser, 8, "", "");
  check("#8, both fields empty: county Yadkin filled from code 099 via the tool's own county list", r.form.county === "Yadkin" && step(r.log, /^6a\./).some(l => /=> ok: filled county Yadkin \(code 099\)/.test(l)));
  check("#8, both fields empty: routes I-77 and US-21 (Route2) filled and both sent", r.form.routes === "Interstate | 77 | Normal Route\nUS Route | 21 | Normal Route" && r.rkeys.join(",") === "Yadkin|Interstate|77,Yadkin|US Route|21");
  r = await runCase(browser, 3, "", "");
  check("#3, both fields empty: county Forsyth filled; the ramp answer gives no route and nothing is sent", r.form.county === "Forsyth" && r.form.routes === "" && !r.rjob && step(r.log, /^6a\./).some(l => /not sent: 80007069034/.test(l)));
  r = await runCase(browser, 17, "Interstate | 587 | Normal Route", "");
  check("#17, county empty, route typed: county Pitt filled, I-587 not placed", r.form.county === "Pitt" && step(r.log, /^6b\./).some(l => /2,190 ft from Interstate 587 in Pitt/.test(l)));

  // L97: the form is choice lists and route rows, with the routes the county has offered from the roads layer
  // a page from before L97 has no form lists: its form checks fail instead of stopping the run
  const f = await formCase(browser).catch(e => ({ errors: ["no choice-list form: " + String(e).split("\n")[0]] }));
  const ck = (name, fn) => { let ok = false; try { ok = fn(); } catch (e) {} check(name, ok); };
  ck("form: no page errors", () => f.errors.length === 0);
  ck("form: county is a list of the tool's 104 choices plus the milepost-tool default, Mecklenburg chosen", () => f.counties.length === 105 && f.counties[0] === "" && f.counties.includes("New Hanover") && f.selected === "Mecklenburg");
  ck("form: the three default routes are three rows", () => f.rows === 3);
  ck("form: Ramp, Rest Area and Non-Mainline cannot be chosen (the tool cannot return them)", () => f.rampDisabled.join(",") === "Ramp,Rest Area,Non-Mainline");
  ck("form: Yadkin offers Interstate 77, and US 21 (found in the Route2 slot) with 421 and 601", () => f.nums[0].join() === "77=Normal Route" && f.nums[1].join() === "21=Normal Route,421=Normal Route,601=Normal Route");
  ck("form: US 70, not in Yadkin, is said", () => /US Route 70: NCDOT's roads layer has no such route in Yadkin/.test(f.note));
  ck("form: US 74 Business in Henderson is said not to exist there, with what does (Normal, Alternate)", () => /US Route 74 in Henderson has Normal Route, Alternate Route, not Business Route/.test(f.note2));
  ck("form: Wake's secondary routes read over two pages (1001, 1002, then 6700), and SR 6700 is not called missing", () => f.wakeSR.join() === "1001,1002,6700" && !/6700/.test(f.note3));
  ck("form: an added row and a removed row are what the run reads", () => f.routes === "US Route | 74 | Business Route\nNC Route | 9 | Normal Route" && f.routesAfterDel === "NC Route | 9 | Normal Route");
  ck("form: 'lat, lon' pasted into Latitude fills both boxes", () => f.latlon.join() === "36.1234,-80.5678");

  // L96: the job's SQL is checked against the request; qualified routes on the answer are sent with their qualifier
  r = await runCase(browser, 8, "Interstate | 77 | Normal Route", undefined, sql => sql.replace("MaintCntyCode = '099'", "MaintCntyCode = '098'"));
  check("#8, SQL altered to county 098: step 6 warns of the mismatch", step(r.log, /^6\. Whole route/).some(l => /=> warn: worked: .*MISMATCH: the tool searched MaintCntyCode 098, .*asked county code 099$/.test(l)));
  r = await runCase(browser, 17, "", "");
  check("#17, both fields empty: US-264 and NC-11 Bypass (Route2 32000011074) filled, the bypass sent with its qualifier", r.form.county === "Pitt" && r.form.routes === "US Route | 264 | Normal Route\nNC Route | 11 | Bypass Route" && r.rkeys.join(",") === "Pitt|US Route|264,Pitt|NC Route|11|Bypass Route");
  check("#17, both fields empty: the bypass job's SQL reads back qualifier 2", step(r.log, /^6\. Whole route: NC Route 11 \(Bypass Route\)/).some(l => /class 3, number 11, qualifier 2, as asked$/.test(l)));
  r = await runCase(browser, 25, "", "");
  check("#25, both fields empty: US-64, US-74 Alternate (21000074045) and NC-9 filled", r.form.county === "Henderson" && r.form.routes === "US Route | 64 | Normal Route\nUS Route | 74 | Alternate Route\nNC Route | 9 | Normal Route");

  await browser.close();
  console.log(fails ? `${fails} check(s) failed` : "all checks passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
