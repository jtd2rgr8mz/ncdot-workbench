// Look test: screenshots of a reference page and a candidate page in the same states, compared byte for byte.
// Usage: node look.test.js workbench|incident_log <reference page> <candidate page> <out dir> [<incident log state .json>]
// Both pages open from disk with outside requests blocked (map tiles show as blank background on both), the clock
// fixed at 2026-11-28 12:00 ET, at three window sizes. States:
//   workbench: as loaded (scenario 1 offline), then each tab: courses, quick, router, plan
//   incident_log: empty, then with the given state loaded through IncidentLog.setState
// Screenshots that differ are kept in <out dir> for review; identical pairs are counted, not kept.
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const [kind, ref, cand, outDir, stateFile] = process.argv.slice(2);
const SIZES = [[1920, 1080], [1366, 768], [1024, 768]];
(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const b = await chromium.launch(); let same = 0, differ = [], errs = [];
  const shots = async (page_) => {
    const out = {};
    for (const [w, h] of SIZES) {
      const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, timezoneId: "America/New_York" });
      p.on("pageerror", e => errs.push(path.basename(page_) + ": " + e.message));
      await p.route(/^https?:/, r => r.abort());
      await p.clock.setFixedTime(new Date("2026-11-28T17:00:00Z"));
      await p.goto("file://" + path.resolve(page_));
      if (kind === "workbench") {
        await p.waitForFunction(() => window.__t && window.__t.RESULT, null, { timeout: 60000 }); await p.waitForTimeout(500);
        out[`${w}x${h}_loaded`] = await p.screenshot({ fullPage: true });
        for (const tab of ["courses", "quick", "router", "plan"]) { await p.evaluate(t => window.__t.setTab(t), tab); await p.waitForTimeout(300); out[`${w}x${h}_${tab}`] = await p.screenshot({ fullPage: true }); }
      } else {
        await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300);
        out[`${w}x${h}_empty`] = await p.screenshot({ fullPage: true });
        if (stateFile) { await p.evaluate(s => IncidentLog.setState(s), JSON.parse(fs.readFileSync(stateFile, "utf8"))); await p.waitForTimeout(300); out[`${w}x${h}_state`] = await p.screenshot({ fullPage: true }); }
      }
      await p.close();
    }
    return out;
  };
  const A = await shots(ref), B = await shots(cand);
  for (const k of Object.keys(A)) {
    if (B[k] && Buffer.compare(A[k], B[k]) === 0) same++;
    else { differ.push(k); fs.writeFileSync(path.join(outDir, `${kind}_${k}_reference.png`), A[k]); if (B[k]) fs.writeFileSync(path.join(outDir, `${kind}_${k}_candidate.png`), B[k]); }
  }
  // one screenshot of each state at the first size, kept so a person can see what was compared
  for (const k of Object.keys(B).filter(k => k.startsWith("1366x768"))) fs.writeFileSync(path.join(outDir, `${kind}_${k}.png`), B[k]);
  console.log(`${kind}: ${same} of ${Object.keys(A).length} screenshots identical${differ.length ? "; DIFFER: " + differ.join(", ") : ""}; page errors: ${errs.length ? errs.join(" | ") : "none"}`);
  await b.close(); process.exit(differ.length || errs.length ? 1 : 0);
})();
