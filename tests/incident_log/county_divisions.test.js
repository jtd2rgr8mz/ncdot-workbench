// County list against NCDOT's county layer, 14 Dec 2026: every county of the incident log's list must sit at NCDOT's county
// code (its place in the list) and in NCDOT's division (NCDOT_CountyBdy_Poly, DIV_NBR, read live 14 Dec 2026 in the
// built-in browser; proposed/live_data_review_2026-12-14). Live NCDOT data wins over the template's values.
// Usage: node county_divisions.test.js <01_config.js> <02_small_helpers.js> <ncdot_counties_divisions.txt>
const fs = require("fs"), assert = require("assert");
const [cfg, helpers, ref] = process.argv.slice(2);
const ctx = {}, hsrc = fs.readFileSync(helpers, "utf8");
const body = fs.readFileSync(cfg, "utf8").match(/var COUNTIES=\[[\s\S]*?\];/)[0] + "\nvar ICM_ZONES=[];\n" +
  hsrc.slice(hsrc.indexOf("function digits"), hsrc.indexOf("/* ICM zone location parsing"));
new Function("ctx", body + ";ctx.COUNTY=COUNTY;ctx.divisionOf=divisionOf;")(ctx);
const live = fs.readFileSync(ref, "utf8").trim().split(";").map(x => x.split("="));
assert.strictEqual(ctx.COUNTY.items.length - 1, live.length, "100 counties");
const bad = [];
live.forEach(([code, name, div]) => {
  const i = ctx.COUNTY.items.indexOf(name);
  if (i !== +code) bad.push(name + ": at " + i + ", NCDOT code " + code);
  if (ctx.divisionOf(name) !== div) bad.push(name + ": Division " + ctx.divisionOf(name) + ", NCDOT " + div);
});
if (bad.length) { console.log("FAIL\n" + bad.join("\n")); process.exit(1); }
console.log("ok: all " + live.length + " counties at NCDOT's code and in NCDOT's division (Surry " + ctx.divisionOf("Surry") + ", Yadkin " + ctx.divisionOf("Yadkin") + ")");
