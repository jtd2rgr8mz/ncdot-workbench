// Record a site lookup's NCDOT replies, so tests/site/site.test.mjs can run it offline.
//
//   node tests/site/record.mjs <name> <x> <y>             e.g.  node tests/site/record.mjs s1_junction4 2075040 743607
//
// Runs app/lib/site.js live (stages 1-7 and 9; drawing needs a browser and is not recorded) and writes
// tests/fixtures/site/<name>.json: the input, every request in order with its reply, and the result as the expected result.
// Replies that recur identically are stored once. Behind an HTTPS proxy, run with NODE_USE_ENV_PROXY=1 (Node 22.21+).
import {writeFileSync, mkdirSync} from "node:fs";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";
import {createClient} from "../../app/lib/ncdot.js";
import {siteLookup} from "../../app/lib/site.js";

const [name, x, y] = process.argv.slice(2);
if (!name || !x || !y) { console.error("usage: node tests/site/record.mjs <name> <x> <y>"); process.exit(2); }
const input = {x: +x, y: +y}, calls = [], replies = [], index = new Map();
const recordingFetch = async (url, opt) => {
  const body = String(opt.body), r = await fetch(url, opt), text = await r.text();
  if (!index.has(text)) { index.set(text, replies.length); replies.push(text); }
  calls.push({url, body, reply: index.get(text)});
  return {ok: r.ok, json: async () => JSON.parse(text)};
};
const client = createClient({fetch: recordingFetch});
const {result} = await siteLookup(input, client);
const out = join(dirname(fileURLToPath(import.meta.url)), "..", "fixtures", "site", name + ".json");
mkdirSync(dirname(out), {recursive: true});
writeFileSync(out, JSON.stringify({name, input, recorded: new Date().toISOString(), base: client.base, calls, replies, expected: result}) + "\n");
console.log(`${out}: ${calls.length} requests, ${replies.length} distinct replies, ${result.junctions.length} junctions`);
