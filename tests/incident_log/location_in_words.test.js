// Location in words (20 Dec 2026, Austin: "allowing users (operators) to search by natural language to a degree. Like
// 'US-1 S at Tryon Road' or 'on US-1 heading towards Tryon Road'").
// A box above the log reads a location as an operator says it and fills a new entry's route, direction, county, exit and
// cross street; the exit comes from the cross street through the page's own match, so only where one listed exit fits.
// Usage: node location_in_words.test.js <page>
// The exit table rows served are the US 1 Wake County rows of NCDOT's exit table (NCDOT_HighwayExitsER) as read in a
// browser on 18 Dec 2026 (the us_route_exits test's rows; read again 20 Dec: exit 98A "Tryon Road", RouteID 20000001092,
// measure 12.26, between 96 Ten Ten Road at 10.64 and 98B US-64 W at 12.67).
// Checks: 1. the box is above the log; 2. "US-1 S at Tryon Road": US 1, South, cross street Tryon Road, Exit 98A once NCDOT's
//  exit table answers, and the Shift Update reads "US 1 South near Exit 98A (Tryon Road)"; 3. "on US-1 heading towards
//  Tryon Road": no direction set and the note says so, Exit 98A, "approaching" said; 4. "I-40 E approaching Gorman St":
//  I-40 East, Exit 295 from the stored list, Wake County from the exit; 5. "from Lake Wheeler Rd towards Gorman St on I-40":
//  Exit 297 to 295 is falling, so West, said as filled by the page; 6. "from Ten Ten Rd towards Tryon Rd on US-1": a US route
//  gets no direction, the note gives the order; 7. "I40 wb before Lake Wheeler Rd, Wake Co": I-40 West, Exit 297, Wake
//  County as typed; 8. "I-40/I-85 W at exit 172 in Orange County": dual route I-85, West, Exit 172, Orange County;
//  9. "US-1 between Ten Ten Road and Tryon Road": no exit, the cross street keeps both places; 10. "I-40 E at US 70": two
//  exits serve US 70, so none is filled; 10b. "from Upward Rd towards NC 280 on I-26": West (I-26's numbers rise eastbound in NC,
//  read from the stored exit list: Madison County exit 3 to Polk County exit 67); 11. words with no route make no entry and say why; 12. OK removes the
//  notes; 13. the entries already in the log are unchanged; 14. no page errors.
const {chromium}=require('playwright');
const row=(id,no,name)=>({attributes:{OBJECTID:0,RouteID:id,ExitNumber:no,ExitName:name}});
const W0="20000001092", W4="20400001092";
const US1=[row(W0,"1A","I-40 E, US-64 E, Benson, Rocky Mount"),row(W0,"89","New Hill, Jordan Lake"),row(W4,"89","New Hill, Jordan Lake"),row(W0,"93",null),
  row(W0,"95","NC-55, Apex, Holly Springs, Fuquay-Varina"),row(W0,"96","Ten Ten Road"),row(W4,"96","Ten Ten Road"),
  row(W0,"98A","Tryon Road"),row(W0,"98B","US-64 W, Pittsboro, Asheboro"),row(W4,"98A","Tryon Road"),
  row(W0,"99","Cary Parkway"),row(W0,"101","Walnut Street, Buck Jones Road"),row(W0,"124","NC-98, Bunn, Durham"),row(W0,"125","NC-98 Business, Wake Forest, Downtown")];
(async()=>{
  const [page]=process.argv.slice(2), errs=[];
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1500,height:1100}});
  await ctx.route(/^https?:/,async r=>{
    const u=r.request().url(), w=new URLSearchParams(r.request().postData()||"").get("where")||"";
    if(!/NCDOT_HighwayExitsER/.test(u))return r.abort();
    return r.fulfill({status:200,headers:{"access-control-allow-origin":"*"},contentType:"application/json",body:JSON.stringify({features:/'20_00001___'/.test(w)?US1:[]})});
  });
  const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(String(e)));
  const W=ms=>p.waitForTimeout(ms||300);
  const today=new Date().toISOString().slice(0,10);
  const base={prefix:'I-',number:'40',suffix:'',direction:'East',conc:[],routeName:'',exit:'295',exitKey:'I-40|Wake',crossStreet:'Gorman Street',crossBy:'exit',county:'Wake',atms:'',tims:'',icmZone:0};
  const fx=JSON.stringify({v:1,shift:{date:today,crossesMidnight:false},fmt24:true,autoIcm:true,nextN:2,publishedAt:null,incidents:[{id:'x',n:1,base,events:[
    {id:'d',type:'detected',at:today+'T07:50',logged:today+'T12:50:00.000Z',patch:{source:'CCTV',kind:'crash'},text:''}]}]});
  await p.goto('file://'+require('path').resolve(page));
  await p.evaluate(d=>localStorage.setItem('tmc-incident-log-v1',d),fx); await p.reload(); await W(400);
  const before=await p.evaluate(()=>JSON.stringify(IncidentLog.state.incidents[0]));
  const say=async(text,wait)=>{await p.fill('#locWords',text); await p.press('#locWords','Enter'); await W(wait||500);
    return p.evaluate(()=>{const s=IncidentLog.state,i=s.incidents[s.incidents.length-1],t=document.querySelector("table[data-row='"+i.id+"']");
      return {n:s.incidents.length,id:i.id,b:JSON.parse(JSON.stringify(i.base)),notes:t?(t.querySelector('.filledNote')||{}).textContent||'':'',
        box:document.querySelector('#locWordsNote').textContent,upd:IncidentLog.composeIncident(i).html.replace(/<[^>]+>/g,'')};});};
  const boxAbove=await p.evaluate(()=>{const a=document.querySelector('#locWords'),e=document.querySelector('#entries');return !!a&&!!(a.compareDocumentPosition(e)&Node.DOCUMENT_POSITION_FOLLOWING);});
  const s2=await say("US-1 S at Tryon Road",900);
  const s3=await say("on US-1 heading towards Tryon Road");
  const s4=await say("I-40 E approaching Gorman St");
  const s5=await say("from Lake Wheeler Rd towards Gorman St on I-40");
  const s6=await say("from Ten Ten Rd towards Tryon Rd on US-1");
  const s7=await say("I40 wb before Lake Wheeler Rd, Wake Co");
  const s8=await say("I-40/I-85 W at exit 172 in Orange County");
  const s9=await say("US-1 between Ten Ten Road and Tryon Road");
  const s10=await say("I-40 E at US 70");
  const s10b=await say("from Upward Rd towards NC 280 on I-26");
  const s11=await say("hello there");
  await p.click("table[data-row='"+s10.id+"'] [data-act='okFilled']"); await W();
  const s12=await p.evaluate(id=>(document.querySelector("table[data-row='"+id+"'] .filledNote")||{}).textContent||'',s10.id);
  const after=await p.evaluate(()=>JSON.stringify(IncidentLog.state.incidents[0]));
  await b.close();
  const j=JSON.stringify;
  const checks=[
    ['the box is above the log',boxAbove,''],
    ['"US-1 S at Tryon Road": US 1 South, Tryon Road, Exit 98A from NCDOT\'s exit table; Shift Update "US 1 South near Exit 98A (Tryon Road)"',
      s2.b.prefix==='US'&&s2.b.number==='1'&&s2.b.direction==='South'&&s2.b.crossStreet==='Tryon Road'&&s2.b.exit==='98A'&&s2.b.exitBy==='cross'&&/US 1 South near Exit 98A \(Tryon Road\)/.test(s2.upd)&&/Read from “US-1 S at Tryon Road”/.test(s2.notes),j(s2)],
    ['"on US-1 heading towards Tryon Road": no direction set and said, Exit 98A, approaching said',
      s3.b.direction===''&&s3.b.exit==='98A'&&/name no direction/.test(s3.notes)&&/approaching Tryon Road/.test(s3.notes),j(s3)],
    ['"I-40 E approaching Gorman St": I-40 East, Exit 295, Wake from the exit',s4.b.prefix==='I-'&&s4.b.direction==='East'&&s4.b.exit==='295'&&s4.b.county==='Wake',j(s4)],
    ['"from Lake Wheeler Rd towards Gorman St on I-40": West from the exit order, said as filled',
      s5.b.direction==='West'&&s5.b.exit==='295'&&/Direction West was filled in by the page: Exit 297 to Exit 295 is falling/.test(s5.notes),j(s5)],
    ['"from Ten Ten Rd towards Tryon Rd on US-1": no direction on a US route, order given',
      s6.b.direction===''&&s6.b.exit==='98A'&&/Exit 96 to Exit 98A is rising exit numbers.*choose the direction/.test(s6.notes),j(s6)],
    ['"I40 wb before Lake Wheeler Rd, Wake Co": I-40 West, Exit 297, Wake as typed',s7.b.direction==='West'&&s7.b.exit==='297'&&s7.b.county==='Wake'&&s7.b.countyBy==='',j(s7)],
    ['"I-40/I-85 W at exit 172 in Orange County": dual route I-85, West, Exit 172, Orange',
      s8.b.conc.length===1&&s8.b.conc[0].prefix==='I-'&&s8.b.conc[0].number==='85'&&s8.b.direction==='West'&&s8.b.exit==='172'&&s8.b.county==='Orange',j(s8)],
    ['"US-1 between Ten Ten Road and Tryon Road": no exit, both places kept',s9.b.exit===''&&s9.b.crossStreet==='between Ten Ten Road and Tryon Road',j(s9)],
    ['"I-40 E at US 70": two exits serve US 70, none filled',s10.b.exit===''&&s10.b.crossStreet==='US 70',j(s10)],
    ['"from Upward Rd towards NC 280 on I-26": Exit 53 to 40 is falling, so West (I-26 numbers rise eastbound, Madison 3 to Polk 67)',s10b.b.direction==='West'&&s10b.b.exit==='40'&&/Direction West was filled in by the page: Exit 53 to Exit 40 is falling/.test(s10b.notes),j(s10b)],
    ['words with no route make no entry and say why',s11.n===s10b.n&&/No route was found/.test(s11.box),j(s11)],
    ['OK removes the notes',s12==='',s12],
    ['the entries already in the log are unchanged',before===after,before+' | '+after],
    ['no page errors',!errs.length,errs.join(' | ')]];
  let bad=0; checks.forEach((c,i)=>{if(!c[1])bad++;console.log((c[1]?'PASS':'FAIL')+' '+(i+1)+'. '+c[0]+(c[1]?'':'  -> '+c[2]));});
  console.log(bad?bad+' of '+checks.length+' failed':'all '+checks.length+' passed'); process.exit(bad?1:0);
})();
