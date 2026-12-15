// Exit-list notes, 14 Dec 2026: movement evidence kept apart from context. Challenges the classification rather than
// repeating it: hand-written cases from the definition (including wordings built to trap it), a check that no source
// text is lost, a check that every hidden exit traces to one movement clause, and the hidden exits compared with the
// previous build's rule, every difference named here.
// Usage: node exit_notes.test.js <06_exit_lookup.js> <exit_index.json> [<previous 06_exit_lookup.js>]
const fs = require("fs"), assert = require("assert");
function load(file) { const src = fs.readFileSync(file, "utf8"), ctx = {};
  const body = src.slice(src.indexOf("function travelOf"), src.indexOf("function buildExitGroups"));
  new Function("ctx", body + ";ctx.noteHides=noteHides;ctx.classifyNote=typeof classifyNote!=='undefined'?classifyNote:null;")(ctx); return ctx; }
const [cur, idxFile, prevFile] = process.argv.slice(2), L = load(cur), IDX = JSON.parse(fs.readFileSync(idxFile, "utf8"));
const hides = (n, t, k) => !!L.noteHides(n, t, k), kinds = (n, t, k) => L.classifyNote(n, t, k).map(c => c.kind);
const checks = [
  // movements on the route, in certain wordings
  ["“Westbound exit and eastbound entrance” hides the exit for eastbound travel only", () => { assert(hides("Westbound exit and eastbound entrance", "E")); assert(!hides("Westbound exit and eastbound entrance", "W")); }],
  ["“No westbound exit; eastbound left exit” hides it for westbound only", () => { assert(hides("No westbound exit; eastbound left exit", "W")); assert(!hides("No westbound exit; eastbound left exit", "E")); }],
  ["“Northbound exit only” hides it for southbound", () => assert(hides("Northbound exit only; exit number based on I-85 mileage", "S"))],
  ["“Southbound exits and northbound entrance” (plural) hides it for northbound", () => assert(hides("Southbound exits and northbound entrance", "N"))],
  ["a left exit says that direction has an exit, not that the other has none", () => { assert(!hides("eastbound left exit", "W")); assert(!hides("Left exit northbound", "S")); }],
  ["both directions described without a separator: nothing hidden", () => ["E", "W"].forEach(t => assert(!hides("Eastbound exit and entrance Westbound exit and entrance", t)))],
  ["notes that disagree hide nothing", () => ["E", "W"].forEach(t => assert(!hides("Westbound exit; eastbound left exit", t)))],
  // context that names directions must never hide
  ["history: “was an eastbound exit and westbound entrance” hides nothing", () => { assert(!hides("Permanently closed as of October 1, 2012; was an eastbound exit and westbound entrance", "W")); assert(kinds("was an eastbound exit and westbound entrance").includes("history")); }],
  ["history inside a signing clause is split off and kept", () => { const k = L.classifyNote("Signed southbound as exits 81A (west) and 81B (east) Formerly right lane exit only on nort"); assert.deepStrictEqual(k.map(x => x.kind), ["signing", "history", "cut"]); }],
  ["construction: an opening date makes the exit exist, it does not close the other direction", () => { assert(!hides("Westbound exit opened November 22, 2024", "E")); const k = L.classifyNote("Westbound exit opened November 22, 2024")[0]; assert.strictEqual(k.kind, "movement"); assert.strictEqual(k.also, "construction"); }],
  ["construction with an unclear movement is flagged incomplete and hides nothing", () => { const n = "Southbound exit and northbound entrance from US 52 opened to traffic on November 19, 2023"; assert(!hides(n, "N")); assert.strictEqual(L.classifyNote(n)[0].also, "incomplete"); }],
  ["connected road: “No access from US 421 south to I-40 west” hides nothing", () => { assert(!hides("No access from US 421 south to I-40 west; eastbound left exit", "W")); assert(kinds("No access from US 421 south to I-40 west").includes("connected")); }],
  ["connected road: “US 220 south exit 79” is not a movement on the route", () => assert.deepStrictEqual(kinds("Northbound exit and southbound entrance; US 220 south exit 79"), ["movement", "connected"])],
  ["signing: “Signed westbound as exits 283A (I-540 east) and 283B (NC 540 west)” hides nothing", () => { ["E", "W"].forEach(t => assert(!hides("Signed westbound as exits 283A (I-540 east) and 283B (NC 540 west); I-540 exit 1", t))); assert.strictEqual(kinds("Signed westbound as exits 283A (I-540 east) and 283B (NC 540 west)")[0], "signing"); }],
  ["managed lanes: an HOV/toll-lane movement does not hide a general-purpose exit", () => assert(!hides("Northbound exit and southbound entrance of HOV3+/toll lanes", "S"))],
  ["another axis: a north/south movement on an east/west route is shown as a connected road's direction", () => { assert(!hides("Northern end of US 29/US 220 overlap; northbound exit and southbound entrance", "E")); const k = L.classifyNote("northbound exit and southbound entrance", "E")[0]; assert.strictEqual(k.kind, "connected"); assert(k.otherAxis); }],
  ["route's own movement in an uncertain wording is flagged, not guessed: “southbound access is via exit 85”", () => { assert(!hides("North end of US 21 overlap; southbound access is via exit 85", "S")); assert(kinds("southbound access is via exit 85").includes("incomplete")); }],
  ["“Bus.” does not end a sentence: the clause stays whole", () => assert.strictEqual(L.classifyNote("Signed as 10A (Bus. US 70 east) and 10B (US 70 west) westbound").length, 1)],
  ["NCDOT contradicts I-85 exit 174A (Durham): the clause is shown as contradicted and hides nothing", () => { const n = "Southern end of US 15/US 501 concurrency; southbound exit and northbound entrance", k = "I-85|174A|Durham";
    assert(!hides(n, "N", k)); assert(kinds(n, "", k).includes("contradicted")); assert(hides(n, "N", "I-85|174A|Orange")); }],
];
// every note in the stored exit list
const all = []; for (const [route, rows] of Object.entries(IDX.routes)) for (const r of rows) if (r[5]) all.push({route, r, key: route + "|" + r[0] + "|" + r[2]});
const squash = s => String(s).replace(/[\s;.]/g, "");
checks.push(["no source text lost: the clauses of every note put back together give the note", () => { for (const {r} of all) assert.strictEqual(L.classifyNote(r[5]).filter(c => c.kind !== "cut").map(c => squash(c.text)).join(""), squash(r[5]), r[5]); }]);
checks.push(["every hidden exit traces to a movement clause on the axis of travel", () => { for (const {r, key} of all) for (const t of "NSEW") if (hides(r[5], t, key))
  assert(L.classifyNote(r[5], t, key).some(c => c.kind === "movement" && ((c.mv.only && c.mv.dir !== t) || (c.mv.none && c.mv.dir === t))), key + " " + t); }]);
checks.push(["every note cut at 90 characters in the stored list says so", () => { for (const {r} of all) if (r[5].length >= 90 && !/[.)]$/.test(r[5].trim())) assert(kinds(r[5]).includes("cut"), r[5]); }]);
if (prevFile) { const P = load(prevFile), want = ["I-73|97B|Guilford N +", "I-85|174A|Durham N -", "I-85 BUS|220|Guilford S +", "I-85 BUS|132|Guilford S +"], got = [];
  for (const {r, key} of all) for (const t of "NSEW") { const a = !!P.noteHides(r[5], t), b = hides(r[5], t, key); if (a !== b) got.push(key + " " + t + " " + (b ? "+" : "-")); }
  checks.push(["hidden exits differ from the previous rule in exactly the four named cases", () => assert.deepStrictEqual(got.sort(), want.sort())]); }
let fail = 0; for (const [name, fn] of checks) { try { fn(); console.log("ok   " + name); } catch (e) { fail++; console.log("FAIL " + name + ": " + e.message); } }
console.log(fail ? "FAILED " + fail : "ALL PASS " + checks.length); process.exit(fail ? 1 : 0);
