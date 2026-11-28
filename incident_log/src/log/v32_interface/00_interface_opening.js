/* ======================= the v32 interface over the chronology =======================
   Each incident is one v32 entry line. A value typed into the line is recorded as an entry in the
   incident's chronology: the start time and detection source are the Detected entry; lanes, queue,
   special conditions and ICM fields are entries stamped when they are entered; the reopened and
   cleared times are entries at the times typed. The first lanes and queue values of an incident are
   its initial situation and are stamped at its start time. A correction made within two minutes,
   with nothing else logged in between, changes that entry instead of adding another, except that a lane
   closing or reopening is always a new entry (lanes.js, laneChange). */
var COALESCE_MS=120000;
var V32_RED="#ffb7b7", V32_YELLOW="#ffffa4", V32_LINE_RED="#ffdddd";
var OUT_LABEL={update:"Shift Update",chronoSel:"Chronology: this entry",chronoAll:"Chronology: all",since:"Changes since last update",mini:"Mini-Update draft"};

