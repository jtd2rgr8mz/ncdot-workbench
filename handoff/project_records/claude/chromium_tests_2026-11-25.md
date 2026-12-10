# Chromium tests of where the road-connection lookup could be used (2026-11-25)

Purpose: test, for and against, three possible uses of `road_connections.js` and NCDOT road-layer results in this Project's pages. No tool was changed. This is a findings note, not a working copy and not a proposal in force.

## Finding that needs a decision: workbench 1.9.1 drops one on-ramp

On the saved scenario 1 network, bridge record 910348 (NC-54 over I-40) cuts ramp RMP-1108, "Chapel Hill Rd To I 40 Ramp WB", off I-40 WB.

- RUN (headless Chromium 158, outside requests blocked, `unified/ncdot_detour_workbench.html` sha256 5ba8e7ea...): router from NC-54 just before the ramp to I-40 WB just after it gives 12,798 ft as shipped, 974 ft (the ramp) with only record 910348 removed.
- RUN (live NCDOT): the ramp's end vertex is a segment end shared by NC-54 EB and I-40 WB.
- SEEN (Esri World Imagery): a loop ramp in that quadrant runs from NC-54 to the eastern I-40 carriageway. The NCDOT line for RMP-1108, drawn over the image, lies on that loop. Travel direction is read from the data and the street name, not from a camera.
- INFERRED cause: the rule leaves roads the record does not name with the road the bridge carries. That suits a ramp starting on a bridge, not a ramp ending on the road underneath.
- NOT RUN: live loading path, the other nine scenarios, effect on any course list or sign set. Of the 36 separations in this network, this is the only ramp whose connections to class 1-3 roads changed when compared with all records removed.

Repro: `node only910348.js ncdot_detour_workbench.html`

```js
const {chromium}=require('playwright'),path=require('path');
(async()=>{const b=await chromium.launch(),p=await b.newPage();
await p.route(/^https?:/,r=>r.abort());await p.goto('file://'+path.resolve(process.argv[2]));await p.waitForTimeout(3500);
console.log(await p.evaluate(async()=>{const all=NET_DATA.bridges,shipped=G;
 NET_DATA.bridges=all.filter(x=>String(NET_DATA.dict[x[0]]??x[0])!=='910348'&&String(x[0])!=='910348');const g1=await graphFromEmbedded();
 NET_DATA.bridges=[];const g0=await graphFromEmbedded();NET_DATA.bridges=all;
 const x=g0.edges.find(e=>e.rn==='RMP-1108'),to=g0.edges.find(e=>e.rn==='I-40'&&e.u===x.v);
 const mid=e=>e.pts.length>2?e.pts[Math.floor(e.pts.length/2)]:[(e.pts[0][0]+e.pts[1][0])/2,(e.pts[0][1]+e.pts[1][1])/2];
 const run=g=>{G=g;const r=g.edges[x.i],a=g.edges.find(e=>e.rn==='NC-54'&&e.v===r.u);ROUTE.via=[];ROUTE.avoid=false;ROUTE.a=nearestEdge(mid(a));ROUTE.b=nearestEdge(mid(g.edges[to.i]));routeAB();
  return {ft:Math.round(ROUTE.res.ft),legs:ROUTE.res.legs.map(l=>l.nm)}};
 return JSON.stringify({shipped:run(shipped),without910348:run(g1)})}));await b.close()})();
```

## The lookup as a cross-check: limits

- For: it listed RMP-1108 as NC-54 to I-40, which led to the finding. I-40 and NC-54 ramps from NC-54 to I-40 were otherwise the same as the workbench's.
- Against: it joins by closeness only (no bridge or crossing rule), so a hit needs imagery or another check. It stops at the first target road it reaches (it missed the chain RMP-786+787+789 that the workbench follows). It does not see at-grade turns.

## County fill for the incident log's exit list

- For (RUN, live): I-87, I-440 are entirely county 092 (Wake); I-240 011 (Buncombe); I-277, I-485 060 (Mecklenburg); I-840 041 (Guilford). Ramps with an end near each route are in the same county (66, 143, 141, 123, 447, 134 ramps; nearness about 100 m).
- Against (READ from the log, counted by hand): I-95 exit 1 also has a blank county, outside those six routes, not checked. An I-42 closed/unopened row holds "Princeton" in the county slot.
- Against (RUN): the layer's route name carries one route per segment, so it cannot verify the already-filled lists on overlaps (no Alamance under I-85). I-295 appears only in Cumberland (026), while the log puts exits 1 and 2 in Robeson; Robeson holds a class 9 record "PRJ-295". Unresolved.
- NOT RUN: the log page itself (no file copy without retyping it).

## Published pages and local files

- RUN (built-in browser): a null-origin frame, standing in for a local file, fetched NCDOT successfully. The same frame with `connect-src 'none'` failed. That is a stand-in, not a published claude.ai page.
- READ: the artifact capability list offers no general outside fetch.
