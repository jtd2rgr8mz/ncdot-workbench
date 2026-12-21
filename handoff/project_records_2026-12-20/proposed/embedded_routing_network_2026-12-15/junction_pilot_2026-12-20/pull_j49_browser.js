// Junction pilot (run 20 Dec 2026, 03:08 UTC, in the built-in browser on a gis11 page; the container proxy blocks gis11).
// Reads NCDOT's route-junction table (GeometricsReportQtr layer 49, "GeometricRteBndryIntersections") for a list of
// RouteIDs, 20 per query, paged by 1,000; then gzip + base64 for read-out (J49B) and SHA-256 of the gzip.
// R = the RouteIDs of the stored input (here scenario 1's 3-mile box: s1_rids.json, 176 RouteIDs, pasted from that file).
const R = /* contents of s1_rids.json */ [];
window.J49 = {rows: [], done: false, err: null, info: null};
(async () => { try { const base = "https://gis11.services.ncdot.gov/arcgis/rest/services/NCDOTApp_GeometricsRpt/NCDOT_GeometricsReportQtr/MapServer/49";
  const info = await fetch(base + "?f=json").then(r => r.json()); J49.info = {maxRecordCount: info.maxRecordCount, editing: info.editingInfo || null, name: info.name, currentVersion: info.currentVersion};
  for (let i = 0; i < R.length; i += 20) { const w = "routeid IN ('" + R.slice(i, i + 20).join("','") + "')"; let off = 0;
    for (;;) { const u = base + "/query?where=" + encodeURIComponent(w) + "&outFields=OBJECTID,routeid,intersection,RouteName,measure,OrderNbr&orderByFields=OBJECTID&resultOffset=" + off + "&resultRecordCount=1000&f=json";
      const j = await fetch(u).then(r => r.json()); if (j.error) throw new Error(JSON.stringify(j.error)); J49.rows.push(...j.features.map(f => f.attributes));
      if (!j.exceededTransferLimit && j.features.length < 1000) break; off += j.features.length; } }
  J49.done = true; } catch (e) { J49.err = String(e); J49.done = true; } })();
// then, once J49.done:
// const seen = new Set(); const A = J49.rows.filter(r => !seen.has(r.OBJECTID) && seen.add(r.OBJECTID)).map(r => [r.OBJECTID, r.routeid, r.intersection, r.RouteName, r.measure, r.OrderNbr]);
// const s = JSON.stringify({taken: new Date().toISOString(), layer: "NCDOTApp_GeometricsRpt/NCDOT_GeometricsReportQtr/MapServer/49", fields: [...], rows: A});
// gzip with CompressionStream, base64 into J49B, SHA-256 of the gzip bytes; read J49B out and check the hash (reassembled: fce2c049…).
