// probe_roads_error.js - re-measure the intermittent "Failed to execute query." error on NCDOT's roads layer.
//
// Run it in a browser tab that is already on https://gis11.services.ncdot.gov (any page there), by pasting it into
// the console or through the browser tool's JavaScript call. It is read-only and sends its requests one at a time:
// about 150 small count queries, under a minute in all. It prints one JSON summary; compare it with the
// 2026-11-06 result in the Project's locating.md section 8.
//
// What it measures, and why each part is there:
//   spatial      envelope count queries on the roads layer at three places. These are the queries that fail
//                (138 of 426 across the 2026-11-06 tests, about 1 in 3).
//   nonSpatial   the same layer queried by attribute only. 0 failures on 2026-11-06: it shows the fault is the spatial path,
//                not the service or the network.
//   itsSpatial   an envelope query on the ITS devices layer. 0 failures then: it shows the fault is this layer's.
//   retry        25 requests, each re-sent up to 5 times while it fails: how many tries it takes to get through.
//   badField     a where clause naming a field that does not exist. It returns the SAME message every time, which
//                is why one failure can't tell a passing fault from a broken request; only repetition can.
//   badGeometry  unreadable geometry text. The server ignores it and answers statewide (459367 on 2026-11-06),
//                with no error at all.
//   pointNoType  a point "x,y" sent without geometryType (the 2026-10-30 mistake). The default type is envelope, so
//                two numbers can't be read and the location is ignored: the statewide interstate count (9224 on
//                2026-11-06). The same point with geometryType=esriGeometryPoint, and a four-number envelope with no
//                geometryType, both answer locally (4).
(async () => {
  const O = location.origin;
  if (!/gis11\.services\.ncdot\.gov$/.test(location.hostname)) throw new Error("open a page on gis11.services.ncdot.gov first");
  const ROADS = O + "/arcgis/rest/services/NCDOT_StateMaintainedRoadsQtr/MapServer/0/query?";
  const ITS = O + "/arcgis/rest/services/NCDOT_ITSDevices/NCDOT_ITSDevices/MapServer/0/query?";
  const env = (box) => new URLSearchParams({geometry: box, geometryType: "esriGeometryEnvelope", inSR: "2264",
    spatialRel: "esriSpatialRelIntersects", where: "RouteClass='1'", returnCountOnly: "true", f: "json"}).toString();
  const BOXES = {wake_I40_MM300: "2114553,730711,2115353,731511", charlotte: "1440000,520000,1441000,521000",
                 asheville: "940000,680000,941000,681000"};
  const one = async (u) => {
    const t0 = performance.now();
    try {
      const r = await fetch(u, {cache: "no-store"}); const j = await r.json().catch(() => null);
      const ms = Math.round(performance.now() - t0);
      if (j && j.error) return {ok: false, ms, http: r.status, msg: j.error.message};
      return {ok: !!j, ms, http: r.status, count: j && j.count};
    } catch (e) { return {ok: false, ms: Math.round(performance.now() - t0), msg: "network: " + e}; }
  };
  const run = async (u, n) => { const rs = []; for (let i = 0; i < n; i++) rs.push(await one(u)); return rs; };
  const sum = (rs) => ({sent: rs.length, failed: rs.filter((x) => !x.ok).length,
    pattern: rs.map((x) => (x.ok ? "." : "X")).join(""), messages: [...new Set(rs.filter((x) => !x.ok).map((x) => x.msg))],
    counts: [...new Set(rs.filter((x) => x.ok).map((x) => x.count))]});
  const out = {started: new Date().toISOString(), spatial: {}};
  for (const [k, b] of Object.entries(BOXES)) out.spatial[k] = sum(await run(ROADS + env(b), 20));
  out.nonSpatial = sum(await run(ROADS + new URLSearchParams({where: "RouteID='10000040092'", returnCountOnly: "true", f: "json"}), 20));
  out.itsSpatial = sum(await run(ITS + new URLSearchParams({geometry: "2110000,726000,2120000,736000", geometryType: "esriGeometryEnvelope",
    inSR: "2264", spatialRel: "esriSpatialRelIntersects", where: "1=1", returnCountOnly: "true", f: "json"}), 20));
  const tries = [];
  for (let i = 0; i < 25; i++) { let n = 0, r; do { r = await one(ROADS + env(BOXES.wake_I40_MM300)); n++; } while (!r.ok && n < 5); tries.push(r.ok ? n : "failed 5"); }
  out.retry = {triesNeeded: tries.join(" "), worst: tries.includes("failed 5") ? "failed 5" : Math.max(...tries)};
  out.badField = sum(await run(ROADS + new URLSearchParams({where: "NoSuchField=1", returnCountOnly: "true", f: "json"}), 5));
  out.badGeometry = sum(await run(ROADS + new URLSearchParams({geometry: "abc", geometryType: "esriGeometryEnvelope", inSR: "2264",
    where: "1=1", returnCountOnly: "true", f: "json"}), 3));
  const okCount = async (u) => { for (let k = 0; k < 5; k++) { const r = await one(u); if (r.ok) return r.count; } return "failed 5"; };
  const P = {geometry: "2114953,731111", distance: "400", units: "esriSRUnit_Foot", where: "RouteClass='1'", returnCountOnly: "true", f: "json"};
  out.pointNoType = {statewideInterstates: await okCount(ROADS + new URLSearchParams({where: "RouteClass='1'", returnCountOnly: "true", f: "json"})),
    pointWithoutGeometryType: await okCount(ROADS + new URLSearchParams(P)),
    pointWithGeometryType: await okCount(ROADS + new URLSearchParams({...P, geometryType: "esriGeometryPoint", inSR: "2264"})),
    envelopeWithoutGeometryType: await okCount(ROADS + new URLSearchParams({geometry: "2114553,730711,2115353,731511", where: "RouteClass='1'", returnCountOnly: "true", f: "json"}))};
  const sp = Object.values(out.spatial);
  out.totals = {spatialFailed: sp.reduce((a, s) => a + s.failed, 0), spatialSent: sp.reduce((a, s) => a + s.sent, 0),
    nonSpatialFailed: out.nonSpatial.failed + out.itsSpatial.failed, nonSpatialSent: out.nonSpatial.sent + out.itsSpatial.sent};
  out.finished = new Date().toISOString();
  console.log(JSON.stringify(out, null, 1));
  return out;
})();
