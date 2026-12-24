// Look test: screenshots of a reference page and a candidate page in the same states, compared byte for byte
// (one narrow exception, below: at most 100 pixels one level apart).
// Usage: node look.test.js workbench|incident_log <reference page> <candidate page> <out dir> [<incident log state .json>]
// Both pages open from disk with outside requests blocked (map tiles show as blank background on both), the clock
// fixed at 2026-11-28 12:00 ET, at three window sizes. States:
//   workbench: as loaded (scenario 1 offline), then each tab: courses, quick, router, plan
//   incident_log: empty, then with the given state loaded through IncidentLog.setState (as tests/phone.js does)
// Screenshots that differ are kept in <out dir> for review; identical pairs are counted, not kept.
// How a screenshot is taken (21 Dec, L128): not after a fixed wait. The two pages are open side by side in the same
// state; each is shot until two shots in a row are byte-identical (the page has settled; at most 40 tries, 250 ms
// apart), and if the two settled shots differ, both are shot again, up to 8 rounds, before the pair counts as
// different. A real change is the same every time, so it still fails; what passes is only a difference that comes
// and goes. Why: a fixed 300-500 ms wait caught the 15 MB workbench mid-paint on a slow runner (repo main CI, 21 Dec:
// 3 of 15 shots differed between identical pages), and Chromium sometimes antialiases a rounded corner one level
// differently between two loads of the same page (9 pixels, off by 1, seen here 21 Dec). A page that never settles
// is reported as a failure of its own.
// One level of antialiasing (22 Dec, L133): that rounded corner can also stay one level different for as long as a
// page is open, so shooting again does not clear it (seen under load between identical pages: 9 to 20 pixels,
// each off by 1 of 255). If the 8 rounds end with two shots of the same size in which at most 100 pixels differ and
// none by more than 1 level in any channel, the pair counts as the same and is named in the result line. A moved
// letter, a changed color or a new element changes far more than that, and still fails.
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const [kind, ref, cand, outDir, stateFile] = process.argv.slice(2);
const NOISE_PIXELS = 100, NOISE_LEVEL = 1;
const SIZES = [[1920, 1080], [1366, 768], [1024, 768]];
(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const b = await chromium.launch(); let same = 0, differ = [], noise = [], errs = [], total = 0;
  const settled = async (p, label) => {
    let prev = await p.screenshot({ fullPage: true });
    for (let i = 0; i < 40; i++) {
      await p.waitForTimeout(250);
      const cur = await p.screenshot({ fullPage: true });
      if (Buffer.compare(prev, cur) === 0) return cur;
      prev = cur;
    }
    errs.push(label + ": never settled (no two shots in a row matched in 40 tries)"); return prev;
  };
  const open = async (page_, w, h) => {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, timezoneId: "America/New_York" });
    p.on("pageerror", e => errs.push(path.basename(page_) + ": " + e.message));
    await p.route(/^https?:/, r => r.abort());
    await p.clock.setFixedTime(new Date("2026-11-28T17:00:00Z"));
    await p.goto("file://" + path.resolve(page_));
    return p;
  };
  // How two shots differ, read from their pixels in a blank page: { size, pixels, level }.
  const blank = await b.newPage();
  const difference = (A, B) => blank.evaluate(async shots => {
    const [a, c] = await Promise.all(shots.map(async s => {
      const im = new Image(); im.src = "data:image/png;base64," + s; await im.decode();
      const cv = document.createElement("canvas"); cv.width = im.width; cv.height = im.height;
      const g = cv.getContext("2d"); g.drawImage(im, 0, 0); return g.getImageData(0, 0, im.width, im.height);
    }));
    if (a.width !== c.width || a.height !== c.height) return { size: false };
    let pixels = 0, level = 0;
    for (let i = 0; i < a.data.length; i += 4) {
      const d = Math.max(...[0, 1, 2, 3].map(j => Math.abs(a.data[i + j] - c.data[i + j])));
      if (d) { pixels++; if (d > level) level = d; }
    }
    return { size: true, pixels, level };
  }, [A, B].map(x => x.toString("base64")));
  const kept = [];
  const compare = async (pa, pb, k) => {
    total++;
    let A, B;
    for (let round = 0; round < 8; round++) {
      if (round) await pa.waitForTimeout(250);
      A = await settled(pa, "reference " + k); B = await settled(pb, "candidate " + k);
      if (Buffer.compare(A, B) === 0) break;
    }
    const d = Buffer.compare(A, B) === 0 ? null : await difference(A, B);
    if (!d) same++;
    else if (d.size && d.pixels <= NOISE_PIXELS && d.level <= NOISE_LEVEL) { same++; noise.push(`${k} (${d.pixels} pixels, ${d.level} level)`); }
    else { differ.push(k); fs.writeFileSync(path.join(outDir, `${kind}_${k}_reference.png`), A); fs.writeFileSync(path.join(outDir, `${kind}_${k}_candidate.png`), B); }
    // one screenshot of each state at 1366x768, kept so a person can see what was compared
    if (k.startsWith("1366x768")) kept.push([k, B]);
  };
  for (const [w, h] of SIZES) {
    const pa = await open(ref, w, h), pb = await open(cand, w, h), both = f => Promise.all([f(pa), f(pb)]);
    if (kind === "workbench") {
      await both(p => p.waitForFunction(() => window.__t && window.__t.RESULT, null, { timeout: 60000 }));
      await compare(pa, pb, `${w}x${h}_loaded`);
      for (const tab of ["courses", "quick", "router", "plan"]) { await both(p => p.evaluate(t => window.__t.setTab(t), tab)); await compare(pa, pb, `${w}x${h}_${tab}`); }
    } else {
      await both(async p => { await p.evaluate(() => localStorage.clear()); await p.reload(); });
      await compare(pa, pb, `${w}x${h}_empty`);
      if (stateFile) { const st = JSON.parse(fs.readFileSync(stateFile, "utf8")); await both(p => p.evaluate(s => IncidentLog.setState(s), st)); await compare(pa, pb, `${w}x${h}_state`); }
    }
    await pa.close(); await pb.close();
  }
  for (const [k, B] of kept) fs.writeFileSync(path.join(outDir, `${kind}_${k}.png`), B);
  console.log(`${kind}: ${same} of ${total} screenshots identical${noise.length ? "; antialiasing only: " + noise.join(", ") : ""}${differ.length ? "; DIFFER: " + differ.join(", ") : ""}; page errors: ${errs.length ? errs.join(" | ") : "none"}`);
  await b.close(); process.exit(differ.length || errs.length ? 1 : 0);
})();
