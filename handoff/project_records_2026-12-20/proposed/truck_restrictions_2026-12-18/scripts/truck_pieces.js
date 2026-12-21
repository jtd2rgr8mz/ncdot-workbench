const {chromium} = require("playwright"), path = require("path"), fs=require("fs");
const [page_, stubp, out_] = process.argv.slice(2); const stub = require(path.resolve(stubp));
(async () => { const b = await chromium.launch(), p = await b.newPage();
  await p.route(/^https?:/, r => { const body = stub.handle(r.request().url()); if (body) r.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:JSON.stringify(body)}); else r.abort(); });
  await p.goto("file://" + path.resolve(page_)); await p.waitForFunction(() => window.__t && window.__t.G && window.__t.G.source === "store", null, {timeout: 120000});
  const out=[];
  for (let i=0;i<10;i++){ await p.evaluate(i => window.__t.loadStored(i), i);
    await p.waitForFunction(i => { const t = window.__t, G = t.G; return G && G.scen.id === i + 1 && G.wideState === "done" && t.RESULT && G.qd && G.qd.state !== "reading" && !G.qd.pending; }, i, {timeout: 120000}); await p.waitForTimeout(300);
    out.push(await p.evaluate(()=>{const t=window.__t,R=t.RESULT,G=t.G; return {id:G.scen.id, qs:R.courses.flatMap((c,n)=>c.qs.filter(q=>q.id.startsWith("c:truck")).map(q=>({course:n+1,id:q.id,a:t.answerOf(q.id),sec:q.ctx.secRoads,pieces:q.ctx.pieces.map(e=>({rid:e.rid,mp0:e.mp0,mp1:e.mp1,sn:e.sn,rn:e.rn,c:e.c}))})))};})); }
  fs.writeFileSync(out_, JSON.stringify(out)); await b.close(); })();
