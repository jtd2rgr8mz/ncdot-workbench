/* ======================= public API (for tests and reuse) ======================= */
window.IncidentLog={
  get state(){return S;},
  fold:fold, composeIncident:function(inc){return composeIncident(inc,Object.assign({zoneIdx:zoneIndex(inc)},context()));},
  composeAll:composeAll, lookupExit:lookupExit, chronologyText:chronologyText, addEventTo:addEventTo, makeIncident:makeIncident,
  setState:function(o){S=o;ui.sel=null;ui.outInc=null;initControls();renderRows();renderOutput();}, parseHM:parseHM, zoneIndex:zoneIndex,
  allowedDirections:allowedDirections, exitGroups:buildExitGroups, miniUpdateText:miniUpdateText, noteHides:noteHides,
  describeEvent:describeEvent, describeEventFields:describeEventFields, chronologyTextFields:chronologyTextFields,
  narrativeText:narrativeText, rowEvent:rowEvent, mergeDuplicates:mergeDuplicates, compose:composeShiftUpdate, geoJSON:logGeoJSON
};

load(); initControls();
renderRows(); renderOutput();
if(ui.mergedOnLoad){save();mergedNote(ui.mergedOnLoad,ui.mergeSnap);}
if(!ui.saveOk){$("#savemsg").className="bad";$("#savemsg").textContent="NOT SAVED: browser storage unavailable. Use Export.";}
})();
