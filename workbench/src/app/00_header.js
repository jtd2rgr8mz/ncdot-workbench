"use strict";
// NCDOT Detour Workbench
const VERSION = "1.9.5";   // 1.9.5 (2026-12-15): the page carries NCDOT's road network (pulled 15 Dec 2026: roads within 8.5 mi of every interstate and the ICM freeways, the ICM detour routes, every primary road, cameras, message signs, structures) and loads any of the ten scenarios from it, sign plan included, with no connection; a live load is checked against it (L79). 1.9.4 (2026-12-14): on a stretch two interstates share, the affected carriageway follows the route through its Route2-Route6 slot and side, not only its own RouteID (L77). 1.9.3 (2026-12-14): the sign direction check compares route evidence only; ramp names (movement evidence) and words about other roads (interchange notes) no longer make a clash. 1.9.2 (2026-11-27): a one-way ramp named "A To B" whose end lies where a bridge record splits a junction goes with the road its name says it meets there (bridge 910348, ramp RMP-1108). 1.9.1 (2026-11-21): 1.9 with 1.8.4 (distance measure; NCDOT route shields and milepost layers; saved-view caution) and 1.8.5 (feeding-road signs: no U-turn through an interchange, facing unclear with the reason, the 20-mile download saved with the network and its date shown) carried over; 1.9's own exact distances kept in place of 1.8.4's
// The two data blocks are stored unpacked (plain JSON), so the page needs no decompression support from the browser.
const NET_DATA = {@@include(data/net_data.json)@@
const SNAP_DATA = [@@include(data/snap_data.json)@@
// NCDOT's road network stored in the page (1.9.5): gzip, then base64; graph source 3 (07b_stored_network.js) opens it.
const NET_STORE_B64 = "@@include(data/network_store.b64)@@";
const SAVED_TRY = [0, 1, 0, 1, 1, 1, 0, 0, 0, 0];   // search area for a saved view that does not record its own
const HOST = "https://gis11.services.ncdot.gov/arcgis/rest/services/";
const ROADS = HOST + "NCDOT_StateMaintainedRoadsQtr/MapServer/0/query";
const ITS = HOST + "NCDOT_ITSDevices/NCDOT_ITSDevices/MapServer/0/query";
const BRIDGES = HOST + "NCDOT_Structures/MapServer/0/query";
// lrs: measured position (anchor device projected onto the roads line with M values). lrs2nov: an earlier estimate,
// offered in the Position menu. Titles carry the verified county only; a county the scenario card got wrong is stated once.
const SCEN = [
 {id:1, t:"1 Multi-vehicle crash, I-40 EB MM 289 (Wake)", rid:"10000040092", lrs:5.95, lrs2nov:6.06, card:"Partial: left+center closed, right open"},
 {id:2, t:"2 Vehicle fire, I-95 NB MM 142 (Nash)", rid:"10000095064", lrs:16.894, lrs2nov:16.82, card:"Partial: right lane + shoulder closed", corrected:"Location corrected: the scenario card names Johnston County; MM 142 is in Nash."},
 {id:3, t:"3 Overturned tractor trailer, I-85 SB MM 111 (Randolph)", rid:"10400085076", lrs:1.002, lrs2nov:1.06, card:"FULL CLOSURE", corrected:"Location corrected: the scenario card names Orange County; MM 111 is in Randolph."},
 {id:4, t:"4 Fatal crash, I-440 EB near Wade Ave (Wake)", rid:"10000440092", lrs:3.882, lrs2nov:3.93, card:"FULL CLOSURE after diversion"},
 {id:5, t:"5 Debris, I-26 EB MM 44 (Henderson)", rid:"10000026045", lrs:4.009, lrs2nov:4.10, card:"Partial: center+right closed, left narrowed", corrected:"Location corrected: the scenario card names Buncombe County; MM 44 is in Henderson.", approx:"APPROXIMATE position: the nearest anchor device is 4 signed miles away (the county is not approximate)."},
 {id:6, t:"6 Wrong-way driver, I-77 SB MM 18 (Mecklenburg)", rid:"10400077060", lrs:12.239, lrs2nov:12.28, card:"Rolling roadblock, not a closure"},
 {id:7, t:"7 Flooding, I-95 SB MM 10 (Robeson)", rid:"10400095078", lrs:28.269, lrs2nov:28.26, card:"Partial: right lane + shoulder closed, worsening"},
 {id:8, t:"8 Fallen tree, I-40 WB MM 303 (Wake)", rid:"10600040092", lrs:6.772, lrs2nov:6.72, card:"Partial: center+right closed"},
 {id:9, t:"9 Disabled bus, I-540 WB near Aviation Pkwy (Wake)", rid:"10600540092", lrs:23.675, lrs2nov:23.47, card:"Partial: right lane + shoulder closed"},
 {id:10,t:"10 Multi-vehicle crash, I-73 NB MM 96 (Guilford)", rid:"10000073041", lrs:7.509, lrs2nov:7.30, card:"FULL CLOSURE after diversion"}];
const CLASS = {"1":"Interstate","2":"US","3":"NC","4":"SR","80":"Ramp","81":"Rest area","82":"Ramp","5":"Non-system","89":"Non-mainline"};
const TRIES = [{box: 15840, up: 2.0, down: 1.5}, {box: 31680, up: 4.0, down: 5.0}];   // 3-mi area, then one 6-mi retry
const CLOSE = 0.25;            // miles of the affected carriageway closed each side of the incident
const RESEND = "Failed to execute query.", RESEND_LIMIT = 5;   // NCDOT's passing fault on spatial road queries: sent again up to 5 times in all
const LABEL_LIMIT = 2e6;

