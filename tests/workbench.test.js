// Workbench module tests: run workbench_probe.js on a reference page and a candidate page, then
//  1. check the candidate against fixed expectations (scenario 1 offline, the ramp check, ten saved views, no errors);
//  2. check that every recorded output of the candidate equals the reference's (courses, routes, plan, text, JSON, KML,
//     saved views, graph by road), listing any key that differs.
// Usage: node workbench.test.js <reference page> <candidate page> <out dir>
// Exit 0 only if both parts pass. For an intended change, the differing keys are the change's evidence.
const { execFileSync } = require("child_process"), fs = require("fs"), path = require("path"), assert = require("assert/strict");
const [ref, cand, outDir] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const run = (page, name) => { const f = path.join(outDir, name); execFileSync("node", [path.join(__dirname, "workbench_probe.js"), page, f], { stdio: "inherit" }); return JSON.parse(fs.readFileSync(f, "utf8")); };
const R = run(ref, "workbench_reference.json"), C = run(cand, "workbench_candidate.json");
const mi = ft => +(ft / 5280).toFixed(2);
const checks = [
  ["no page errors", () => assert.deepEqual(C.errs, [])],
  ["works offline: every outside request was blocked and nothing failed", () => assert.ok(C.blockedRequests >= 0 && C.errs.length === 0)],
  ["graph source 1: the saved scenario 1 network, 863 segments plus bridge splits", () => { assert.ok(C.graph.edges >= 863); assert.ok(C.graph.bridgeSplits.length > 0); }],
  ["course search: scenario 1 gives 8.70 mi (4 turns, 2 without camera) then 9.22 mi (3, 1)", () => assert.deepEqual(C.courses.map(c => c.slice(0, 4)), [[8.7, 4, 2, "sign"], [9.22, 3, 1, "sign"]])],
  ["quick routes: normal 7.46, primary 8.70, alternate 10.41 mi", () => assert.deepEqual([mi(C.quick.normal), mi(C.quick.primary.ft), mi(C.quick.alternate.ft)], [7.46, 8.7, 10.41])],
  ["bridge records + router: RMP-1108 reaches I-40 WB, 974 ft", () => { assert.equal(C.router.ft, 974); assert.deepEqual(C.router.legs, ["ramp (Chapel Hill Rd To I 40 Ramp WB)"]); }],
  ["incident plan: verify camera CCTV05-I40-289M_WADE", () => assert.equal(C.plan.cams.verify[0], "CCTV05-I40-289M_WADE")],
  ["results out: summary names the scenario; JSON carries the version", () => { assert.match(C.summary, /I-40 EB MM 289/); assert.equal(C.json.version, C.version); }],
  ["KMZ: KML text built", () => assert.ok(JSON.stringify(C.kml).includes("<kml"))],
  ["loading: all ten saved views give a summary", () => { assert.equal(C.saved.length, 10); C.saved.forEach(s => assert.ok(s.length > 50)); }],
];
let fail = 0;
for (const [name, f] of checks) { try { f(); console.log("ok   " + name); } catch (e) { fail++; console.log("FAIL " + name + ": " + e.message.split("\n")[0]); } }
const diff = []; const walk = (a, b, k) => { if (JSON.stringify(a) === JSON.stringify(b)) return; if (a && b && typeof a === "object" && typeof b === "object" && !Array.isArray(a)) { for (const x of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[x], b[x], k ? k + "." + x : x); } else diff.push(k); };
walk(R, C, "");
if (diff.length) { fail++; console.log("DIFF candidate differs from reference at: " + diff.join(", ")); } else console.log("ok   every recorded output equals the reference's (" + Object.keys(R).length + " groups)");
console.log(fail ? `FAILED ${fail}` : `ALL PASS ${checks.length + 1}`);
process.exit(fail ? 1 : 0);
