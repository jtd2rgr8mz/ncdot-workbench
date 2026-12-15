// Exit mileposts against NCDOT's own mile-marker signs, 14 Dec 2026 (ledger L75): every exit in the input list must carry,
// in the incident log's stored exit list, the signed milepost that NCDOT's signs give at NCDOT's exit points (within 0.15 mi).
// Before 14 Dec the list (Wikipedia, 4 Nov) put I-85 from Orange to Warren about 1 mi high and I-295 in Cumberland about
// 1.4 mi low. Live NCDOT data wins. Usage: node exit_mileposts.test.js <exit_index.json> <ncdot_sign_mileposts.txt>
const fs = require("fs");
const [idx, ref] = process.argv.slice(2);
const routes = JSON.parse(fs.readFileSync(idx, "utf8")).routes;
const rows = fs.readFileSync(ref, "utf8").split("\n").filter(l => l && !l.startsWith("#")).map(l => l.split(";"));
const bad = [];
for (const [route, exit, county, mm] of rows) {
  const hit = (routes[route] || []).filter(r => r[0] === exit && r[2] === county);
  if (hit.length !== 1) { bad.push(route + " exit " + exit + " (" + county + "): " + hit.length + " rows in the list"); continue; }
  if (Math.abs(parseFloat(hit[0][1]) - parseFloat(mm)) > 0.15) bad.push(route + " exit " + exit + " (" + county + "): MM " + hit[0][1] + ", NCDOT signs " + mm);
}
if (bad.length) { console.log("FAIL\n" + bad.join("\n")); process.exit(1); }
console.log("ok: all " + rows.length + " exits carry NCDOT's signed milepost (" + rows.filter(r => r[4] === "shift").length + " by county shift, APPROXIMATE)");
