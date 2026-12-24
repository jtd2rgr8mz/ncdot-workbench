/* ======================= GeoJSON export (21 Dec 2026, Austin) =======================
   The log as a standard GeoJSON file (RFC 7946), for ArcGIS, QGIS and other GIS programs. It is an extra export: Export
   keeps writing the log's own JSON file, the one Import reads. One Point feature per entry (a blank entry is left out), with plain,
   never nested, properties, because GIS programs make one column of each. Travel lanes are given twice: closed now (0 once
   the lanes are reopened or the incident is cleared) and the highest closure on record.
   The point is the entry's location snapshot: typed coordinates placed on the entry's road, else the snapshot's reference
   point. Its latitude and longitude came from NCDOT's server as WGS84 (4326), which is what GeoJSON uses. An entry with no
   snapshot, or whose location changed after it was taken, keeps its data with a null geometry, the standard's way of
   saying a feature has no location; the page never guesses one. */
/* How the point is drawn (22 Dec 2026, Austin: "advanced features like marker-symbol"): the simplestyle 1.1.0 names that
   geojson.io and other web viewers read. The icon (Maki names) is the type of incident; color and size are its state: active,
   lanes reopened, cleared. GIS programs keep these as ordinary columns. */
function geoLook(st){
  var L=st.kind==="dismissed_report"||st.status==="cleared"?["small","#6b7280"]:st.status==="reopened"?["medium","#b26a00"]:["large","#de08c2"];
  return {"marker-symbol":st.kind==="crash"?"road-accident":st.kind==="dismissed_report"?"cross":"caution","marker-size":L[0],"marker-color":L[1]};
}
function geoProps(inc){
  var b=inc.base, st=fold(inc), pk=st.peak, open=!!(st.reopenedAt||st.clearedAt), laned=inc.events.some(function(e){return e.type==="lanes";}), s=b.snap&&b.snap.key===snapKey(b)?b.snap:null, none=function(v){return v===""||v==null?null:v;}, num=function(v){v=parseFloat(v);return isNaN(v)?null:v;};
  var typed=!!(s&&(s.placed||s.notPlaced||/typed by the operator/.test(s.method||""))), pl=s&&s.placed;
  var mms=lookupExit(inc).filter(function(m){return !isBadRow(m.row)&&(!m.row[2]||m.row[2]===b.county);}).map(function(m){return m.row[1];}).filter(function(v,i,a){return v&&a.indexOf(v)===i;});
  var mark=function(k){return !!st.cond[k];}, p={
    layer:"incident",entry:inc.n,shift_date:S.shift.date,title:chronologyHeading(inc),type:none(st.kind&&typeLabel(st.kind)),status:st.status,summary:chronologyStatus(inc),
    route:none(routeText(Object.assign({},b,{direction:""}))),direction:none(b.direction),shared_routes:none(b.conc.map(routeText).filter(Boolean).join("; ")),route_label:none(b.routeName),exit:none(b.exit),exit_filled_by_page:b.exitBy==="page"||b.exitBy==="cross",exit_mile_marker:mms.length===1?num(mms[0]):null,
    cross_street:none(b.crossStreet),county:none(b.county),division:b.county?num(divisionOf(b.county)):null,icm_zone:none(ICMZ.items[zoneIndex(inc)]&&zoneIndex(inc)?ICMZ.items[zoneIndex(inc)]:""),
    atms_number:none(b.atms),tims_number:none(b.tims),shared_tims_numbers:none(b.conc.map(function(r){return r.tims;}).filter(Boolean).join("; ")),
    detected_via:none(st.source),started:none(st.startAt),lanes_reopened:none(st.reopenedAt),cleared:none(st.clearedAt),minutes_to_clear:st.startAt&&st.clearedAt?minutesBetween(st.startAt,st.clearedAt):null,
    closure:laned?none(AFFECT_LABEL[(pk||st).affecting]):null,lanes_closed_now:open?0:num(st.lanesClosed),lanes_closed_highest:num(pk?pk.lanesClosed:st.lanesClosed),lanes_total:num(pk&&open?pk.lanesTotal:st.lanesTotal),highest_closure_at:pk?none(pk.at):null,
    lanes_blocked:st.layout&&st.blocked.length?blockedText(st.layout,st.blocked,"",""):null,special_location:none(st.special==="Other"&&st.specialOther?st.specialOther:st.special),
    queue_miles:num(st.queue),max_queue_miles:num(st.maxQueue),weather:none(st.wx.weather),road_condition:none(st.wx.road),
    imap_responded:mark("imap"),dot_responded:mark("dot"),overturned_commercial_vehicle:mark("overturned"),fatality:mark("fatality"),hazardous_material:mark("hazmat"),
    icm_in_zone:none(st.icm.inZone),icm_part:none(st.icm.part),icm_queried:!!st.icm.queried,icm_sign_scenario:none(st.icm.sign),icm_sign_deactivated:!!st.icm.signDeact,icm_sign_reason:none(st.icm.signReason),
    chronology:sortedEvents(inc).map(function(ev){return ev.at.replace("T"," ")+" "+describeEvent(ev);}).join(" | "),
    location_status:!s?(b.snap?"No point: the entry's location changed after its location snapshot was taken":"No point: no location snapshot has been taken"):pl?"Typed coordinates, placed on the entry's road":typed?"Coordinates typed by the operator, not placed on the entry's road":"APPROXIMATE: the exit or crossing, not the verified position",
    location_method:s?none(s.method):null,route_id:pl?pl.routeId:s&&s.routeId||null,lrs_measure:pl?pl.milepost:s&&s.lrs!=null?s.lrs:null,carriageway:s?none(s.carriageway):null,measured_along:s?none(s.measureRoute):null,feet_from_road:s&&s.offsetFt!=null?s.offsetFt:null,county_at_point:s?none(s.county):null,
    reference_latitude:s?s.lat:null,reference_longitude:s?s.lon:null,state_plane_x_ft:s?s.x:null,state_plane_y_ft:s?s.y:null,snapshot_taken:s?none(s.taken):null,location_details:s?snapLines(inc,s).join(" | "):null,
    update_published:none(S.publishedAt),exported:stamp()
  };
  return Object.assign(p,geoLook(st));
}
function geoPoint(inc){
  var s=inc.base.snap; if(!s||s.key!==snapKey(inc.base))return null;
  var pl=s.placed, lat=pl&&pl.lat!=null?pl.lat:s.lat, lon=pl&&pl.lon!=null?pl.lon:s.lon;
  return typeof lat==="number"&&typeof lon==="number"&&isFinite(lat)&&isFinite(lon)?{type:"Point",coordinates:[lon,lat]}:null;
}
function logGeoJSON(){
  return {type:"FeatureCollection",features:S.incidents.filter(function(i){return !isBlankIncident(i);}).map(function(i){return {type:"Feature",id:i.id,geometry:geoPoint(i),properties:geoProps(i)};})};
}
function saveLogGeoJSON(){
  var g=logGeoJSON(), n=g.features.length, off=g.features.filter(function(f){return !f.geometry;}).map(function(f){return "#"+f.properties.entry;});
  if(!n){bar("There are no entries to export.",[],false,6000);return;}
  var a=document.createElement("a"), name="tmc_incident_log_"+S.shift.date+".geojson";
  a.href=URL.createObjectURL(new Blob([JSON.stringify(g,null,1)],{type:"application/geo+json"}));a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href);},1000);
  bar("Saved "+name+" with "+n+(n===1?" entry":" entries")+(off.length?". No point on the map for "+off.join(", ")+": take a location snapshot of "+(off.length===1?"that entry":"those entries")+", then export again.":"."),[],false,off.length?15000:6000);
}
