/* ---- the snapshot map: drawn like a transportation map (10 Dec, Austin: "a GIS transportation map of suburban area with
   shaded relief, road overlays, route shields, markers, and even possibly pop-up box"). NcSnap.picture gathers the data
   (NCDOT roads, county lines, devices, bridges; shaded relief from USGS 3DEP or Esri); this part only draws it, so it can be
   checked offline. All coordinates are NC State Plane feet (EPSG 2264); the canvas is north up. ---- */
var SnapMap=(function(){
var SANS="Arial, Helvetica, sans-serif";
/* road classes of NCDOT's StateMaintainedRoads layer: 1 Interstate, 2 US, 3 NC, 4 SR (secondary), 80-82 ramps */
var STYLE={
  I:{rank:5,casing:"#1d3a6b",cw:10,fill:"#3f74c9",fw:6.5},
  US:{rank:4,casing:"#7a1c14",cw:8.5,fill:"#d9503c",fw:5.2},
  NC:{rank:3,casing:"#1f5a2a",cw:7.5,fill:"#4da55a",fw:4.4},
  SR:{rank:2,casing:"#9b9b9b",cw:5,fill:"#ffffff",fw:3},
  RAMP:{rank:1,casing:"#8a8f99",cw:4.2,fill:"#e3e3e3",fw:2.4}
};
function kindOf(a){var c=String(a.RouteClass||"");return c==="1"?"I":c==="2"?"US":c==="3"?"NC":/^8\d$/.test(c)?"RAMP":"SR";}
function routeNo(a){var n=parseInt(a.RouteNumber,10);if(!isNaN(n)&&n>0)return String(n);var m=/(\d+)/.exec(a.RouteName||"");return m?String(parseInt(m[1],10)):"";}
var QUAL={"1":"ALT","2":"BYP","7":"CONN","8":"TRK","9":"BUS"};
function draw(d){
  var W=d.W,H=d.H,box=d.box,cv=document.createElement("canvas"),c=cv.getContext("2d");
  var HEAD=78, LEG=104, top=HEAD;
  cv.width=W;cv.height=HEAD+H+LEG;
  var sx=W/(box.x1-box.x0), sy=H/(box.y1-box.y0);
  var px=function(x,y){return [(x-box.x0)*sx,top+(box.y1-y)*sy];};
  var inMap=function(p,m){m=m||0;return p[0]>=m&&p[0]<=W-m&&p[1]>=top+m&&p[1]<=top+H-m;};
  var used=[];   /* boxes already taken on the map, [x0,y0,x1,y1] */
  var free=function(r){return r[0]>=4&&r[2]<=W-4&&r[1]>=top+4&&r[3]<=top+H-4&&!used.some(function(u){return r[0]<u[2]&&r[2]>u[0]&&r[1]<u[3]&&r[3]>u[1];});};
  c.fillStyle="#fff";c.fillRect(0,0,cv.width,cv.height);

  /* ---- map body ---- */
  c.save();c.beginPath();c.rect(0,top,W,H);c.clip();
  c.fillStyle="#f3f0e8";c.fillRect(0,top,W,H);
  if(d.base){c.drawImage(d.base,0,top,W,H);c.fillStyle="rgba(250,247,238,0.35)";c.fillRect(0,top,W,H);}
  if(d.relief){c.globalCompositeOperation="multiply";c.globalAlpha=d.base?0.5:0.62;c.drawImage(d.relief,0,top,W,H);c.globalAlpha=1;c.globalCompositeOperation="source-over";
    c.fillStyle="rgba(243,240,232,0.25)";c.fillRect(0,top,W,H);}
  /* county lines */
  function rings(polys,P,stroke,width,dash){
    c.save();c.setLineDash(dash||[]);c.strokeStyle=stroke;c.lineWidth=width;c.lineJoin="round";
    (polys||[]).forEach(function(f){(f.rings||[]).forEach(function(r){c.beginPath();r.forEach(function(v,i){var q=P(v[0],v[1]);if(i)c.lineTo(q[0],q[1]);else c.moveTo(q[0],q[1]);});c.stroke();});});
    c.restore();
  }
  rings(d.counties,px,"rgba(255,255,255,0.85)",6);rings(d.counties,px,"#7d5a96",2.2,[10,5,2,5]);
  /* roads: halo of the incident's route, then casings, then fills, lowest class first */
  var lines=(d.roads||[]).map(function(l){return {p:l.p,a:l.a,k:kindOf(l.a),hit:d.routeIds.indexOf(l.a.RouteID)>=0};});
  lines.sort(function(a,b){return STYLE[a.k].rank-STYLE[b.k].rank;});
  function stroke(l,color,width){c.beginPath();l.p.forEach(function(v,i){var q=px(v[0],v[1]);if(i)c.lineTo(q[0],q[1]);else c.moveTo(q[0],q[1]);});c.strokeStyle=color;c.lineWidth=width;c.stroke();}
  c.lineJoin="round";c.lineCap="round";
  /* one path for the whole halo, so its overlaps do not darken */
  c.beginPath();lines.forEach(function(l){if(!l.hit)return;l.p.forEach(function(v,i){var q=px(v[0],v[1]);if(i)c.lineTo(q[0],q[1]);else c.moveTo(q[0],q[1]);});});
  c.strokeStyle="rgba(255,196,0,0.55)";c.lineWidth=20;c.stroke();
  ["RAMP","SR","NC","US","I"].forEach(function(k){
    lines.forEach(function(l){if(l.k===k)stroke(l,STYLE[k].casing,STYLE[k].cw);});
    lines.forEach(function(l){if(l.k===k)stroke(l,STYLE[k].fill,STYLE[k].fw);});
  });
  var roadPts=[];lines.forEach(function(l){if(l.k==="RAMP")return;for(var i=1;i<l.p.length;i++){var a=px(l.p[i-1][0],l.p[i-1][1]),b=px(l.p[i][0],l.p[i][1]),n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/12);for(var j=0;j<n;j++)roadPts.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n,STYLE[l.k].rank]);}});
  /* direction of travel on the incident's carriageway, just before the point */
  var P0=px(d.pt.x,d.pt.y);
  if(d.travel){var t=d.travel,ang=Math.atan2(-t.dy,t.dx);
    [-118,-78].forEach(function(back){var ax=P0[0]+Math.cos(ang)*back,ay=P0[1]+Math.sin(ang)*back;
      c.save();c.translate(ax,ay);c.rotate(ang);c.beginPath();c.moveTo(14,0);c.lineTo(-8,-10);c.lineTo(-3,0);c.lineTo(-8,10);c.closePath();
      c.fillStyle="#b00000";c.strokeStyle="#fff";c.lineWidth=2;c.fill();c.stroke();c.restore();});
  }
  used.push([P0[0]-22,P0[1]-56,P0[0]+22,P0[1]+14]);

  /* ---- markers: every bridge, sign structure, camera and message sign in view; the nearest of each kind named ---- */
  function icon(m,q){
    var x=q[0],y=q[1];c.save();c.lineWidth=2;c.strokeStyle="#fff";
    if(m.kind==="bridge"){c.fillStyle="#3c4650";c.fillRect(x-9,y-9,18,18);c.strokeRect(x-9,y-9,18,18);c.beginPath();c.moveTo(x-6,y+4);c.quadraticCurveTo(x,y-8,x+6,y+4);c.moveTo(x-7,y-3);c.lineTo(x+7,y-3);c.stroke();}
    else if(m.kind==="sign structure"){c.fillStyle="#6b6b6b";c.fillRect(x-8,y-8,16,16);c.strokeRect(x-8,y-8,16,16);c.beginPath();c.moveTo(x-5,y-2);c.lineTo(x+5,y-2);c.moveTo(x,y-2);c.lineTo(x,y+5);c.stroke();}
    else if(/DMS/i.test(m.type||"")){c.fillStyle="#e07000";c.fillRect(x-11,y-8,22,16);c.strokeRect(x-11,y-8,22,16);c.beginPath();[-3,1,5].forEach(function(o){c.moveTo(x-7,y+o-1);c.lineTo(x+7,y+o-1);});c.lineWidth=1.6;c.stroke();}
    else{c.beginPath();c.arc(x,y,10,0,7);c.fillStyle="#145ac8";c.fill();c.stroke();c.fillStyle="#fff";c.fillRect(x-6,y-3.5,8,7);c.beginPath();c.moveTo(x+2,y);c.lineTo(x+6,y-3.5);c.lineTo(x+6,y+3.5);c.closePath();c.fill();}
    c.restore();
  }
  var marks=(d.marks||[]).filter(function(m){return inMap(px(m.x,m.y),6);});
  marks.forEach(function(m){var q=px(m.x,m.y);icon(m,q);used.push([q[0]-11,q[1]-11,q[0]+11,q[1]+11]);});

  /* ---- route shields ---- */
  function shieldSize(k,text){c.font="bold 15px "+SANS;var w=c.measureText(text).width;return k==="I"?{w:Math.max(30,w+14),h:30}:k==="US"?{w:Math.max(28,w+12),h:28}:{w:Math.max(32,w+18),h:30};}
  function shield(k,text,q,sub){
    var s=shieldSize(k,text),x=q[0],y=q[1],w=s.w,h=s.h;c.save();c.lineJoin="round";
    if(k==="I"){c.beginPath();c.moveTo(x-w/2,y-h/2+2);c.lineTo(x+w/2,y-h/2+2);c.lineTo(x+w/2,y+2);c.quadraticCurveTo(x+w/2,y+h/2,x,y+h/2+3);c.quadraticCurveTo(x-w/2,y+h/2,x-w/2,y+2);c.closePath();
      c.fillStyle="#1f4fa3";c.fill();c.save();c.clip();c.fillStyle="#c8102e";c.fillRect(x-w/2,y-h/2,w,8);c.restore();c.strokeStyle="#fff";c.lineWidth=2;c.stroke();c.fillStyle="#fff";}
    else if(k==="US"){c.beginPath();c.moveTo(x-w/2,y-h/2);c.lineTo(x+w/2,y-h/2);c.lineTo(x+w/2,y+2);c.quadraticCurveTo(x+w/2,y+h/2,x,y+h/2+2);c.quadraticCurveTo(x-w/2,y+h/2,x-w/2,y+2);c.closePath();
      c.fillStyle="#fff";c.fill();c.strokeStyle="#000";c.lineWidth=2;c.stroke();c.fillStyle="#000";}
    else{c.beginPath();c.moveTo(x,y-h/2-2);c.lineTo(x+w/2,y);c.lineTo(x,y+h/2+2);c.lineTo(x-w/2,y);c.closePath();c.fillStyle="#fff";c.fill();c.strokeStyle="#000";c.lineWidth=2;c.stroke();c.fillStyle="#000";}
    c.font="bold "+(text.length>2?13:15)+"px "+SANS;c.textAlign="center";c.textBaseline="middle";c.fillText(text,x,y+(k==="I"?4:1));
    if(sub){c.font="bold 10px "+SANS;var sw=c.measureText(sub).width+6;c.fillStyle="#fff";c.fillRect(x-sw/2,y+h/2+3,sw,13);c.strokeStyle="#000";c.lineWidth=1;c.strokeRect(x-sw/2,y+h/2+3,sw,13);c.fillStyle="#000";c.fillText(sub,x,y+h/2+10);}
    c.restore();return [x-w/2-3,y-h/2-4,x+w/2+3,y+h/2+(sub?18:5)];
  }
  /* each numbered route once, twice if it runs across most of the view; placed on its own line, clear of other marks */
  var routes={};
  /* a line can carry up to three numbered routes (I-40 with US 64, say); each gets its shield */
  lines.forEach(function(l){if(l.k==="SR"||l.k==="RAMP")return;["Route","Route2","Route3"].forEach(function(f,n){
    var cls=String(l.a[f+"Class"]||""),k=n?({"1":"I","2":"US","3":"NC"}[cls]):l.k,no=n?(parseInt(l.a[f+"Number"],10)||""):routeNo(l.a);if(!k||!no)return;no=String(no);
    var q=QUAL[String(l.a[f+"Qualifier"]||"")]||"",key=k+"|"+no+"|"+q;(routes[key]=routes[key]||{k:k,no:no,q:q,hit:false,ls:[]}).ls.push(l);if(l.hit)routes[key].hit=true;});});
  var keys=Object.keys(routes).sort(function(a,b){var A=routes[a],B=routes[b];return (B.hit-A.hit)||(STYLE[B.k].rank-STYLE[A.k].rank);});
  keys.forEach(function(key){
    var r=routes[key],spots=[];
    r.ls.forEach(function(l){for(var i=1;i<l.p.length;i++){var a=px(l.p[i-1][0],l.p[i-1][1]),b=px(l.p[i][0],l.p[i][1]),L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.floor(L/40));
      for(var j=0;j<=n;j++){var q=[a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n];if(inMap(q,40))spots.push(q);}}});
    if(!spots.length)return;
    var xs=spots.map(function(q){return q[0];}),span=Math.max.apply(null,xs)-Math.min.apply(null,xs),want=span>W*0.6?2:1,placed=[];
    /* prefer places away from the incident point and from shields already placed */
    spots.sort(function(p,q){return Math.abs(Math.hypot(p[0]-P0[0],p[1]-P0[1])-260)-Math.abs(Math.hypot(q[0]-P0[0],q[1]-P0[1])-260);});
    for(var i=0;i<spots.length&&placed.length<want;i++){
      var q=spots[i],s=shieldSize(r.k,r.no),rect=[q[0]-s.w/2-3,q[1]-s.h/2-4,q[0]+s.w/2+3,q[1]+s.h/2+(r.q?18:5)];
      if(placed.some(function(p){return Math.hypot(p[0]-q[0],p[1]-q[1])<W*0.45;})||!free(rect))continue;
      used.push(shield(r.k,r.no,q,r.q));placed.push(q);
    }
  });

  /* ---- street names along the line (secondary roads and ramps named by NCDOT), the longest first ---- */
  var byName={};
  lines.forEach(function(l){if(l.hit||(l.k!=="SR"&&l.k!=="RAMP")||!l.a.StreetName)return;var nm=prettyName(l.a.StreetName);if(!nm)return;(byName[nm]=byName[nm]||[]).push(l);});
  /* straight runs of a line: from each vertex, as far along as the line stays within 3 px of the straight chord */
  function runs(l){
    var q=l.p.map(function(v){return px(v[0],v[1]);}),out=[];
    for(var i=0;i<q.length-1;i++){
      var j=i+1;
      while(j+1<q.length){var a=q[i],b=q[j+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]),ok=L>0;
        for(var k=i+1;ok&&k<=j;k++)ok=Math.abs((b[0]-a[0])*(a[1]-q[k][1])-(a[0]-q[k][0])*(b[1]-a[1]))/L<=3;
        if(!ok)break;j++;}
      if(inMap(q[i],10)&&inMap(q[j],10))out.push([q[i],q[j],Math.hypot(q[j][0]-q[i][0],q[j][1]-q[i][1])]);
    }
    return out;
  }
  var names=Object.keys(byName).map(function(nm){var segs=[],tot=0;byName[nm].forEach(function(l){runs(l).forEach(function(r){segs.push(r);tot+=r[2];});});return {nm:nm,segs:segs,tot:tot,ramp:byName[nm][0].k==="RAMP"};})
    .filter(function(n){return n.tot>60;}).sort(function(a,b){return (a.ramp-b.ramp)||(b.tot-a.tot);});
  var labelled=0;
  names.forEach(function(n){
    if(labelled>=14)return;
    c.font=(n.ramp?"italic 13px ":"bold 13px ")+SANS;var tw=c.measureText(n.nm).width;
    var segs=n.segs.filter(function(s){return s[2]>tw+16;}).sort(function(a,b){return b[2]-a[2];});
    for(var i=0;i<segs.length;i++){
      var a=segs[i][0],b=segs[i][1],ang=Math.atan2(b[1]-a[1],b[0]-a[0]);if(ang>Math.PI/2)ang-=Math.PI;if(ang<-Math.PI/2)ang+=Math.PI;
      var mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,ok=true,pts=[];
      for(var t=-tw/2;t<=tw/2;t+=8){var x=mx+Math.cos(ang)*t,y=my+Math.sin(ang)*t;pts.push([x-7,y-7,x+7,y+7]);}
      if(!pts.every(free))continue;
      c.save();c.translate(mx,my);c.rotate(ang);c.textAlign="center";c.textBaseline="middle";c.lineWidth=3.5;c.strokeStyle="rgba(255,255,255,0.95)";c.strokeText(n.nm,0,-1);c.fillStyle=n.ramp?"#4a4f59":"#2b2b2b";c.fillText(n.nm,0,-1);c.restore();
      pts.forEach(function(p){used.push(p);});labelled++;break;
    }
  });

  /* ---- labels of the nearest bridge, camera and message sign ---- */
  c.font="bold 14px "+SANS;
  (d.refs||[]).filter(function(m){return inMap(px(m.x,m.y),6);}).forEach(function(m){
    var a=px(m.x,m.y),text=(m.road?"":(m.kind?m.kind.charAt(0).toUpperCase()+m.kind.slice(1)+" ":/DMS/i.test(m.type||"")?"Sign ":"Camera "))+m.no,w=c.measureText(text).width+12,h=22,spot=null;
    for(var gap=16;!spot&&gap<=180;gap+=22){
      [[a[0]+gap,a[1]-h/2],[a[0]-gap-w,a[1]-h/2],[a[0]-w/2,a[1]-gap-h],[a[0]-w/2,a[1]+gap],[a[0]+gap,a[1]-gap-h],[a[0]+gap,a[1]+gap],[a[0]-gap-w,a[1]-gap-h],[a[0]-gap-w,a[1]+gap]].some(function(s){
        if(!free([s[0],s[1],s[0]+w,s[1]+h]))return false;spot=[s[0],s[1],gap];return true;});
    }
    if(!spot)return;
    var x=spot[0],y=spot[1];used.push([x,y,x+w,y+h]);
    if(spot[2]>16){c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(Math.max(x,Math.min(a[0],x+w)),Math.max(y,Math.min(a[1],y+h)));c.lineWidth=1.5;c.strokeStyle="#333";c.stroke();}
    c.fillStyle="rgba(255,255,255,0.93)";c.fillRect(x,y,w,h);c.lineWidth=1;c.strokeStyle="#555";c.strokeRect(x,y,w,h);c.fillStyle="#111";c.textBaseline="middle";c.fillText(text,x+6,y+h/2+1);c.textBaseline="alphabetic";
  });
  if(d.road){var rq=px(d.road.x,d.road.y);c.font="bold 14px "+SANS;var rt=d.road.no,rw=c.measureText(rt).width+12;if(free([rq[0]+10,rq[1]-11,rq[0]+10+rw,rq[1]+11])){c.fillStyle="rgba(255,255,255,0.93)";c.fillRect(rq[0]+10,rq[1]-11,rw,22);c.strokeStyle="#555";c.strokeRect(rq[0]+10,rq[1]-11,rw,22);c.fillStyle="#111";c.fillText(rt,rq[0]+16,rq[1]+5);}}

  /* ---- the incident marker: a pin at the reference point, with a ring for "about here" ---- */
  c.beginPath();c.arc(P0[0],P0[1],30,0,7);c.fillStyle="rgba(200,0,0,0.13)";c.fill();c.setLineDash([5,4]);c.strokeStyle="rgba(170,0,0,0.8)";c.lineWidth=1.8;c.stroke();c.setLineDash([]);
  c.save();c.translate(P0[0],P0[1]);c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-5,-12,-16,-22,-16,-34);c.arc(0,-34,16,Math.PI,0);c.bezierCurveTo(16,-22,5,-12,0,0);c.closePath();
  c.shadowColor="rgba(0,0,0,0.35)";c.shadowBlur=6;c.shadowOffsetY=2;c.fillStyle="#d01010";c.fill();c.shadowColor="transparent";c.lineWidth=2;c.strokeStyle="#fff";c.stroke();
  c.fillStyle="#fff";c.font="bold 20px "+SANS;c.textAlign="center";c.fillText("!",0,-27);c.restore();

  /* ---- pop-up box: what the log says about the incident, pointing at the pin ---- */
  var pop=d.popup||[], pw=0, PH=0;
  if(pop.length){
    c.font="bold 16px "+SANS;pw=c.measureText(pop[0]).width;c.font="14px "+SANS;pop.slice(1).forEach(function(t){pw=Math.max(pw,c.measureText(t).width);});pw=Math.min(W*0.46,pw+24);PH=34+(pop.length-1)*19+10;
    /* the place for the box: off shields, labels, markers and roads (major roads count most), and near the pin */
    var cost=function(s){var r=[s[0],s[1],s[0]+pw,s[1]+PH];if(r[0]<6||r[2]>W-6||r[1]<top+6||r[3]>top+H-6)return 1e12;
      if(P0[0]>r[0]-30&&P0[0]<r[2]+30&&P0[1]>r[1]-60&&P0[1]<r[3]+30)return 1e11;
      var k=0;used.forEach(function(u){var ox=Math.max(0,Math.min(r[2],u[2])-Math.max(r[0],u[0])),oy=Math.max(0,Math.min(r[3],u[3])-Math.max(r[1],u[1]));k+=ox*oy*20;});
      roadPts.forEach(function(q){if(q[0]>r[0]&&q[0]<r[2]&&q[1]>r[1]&&q[1]<r[3])k+=q[2]>=3?900:250;});
      var cx=Math.max(r[0],Math.min(P0[0],r[2])),cy=Math.max(r[1],Math.min(P0[1],r[3]));return k+Math.hypot(cx-P0[0],cy-P0[1])*40;};
    var best=null;for(var gx=6;gx<=W-6-pw;gx+=20)for(var gy=top+6;gy<=top+H-6-PH;gy+=20){var k=cost([gx,gy]);if(!best||k<best.k)best={s:[gx,gy],k:k};}
    best=best.s;
    var bx=Math.max(6,Math.min(W-6-pw,best[0])),by=Math.max(top+6,Math.min(top+H-6-PH,best[1]));
    /* pointer from the box to the pin head */
    var hx=P0[0],hy=P0[1]-34, side=hy<by?"top":hy>by+PH?"bottom":hx<bx?"left":"right", tip, e1, e2;
    if(side==="top"||side==="bottom"){var ex=Math.max(bx+16,Math.min(bx+pw-16,hx)),ey=side==="top"?by:by+PH;e1=[ex-11,ey];e2=[ex+11,ey];tip=[hx,side==="top"?hy+18:hy-18];}
    else{var ey2=Math.max(by+12,Math.min(by+PH-12,hy)),ex2=side==="left"?bx:bx+pw;e1=[ex2,ey2-10];e2=[ex2,ey2+10];tip=[side==="left"?hx+18:hx-18,hy];}
    c.save();c.shadowColor="rgba(0,0,0,0.3)";c.shadowBlur=10;c.shadowOffsetY=3;
    c.beginPath();c.moveTo(e1[0],e1[1]);c.lineTo(tip[0],tip[1]);c.lineTo(e2[0],e2[1]);c.closePath();c.fillStyle="#fff";c.fill();
    c.fillStyle="#fff";c.fillRect(bx,by,pw,PH);c.restore();
    c.strokeStyle="#7a7a7a";c.lineWidth=1;c.strokeRect(bx+0.5,by+0.5,pw-1,PH-1);
    c.fillStyle="#b00000";c.fillRect(bx,by,pw,28);
    c.fillStyle="#fff";c.font="bold 16px "+SANS;c.fillText(clip(c,pop[0],pw-16),bx+8,by+20);
    c.fillStyle="#1a1a1a";c.font="14px "+SANS;pop.slice(1).forEach(function(t,i){if(/^APPROXIMATE/.test(t)){c.fillStyle="#8a5a00";c.font="italic 13px "+SANS;}c.fillText(clip(c,t,pw-16),bx+8,by+48+i*19);});
    used.push([bx,by,bx+pw,by+PH]);
  }

  /* ---- inset: where this is, about 8 miles across, with the major routes and county lines ---- */
  if(d.inset){
    var iw=250,ih=188,ix=W-iw-12,iy=top+12;
    if(used.some(function(u){return ix<u[2]&&ix+iw>u[0]&&iy<u[3]&&iy+ih>u[1];}))ix=12;
    var ib=d.inset.box,isx=iw/(ib.x1-ib.x0),isy=ih/(ib.y1-ib.y0),IP=function(x,y){return [ix+(x-ib.x0)*isx,iy+(ib.y1-y)*isy];};
    c.save();c.shadowColor="rgba(0,0,0,0.3)";c.shadowBlur=8;c.fillStyle="#f6f4ee";c.fillRect(ix,iy,iw,ih);c.restore();
    c.save();c.beginPath();c.rect(ix,iy,iw,ih);c.clip();
    if(d.inset.relief){c.globalCompositeOperation="multiply";c.globalAlpha=0.5;c.drawImage(d.inset.relief,ix,iy,iw,ih);c.globalAlpha=1;c.globalCompositeOperation="source-over";}
    rings(d.inset.counties,IP,"#7d5a96",1.4,[6,3,1.5,3]);
    var il=(d.inset.roads||[]).map(function(l){return {p:l.p,k:kindOf(l.a),hit:d.routeIds.indexOf(l.a.RouteID)>=0||d.routeKey===kindOf(l.a)+"|"+routeNo(l.a)+"|"+(String(l.a.RouteQualifier==null?"":l.a.RouteQualifier)||"0")};}).sort(function(a,b){return STYLE[a.k].rank-STYLE[b.k].rank;});
    var iline=function(l){c.beginPath();l.p.forEach(function(v,i){var q=IP(v[0],v[1]);if(i)c.lineTo(q[0],q[1]);else c.moveTo(q[0],q[1]);});};
    c.lineJoin="round";c.lineCap="round";
    c.beginPath();il.forEach(function(l){if(l.hit)l.p.forEach(function(v,i){var q=IP(v[0],v[1]);if(i)c.lineTo(q[0],q[1]);else c.moveTo(q[0],q[1]);});});c.strokeStyle="rgba(255,196,0,0.7)";c.lineWidth=7;c.stroke();
    il.forEach(function(l){iline(l);c.strokeStyle=STYLE[l.k].fill;c.lineWidth=l.k==="I"?2.4:1.6;c.stroke();});
    var r0=IP(box.x0,box.y1),r1=IP(box.x1,box.y0);c.strokeStyle="#b00000";c.lineWidth=2;c.strokeRect(r0[0],r0[1],Math.max(4,r1[0]-r0[0]),Math.max(4,r1[1]-r0[1]));
    if(d.inset.places)d.inset.places.forEach(function(pl){var q=IP(pl.x,pl.y);if(q[0]<ix+20||q[0]>ix+iw-20||q[1]<iy+12||q[1]>iy+ih-26)return;c.font="bold 11px "+SANS;c.textAlign="center";c.lineWidth=3;c.strokeStyle="#fff";c.strokeText(pl.name,q[0],q[1]);c.fillStyle="#444";c.fillText(pl.name,q[0],q[1]);c.textAlign="left";});
    c.restore();
    c.fillStyle="rgba(255,255,255,0.88)";c.fillRect(ix,iy+ih-18,iw,18);c.fillStyle="#333";c.font="11px "+SANS;c.fillText(clip(c,d.inset.caption||"",iw-10),ix+5,iy+ih-5);
    c.strokeStyle="#444";c.lineWidth=1.5;c.strokeRect(ix,iy,iw,ih);
    used.push([ix,iy,ix+iw,iy+ih]);
  }

  /* ---- scale bar and north arrow ---- */
  var ftPerPx=1/sx, steps=[200,250,500,1000,1320,2000,2640,5280,10560], len=steps.filter(function(f){return f/ftPerPx<=W*0.2;}).pop()||200, Lp=len/ftPerPx;
  var lab=len>=5280?(len/5280)+" mi":len===2640?"½ mi":len===1320?"¼ mi":len+" ft";
  var sbx=16,sby=top+H-22;
  c.fillStyle="rgba(255,255,255,0.85)";c.fillRect(sbx-8,sby-24,Lp+90,38);
  for(var s=0;s<4;s++){c.fillStyle=s%2?"#fff":"#222";c.fillRect(sbx+s*Lp/4,sby-4,Lp/4,8);}c.strokeStyle="#222";c.lineWidth=1;c.strokeRect(sbx,sby-4,Lp,8);
  c.fillStyle="#222";c.font="bold 13px "+SANS;c.fillText("0",sbx-3,sby-9);c.fillText(lab,sbx+Lp-6,sby-9);
  var nx=sbx+Lp+58,ny=sby-2;c.beginPath();c.moveTo(nx,ny-20);c.lineTo(nx+8,ny+6);c.lineTo(nx,ny);c.lineTo(nx-8,ny+6);c.closePath();c.fillStyle="#222";c.fill();c.font="bold 13px "+SANS;c.textAlign="center";c.fillText("N",nx,ny-24+2);c.textAlign="left";
  c.restore();
  c.strokeStyle="#555";c.lineWidth=2;c.strokeRect(1,top,W-2,H);

  /* ---- heading ---- */
  c.fillStyle="#1d3a6b";c.fillRect(0,0,W,6);
  var ts=26;c.font="bold "+ts+"px "+SANS;while(ts>17&&c.measureText(d.title).width>W-24){ts--;c.font="bold "+ts+"px "+SANS;}
  c.fillStyle="#111";c.fillText(d.title,12,ts+12);
  c.font="15px "+SANS;c.fillStyle="#444";c.fillText(clip(c,d.subtitle||"",W-24),12,HEAD-12);

  /* ---- legend and sources ---- */
  var ly=top+H+10,lx=12;c.font="13px "+SANS;c.textBaseline="middle";
  function item(label,drawSym,w){if(lx+w+c.measureText(label).width>W-10){lx=12;ly+=26;}drawSym(lx,ly+10);c.fillStyle="#222";c.fillText(label,lx+w+6,ly+10);lx+=w+16+c.measureText(label).width;}
  var seg=function(k){return function(x,y){c.lineCap="round";c.strokeStyle=STYLE[k].casing;c.lineWidth=STYLE[k].cw;c.beginPath();c.moveTo(x+4,y);c.lineTo(x+30,y);c.stroke();c.strokeStyle=STYLE[k].fill;c.lineWidth=STYLE[k].fw;c.stroke();};};
  item("Interstate",seg("I"),34);item("US route",seg("US"),34);item("NC route",seg("NC"),34);item("State road (SR)",seg("SR"),34);item("Ramp",seg("RAMP"),34);
  item("This entry's route",function(x,y){c.strokeStyle="rgba(255,196,0,0.6)";c.lineWidth=14;c.beginPath();c.moveTo(x+6,y);c.lineTo(x+28,y);c.stroke();c.strokeStyle=STYLE.I.fill;c.lineWidth=4;c.stroke();},34);
  item("Direction of travel",function(x,y){c.save();c.translate(x+16,y);c.beginPath();c.moveTo(12,0);c.lineTo(-7,-9);c.lineTo(-2,0);c.lineTo(-7,9);c.closePath();c.fillStyle="#b00000";c.fill();c.restore();},28);
  item("County line",function(x,y){c.save();c.setLineDash([8,4,2,4]);c.strokeStyle="#7d5a96";c.lineWidth=2;c.beginPath();c.moveTo(x+2,y);c.lineTo(x+32,y);c.stroke();c.restore();},34);
  item("Reference point (APPROXIMATE)",function(x,y){c.beginPath();c.arc(x+12,y-1,8,0,7);c.fillStyle="#d01010";c.fill();c.fillStyle="#fff";c.font="bold 12px "+SANS;c.textAlign="center";c.fillText("!",x+12,y);c.textAlign="left";c.font="13px "+SANS;},24);
  item("Camera",function(x,y){icon({type:"CCTV"},[x+12,y]);},24);item("Message sign",function(x,y){icon({type:"DMS"},[x+13,y]);},26);
  item("Bridge",function(x,y){icon({kind:"bridge"},[x+12,y]);},24);item("Sign structure",function(x,y){icon({kind:"sign structure"},[x+12,y]);},24);
  c.textBaseline="alphabetic";
  c.font="12px "+SANS;c.fillStyle="#555";
  var src=(d.sources||[]).join(" · ");ly+=36;wrapText(c,src,W-24).forEach(function(t,i){if(ly+14+i*15<cv.height-2)c.fillText(t,12,ly+14+i*15);});
  return cv;
}
function clip(c,t,w){if(c.measureText(t).width<=w)return t;while(t.length>3&&c.measureText(t+"…").width>w)t=t.slice(0,-1);return t+"…";}
function wrapText(c,text,width){var out=[],line="";String(text).split(" ").forEach(function(w){var t=line?line+" "+w:w;if(line&&c.measureText(t).width>width){out.push(line);line=w;}else line=t;});if(line)out.push(line);return out;}
/* NCDOT street names are upper case with long types ("CREEDMOOR RD" / "Six Forks Road"): written in title case, short types */
var SHORT={ROAD:"Rd",STREET:"St",AVENUE:"Ave",BOULEVARD:"Blvd",DRIVE:"Dr",HIGHWAY:"Hwy",PARKWAY:"Pkwy",LANE:"Ln",COURT:"Ct",PLACE:"Pl",CIRCLE:"Cir",TRAIL:"Trl",EXTENSION:"Ext"};
function prettyName(n){
  n=String(n||"").trim(); if(!n||/^(Interstate|I-?\s*\d|US\s*\d|NC\s*\d)/i.test(n))return "";
  if(/^(RAMP|EXIT|RMP)\b/i.test(n))return n.length>34?"":n.replace(/\w\S*/g,function(w){return /^(I|US|NC|SR)$/i.test(w)||/\d/.test(w)?w.toUpperCase():w.charAt(0).toUpperCase()+w.slice(1).toLowerCase();});
  return n.split(/\s+/).map(function(w){var u=w.toUpperCase();if(SHORT[u])return SHORT[u];if(/^(N|S|E|W|NE|NW|SE|SW|SR|US|NC)$/.test(u))return u;if(/\d/.test(w))return u;return w.charAt(0).toUpperCase()+w.slice(1).toLowerCase();}).join(" ");
}
return {draw:draw,prettyName:prettyName,kindOf:kindOf,routeNo:routeNo};
})();
