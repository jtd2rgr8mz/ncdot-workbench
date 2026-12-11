// A whole shift, step by step (steps 1-10 and Afterwards), in headless Chromium with both pages opened from disk.
// NCDOT's map services are answered by a stand-in, so nothing is fetched.
// node full_trial.js <earlier page> <candidate page> <saved entries .json> <out.json>
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), os = require("os");
const [old_, new_, fix_, out_] = process.argv.slice(2);
const R = []; const check = (name, ok, detail) => { R.push({ name, ok: !!ok, detail }); console.log((ok ? "ok   " : "FAIL ") + name + (ok ? "" : "  " + JSON.stringify(detail).slice(0, 400))); };
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAkAAAAGCAIAAACepSOSAAAAFklEQVR4XmP88OEDAw7AhEuCgYHucgDXhwLcLKbhOAAAAABJRU5ErkJggg==", "base64");
const P = { x: 2108000, y: 720000 }; const f = (a, g) => ({ attributes: a, geometry: g });
function mock(url, body) { // the stand-in for NCDOT's map services
  const q = new URLSearchParams(body), where = q.get("where") || "";
  if (/NOT IN/.test(where)) return { features: [f({ RouteID: "r", StreetName: "Side Rd" }, { paths: [[[P.x, P.y - 600], [P.x, P.y + 600]]] })] };
  if (/Roads.*\/0\/query/.test(url)) {
    if (q.get("returnDistinctValues") === "true") return { features: [f({ LocCntyCode: "092" })] };
    if (/RouteClass IN/.test(where) && q.get("geometry")) return { features: [[600, 800], [-800, -800]].map(d => f({ RouteID: "8" }, { paths: [[[P.x + d[0] - 100, P.y + d[1]], [P.x + d[0] + 100, P.y + d[1]]]] })) };
    if (/RouteClass IN/.test(where)) return { features: [f({ StreetName: "I 40 Exit 300 Ramp WB" }, { paths: [[[P.x, P.y], [P.x - 900, P.y + 400]]] })] };
    return { features: [f({ RouteID: "10600040092", Direction: "WB" }, { paths: [[[P.x + 12000, P.y, 8], [P.x - 8000, P.y, 12]]] })] };
  }
  if (/GeometryServer\/project/.test(url)) return { geometries: [q.get("outSR") === "4326" ? { x: -78.607446, y: 35.757763 } : P] };
  if (/CountyBdy/.test(url)) return { features: [f({ CountyName: "Wake" })] };
  const at = (n, dx, dy) => f({ BSIP_BRDG_NBR: n }, { x: P.x + dx, y: P.y + dy });
  if (/Structures\/MapServer\/0/.test(url)) return { features: [at("B1", 60, 40)] };
  if (/Structures\/MapServer\/6/.test(url)) return { features: [] };
  if (/ITSDevices/.test(url)) return { features: [f({ Name: "CAM-NEAR", DeviceType: "CCTV" }, { x: P.x + 300, y: P.y + 500 })] };
  return { features: [] };
}
(async () => {
  // both pages from disk, in one folder
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "trial-")); const oldP = path.join(dir, "tmc_incident_log.html"), newP = path.join(dir, "tmc_incident_log_new.html");
  fs.copyFileSync(old_, oldP); fs.copyFileSync(new_, newP);
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 }, acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"] });
  // Every other outside request is refused, so the trial runs the same on any machine (as record_variant.js, D10).
  // Since the 10 Dec incident log the snapshot map also asks Esri and USGS for relief and streets; on GitHub's runners
  // those hosts answer, which changed the trial's timing there. Registered first, so the gis11 stub below takes precedence.
  await ctx.route(/^https?:/, r => r.abort("namenotresolved"));
  await ctx.route("**/gis11.services.ncdot.gov/**", async r => { const url = r.request().url(), body = r.request().postData() || "", h = { "access-control-allow-origin": "*" };
    if (/\/export/.test(url)) return r.fulfill({ body: PNG, contentType: "image/png", headers: h }); return r.fulfill({ json: mock(url, body), headers: h }); });
  const errs = { old: [], new: [] };
  const open = async (file, tag, time) => { const p = await ctx.newPage(); await p.clock.install({ time: new Date(time) }); p.on("pageerror", e => errs[tag].push(e.message)); await p.goto("file://" + file); await p.waitForFunction(() => !!window.IncidentLog); return p; };

  // Before you start: entries saved by the earlier page
  let po = await open(oldP, "old", "2026-11-27T09:30:00");
  await po.evaluate(() => localStorage.clear());
  const real = JSON.parse(fs.readFileSync(fix_, "utf8").replace(/2026-11-20/g, "2026-11-27"));
  await po.evaluate(s => localStorage.setItem("tmc-incident-log-v1", JSON.stringify(s)), real); await po.reload(); await po.waitForFunction(() => !!window.IncidentLog);
  const oldBefore = await po.evaluate(() => ({ n: IncidentLog.state.incidents.length, ids: IncidentLog.state.incidents.map(i => i.id), text: IncidentLog.composeAll().text || JSON.stringify(IncidentLog.composeAll()) }));
  check("before: the earlier page lists the saved entries", oldBefore.n === real.incidents.length, oldBefore.n);
  const dl0 = po.waitForEvent("download"); await po.click("#exp"); const d0 = await dl0; const exp0 = path.join(dir, "export_current.json"); await d0.saveAs(exp0);
  check("before: Export from the earlier page gives the current log", JSON.parse(fs.readFileSync(exp0, "utf8")).incidents.length === real.incidents.length, d0.suggestedFilename());
  await po.close();

  // 1 Open
  const p = await open(newP, "new", "2026-11-27T09:50:00"); const at = t => p.clock.setSystemTime(new Date("2026-11-27T" + t)); const wait = (n = 250) => p.waitForTimeout(n);
  const heading = await p.evaluate(() => (document.querySelector("h1,h2,.title,.pageTitle") || {}).textContent || document.title);
  const listed = await p.$$eval("table[data-row]", t => t.map(x => x.getAttribute("data-row")));
  check("1 heading reads TMC Incident Log", /TMC Incident Log/.test(heading) || /TMC Incident Log/.test(await p.textContent("body")), heading);
  check("1 the saved entries are listed, with one blank line below them", JSON.stringify(listed.filter(x => x !== "__new")) === JSON.stringify(oldBefore.ids) && listed.filter(x => x === "__new").length === 1 && listed[listed.length - 1] === "__new", listed);

  // 2 Entry on the blank line (West, for the stand-in's Exit 300 ramp)
  const nr = "table[data-row='__new'] ";
  await p.selectOption(nr + "[data-f=prefix]", "I-"); await wait();
  const id = await p.evaluate(() => IncidentLog.state.incidents.slice(-1)[0].id); const row = s => `table[data-row='${id}'] ${s}`;
  const set = async (k, v) => { await p.fill(row(`[data-f='${k}']`), v); await p.press(row(`[data-f='${k}']`), "Tab"); await wait(120); };
  await set("number", "40"); await wait(300);
  await p.selectOption(row("[data-f=direction]"), "West"); await wait();
  await p.selectOption(row("select[data-f=exit]"), "I-40|300|Wake"); await wait(500);
  const counties = await p.$$eval(row("[data-f=county] option"), o => o.map(x => x.value).filter(v => v && v !== "__all"));
  check("2 choosing the exit fills the county and narrows the list", (await p.inputValue(row("[data-f=county]"))) === "Wake" && counties.length <= 3, counties);
  await set("start", "0905"); await set("lanesClosed", "1"); await set("lanesTotal", "3"); await set("queue", "1"); await set("atms", "26112799999");
  const b2 = await p.evaluate(i => { const x = IncidentLog.state.incidents.find(q => q.id === i); const s = IncidentLog.fold(x); return { start: s.startAt, lanes: s.lanesClosed + "/" + s.lanesTotal, q: s.queue, atms: x.base.atms, zone: x.base.icmZone }; }, id);
  check("2 the entry holds start 9:05, 1 of 3 lanes, queue 1, the ATMS number", /T09:05/.test(b2.start) && b2.lanes === "1/3" && String(b2.q) === "1" && b2.atms === "26112799999", b2);
  check("2 a new blank line is below the entry", (await p.$$eval("table[data-row]", t => t.map(x => x.getAttribute("data-row")))).slice(-2).join() === id + ",__new");

  // 3 Location snapshot
  await p.click(row("[data-act=snapshot]")); await p.waitForSelector(row("img.snapMap"), { timeout: 15000 }).catch(() => {});
  check("3 Location snapshot gives a map (NCDOT stand-in)", await p.locator(row("img.snapMap")).count() === 1, await p.textContent(row(".snapBox")).catch(() => ""));
  await p.click(row("[data-act=snapshot]")); await wait();

  // 4 Later updates
  await at("09:52:10"); await set("lanesClosed", "0"); await at("09:53:05"); await set("lanesClosed", "1");
  await p.click("#composeButton"); await wait();
  let line = (await p.innerText("#outputArea")).split("\n").find(l => /26112799999/.test(l)) || "";
  check("4 the line ends with Updates giving the reopening and the closure with their times", /Updates: 9:52 AM [^;]*All Lanes Open; 9:53 AM 1 of 3 Lanes Closed[^;]*\.$/.test(line.trim()) || /Updates: .*9:52 AM.*9:53 AM/.test(line), line);

  // 5 Queue
  await at("09:56:00"); await set("queue", "0.5");
  const maxq = await p.textContent(row(".maxQ")).catch(() => "");
  await p.click("#composeButton"); await wait();
  line = (await p.innerText("#outputArea")).split("\n").find(l => /26112799999/.test(l)) || "";
  check("5 the field shows (max 1 reported)", /max 1 reported/.test(maxq), maxq);
  check("5 Compose still says Queue of 1 mile", /Queue of 1 mile/.test(line), line);

  // 6 Mini-Update
  await p.click(row("[data-act=showMini]")); await wait();
  let mt = await p.innerText("#outputArea");
  check("6 1 of 3 lanes, no condition: no criterion met, Draft anyway offered", !mt.includes("SUBJECT") && /No Mini-Update criterion/.test(mt) && await p.locator("#outputArea [data-act=miniAnyway]").count() === 1, mt.slice(0, 300));
  await p.check(row("[data-f=cond_overturned]")); await wait(); await p.click(row("[data-act=showMini]")); await wait();
  mt = await p.innerText("#outputArea");
  check("6 with Overturned commercial vehicle a draft appears, naming that criterion", mt.includes("SUBJECT") && /overturned commercial vehicle/i.test(mt), mt.slice(0, 300));
  await p.uncheck(row("[data-f=cond_overturned]")); await wait();
  check("6 unticked again", await p.evaluate(i => !IncidentLog.fold(IncidentLog.state.incidents.find(q => q.id === i)).cond.overturned, id));

  // 7 Cleared
  await at("10:10:00"); await set("reopened", "1010"); await at("10:20:00"); await set("cleared", "1020");
  await p.click("#composeButton"); await wait();
  line = (await p.innerText("#outputArea")).split("\n").find(l => /26112799999/.test(l)) || "";
  check("7 the line gives the reopened and cleared times and the duration", /Reopened at 10:10 AM/.test(line) && /Cleared at 10:20 AM/.test(line) && /Incident Duration of 1 hour 15 minutes/.test(line), line);

  // 8 Copy, then read the clipboard back
  await p.evaluate(() => navigator.clipboard.writeText("")); await p.click("#copyOut"); await wait(400);
  const info = await p.textContent("#pubInfo"), area = await p.innerText("#outputArea");
  const clip = await p.evaluate(async () => { const it = await navigator.clipboard.read(); const o = {}; for (const x of it) for (const t of x.types) o[t] = await (await x.getType(t)).text(); return o; });
  check("8 Copy says Copied.", /Copied\./.test(info), info);
  check("8 the clipboard holds the output text", (clip["text/plain"] || "").replace(/\s+/g, " ").trim() === area.replace(/\s+/g, " ").trim(), Object.keys(clip));
  check("8 the clipboard also holds formatted text (HTML), so formatting can survive a paste", /<(b|strong|span|div|p|br)[\s>]/i.test(clip["text/html"] || "") && /26112799999/.test(clip["text/html"] || ""), (clip["text/html"] || "").slice(0, 200));

  // 9 Reload
  await p.reload(); await p.waitForFunction(() => !!window.IncidentLog); await wait(600);
  check("9 after a reload the entry is still there, with the small snapshot view", await p.locator(row("")).count() === 1 && await p.locator(row("img.snapThumb")).count() === 1);

  // 10 Export
  const dl = p.waitForEvent("download"); await p.click("#exp"); const d = await dl; const exp = path.join(dir, d.suggestedFilename()); await d.saveAs(exp);
  const ex = JSON.parse(fs.readFileSync(exp, "utf8"));
  check("10 Export downloads tmc_incident_log_2026-11-27.json with the saved entries and the trial entry", d.suggestedFilename() === "tmc_incident_log_2026-11-27.json" && ex.v === 1 && ex.incidents.length === real.incidents.length + 1, [d.suggestedFilename(), ex.incidents.length]);

  // Afterwards: remove the made-up incident with x Remove
  await p.click(row("[data-act=delInc]")); await wait(400);
  const after = await p.evaluate(() => IncidentLog.state.incidents.map(i => i.id));
  check("afterwards: x Remove takes the made-up incident out; the saved entries stay", JSON.stringify(after) === JSON.stringify(oldBefore.ids), after);
  // the export re-imports by merge (adds back only the trial entry), then remove it again
  await p.setInputFiles("#file", []).catch(() => {}); await p.evaluate(() => { window.__m = 1; });
  await p.click("#impM").catch(() => {}); // opens the hidden file input; set it directly
  await p.setInputFiles("#file", exp); await wait(500);
  const merged = await p.evaluate(() => IncidentLog.state.incidents.length);
  check("the export imports by merge, adding back only the entry not present", merged === real.incidents.length + 1, merged);
  const tid = await p.evaluate(r => IncidentLog.state.incidents.find(i => !r.includes(i.id)).id, oldBefore.ids);
  await p.click(`table[data-row='${tid}'] [data-act=delInc]`); await wait(400);
  await p.close();

  // the earlier page, opened after the candidate has saved
  po = await open(oldP, "old", "2026-11-27T10:30:00");
  const oldAfter = await po.evaluate(() => ({ n: IncidentLog.state.incidents.length, ids: IncidentLog.state.incidents.map(i => i.id), text: IncidentLog.composeAll().text || JSON.stringify(IncidentLog.composeAll()) }));
  check("afterwards: the earlier page lists only the saved entries", JSON.stringify(oldAfter.ids) === JSON.stringify(oldBefore.ids), oldAfter.ids);
  check("afterwards: its Shift Update for them is unchanged", oldAfter.text === oldBefore.text, [oldBefore.text.slice(0, 200), oldAfter.text.slice(0, 200)]);
  check("no page errors on either page", errs.old.length === 0 && errs.new.length === 0, errs);
  fs.writeFileSync(out_, JSON.stringify({ earlier: old_, candidate: new_, results: R }, null, 1));
  const n = R.filter(x => !x.ok).length; console.log(n ? "FAILURES " + n + " of " + R.length : "ALL PASS " + R.length); await b.close();
})();
