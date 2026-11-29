// NCDOT's public GIS services, called from any origin (the server answers cross-origin requests: Access-Control-Allow-Origin
// is set to the asking origin, read 28 Nov 2026). Works in a browser and in Node 18+ (global fetch).
//
//   const client = createClient();                       // NCDOT's services
//   const j = await client.call("1 locate", "Utilities/Geometry/GeometryServer/project", {...});
//
// call(stage, path, params) posts the parameters as a form (objects as JSON, f=json added). An ArcGIS error body is sent
// again, up to `tries` times (5): some of NCDOT's layers fail a request now and then and answer the same request next time.
// Each answered call is kept in `trace` as {stage, service, tries}. `pause(ms)` waits between repeated requests; a test can
// pass one that doesn't wait, and its own `fetch` to answer from recorded replies.
export const NCDOT = "https://gis11.services.ncdot.gov/arcgis/rest/services/";

// fetch is wrapped: a browser refuses window.fetch called on its own ("Illegal invocation")
export function createClient({base = NCDOT, fetch: fetchFn = (...a) => globalThis.fetch(...a), tries = 5, pause} = {}) {
  const trace = [];
  const form = params => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) q.set(k, typeof v === "string" ? v : JSON.stringify(v));
    q.set("f", "json");
    return q;
  };
  async function call(stage, path, params) {
    const url = /^https?:/.test(path) ? path : base + path;
    for (let i = 1; ; i++) {
      const j = await (await fetchFn(url, {method: "POST", body: form(params)})).json();
      if (!j.error) { trace.push({stage, service: url.replace(base, ""), tries: i}); return j; }
      if (i >= tries) throw new Error(stage + ": " + JSON.stringify(j.error));
    }
  }
  return {call, trace, base, fetch: fetchFn, pause: pause || (ms => new Promise(r => setTimeout(r, ms)))};
}
