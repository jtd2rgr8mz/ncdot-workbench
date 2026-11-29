// Demo mode: NCDOT's replies answered from recordings (tests/fixtures/site/*.json), so the app can be shown where
// NCDOT can't be reached. A request is matched by its URL and body; when the same request was made several times in a
// recording (the identify retries), its replies are given in the recorded order, and the last one repeats. Any other
// request gets an ArcGIS error, which the app reports as it would a failed live call (the map drawing is not recorded).
import {createClient} from "./ncdot.js";

export function demoFetch(recordings) {
  const byKey = new Map(), used = new Map();
  for (const r of recordings) for (const c of r.calls) {
    const k = c.url + "\n" + c.body;
    if (!byKey.has(k)) byKey.set(k, []);
    byKey.get(k).push(r.replies[c.reply]);
  }
  const answer = text => ({ok: true, json: async () => JSON.parse(text)});
  return async (url, opt = {}) => {
    const k = url + "\n" + String(opt.body ?? ""), list = byKey.get(k);
    if (!list) return answer(JSON.stringify({error: {code: 0, message: "not in the demo recordings"}}));
    const i = used.get(k) || 0; used.set(k, i + 1);
    return answer(list[Math.min(i, list.length - 1)]);
  };
}

// A client for demo mode: the usual retries (a recording holds the error replies that were retried), no pauses.
export const demoClient = recordings => createClient({fetch: demoFetch(recordings), pause: () => Promise.resolve()});

// The recorded points, offered as starting points in demo mode.
export const demoPoints = recordings => recordings.map(r => ({name: r.name, input: r.input,
  label: `${r.expected.primary.name} ${r.expected.primary.dir}, ${r.expected.primary.county}`}));
