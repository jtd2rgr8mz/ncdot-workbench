// Geometry map, 19 Dec 2026 (ledger L113): an interstate NCDOT codes in part under an NC route of the same number.
// Read live 19 Dec: in Forsyth I-74 has pieces of its own (10000074034, 10600074034) and 13 more miles coded NC 74
// (30000074034, 30600074034, LRS 0-12.96) with no I-74 in any Route2-6 slot, so Return Route for Interstate 74 does not
// hold them. Offline, gis11 stubbed: the pin lies on the NC 74 pieces, I-74's own pieces are 3,000 ft away.
// Checks: 1. the Interstate 74 job is asked first and the pin is not placed on it; 2. NC Route 74 is then asked, with a
// step saying why; 3. the pin is placed on NC 74 (30000074034) by the milepost tool; 4. US Route 74 is not asked once NC
// 74 placed it; 5. when I-74's own pieces hold the pin, NC Route 74 is never asked; 6. no page errors; 7. on shared pavement
// (I-440 asked, the tool answers I-87 NB 10000087092 with I-440 in Route2, inventory 6, as read live 19 Dec) the step says NB
// is I-87's direction and I-440 is on its south- or westbound side (the skill's live run 8 printed I-440 WB as NB).
//   node geometry_map_number_coded.test.js <geometry map html>
const fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const RR = path.join(__dirname, "../../handoff/project_records_2026-12-17/proposed/return_route_events_2026-12-15/data");
const TASK = JSON.parse(fs.readFileSync(path.join(RR, "return_route_task_2026-12-15.json")));
const COUNTIES = TASK.parameters.find(q => q.name === "CountyName").choiceList;
const CODE = { "Interstate": "1", "US Route": "2", "NC Route": "3" };
const SR = { wkid: 102719, latestWkid: 2264 }, PIN = [1600000, 860000];
const page_file = path.resolve(process.argv[2]);
let fails = 0; const check = (n, ok) => { console.log((ok ? "PASS " : "FAIL ") + n); if (!ok) fails++; };
const sql = (c, cls, num) => { const cc = String(COUNTIES.indexOf(c) + 1).padStart(3, "0"), k = CODE[cls];
  return `SQL:MaintCntyCode = '${cc}' AND ( ( RouteClass = '${k}' AND RouteNumber = '${num}' AND RouteQualifier = '0') OR ` + [2, 3, 4, 5, 6].map(i => `( Route${i}Class = '${k}' AND Route${i}Number = '${num}' AND Route${i}Qualifier = '0')`).join(" OR ") + ")"; };
const routeLine = y => ({ attributes: { RouteName: "", Shape_Length: 2000 }, geometry: { paths: [[[PIN[0] - 1000, y, 5.0], [PIN[0] + 1000, y, 5.3788]]] } });
const mpAnswer = (rid, x, y, m) => ({ attributes: { RouteID: rid, RID: rid, Milepost: m, RouteName: rid[0] === "3" ? "NC-74" : "I-74", Direction: "EB", MaintCntyCode: "034", Route2: null, Route3: null, Route4: null, Route5: null, Route6: null }, geometry: { x, y } });
async function runCase(browser, own, numbered, ask) {
  ask = ask || "Interstate | 74 | Normal Route";
  const page = await browser.newPage(), errors = [], jobs = {}; let seq = 0;
  page.on("pageerror", e => errors.push(String(e)));
  await page.route("**/*", async route => {
    const req = route.request(), url = req.url();
    if (url.startsWith("file:")) return route.continue();
    if (!url.includes("gis11.services.ncdot.gov")) return route.abort();
    const json = o => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(o) });
    if (/NCDOTReturnRouteTool\/GPServer\/NCDOT%20Return%20Route%20Tool\?f=json/.test(url)) return json(TASK);
    if (url.includes("/GeometryServer/project")) return json({ geometries: [{ x: PIN[0], y: PIN[1] }] });
    if (url.includes("/GeometryServer/buffer")) return json({ geometries: [{ rings: [[[PIN[0] - 10, PIN[1] - 10], [PIN[0] + 10, PIN[1] - 10], [PIN[0] + 10, PIN[1] + 10], [PIN[0] - 10, PIN[1] - 10]]] }] });
    if (url.includes("/query?")) return json({ features: [], spatialReference: SR });
    if (url.includes("/submitJob")) {
      const b = new URLSearchParams(req.postData() || ""), id = "j" + (++seq);
      if (url.includes("NCDOTReturnRouteTool")) jobs[id] = { kind: "route", cls: b.get("RouteClass"), num: b.get("RouteNumber"), county: b.get("CountyName") };
      else { const g = JSON.parse(b.get("PointLocations")).features[0].geometry; jobs[id] = { kind: "mp", g }; }
      return json({ jobId: id, jobStatus: "esriJobSubmitted" });
    }
    const m = url.match(/\/jobs\/(j\d+)(\/results\/(\w+))?\?(.*)$/);
    if (m) { const j = jobs[m[1]];
      if (!m[2]) return json({ jobId: m[1], jobStatus: "esriJobSucceeded", messages: j.kind === "route" ? [{ type: "esriJobMessageTypeInformative", description: sql(j.county, j.cls, j.num) }] : [] });
      if (j.kind === "mp") { const onNum = Math.abs(j.g.y - numbered) < 1, onOwn = Math.abs(j.g.y - own) < 1;
        if (/440/.test(ask)) return json({ paramName: "IdentifyRouteMPResults", value: { geometryType: "esriGeometryPoint", spatialReference: SR, features: [{ attributes: { RouteID: "10000087092", RID: "10000087092", Milepost: 2.1, RouteName: "I-87", Direction: "NB", MaintCntyCode: "092",
          Route2Class: "1", Route2Number: "440", Route2Qualifier: "0", Route2Inventory: "6", Route2: "10600440092", Route3: null, Route4: null, Route5: null, Route6: null }, geometry: { x: j.g.x, y: j.g.y } }] } });
        const f = onNum ? mpAnswer("30000074034", j.g.x, j.g.y, 5.189) : onOwn ? mpAnswer("10000074034", j.g.x, j.g.y, 5.189) : mpAnswer("30000074034", j.g.x, j.g.y, 5.189);
        return json({ paramName: "IdentifyRouteMPResults", value: { geometryType: "esriGeometryPoint", spatialReference: SR, features: [f] } }); }
      const feats = j.cls === "Interstate" && j.num === "440" ? [routeLine(own)] : j.cls === "Interstate" && j.num === "74" ? [routeLine(own)] : j.cls === "NC Route" && j.num === "74" ? [routeLine(numbered)] : [];
      return json({ paramName: "ReturnRouteResult", value: { features: feats, spatialReference: SR } }); }
    return json({ features: [] });
  });
  await page.goto("file://" + page_file, { waitUntil: "domcontentloaded" });
  await page.fill("#lat", "36.12"); await page.fill("#lon", "-80.21");
  await page.selectOption("#county", /440/.test(ask) ? "Wake" : "Forsyth");
  await page.evaluate(a => setRoutes([a]), ask);
  await page.click("#run");
  await page.waitForFunction(() => !document.getElementById("run").disabled, null, { timeout: 60000 });
  const log = await page.evaluate(() => [...document.querySelectorAll("#log .step")].map(d => d.querySelector("b").textContent + " => " + d.querySelector("span").className + ": " + d.querySelector("span").textContent));
  await page.close();
  return { log, errors, asked: Object.values(jobs).filter(j => j.kind === "route").map(j => j.cls + " " + j.num) };
}
(async () => {
  const browser = await chromium.launch(), S = (log, re) => log.filter(l => re.test(l));
  let r = await runCase(browser, PIN[1] + 3000, PIN[1] + 20);
  check("1. Interstate 74 asked first, pin not placed on it (3,000 ft)", r.asked[0] === "Interstate 74" && S(r.log, /^6b\. Input point on Interstate 74/).some(l => /warn: the input point is 3,000 ft from Interstate 74/.test(l)));
  check("2. NC Route 74 asked next, with a step saying why", r.asked[1] === "NC Route 74" && S(r.log, /^6\. Interstate 74 not placed: asking NC Route 74 too/).some(l => /I-74 in Forsyth is coded NC 74/.test(l)));
  check("3. placed on NC 74 30000074034 by the milepost tool", S(r.log, /^6c\. Milepost on NC Route 74/).some(l => /=> ok: NC-74 EB \(30000074034\), milepost 5\.189$/.test(l)));
  check("4. US Route 74 not asked once NC 74 placed it", !r.asked.includes("US Route 74"));
  check("6a. no page errors", r.errors.length === 0);
  r = await runCase(browser, PIN[1] + 20, PIN[1] + 3000);
  check("5. I-74's own pieces hold the pin: NC Route 74 never asked", r.asked.join(",") === "Interstate 74" && S(r.log, /^6c\. Milepost on Interstate 74/).length > 0);
  check("6b. no page errors", r.errors.length === 0);
  r = await runCase(browser, PIN[1] + 20, PIN[1] + 3000, "Interstate | 440 | Normal Route");
  check("7. shared pavement: NB is I-87's direction, I-440 on its south- or westbound side", S(r.log, /^6c\. Milepost on Interstate 440/).some(l => /I-87 NB \(10000087092\), milepost 2\.100; NB is I-87's direction \(NCDOT records this pavement under it\); Interstate 440 is on its south- or westbound side here \(Route2Inventory 6\)/.test(l)));
  check("7b. no page errors", r.errors.length === 0);
  await browser.close();
  if (fails) { console.log(JSON.stringify(r.log, null, 1).slice(0, 3000)); }
  console.log(fails ? `${fails} check(s) failed` : "all checks passed");
  process.exit(fails ? 1 : 0);
})();
