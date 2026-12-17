# unified/ncdot_detour_workbench.html (built 2026-11-11; version 1.5 the same evening; version 1.5.1 on 2026-11-13; versions 1.8 to 1.8.3 on 2026-11-14; versions 1.8.4 and 1.8.5 on 2026-11-19; version 1.9.1 on 2026-11-21; version 1.9.2 on 2026-11-27; version 1.9.3 on 2026-12-14; version 1.9.4 on 2026-12-14; versions 1.9.5, 1.9.6 and 1.9.7 on 2026-12-15)

This README was brought up to date on 15 Dec 2026 (ledger L83): until then its history stopped at 1.9.3, although 1.9.4 and
1.9.5 were already installed. The sections for 1.9.4 and 1.9.5 point to their own records rather than repeat them.

## Version 1.9.7 (2026-12-15): ramps kept apart from roads they bridge over or under

Installed 15 Dec (ledger L88), sha256 `d3cd320c81641d728e705f007ccf6c19bcd7faad19024b42f7ce53b556854143`, 12,811,546 bytes; 1.9.6 kept as
`tool_versions/workbench/ncdot_detour_workbench_1.9.6.html`. Found by the Claude review of the scenario questions
(`proposed/claude_review_2026-12-15/`): on aerial imagery, #6's leading course turned off a ramp onto US-21 where the ramp
crosses it on a bridge, and #10's turned off S Holden Rd onto a ramp that passes under it. What changed
(`src/app/07_graph_source_2.js`, `05_bridge_records.js`, `00_header.js`): a ramp whose own route goes on through a contact
and leaves on the other side was kept apart only from an interstate; now also from any road when NCDOT's bridge records
place the two at different levels there (a record within 200 ft carries a ramp and names the road, or carries the road
and names a ramp, collector or connector; or one within 120 ft carries the road), or when the contact is one of five
Claude checked on imagery (`REVIEWED_CROSSINGS`, each with its evidence). A ramp-to-ramp movement across a road with no
such record still joins it (diamond terminals). Checked (run): all 254 such contacts in the ten networks listed, 30 of the
101 split ones viewed on imagery, all on or under a bridge, and three at-grade ones viewed still joined; full test suite
passes, with the intended differences (version; one crossing marker on the look test's map; junctions and courses); every
course that went away was checked on imagery. Results on the stored network: #6 leads 8.54 mi (+0.81) via W W T Harris
Blvd, Statesville Rd, Lakeview Rd and Reames Rd; #10 leads 10.12 mi (+0.70) via S Holden Rd, US-29 and the I-85 S
off-ramp; the other eight unchanged. The stored-network test now compares with 1.9.7's results
(`proposed/modular_restructure_2026-11-28/tests/inputs/stored_network_expect_1.9.7.json`).

## Version 1.9.6 (2026-12-15): scenario positions from NCDOT's mile-marker signs

Installed 15 Dec (ledger L83), sha256 `2d84a6c6183d31e210161dc75ad2104eb64254bcaf4013393f612eb029ed1f58`, 12,807,849 bytes; 1.9.5 kept as
`tool_versions/workbench/ncdot_detour_workbench_1.9.5.html`. Built from `proposed/modular_restructure_2026-11-28/workbench/`. What changed (`src/app/00_header.js`,
`13_loading.js`, `06_graph_source_1.js`): where a scenario card gives a mile marker and NCDOT's mile-marker signs settle
it, the scenario's position is now the sign's own LRS measure (read live from `NCDOT_Mile_Markers_Published_View` on
15 Dec, equal to the 14 Dec pull; rules of `proposed/interstate_route_segments_2026-12-14/tools/signed_milepost.py`).
Before, every position came from a device named for the mile marker, which is good to about ±0.5 mi. New positions:
#1 6.292 (was 5.95), #2 17.334 (16.894), #3 1.100 (1.002), #5 3.526 (4.009), #6 11.932 (12.239), #7 28.631 (28.269),
#8 7.244 between the MM 302 and 304 signs (6.772). Unchanged, from devices: #4 and #9 (the card names a place) and
#10 (no MM 96 sign; signs 95 and 98 are 3 mi apart). #5 is no longer marked APPROXIMATE. The incident line now says
which anchor gave the position.

Results re-derived on the stored network for all ten (run, network blocked; code otherwise unchanged, so every change
comes from the positions): #3, #4, #9 and #10 are unchanged. #1 keeps its two courses (+1.24 mi). #5 keeps its four
courses on the same roads with the same added miles (lead 16.87 mi, +1.16; totals rise 0.31 mi with the loaded stretch). #6 is unchanged in courses. #2 now leads with the I-95 NB rest area
(+0.03 mi), presumably because MM 142 now lies between the rest area's ramps (inferred; a Claude-review question, since the course holds only while the rest area is open); the course through N Halifax Rd follows (+0.59, as before) and the NC-43/NC-48 course (+5.59) drops out. #7 loses the
ramp-only course at Exit 10 (the incident is no longer between that interchange's ramps) and leads with S Chicken Rd,
US-301 and Raynham Rd (+1.09). #8 loses the ramp-only course at Exit 303 for the same reason. Six courses: it leads with
Jones Sausage Rd, E Garner Rd, Creech Rd and Rock Quarry Rd (+3.37; ahead of shorter courses, presumably by the ranking's first measure, a
message sign upstream of the exit: inferred, not checked), and has four courses from Exit 306 on US-70 (+1.19 to +7.87;
one before). Outputs: `proposed/scenario_positions_from_signs_2026-12-15/`.

## Version 1.9.5 (2026-12-15): the page carries NCDOT's road network

Installed 15 Dec (ledger L79, L80), sha256 `808ba202…`. Described in `proposed/workbench_1.9.5_2026-12-15/README_1.9.5.md`
and `proposed/embedded_routing_network_2026-12-15/README.md`.

## Version 1.9.4 (2026-12-14): the carriageway across a stretch recorded under another interstate

Installed 14 Dec (ledger L77), sha256 `2504f78d…`. Described in `claude/ncdot_route_data_ways_of_working.md`, "Applied
to the apps".

## Version 1.9.3 (2026-12-14): the sign direction check uses route evidence only

sha256 `d1916b1ee71d359d5df64885ee1731ee06397a86cd03437ef1e4d064963f8f28`, 831,693 bytes; built from
`proposed/modular_restructure_2026-11-28/workbench/` and checked after the write (14 Dec UTC, ledger L68).
What changed (`src/app/12_incident_plan.js`, and the version in `src/app/00_header.js`): the check of a message sign's
direction against the road it sits on now compares route evidence only: the sign's name suffix, a direction word right
after the sign's own route at the start of its description or after its milepost, the road's own name ending in a
direction, and NCDOT RouteID's direction digit. A ramp's name (movement evidence) and words about another road (for
example "(S of NC 54 SB)") no longer make a clash. On the ten 18 Nov networks: 30 clash pairs become 25, all five removed
in scenario 9 and false; the sign plans are identical in all ten; no page error (run). The text of a clash is unchanged.
Definitions, evidence and the companion incident log change: `proposed/route_movement_evidence_2026-12-14/README.md`.

Undo: write 1.9.2 back (`tool_versions/workbench/ncdot_detour_workbench_1.9.2.html`, `3afd100c…`), and reverse the source
with `patch -p1 -R < proposed/_history/2026-12-14_route_movement_evidence_source.diff` from `knowledge/`.

## Version 1.9.2 (2026-11-27): the bridge rule keeps a ramp with the road it meets

sha256 `3afd100cb4896efbd0ddd5e0a23a211669bebaab9b299f05774af530c9c81f0c`, 830,111 bytes; checked after the write (20:25 UTC, 27 Nov).
It is the adopted page `be6b4fd986d0f2c8a694e6654ab553f05c1aa3871d372e9366b743bc57dd7bc7` (830,121 bytes) with one change made on
Austin's yes of 27 Nov: the version comment at line 1166 reads "1.9.2 (2026-11-27):" instead of "1.9.2 (2026-11-27, PROPOSED):".
Compared with `be6b4fd9…` (run): that line is the only difference; the four script blocks parse; offline scenario 1 gives
8.70 and 9.22 mi as before, with no page error. To undo only this change, write `be6b4fd9…` back (rebuilt by `patch_192.py`;
in `~/Downloads` as `ncdot_detour_workbench_PROPOSED_1.9.2.html`).
Built by `proposed/workbench_1.9.2_2026-11-27/scripts/patch_192.py` from 1.9.1. Made the working copy on Austin's
conditional yes of 27 Nov ("Accept 1.9.2 after running scenarios 2-10 successfully with incidents logged"), after all
nine ran live without a fault and were entered as test incidents in the proposed incident log. The version comment then read
"PROPOSED", left as built so the page kept the checksum that was tested; it was changed later that day (above).

What changed: one rule in `applyBridgeRecords`. A one-way ramp named "A To B" whose end lies at a junction that a bridge
record splits, and which does not itself continue through that point, goes with the road its name says it meets there,
not with the road on the bridge. It fixes ramp RMP-1108 (Chapel Hill Rd To I 40 Ramp WB), which bridge 910348 had cut
off I-40 WB. Evidence, live runs, imagery and the incident-log entries: `proposed/workbench_1.9.2_2026-11-27/README.md`.

Undo: write 1.9.1 back (`5ba8e7eac9e8…`, 828,865 bytes). It is rebuilt byte for byte from 1.9 by
`proposed/workbench_1.9.1_2026-11-21/scripts/carry_185_onto_19.py`, and a copy is in the 1.9.1 bundle.

## Version 1.9.1 (2026-11-21): 1.9 with 1.8.4 and 1.8.5 carried over

sha256 `5ba8e7eac9e8c894b62c4d4a31ea48acf8c64a4106db567cffe5cea18c3b1095`, 828,865 bytes; the write's version equals it.
Built by `proposed/workbench_1.9.1_2026-11-21/scripts/carry_185_onto_19.py` from the 1.9 page of 18 Nov
(`45412611904a…`, in `ncdot_workbench_1.9_bundle_2026-11-18.zip`, `9d6d10b63d4f…`, which Austin holds), workbench 1.8.5,
and the substitutions of `build_1_8_4_2026-11-19/patch_184.py` and `build_1_8_5_2026-11-19/patch_185.py`. Made the
working copy on Austin's yes of 21 Nov ("Yes 1.9.1 should become the working copy"), after he reinstated 1.9 the same day.

What it is:

- **1.9 in full**, as its README describes it: search labels kept apart by the segment they arrived on; a reviewer answer
  applies to one movement (junction, arriving and leaving segment), so answer ids in Share change form; exact distances
  when removing a course (D3); equally near verify cameras (D1, within 40 ft); county pieces of one road joined across a
  county line when their ends are within 60 ft; saved views rebuilt from live data of 18 Nov; and three search rules,
  kept by the decision below.
- **1.8.4's** distance measure, NCDOT route-shield and milepost layers, and a saved-view caution reworded for 1.9's
  views (data date, shown as stored, no courses and no sign plan). 1.8.4's own D3 change was not applied twice: 1.9
  already compares distances exactly.
- **1.8.5's** feeding-road sign search (no U-turn through an interchange; "facing unclear" with its reason; the 20-mile
  download saved with the network and dated).

The three search rules 1.9 added, decided 21 Nov by Claude at Austin's request to decide them from the Project's record
(record: `claude/decisions_2026-11-21.md`). All three stay:

- **A course passes each junction once.** This is the method's own rule ("No loops", `diversion-method.md`, in the
  method since 2 Nov and applied by Route Tracer V8). Before 1.9 the workbench didn't apply it.
- **No second exit.** A course leaves the carriageway once and rejoins it once (the method's definition of a course).
- **Turning back on the same street (over 150°) is a U-turn and counts as a turn.** The reference turn rule of 11 Nov
  treated it as following the street.

Checked by running (headless Chrome; nothing live; outputs in `proposed/workbench_1.9.1_2026-11-21/checks/`):

- Nothing of 1.9 or 1.8.5 is missing (functions, top-level names, element ids, test hooks), and the tabs are the same.
- Every 1.9 result is unchanged except the Plan tab's sign-data date and one saved-view caution.
- The measure and the save-and-reopen sign test give the same results as on 1.8.5.
- On the ten live network files of 18 Nov, 1.9.1's sign lists are identical to 1.8.5's. That is a comparison of
  versions on the same input; it isn't the 20/10 rule's live answer.
- Scenario 1 offline is unchanged: 8.70 mi (4 turns, 2 without a camera) and 9.22 mi (3, 1).
- With each of the three rules taken out in turn, on those ten files and on scenario 1's reviewer "no" answers, what
  each removes is listed in the decisions record.

Not checked: the page loading live; phone layout and touch dragging; the 40 ft and 60 ft tolerances against real
cases; the 20/10 sign rule live for scenarios 2 to 10.

Undo: write 1.8.5 (`0c6729f29b7f…`, kept as `superseded/ncdot_detour_workbench_1.8.5.html` in the updated bundle
`ncdot_workbench_1.9.1_bundle_2026-11-21.zip`, and rebuildable from 1.8.3 in `~/Downloads/workbench_1.8.3_2026-11-14.zip` by
`build_1_8_4_2026-11-19/` and `build_1_8_5_2026-11-19/`) back to this path. To drop one of the three rules, run
`proposed/workbench_1.9.1_2026-11-21/scripts/rule_variants.py`, which writes each variant with one rule removed.

## Version 1.8.5 (2026-11-19): feeding-road signs checked against live NCDOT data

sha256 `0c6729f29b7f6248dbcde30eab5b24cc30994cf75dcc799388e29564af731b55`, 759,472 bytes. Built from 1.8.4 by
`build_1_8_5_2026-11-19/patch_185.py` (counted replacements). Decided by Claude under Austin's delegation of 19 Nov, after
the cause was confirmed on live data the same evening.

Why: on 13 Nov Austin's first live run of the page (1.5.1) listed three feeding-road signs that face away from I-40 by
their own names (`claude/decisions_2026-11-19.md`). On 19 Nov the page's own Plan code was run on live NCDOT data for
scenario 1, and the path that reached each sign was traced. That showed two separate faults:

- **U-turns through an interchange.** `DMS05-I540-2.6E` was reached I-540 eastbound > Exit 4 ramps (Glenwood Ave) >
  I-540 westbound > I-40, and `DMS 05-40` NC-540 westbound > NC-54 > NC-540 eastbound > I-40. The backward search
  blocked only I-40's own two carriageways.
- **A sign tied to a road it does not face.** `DMS05-I885-11.5N` was matched to I-885's southbound line, and
  `DMS05-NC540Toll-68.7E_NC54` (described "SB") to a ramp named "…Ramp NB". These paths are real roads; the match is what's
  in doubt.

Changed:

- **No U-turns.** A path may not use both one-way carriageways of one numbered route. The carriageway comes from the
  RouteID: class, qualifier and number, and the direction digit's side, 0/8 against 4/6/9. A two-way segment carries both
  directions (on an undivided stretch the inventory RouteID is the whole road), so it counts as neither side. Ramps have
  their own numbers and aren't counted. A first version counted two-way segments too and removed `DMS05-I85-176N`, whose
  path runs along NC-55 between divided and undivided stretches. That was corrected before delivery.
- **Direction check, a flag only.** A feeding-road sign whose own name (the letter after its milepost) or description
  (NB/SB/EB/WB) gives the opposite of its matched road's direction is marked "facing unclear", with the reason. The road's
  direction comes from words in its names and, on interstate, US and NC routes, from RouteID digit 4 (southbound) or 6
  (westbound). Nothing is removed by this check. Signs on the affected route are not checked this way; their side comes
  from which carriageway they sit beside, as before.
- **The 20-mile download.** The device query asks for message signs only (`DeviceType='DMS'`, which NCDOT accepted on
  13 Nov). Save network keeps the 20-mile download, and opening that file restores it, so a plan can be rechecked
  offline. The Plan tab, Copy and Share give the date of the sign data (`signDataTaken`) and each flag's reason
  (`facingNote`).

Result on live data, scenario 1, 19 Nov: 18 signs, against 19 in 1.8.4. `DMS05-I540-2.6E` is gone.
`DMS05-NC540Toll-68.7E_NC54` and `DMS05-I885-11.5N` are kept, marked facing unclear with their reasons. `DMS 05-40` is
kept by a legal path: NC-540 westbound, NC-54, I-40 Exit 5a, 4.16 mi instead of 1.80. That fits the 13 Nov reading that
05-39 and 05-40 face opposite ways. `DMS05-I85-176N` is unchanged (facing unclear: another road as near). The four
signs on I-40 itself are unchanged. Full lists with the traced paths: `live_plan_1_8_4.json`, `live_plan_1_8_5.json`.

How the live data was used: the built-in browser didn't finish a download (found 20 Nov: it left the file in Downloads under a temporary hidden name) and the build environment can't reach NCDOT, so
the queries a live load makes were run in a tab on gis11 in Austin's Chrome (Claude in Chrome), 24 requests, no resends.
The interstates came from the same box the page asks for. The primary roads, ramps and signs came from a box 32.3 mi each
side of the incident, wider than any the page can compute. The file was saved to Austin's Downloads as
`ncdot_s1_live_capture_2026-11-19.json` (sha256 `00a740f896b1ec01…`, 4,126,188 bytes; too large for the Project). Since 20 Nov
it is kept only in the session bundle `~/Downloads/transport_session_2026-11-19_bundle.zip`, as
`workbench_1.8.5/inputs/ncdot_s1_live_capture_2026-11-19.json`. In
headless Chrome the unchanged page opened the scenario 1 network from it as a network file, and its own 20-mile request
was answered with the captured features crossing the box it asked for (`build_1_8_5_2026-11-19/live_plan.js`). Counts
agree with NCDOT's own answers to the 13 Nov URLs (1,246 interstate segments in the 42-mile box) and with the 40 bridge
records of 12 Nov. A run of the same queries in the built-in browser gave the same counts and size.

Checked by running (headless Chrome, 19 Nov, on the delivered file):

- Scenario 1 offline, 1.8.4 against 1.8.5 (`test_184.js`): same courses, partial routes and shortest routes. Nothing
  lost: hooks `dirClash`, `signDirs`, `roadDirs` added. No page errors. The measure still agrees with the independent
  Dijkstra on 229 of 229 pairs.
- `test_185.js` on the live capture: the device query is signs only; the panel, Copy and Share carry the date and the
  reasons; Save network writes the 20-mile area (7,202 segments' features) and opening the file gives the same 18 signs
  with no network; the direction reader on all 87 sign records in the area (list in `test_185_out.json`). Names that put
  the direction after a word (`DMS05-WADE-E_EDWARDSMILL`) give no direction, so they can't be flagged. That's the cautious
  way to fail.

Not checked: other scenarios' sign lists (only scenario 1's area was captured); the page loading live from gis11 itself
(it ran on captured answers); whether a flagged sign really faces away (a camera or the operator's knowledge settles
that).

To undo a part: the U-turn rule, the `side` function and the `used` field in `planSigns`; the direction check,
`dirWords`, `signDirs`, `roadDirs`, `dirClash` and the `tie`/`clash` lines; the download, the `where` on the device query,
the `wide` lines in Save network and `loadFile`, `taken` in `plan()`, and `signDataTaken`/`facingNote`.

## Version 1.8.4 (2026-11-19): distance measure, NCDOT shields and mileposts, exact distances when a course is removed

sha256 `e20c1f0534efda4fc022ae19bee31dfa6767ba47f23d43766498fa4e57aeea17`, 756,409 bytes. Built from 1.8.3 by
`build_1_8_4_2026-11-19/patch_184.py` (counted replacements, each required to match once). Decided by Claude on 19 Nov
under Austin's delegation of that day (Claude to "do or decide" the open items, including whether long-standing ones were
still relevant), as the answer to three open items: whether the distance measure Route Tracer gained on 8 Nov should come
into the workbench, whether its shields and milepost layers should (listed below as not carried over), and D3
(`proposed/decisions_tested_2026-11-13/`). With this version Route Tracer V8 becomes a record: the workbench is the one
detour tool.

- **Distance measure** (📏, under the zoom buttons). The module from Route Tracer V8's 8 Nov copy, unchanged except for
  one added option, `pane`, so its lines draw above the workbench's road-line canvas (in Leaflet's default pane they would
  sit under it). On a loaded graph it snaps to the workbench's own roads and measures along them with the junction rule
  the course search and router use: interstate lanes meet only interstates and ramps, and one-way roads are driven only
  their way. Closures are not avoided, since it measures along roads and is not a detour. Roads count at their stored
  lengths, as the search adds them, and part of a road in proportion to its drawn line. Edges with no drawn length (a
  loop at one node; nine in scenario 1's graph) are not snapped to. "Fill from map data" takes the router's route on the
  Router tab, otherwise the selected course from its exit to its re-entry. That fill is measured along its drawn line
  (great-circle), which can differ from the stored lengths by a fraction of a percent (scenario 1, course 1: 5.145
  against 5.151 mi). A course's listed miles are longer than either, because they include the interstate from the start
  of the searched window. Markers placed by hand stay where they are when tabs change. When another graph is loaded, the
  markers are snapped again to that graph.
- **Route shields and names; Mileposts.** Two switches under More, off by default. NCDOT's `NCDOT_ShieldsQtr` (layer 0)
  and `NCDOT_MilePostHatching` (layers 1 to 4), asked for tile by tile (512 px) from each service's export operation,
  with the parameters Route Tracer V8 rev 5.1 uses (the 8 Nov copy's are the same). NCDOT's services decide at which
  zooms they draw. They are drawn above the road lines and below the affected carriageway, courses and devices. If none
  of a layer's tiles loads, the map says so.
- **D3, exact distances when a course is removed.** The search compares distance exactly both when it prunes partial
  routes and when it filters the finished courses (one vector serves both). Until 1.8.3 both rounded to 264-ft
  (0.05 mi) steps. The 0.05 mi grouping in the order courses are shown is unchanged. D3 is not applied to Route Tracer
  V8, which is now a record.
- **Saved views** carry a caution: they are the shortest routes stored from 2 Nov data at the earlier position
  estimate, shown as stored and not recomputed under this version's rules (bridge records, the affected-carriageway
  window, exact distances), and they hold no courses.

Not ported: Route Tracer's 8 Nov network view, which compares two saved scenarios' courses and reports where their
detours contend. The workbench's saved views hold no courses, so it would have to compare two live loads held side by
side, and the exercise it would serve has not started. The file holding it is kept as a record,
`records_2026-11-19/route_tracer_V8_network_view_3.html`, as the starting point for that exercise.

Checked by running (headless Chrome, 19 Nov, on the delivered file; `build_1_8_4_2026-11-19/test_184.js` and `drag.js`,
results in `test_184_out.json`):

- Scenario 1 offline, 1.8.3 and 1.8.4 side by side: the same two courses (8.70 mi, 4 turns, 2 without a camera; 9.22 mi,
  3 turns, 1 without), the same 4,231 partial routes and the same shortest routes. D3 changes nothing on this network,
  as the 13 Nov test found on 1.5 (4,849 partial routes there, before bridge records and the window).
- Nothing lost: every test hook and element id of 1.8.3 is present. Added hooks `MEASURE`, `MEASURE_NET`, `measureRoute`,
  `snapOn`, `NCANN`, `setNcAnn`; added ids `ncshield`, `ncmp`, `measure-css`. No page errors in either version.
- The measure's routing against an independent Dijkstra written in the test, over the same graph and junction rule,
  from one edge's end to another's, for 300 random pairs: in all 229 pairs with a path it gives the same distance (or no
  more, where the far road is two-way and can be reached from either end); the 65 without a path have none in either.
  The first run found two pairs 2 and 5 ft longer. Both started on a zero-length loop edge, whose stored length the
  measure counted, and such edges are no longer snapped to.
- One-way: with B behind A on a 1,730-ft one-way ramp, the measure goes round (37,804 ft); forwards it gives 1,038 ft.
- Placed by hand through the module's own snapping (30 ft off course 2's roads): snapped 20 and 30 ft, 1.925 mi "Along
  NCDOT roads", against 1.923 mi summed from course 2's own steps between the two nodes the markers were placed near. Unchanged after a tab switch.
  Fill from map data on course 1: 5.145 mi. Its three lines are in the measure pane. The button sits under the zoom
  buttons and does not cover Fit, Area or Imagery (screenshot). A snap takes about 0.5 ms on scenario 1's graph.
- Shields and mileposts: the tile addresses are the export requests above (`layers=show:0`, `show:1,2,3,4`, 512 px,
  96 dpi, PNG32, transparent); switching a layer off removes it.
- Saved view #2 shows the caution (1.8.3 showed none). After a saved view, Offline and the measure work again.

Not checked: the shield and milepost pictures themselves, and whether NCDOT answers those requests from this page
(gis11 is not reachable from the build environment, so only the addresses were checked); the measure dragged by touch
on a phone; the measure on a live load.

To undo a part: the measure, the module block after the map capture, `MEASURE_NET`, `measureAuto`, `snapOn`,
`sliceAlong`, `measureRoute`, the `MEASURE` line in `initMap` and the `refreshAuto` call in `render`; the layers,
`NC_ANN`, `setNcAnn`, the two switches and their handlers and the `ncann` pane; D3, put back
`const R = x => Math.round(x / 264);`; the caution, the `SV ?` alert line in `panelQuick`.

## Version 1.8.3 (2026-11-14): Quick folded into Courses

sha256 `78728433db52c9b1ddaa828248acad2eb70f1589661d55135beffe0d15747b7f`, 726,493 bytes. Built from 1.8.2 by `scripts/60_build_1_8_3.py`. Austin, 14 Nov 15:59: "Quick already shows the courses though? Still".

On a loaded graph, Quick's shortest and second routes are distance-only versions of what Courses ranks; on scenario 1 offline the shortest by distance is 8.70 mi by N Harrison Ave, NE Maynard Rd and Chapel Hill Rd, which is course 1. Making Quick the first step (1.8.1, 1.8.2) put the same answer on screen twice and drew it twice on the map.

- **Tabs: Courses, Plan, Router, Data**, opening on Courses.
- **With a graph,** Courses ends with a collapsed section, "Shortest by distance", holding everything Quick showed (shortest, second, normal route length, route changes with the nearest camera). Its routes are drawn on the map, faint under the course, only while the section is open, and the legend lists them then.
- **With a saved view** (no graph, so no courses), the Courses tab shows that content itself, drawn at full strength; Plan and Router stay hidden as before.
- **Copy** on Courses includes the shortest routes when the section is open, and always for a saved view. Share and KMZ carry them as before. The old Quick entry (`setTab("quick")`) opens Courses with the section open.
- Everything else from 1.8.2 stands: the map builds up through Courses, Plan and Router, one shared view, the legend, state across tabs and scenarios.

Nothing removed (every function, element id and top-level name of 1.8.2 present; data blocks identical; only the Quick tab button is gone, its content moved). Checked by running (headless Chrome, 14 Nov): `scripts/61_test_courses_first.js` passes every check (tabs, section closed by default and nothing extra drawn, section open draws the routes and adds them to the legend and Copy, the build-up legend, saved view on Courses, return to scenario, the old Quick entry, phone width). `scripts/31_test_page.js` gives 1.8's results except the tab bar. `41_test_state.js` and `51_test_progressive.js` assume a Quick tab and were not rerun.

To undo: restore the Quick button and `"quick"` at the head of `ORDER`, put `"courses"` back in `NEEDS_G`, and remove the section line in `panelCourses`.

## Version 1.8.2 (2026-11-14): one map that builds up through the workflow

sha256 `0250441c082903daed4750022288f5f63d0bee7760a1ad9d40a3258b5026ec82`, 726,051 bytes. Built from 1.8.1 by `scripts/50_build_1_8_2.py`. Austin, 14 Nov 15:52: "The courses or routes should remain or keep state across tabs too. The view changes instead of incrementally or progressive workthrough is hard to follow the value of the workflow."

What 1.8.1 got wrong: it kept a separate map view for each tab and drew only the open tab's layers, so every tab switch moved the map and removed what the earlier steps had put on it. 1.8.2 replaces that:

- (Quick as a step is superseded in 1.8.3, where its content is a section of Courses.)
- **Layers stay once their step is reached.** Quick's shortest routes, the selected course (with its numbered turn points on Courses and Plan), Plan's signs and verify camera, and Router's traced and kept routes remain drawn on every tab after their tab has been opened. The open tab's step is drawn on top at full strength; the others are fainter (the shortest routes faintest, since a chosen course supersedes them). The other candidate courses (dashed) show only on Courses, where they are compared. A new load starts its own build-up; returning to a scenario returns its steps.
- **The view carries across tabs.** It is fitted once when data loads. After that a tab switch or a new selection only widens the view, and only when what it adds would be off screen; a view the user has zoomed or panned to is otherwise left alone. Returning to a scenario returns its last view. Fit still fits the open tab's items when pressed.
- **A legend on the map** (top right) names each step on the map and what it holds (for example "Courses: course 2, 9.22 mi"; "Plan: 1 sign, verify camera"; "Router: route, 0.74 mi, 1 kept"), with the open tab's row in full. It is included in map captures.

Kept from 1.8.1: tab order, the selected course, answers, router pick, panel scroll, open sections, per-scenario sessions, storage across reloads. Nothing removed (every function, element id and top-level name of 1.8.1 present; data blocks identical).

Checked by running (headless Chrome, 14 Nov): `scripts/51_test_progressive.js` passes every check (steps stay drawn and fainter off their tab, the legend, every tab switch either keeps the view or only widens it, a user-set view is kept, scenario return keeps view and steps, a new load starts fresh, phone width). `scripts/41_test_state.js` passes except its two checks that each tab returns to its own view, which is the 1.8.1 behaviour replaced here. `scripts/31_test_page.js` gives 1.8's results except the tab order. The new test reads hooks that 1.8.1 does not have, so it could not be run on 1.8.1 as a control. Not checked: how busy the map gets with a long Plan sign list from the 20/10 download; on a phone the legend covers part of the map's top right.

To undo: in `draw`, call only `stages[TAB](true)` (open tab only) and set `vb = VIEWS[t] ? 2 : null` back in `goTab` with per-tab `VIEWS`; the legend is the `LEGEND` control and `showLegend`.

## Version 1.8.1 (2026-11-14): tabs in workflow order, state kept

sha256 `82cd363ec500b8c74e4078e93697bb19aef22ad2d30a38728a7c394dd5c56978`, 722,660 bytes. Built from 1.8 by `scripts/40_build_1_8_1.py`. Austin, 14 Nov 15:43: "The chosen tabs need to be ordered in logical, workflow order. And keep state between states. Don't drop features or functionality, this is too sharpen it."

**Order: Quick, Courses, Plan, Router, Data.** Quick is the first look (normal route, closed stretch, shortest ways round), Courses is where the detour is chosen and reviewed, Plan follows because its signs and turn cameras belong to the chosen course (the playbook attaches the sign set to a course; SOP §6.5.4 asks for signs before the exit where the detour begins), Router is for tracing further routes and keeping them, and Data is reference. The page opens on the first tab, Quick (1.8 opened on Courses). The verify and queue cameras on Plan do not depend on the course; if those should come first, Plan can move ahead of Courses by reordering the two buttons and `ORDER`.

**State kept:**
- Between tabs: the selected course, review answers, router stops, kept routes and a Set A / Set B / Add stops pick in progress (1.8 cancelled the pick on leaving Router); each tab's map view (1.8 refitted the map on every switch) and panel scroll; open sections. (Superseded in 1.8.2: the map view is now shared across tabs rather than kept per tab, and earlier steps stay drawn.)
- Between scenarios: choosing a scenario returns to the graph last shown for it with everything done on it, including a live load (1.8 showed the saved view and lost the live load) and the Plan tab's 20/10 sign download. One graph is kept per scenario and data source, so a scenario's offline network and a live load or network file each keep their own state; Offline returns to the offline one. A new live load starts fresh, because review answers refer to junctions of the download they were given on.
- When a saved view hides Courses, Plan and Router, the tab chosen is remembered and comes back with the graph.
- Across a reload: the chosen tab and open sections, in the browser's storage where the viewer allows it; without storage the page starts on Quick.
- Also fixed: a live load that finished after the scenario menu had been changed left the menu naming the wrong scenario; the menu now follows the graph shown.

Nothing removed (every function, element id and top-level name of 1.8 present; 11 lines changed, 5 added, data blocks identical). Checked by running (headless Chrome, 14 Nov): `scripts/41_test_state.js` passes every check on 1.8.1 and fails all but one on 1.8 (the panel's scroll inside a tab was already kept by 1.8, so it is not a change); `scripts/31_test_page.js` gives 1.8's results on every item except the tab order. Not checked: on a phone, the page scrolls as a whole, so panel scroll is not restored there; behaviour inside the Claude viewer and the iPhone preview.

To undo a part: tab order, the two button lines and `ORDER`; kept state, `stash`/`restore` and their calls in the loaders and the scenario menu; storage across reloads, the `localStorage` lines.

## Version 1.8 (2026-11-14): capture, KMZ, tracing with stops, bridge records, full-carriageway window

sha256 `978f9d19dfb3334d5cc275ffba7a96723adbc530062171050c4893118e9411c3`, 719,547 bytes. Built from 1.5.1 (sha256 `df68b636b33a…`, kept in the 14 Nov work bundle for revert) by `scripts/30_build_1_8.py`, by counted replacements; nothing in 1.5.1 removed (all 156 functions, 12 element ids and 49 top-level names present; no line of 1.5.1 removed without a replacement). Austin, 14 Nov, on whether 1.6 should replace the working copy and whether the bridge-record finding changes the decided scenario 1 set: "These are decisions for you to make based on the project and its context as well as what the optimal version should be/do." Numbered 1.8 because 1.6 and 1.7 name the two proposals it absorbs.

Added:

- **Map capture** (bottom right of the map): Capture takes a picture of the map as shown, Export saves it as PNG, with a strip of earlier captures. Uses html2canvas 1.4.1, carried inside the page.
- **KMZ** button in every Copy/Share row: one file with folders Incident, Closed stretch, Courses (one per course, with turn points), Incident plan (signs and cameras), Shortest routes, Traced routes (kept routes and the current route, with stops and turns) and Other cameras and signs named above. Saved as `detour_s{scenario}_{time}.kmz`, through the share sheet where there is one.
- **Router as a tracer**: Add stops (press the map; a one-way stop is driven in its drawn direction), a stops table with remove buttons, Keep (stores the current route and starts a new one), a kept-routes list. Kept routes are drawn dashed with numbered stops, and go into Copy, Share (`keptRoutes`, `route.stops`) and KMZ.
- **Bridge records**: every live load also reads NCDOT_Structures within the area. Where a bridge record says one road passes over another within 200 ft of a junction in the drawn data, the two are kept apart (by route number where the record has one, otherwise by name). The offline scenario 1 network carries the 40 bridge records read for that area on 12 Nov. The Data tab lists what was kept apart; Share has `bridgeCrossings`.
- **Search window**: the course search starts and ends at the ends of the affected carriageway in the loaded area, not at 2 mi up / 1.5 mi down. This is the one change made beyond the two proposals; it is flagged as such in `claude/index.md`. To undo it: in `carriageway()` return `src`/`dst` from the 2 / 1.5 mi points as 1.5.1 did, and for the embedded network use `N.src`/`N.dst`.

Effect on results (`claude/ncdot_ten_scenario_detours_2026-11-14.md`): scenario 1 offline gives 8.70 mi (+1.24, 4 turns, 2 without camera) and 9.22 mi (+1.76, 3 turns, 1 without camera). Live on 14 Nov all ten scenarios ran; 1, 5 and 10 get new leaders; 2, 4 and 6 now find in the 3-mile area the leaders 1.5.1 found only in the 6-mile area.

Checked by running (headless Chrome, 14 Nov, on the delivered file): offline scenario 1 courses as above; the Plan tab as in 1.5.1; router with a stop (5.53 mi, 4 turns), Keep, a second route, kept list and export row; KMZ parsed (zip valid, every style referenced is defined, the folders above present); capture and PNG export; ten saved views each export a KMZ; phone width without sideways scroll; no page errors. Live: the engine ran on all ten scenarios in a tab on gis11.

Not checked: the page itself loading live from gis11 end to end (the engine was run there, not the page); capture over real background tiles; the KMZ opened in Google Earth.

To remove a part: capture, the `CAPTURE` control and the html2canvas script; KMZ, the `kmz` script section and the `xKmz` button in `XROW`; tracing, `ROUTE.via`/`ROUTE.kept`, `routeStops`, the stops and kept blocks in `panelRouter`; bridge records, `applyBridgeRecords`, the BRIDGES query in `fetchNetwork` and the NET_DATA bridge rows.

## Version 1.5.1 (2026-11-13): the Plan tab

sha256 `df68b636b33a1dd86b1ca7cded801266372427bb691e6169bddbe9e22b4875f7`, 487,733 bytes. Austin, 13 Nov 16:38: "We need to keep the action/incident planning parts with the camera and DMS board selections. DMSs should be selected where it's on the same primary route up to 20 miles in the direction of travel and 10 miles out to adjacent roads feeding into the route. Don't drop anything from the current version. This is purely additive." The number is 1.5.1 because 1.6 and 1.7 are the names of two proposals that are not in force; neither is included here.

Added, and nothing else changed: a fifth tab, Plan, shown whenever a road graph is loaded (hidden for saved views, like Courses and Router).

- **Message signs, affected route.** Every counted sign on the affected carriageway that traffic heading for the incident passes within 20 miles before it, measured along the carriageway across county RouteIDs. "In the direction of travel" was read this way: signs upstream of the incident, facing traffic that is travelling toward it. A sign past the incident is not selected. The decided device read applies (a sign that names another interstate is never picked; a sign equally near both carriageways is listed as "facing unclear").
- **Message signs, feeding roads.** Every counted sign on another primary road (Interstate, US, NC, and their ramps) from which traffic can drive onto that 20-mile stretch within 10 miles, measured along the road with one-way directions kept, interstates entered only by ramps, and ramp crossings not joined. The search runs backward from the affected carriageway. A sign on the carriageway leading away from the route, on a road reached only by an off-ramp, or on the opposite carriageway of the affected route is not selected. A sign is tied to a road within 300 ft; if a road the search did not reach is within 40 ft of being as near, it is listed as "facing unclear". Secondary roads are not searched.
- **The wider download.** The loaded area (3 or 6 miles) does not reach 20 miles, so the rule needs more data: all interstates within 21 miles of the incident (to trace the carriageway back), then primary roads, ramps and DMS records within 10.3 miles of that stretch. It runs by itself after every successful live load, and from the "Check 20 mi / 10 mi" button otherwise. Until it has run, the tab says how far the check reached. It reuses the page's own loader, graph builder, carriageway chain and junction rule.
- **Cameras.** Verify (nearest counted camera to the incident), Queue (counted cameras within 500 ft of the affected carriageway, upstream, nearest first), Downstream (first one past the incident), and the camera at each turn of the selected course (the same 1,000 ft read as the Courses tab, same numbering).
- **Out.** Copy on the Plan tab gives the plan as text; Share's JSON gains a `plan` object on every tab. Selected signs are numbered on the map, the traced stretch is dashed, the verify camera is ringed.

Fixed at 20 and 10 miles as Austin stated. The SOP manual's 20/10 rule (§6.5.6) scales both with the incident's expected duration in hours; the page has no duration input. The manual's other sign items (§6.5.3 signs inside the queue, §6.6 ramp or shoulder incidents, §6.18 wrong-way driver radius) are not separate cases here.

Checked by running (headless Chrome, 13 Nov, on the delivered file):
- Nothing dropped: every element id and every function of 1.5 is present; 8 lines of the 1.5 source differ, each an addition to that line (tab button, version, the sign download after a live load, the Plan branch in Copy, tab hiding, panel choice, test hooks). The 1.5 phone-UI test, router test and stand-in live test give the same results as on 1.5. Scenario 1: 9.22 / 9.74 / 14.57 mi.
- Scenario 1 offline: one sign on I-40 (DMS05-I40-286E, 2.6 mi before), none on feeding roads inside the loaded area, checked 3.8 mi; verify CCTV05-I40-289M_WADE at 43 ft; queue cameras at 1.4 and 2.6 mi; downstream at Trinity Rd.
- The 20/10 selection on stand-in data (the scenario 1 network extended with a made-up 25-mile upstream carriageway in a second county, an opposite carriageway, a divided feeding road joined by an on-ramp, and a road reached only by an off-ramp): signs 8.76 and 15.76 mi before the incident selected, 20.76 and 22.76 not; on the feeding road the inbound sign at 4.32 mi selected, the mid-median sign selected as "facing unclear", the inbound sign at 11.32 mi, the outbound sign, the off-ramp road's sign and the opposite-carriageway sign not selected. The stand-in server honoured each request's box, so the download area was tested too.
- With NCDOT unreachable the tab says so and keeps the loaded-area list. A live load (stand-in) starts the sign download itself. Saved views hide the tab. No page errors.

Not checked: the wider download against real NCDOT answers (gis11 is unreachable from the build environment), so its size and speed on a phone are unknown; it asks for all interstates in a 42-mile square and all primary roads and ramps around a 20-mile stretch. Sign facing comes from which one-way carriageway the record is nearest, not from a facing field. Inventory records only: live status and current messages are not read.

To remove: delete the Plan tab button, the "incident plan" script section, `panelPlan`, the `TAB === "plan"` branches in `overlayPts`, `draw`, `summaryText`, `render`, the `out.plan` block in `resultJSON`, and the `loadWide()` call in `loadLive`.

## Versions to 1.5

(As recorded before 1.5.1. Where it says map capture and KMZ export were not carried over, 1.8 has since added them; where it says shields and milepost layers are not included, 1.8.4 has since added them; where it says nothing has run on real NCDOT answers, the engine has since run live on all ten scenarios, 12 and 14 Nov.)

One self-contained page that replaces, for daily use, the three pages in `artifacts_ref_2026-11-11/`. Those three are untouched and remain the record of what each did on its own. Rev 2: sha256 `8447191451b0d267…`, 354,850 bytes. Rev 1 (sha256 `d91e21fda63d5081…`, 189,677 bytes) drew on a blank SVG map copied from the three pages. Austin: "You should have used the working leaflet or service background not static or blank." Rev 2 replaces the map and changes nothing in the engines. Rev 3: in the iPhone app's HTML preview rev 2 stopped with "Failed to start: Can't find variable: DecompressionStream" (Austin's screenshot, 21:54). The two data blocks were gzip text unpacked by that browser feature, as in the three source pages, which would fail there the same way. Rev 3 stores both blocks unpacked, decoded from the same checksum-verified copies; nothing else changed. The same screenshot shows the real Esri street map loading in that preview, centred on the right area (RDU, Umstead, I-40, Wade Ave), which is the first sight of a real background. Rev 3 has not yet been seen running on that phone. Version 1.4 (sha256 `b44b4d0270b73169…`, 475,316 bytes): Austin, 22:02: "This is a front facing app, don't include the in page commentary or provenance notes about the file or its origins." The page text and source comments no longer say where parts came from, when rules were decided, what earlier pages showed, or how the page behaves in particular viewers. What an operator needs stayed, reworded: how courses are ranked and turns counted, what each route is and is not, the data date, the location-corrected lines, and the caution on saved views #3 and #5. Origins and history are kept in this README only. The old second-course figures are no longer shown in the page; the page shows the summed length. Version 1.5 (sha256 `a2eecfd19c5bd233…`, 473,783 bytes): Austin, 22:07: the explanations should be made unnecessary by ease of use; no options that are unavailable or add little; the aim is not to overwhelm when results have to be logged, saved and shared fast; functionality untouched. Changes, presentation only: the explanatory paragraphs are gone; the bar shows Scenario, Load live and More (Offline appears only for scenario 1 when it is not already loaded); every other control moved into More, none removed (Saved view, Open network file, Save network, Background, Position, the five layer and load switches); Courses and Router tabs are hidden when only a saved view is loaded; course figures are chips; question reasons moved to hover text; ruled-out counts, crossings, devices not counted and the request log are collapsed sections on the Data tab; an Imagery/Street button sits on the map. Dropped as a control: Search again (the search already reruns on a No and on Clear answers). Added, beyond the request: Copy (a text summary of the open tab for a log) and Share (the full result as JSON through the device's share sheet where there is one, otherwise a file download); both are the `XROW` buttons and the three functions under 'results out', and can be deleted without touching anything else. Not added: saving the map as a picture. Engines unchanged; rerun on 1.5: scenario 1 courses, review, router by presses, live path with stand-in answers, ten saved views, no page errors, phone width with no sideways scroll. Seen in testing: on a phone-sized map zoomed out to the whole area, a press meant for Wade Ave landed on I-40 EB beside it and the router reported no route; zoomed in, the same presses work.

## What it holds, and where each part came from

| Part | Source | Changed? |
|---|---|---|
| Course search, ranking, reviewer questions, turn rule | `ncdot_detour_prototype_s1_ref-2026-11-11.html`, the reference implementation | No change in what it computes. It now runs on any loaded network, not only scenario 1's. The always-empty no-return set was removed (it had no effect). |
| Live NCDOT loader, junction rule, two distance-only routes | `ncdot_diversion_map_v2_ref` and `…_live_only_ref` | Loader and junction rule copied. The second route now reports its road length (see "Found while building"). |
| Ten saved views | v2's saved copy, copied byte-exact (gzip checksum) | Shown as before. |
| Scenario 1 offline network | the prototype's embedded network, copied byte-exact (gzip checksum) | The 5 Nov junction rule is now applied to it on load. |
| Carriageway across county lines | `route_tracer/patch_carriageway.py` (V8 rev 2) | Ported. Used for every live load and network file. |
| Resend of "Failed to execute query." up to 5 times | rule of 2026-11-06; `route_tracer/build_v8.py` | Ported. |
| Router (A to B on the loaded roads) | written for this page | Route Tracer's own router code is not in the Project (V7/V8 HTML are with Austin only), so this is a rebuild from its description: one-way segments in drawn direction, interstates only by ramps, ramp crossings not joined. Shortest by distance; turns listed by the reference turn rule with the camera within 1,000 ft. |
| Map (rev 2) | Leaflet 1.9.4, carried inside the page so it opens with no network. Backgrounds: Esri World Street Map (the tile address in the V8 note; the geometry map's basemap) and World Imagery, plus NCDOT's own roads image from the roads service's export operation as an optional layer, and None. Road data is converted from NC State Plane feet to latitude and longitude in the page. | Route Tracer's map code was not available, so this is written fresh on the same library and basemap. Its shields and milepost layers were not included; 1.8.4 added them, with Route Tracer V8 rev 5.1's settings. |
| Network files | new | "Save network to a file" keeps NCDOT's answers as received; "Open network file" rebuilds the same graph with no network. This is the in-and-out file route for viewers that block outside requests. |

Not carried over from Route Tracer (as of 1.8.4): the kept-roads cache, Identify at a point, hover cards, its saved runs, and the 8 Nov network view (not ported, decided 19 Nov; see 1.8.4). When this was first written the list also had shields and milepost layers (added in 1.8.4), and KMZ export and map capture (added in 1.8), and their source was not available.

## Where it runs

- Inside the Claude artifact viewer: the offline scenario 1 network (search, review, router), the ten saved views, and network files opened from disk. Live loading is blocked there (the viewer blocks requests to other sites) and file saving is blocked; the page says so and falls back to the saved view. The background map is blocked there too (the viewer does not load pictures from other sites): the page says so and still draws roads, courses and devices from the loaded data.
- Opened as a file in a normal browser: everything, including live loads from gis11 and saving network files.

## Checked by running (headless Chrome, 2026-11-11, on the final file)

- Scenario 1 offline: 3 courses, 9.22 / 9.74 / 14.57 mi, 6/5/5 turns, 4/3/2 without a camera, 22 of 52 device records not counted, sign DMS05-I40-286E. Same as the reference prototype and the ported harness.
- Junction rule on the saved scenario 1 network: 3 crossings, RMP-779 × I-440 EB and RMP-1106 × I-40 (EB and WB). These are the three the Route Tracer V8 note lists. The three courses are unchanged by it.
- Live code path, with stand-in NCDOT answers made from the scenario 1 network (gis11 is not reachable from the build environment): same junctions (703), same start and end, same closed segments, the same three courses and counts. Two lengths read 0.01 mi lower (9.21, 14.56) because the stand-in's lengths are recomputed from the saved 10-ft geometry; summed with the saved lengths they are 9.22 / 9.74 / 14.57.
- County line written into the stand-in carriageway, upstream of the incident (LRS 4.75) and at the downstream end of the closed stretch (LRS 6.289): the carriageway is followed across both RouteIDs; start, end, closure and courses unchanged.
- Resend: two injected faults were resent and the load completed; a fault on all five attempts stops with a message and shows the saved view.
- Review: a No on the leader's first deciding question re-ran the search; the movement is in no remaining course. Clear answers restores the three courses.
- Router: A and B set by pressing the map; one-way and ramp-only rules hold on the result; a route to I-40 EB past the closure uses a ramp, and runs through the closure only when "keep out of the closed stretch" is off (and says so).
- All ten saved views open on every tab with no page error. Phone width (390 px): no sideways scroll.
- Rev 2 map, rerun on the rev 2 file: the three scenario 1 courses unchanged; the page's coordinate conversion agrees with pyproj (EPSG 2264 to 4326) to under 0.001 ft at five points and round-trips; street-map and imagery tile addresses are requested in the standard form and include the tile holding the incident; choosing None removes the tiles; the NCDOT image layer requests `…/MapServer/export` with a Web Mercator box; the router is set by real presses on the map (13 ft and 4 ft from the roads pressed) and a drag does not set a point; road lines under the overlay still show their name on hover; with tiles blocked the note appears and the lines are still drawn. Tile pictures in these runs were stand-ins.

## Not checked

- The background over real tiles. Neither Esri's tile server nor gis11 is reachable from the build environment, so no real background picture has been seen under the lines. Placement rests on the coordinate check above.
- Whether NCDOT's roads service answers `export` image requests at all (it may be down, or not offer them).

- A live load against NCDOT. Nothing here has run on real gis11 answers for any scenario. The carriageway chain in particular has only seen stand-in county lines.
- Course search on scenarios 2 to 10 in this page (needs live data or a network file). Scenario 4 uses a length limit of 1.4 times the shortest course, as the ten-scenario runs did. The search stops at 2,000,000 partial routes and says so if it does.
- Speed of the course search on a 6-mile area in a phone browser.
- The router against Route Tracer's router (no copy to compare with).
- The three crossings on imagery (unchanged open item).

## Found while building

- **The diversion maps' "Second course" mileage is not a road length.** Both diversion-map pages print the search cost of the second route, in which every surface segment shared with the first route counts six times. Summing the saved segment lengths gives: #1 12.92 mi (shown as 22.62), #2 14.29 (15.35), #5 11.46 (16.79), #8 4.81 (6.32), #9 4.23 (5.35); #4, #6, #10 agree. The unified page shows the summed length and states the old figure beside it. The two pages in `artifacts_ref_2026-11-11/` and their lineage copies still print the cost. Not edited.
- The quick-routes junction table lists every route-number change, as the diversion maps did. The Courses tab counts turns by the reference rule. The page says the two counts differ.
- Saved view #3 shows a "shortest course" equal to the normal route (2.51 mi). The saved views follow one county's RouteID, and for #3 and #5 the county line is inside the window (V8 note of 2026-11-07). The page states this on every saved view. Not re-derived.

## Rebuild

The page is its own source: one HTML file with two data blocks (`NET_DATA`, `SNAP_DATA`), stored as plain JSON since rev 3. To change code, edit the script. Version 1.9.1 is rebuilt with `python3 proposed/workbench_1.9.1_2026-11-21/scripts/carry_185_onto_19.py <1.9 page> <1.8.5 page> <patch_184.py> <patch_185.py> <out>`. The 1.9 page and 1.8.5 are both in `ncdot_workbench_1.9.1_bundle_2026-11-21.zip`, whose `verify.sh` runs the build and checks the checksum; it reproduced byte for byte on 21 Nov. Version 1.8 is rebuilt from 1.5.1 with `scripts/30_build_1_8.py` in the 14 Nov work bundle. Version 1.8.5 is rebuilt from 1.8.4 with `python3 build_1_8_5_2026-11-19/patch_185.py <1.8.4 page> <out>`. Version 1.8.4 is rebuilt from 1.8.3 with `python3 build_1_8_4_2026-11-19/patch_184.py <1.8.3 page> <Route Tracer file with the measure> <out>`, where the Route Tracer file is `records_2026-11-19/route_tracer_V8_network_view_3.html` or `route_tracer_V8 (2).html` on Austin's Mac (`fe59267766b8ced0…`); both give the same page. The 19 Nov session bundle's `verify.sh` runs both builds from 1.8.3 (in `workbench_1.8.3_2026-11-14.zip`, `deliver/`) and checks each checksum; on 20 Nov both were reproduced byte for byte.

## Files not named above (added 27 Nov, maintenance, on Austin's "run remaining steps")

- `build_1_8_5_2026-11-19/test_184_on_1_8_5_out.json`: the output of `build_1_8_4_2026-11-19/test_184.js` run on 1.8.5 against 1.8.4 (same fields as `test_184_out.json`: courses, labels, shortest routes, ids and keys lost or added, measure, layers, saved views), the run behind "Scenario 1 offline, 1.8.4 against 1.8.5" in the 1.8.5 section.
