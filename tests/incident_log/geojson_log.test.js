// The incident log's GeoJSON export (21 Dec 2026, Austin: a standard GeoJSON export as an extra option that "shouldn't remove
// any existing functionality"). NCDOT is answered offline by ncdot_stub.js from responses recorded 6 Nov. Seven entries:
//  #1 I-40 East exit 293 with a real snapshot (the exit), #2 the same road with typed coordinates (placed on the road), #3 a
//  snapshot whose entry changed afterwards, #4 no snapshot, cleared, #5 a dismissed report, #6 both directions, a dual
//  route and typed coordinates off the road, #7 blank.
//  1. the file meets RFC 7946: one feature per filled entry, Points with longitude first, null geometry where there is no
//     current snapshot, plain properties only; the blank entry is left out;
//  2. points: #1 and #2 at the snapshot's own coordinates, #1 marked APPROXIMATE, both with RouteID, measure and carriageway;
//     #3 and #4 have no point and say why; #6 is at the typed point, with no RouteID or measure;
//  3. every value filled in on the entries is in the properties (numbers, lanes, conditions, times, chronology and notes);
//  4. the button saves tmc_incident_log_<date>.geojson and names the entries without a point; Export still saves the log's
//     own JSON, equal to the page's state, and Import reads it back; exporting changes nothing in the log.
//  5. every entry has a title and valid simplestyle 1.1.0 values (22 Dec, Austin: "advanced features like marker-symbol"): the icon by type,
//     size and color by state (active, reopened, cleared or dismissed).
// Usage: node geojson_log.test.js <page> [folder to keep the file in]
const {chromium}=require('playwright'),path=require('path'),fs=require('fs'),stub=require('./ncdot_stub.js');
const page_=process.argv[2],keep=process.argv[3];let fail=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)fail++;};
(async()=>{
  const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:1500,height:1000},acceptDownloads:true});await stub.install(ctx);
  const p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(String(e)));
  await p.goto('file://'+path.resolve(page_));await p.evaluate(()=>localStorage.clear());await p.reload();await p.waitForTimeout(300);
  await p.evaluate(()=>{const L=IncidentLog,S=JSON.parse(JSON.stringify(L.state)),d=S.shift.date;S.incidents=[];
    const mk=(base,start)=>{const x=L.makeIncident({at:d+'T'+(start||'14:35')});Object.assign(x.base,base);S.incidents.push(x);return x;},I40={prefix:'I-',number:'40',direction:'East',exit:'293',county:'Wake'};
    const a=mk(Object.assign({},I40,{atms:'123456',tims:'654321'}));a.events[0].patch={source:'CCTV',kind:'crash'};a.events[0].text='Two cars & a "truck"';
    L.addEventTo(a,'lanes',d+'T14:36',{affecting:'primary',lanesClosed:'2',lanesTotal:'4'},'');L.addEventTo(a,'queue',d+'T14:50',{queue:'1.5'},'');L.addEventTo(a,'cond',d+'T14:51',{fatality:true,imap:true,weather:'Rain',road:'Wet'},'');L.addEventTo(a,'note',d+'T14:55',{},'Ünïcode note');
    mk(Object.assign({},I40,{crossStreet:'US-1'}));mk(I40);
    const c=mk({prefix:'US',number:'70',suffix:'BUS',direction:'West',crossStreet:'Raynor',county:'Wake'},'10:00');L.addEventTo(c,'lanes',d+'T10:01',{affecting:'primary',lanesClosed:'1',lanesTotal:'2'},'');L.addEventTo(c,'reopened',d+'T10:30',{},'');L.addEventTo(c,'cleared',d+'T10:45',{},'');
    const e=mk({prefix:'NC',number:'54',county:'Durham'});e.events[0].patch={kind:'dismissed_report',source:'Citizen'};
    mk(Object.assign({},I40,{direction:'in Both Directions',conc:[{prefix:'US',number:'1',suffix:'',direction:'North',tims:'777'}]}));
    mk({});L.setState(S);});
  const ids=await p.evaluate(()=>IncidentLog.state.incidents.map(i=>i.id)),snap=i=>p.evaluate(i=>IncidentLog.state.incidents[i].base.snap||null,i);
  const shoot=async(i,co)=>{const R=`[data-act='snapshot'][data-r='${ids[i]}']`;await p.click(R);
    if(co){await p.waitForSelector(`.coordField[data-r='${ids[i]}']`,{timeout:60000});await p.fill(`.coordField[data-r='${ids[i]}']`,co);await p.click(`[data-act='snapCoords'][data-r='${ids[i]}']`);
      await p.waitForFunction(i=>{const s=IncidentLog.state.incidents[i].base.snap;return s&&/typed/.test(s.method);},i,{timeout:60000});}
    else await p.waitForFunction(i=>IncidentLog.state.incidents[i].base.snap,i,{timeout:60000});await p.waitForTimeout(100);};
  await shoot(0);const s0=await snap(0);await shoot(1,s0.lat+', '+(s0.lon+0.0001));await shoot(2);await shoot(5,(s0.lat+0.02)+', '+s0.lon);
  await p.evaluate(()=>{const S=IncidentLog.state;S.incidents[2].base.exit='291';IncidentLog.setState(S);});
  const before=await p.evaluate(()=>JSON.stringify(IncidentLog.state));
  const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#expGeo')]),text=fs.readFileSync(await dl.path(),'utf8'),g=JSON.parse(text),msg=await p.textContent('#bar');
  if(keep){fs.mkdirSync(keep,{recursive:true});fs.writeFileSync(path.join(keep,'incident_log.geojson'),text);}
  const F=g.features,P=F.map(f=>f.properties),plain=F.every(f=>Object.values(f.properties).every(v=>(v===null||typeof v==='boolean'||typeof v==='string'||Number.isFinite(v))&&!/undefined|NaN|\[object/.test(String(v))));
  ok(g.type==='FeatureCollection'&&Object.keys(g)[0]==='type'&&!('crs' in g)&&F.length===6&&F.every(f=>f.type==='Feature'&&f.id&&'geometry' in f&&(f.geometry===null||f.geometry.type==='Point'&&f.geometry.coordinates.length===2&&f.geometry.coordinates[0]<-75&&f.geometry.coordinates[0]>-84.5&&f.geometry.coordinates[1]>33.5&&f.geometry.coordinates[1]<36.8))&&plain,'a valid FeatureCollection: 6 of 7 entries (the blank one left out), plain properties');
  const s1=await snap(1),s5=await snap(5),at=(f,la,lo)=>f.geometry&&f.geometry.coordinates[0]===lo&&f.geometry.coordinates[1]===la;
  ok(at(F[0],s0.lat,s0.lon)&&/^APPROXIMATE/.test(P[0].location_status)&&/^10000040092$/.test(P[0].route_id)&&P[0].lrs_measure===s0.lrs&&P[0].carriageway==='EB','#1 at the exit, APPROXIMATE, RouteID '+P[0].route_id+' measure '+P[0].lrs_measure+' '+P[0].carriageway);
  ok(s1.placed&&at(F[1],s1.placed.lat,s1.placed.lon)&&P[1].route_id===s1.placed.routeId&&P[1].lrs_measure===s1.placed.milepost&&/placed on/.test(P[1].location_status),'#2 typed coordinates: at the spot on the road, RouteID '+P[1].route_id+' measure '+P[1].lrs_measure);
  ok(F[2].geometry===null&&/changed after/.test(P[2].location_status)&&P[2].route_id===null&&F[3].geometry===null&&/no location snapshot/.test(P[3].location_status)&&F[4].geometry===null,'#3 (location changed), #4 and #5 (no snapshot): no point, and the reason');
  ok(s5.notPlaced&&at(F[5],s5.lat,s5.lon)&&P[5].route_id===null&&P[5].lrs_measure===null&&/not placed/.test(P[5].location_status)&&P[5].shared_routes==='US 1 North'&&P[5].shared_tims_numbers==='777','#6 typed coordinates off the road: at the typed point, no RouteID or measure; dual route kept');
  const q=P[0];ok(q.atms_number==='123456'&&q.tims_number==='654321'&&q.detected_via==='CCTV'&&q.type==='Vehicle crash'&&q.lanes_closed_now===2&&q.lanes_closed_highest===2&&q.lanes_total===4&&q.queue_miles===1.5&&q.fatality===true&&q.imap_responded===true&&q.hazardous_material===false&&q.weather==='Rain'&&q.road_condition==='Wet'&&/Two cars & a "truck"/.test(q.chronology)&&/Ünïcode note/.test(q.chronology)&&q.chronology.split(' | ').length===5&&q.division===5&&q.exit==='293','#1 holds every value filled in ('+Object.keys(q).length+' properties)');
  const c=P[3];ok(c.route==='US 70 BUS'&&c.status==='cleared'&&c.minutes_to_clear===45&&c.lanes_closed_now===0&&c.lanes_closed_highest===1&&/10:01$/.test(c.highest_closure_at)&&/10:30$/.test(c.lanes_reopened)&&P[4].type==='Dismissed report'&&P[4].closure===null,'#4 cleared after 45 minutes with its highest closure; #5 says dismissed report');
  const look=q=>[q['marker-symbol'],q['marker-size'],q['marker-color']].join(' '),re=await p.evaluate(()=>{const L=IncidentLog,k=JSON.stringify(L.state),S=JSON.parse(k),x=L.makeIncident({at:S.shift.date+'T09:00'});Object.assign(x.base,{prefix:'I-',number:'40',county:'Wake'});x.events[0].patch={kind:'crash'};L.addEventTo(x,'lanes',S.shift.date+'T09:01',{affecting:'primary',lanesClosed:'1',lanesTotal:'2'},'');L.addEventTo(x,'reopened',S.shift.date+'T09:30',{},'');const u=L.makeIncident({at:S.shift.date+'T09:00'});Object.assign(u.base,{prefix:'I-',number:'40',county:'Wake'});u.events[0].patch={kind:''};S.incidents=[x,u];L.setState(S);const q=L.geoJSON().features.map(f=>f.properties);L.setState(JSON.parse(k));return q;});
  ok(P.every(q=>q.title)&&look(P[0])==='road-accident large #de08c2'&&look(P[1])==='road-accident large #de08c2'&&look(P[3])==='road-accident small #6b7280'&&look(P[4])==='cross small #6b7280'&&look(re[1])==='caution large #de08c2'&&look(re[0])==='road-accident medium #b26a00','styles: active crash '+look(P[0])+', reopened '+look(re[0])+', no type '+look(re[1])+', cleared '+look(P[3])+', dismissed '+look(P[4]));
  ok(/6 entries/.test(msg)&&/#3, #4, #5/.test(msg)&&/\.geojson$/.test(dl.suggestedFilename()),'the button: '+dl.suggestedFilename()+'; "'+msg.replace('Dismiss','')+'"');
  ok(before===await p.evaluate(()=>JSON.stringify(IncidentLog.state)),'exporting changed nothing in the log');
  const [d2]=await Promise.all([p.waitForEvent('download'),p.click('#exp')]),own=fs.readFileSync(await d2.path(),'utf8');
  ok(/^tmc_incident_log_.*\.json$/.test(d2.suggestedFilename())&&JSON.stringify(JSON.parse(own))===before,'Export still saves the log\'s own JSON, equal to the page\'s state');
  const f2=path.join(require('os').tmpdir(),'geojson_log_test.json');fs.writeFileSync(f2,own);await p.evaluate(()=>{const S=IncidentLog.state;S.incidents=[];IncidentLog.setState(S);});
  p.once('filechooser',c=>c.setFiles(f2));await p.click('#impM');await p.waitForFunction(()=>IncidentLog.state.incidents.length===7);fs.unlinkSync(f2);ok(true,'and Import reads it back (7 entries)');
  ok(!errs.length,'no page errors'+(errs.length?': '+errs[0]:''));await b.close();console.log(fail?fail+' failed':'all passed');process.exit(fail?1:0);
})().catch(e=>{console.error('FAIL',e);process.exit(1);});
