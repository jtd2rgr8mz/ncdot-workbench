/* ---- page controls (v32's, plus the log's) ---- */
function controlsHtml(){
  var N=" </div> <div class='control'> ";
  return "<div class='pageControls'> <div> <input type='button' class='composeButton' id='composeButton' value='&#x270E; Compose'>&nbsp;"+N+
    "<input type='button' class='controlButton' id='newInc' value='+ Add Entry'>&nbsp;"+N+"<input type='button' class='controlButton' id='clearAll' value='&times; Clear All'> </div> </div> "+
    "<div class='pageControls'> <div> <input type='checkbox' id='crossMid'> <label for='crossMid'>Sort for 3rd Shift</label>"+N+
    "<input type='checkbox' id='fmt24'> <label for='fmt24'>Use 24-hour Format (input fields only)</label>"+N+
    "<input type='checkbox' id='autoIcm'> <label for='autoIcm'>Select ICM Zone Automatically (uncheck to select manually)</label> </div> </div> "+
    "<div class='pageControls'> <div> <label for='shiftDate'>Shift date</label> <input type='date' id='shiftDate'> <span id='shiftNote' class='shiftNote' aria-live='polite'></span>"+N+
    "Show "+[["all","All"],["open","Open"],["cleared","Cleared"]].map(function(f){return "<input type='button' class='controlButton small' data-filter='"+f[0]+"' value='"+f[1]+"'>";}).join(" ")+" </div> </div> "+
    "<div class='pageControls'> <div> Output: "+["update","chronoAll","chronoSel","since","mini"].map(function(k){return "<input type='button' class='controlButton small' data-out='"+k+"' value='"+OUT_LABEL[k]+"'>";}).join(" ")+N+
    "<input type='button' class='controlButton small' id='copyOut' value='Copy'> <input type='button' class='controlButton small' id='markPub' value='Mark update published'> </div> </div> "+
    "<div class='pageControls'> <div> <input type='button' class='controlButton small' id='exp' value='Export'> <input type='button' class='controlButton small' id='expGeo' value='Export GeoJSON' title='Save the entries as a standard GeoJSON file for ArcGIS, QGIS or another GIS program. Import reads the Export file, not this one.'> <input type='button' class='controlButton small' id='impR' value='Import (replace)'> <input type='button' class='controlButton small' id='impM' value='Import (merge)'> "+
    "<input type='button' class='controlButton small' id='newShift' value='New shift'> <input type='button' class='controlButton small' id='helpBtn' value='Help'>"+N+"<span id='savemsg'></span> </div> </div> "+
    "<div class='hintText' id='pubInfo'></div>";
}
function initControls(){$("#shiftDate").value=S.shift.date;$("#crossMid").checked=!!S.shift.crossesMidnight;$("#fmt24").checked=!!S.fmt24;$("#autoIcm").checked=!!S.autoIcm;
  $$("[data-filter]").forEach(function(b){b.setAttribute("aria-pressed",String(b.getAttribute("data-filter")===ui.filter));});}
function incOf(el){var id=el.getAttribute("data-r");return S.incidents.filter(function(i){return i.id===id;})[0]||null;}

