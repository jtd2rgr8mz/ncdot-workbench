// Site lookup tests, offline: app/lib/site.js answered from recorded NCDOT replies (tests/fixtures/site/*.json).
//
//   node tests/site/site.test.mjs [<out dir>]
//
// For each recording: every request must equal the recorded one, in the same order (any other request fails the test);
// the result must equal the recorded result; and the movements named below must have the answers listed. Those are the
// answers the workbench preview gave at the same junctions (agenda/01_courses_questions/checks/2026-11-28-answers/), and the
// two cases the data does not settle. Exit 0 only if all pass.
import {readFileSync, readdirSync, writeFileSync, mkdirSync} from "node:fs";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";
import {createClient} from "../../app/lib/ncdot.js";
import {siteLookup} from "../../app/lib/site.js";

const HERE = dirname(fileURLToPath(import.meta.url)), FIX = join(HERE, "..", "fixtures", "site"), OUT = process.argv[2];
const KNOWN = {
  s1_junction4: [
    ["Can traffic on Chapel Hill Rd [NC-54] continue straight onto ramp RMP-1112 (Chapel Hill Rd To I 40 Ramp EB) here?", "yes"],
    ["Can traffic on ramp RMP-1112 (Chapel Hill Rd To I 40 Ramp EB) continue straight onto Chapel Hill Rd [NC-54] here?", "no"],
    ["Can traffic on Chapel Hill Rd [NC-54] turn left onto ramp RMP-1110 (I 40 Exit 290 Ramp EB) here?", "open", 3],   // enters the ramp mid-way
  ],
  s1_junction1: [
    ["Can traffic on ramp RMP-1222 continue straight onto N Harrison Ave [SR-1652] here?", "yes"],
    ["Can traffic on ramp RMP-1222 make a U-turn onto N Harrison Ave [SR-1652] here?", "open"],   // a U-turn
  ],
  // bridge 600972 (I77 RAMPS over US 21, RTE_ID 80006022060): it carries ramp RMP-6022 over Statesville Rd where the road data
  // shows them meeting, so those movements stay open; it does not carry RMP-6024, 59 ft away
  s6_bridge590972: [
    ["Can traffic on ramp RMP-6022 (I-485 Ra) turn left onto Statesville Rd [US-21] here?", "open", 1],
    ["Can traffic on ramp RMP-6022 (I-485 Ra) turn right onto Statesville Rd [US-21] here?", "open", 1],
    ["Can traffic on ramp RMP-6024 (I-485 Ra) turn right onto Statesville Rd [US-21] here?", "yes", 2],
  ],
};
let fail = 0, n = 0;
const ok = (c, text) => { n++; console.log((c ? "ok   " : "FAIL ") + text); if (!c) fail++; };
for (const f of readdirSync(FIX).filter(f => f.endsWith(".json")).sort()) {
  const fx = JSON.parse(readFileSync(join(FIX, f), "utf8")), name = fx.name;
  let i = 0, wrong = null;
  const replay = async (url, opt) => {
    const c = fx.calls[i++];
    if (!c || c.url !== url || c.body !== String(opt.body)) { wrong = wrong || `request ${i}: ${url.replace(fx.base, "")}`; throw new Error("not in the recording: " + wrong); }
    return {ok: true, json: async () => JSON.parse(fx.replies[c.reply])};
  };
  let result = null;
  try { result = (await siteLookup(fx.input, createClient({base: fx.base, fetch: replay, pause: async () => {}}))).result; } catch (e) { ok(false, `${name}: lookup stopped (${e.message})`); continue; }
  ok(!wrong && i === fx.calls.length, `${name}: made exactly the ${fx.calls.length} recorded requests, in order`);
  const got = JSON.stringify(result), want = JSON.stringify(fx.expected);
  ok(got === want, `${name}: result equals the recorded result (${result.junctions.length} junctions, ${result.runs.length} runs, ${result.structures.length} structures)`);
  if (OUT) { mkdirSync(OUT, {recursive: true}); writeFileSync(join(OUT, name + ".result.json"), JSON.stringify(result, null, 1)); }
  for (const [question, answer, junction] of KNOWN[name] || []) {
    const m = result.junctions.filter(j => !junction || j.n === junction).flatMap(j => j.movements).find(x => x.question === question);
    ok(m && m.answer === answer, `${name}: ${answer.toUpperCase()} ${question}${m && m.answer !== answer ? " (got " + m.answer + ")" : m ? "" : " (not found)"}`);
  }
}
console.log(fail ? `FAILED ${fail} of ${n}` : `ALL PASS ${n}`);
process.exit(fail ? 1 : 0);
