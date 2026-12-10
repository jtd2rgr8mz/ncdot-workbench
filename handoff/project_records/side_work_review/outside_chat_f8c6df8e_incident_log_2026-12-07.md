# Outside chat "Source checking task" (share f8c6df8e): incident log review

Reviewed 7 Dec 2026 (UTC). The review itself changed nothing. **Status, 7 Dec UTC:** on Austin's card "Fix the verified rows", step 2 below is done (ledger L57). The working copy is now `f23897d0…`: I-73 exit 70 at 70.2, I-795 exit 20 at 1.75 and exit 22 at 3.45.
Labels: **run** = I ran it; **read** = I read it; **inferred** = my conclusion, not checked directly.

## How the chat was reached
The share link opened in Austin's desktop browser pane, and the full snapshot (40 messages, 5 Dec 21:33 UTC to 6 Dec 21:32 UTC) was read through the page's own snapshot API (run). The container fetch gets a Cloudflare challenge (run). Files are hidden in the share (`viewer_can_access_files: false`, read), so none of the chat's uploads or outputs could be opened. None of them are in `~/Downloads` either (run, listing of files changed since 5 Dec).

## What the chat did, in order
1. **I-795 / I-587 points near Wilson (msgs 0-17)**: source check of a GPT session, then fixes to `i795_points_approx_signed_mm.csv` (89 rows). It found that the shared I-587/I-795/US 264 section east of I-95 is carried in NCDOT's LRS under I-587 Wilson (RouteID 10000587098, 0.000 at I-95, 19.655 mi), and filled `lrs_mile` for rows 84-89 from M values (read). Not incident log work, but it bears on the log's exit list (see "New" below).
2. **Exit list review (msgs 19-20)** of an uploaded `40809e8b-tmc_incident_log.html`. Its line numbers (exit-index at 387, `noteHides` at 658) match our builds d6d73981, 5d2bc8a9 and the current 38411db9, which is also the `~/Downloads` copy (run). So it worked on a current-era page (inferred).
3. **Three edits made directly in the HTML (msgs 22-23)**, delivered as `40809e8b-tmc_incident_log.html`:
   - I-40 exit 198 mile marker "" -> "197.8" ("interpolated").
   - I-73 exit 70 mile marker "" -> "70.1" ("interpolated").
   - I-40 exit 46A note "no eastbound entrance; westbound left exit" -> "westbound left exit; no eastbound exit", flag "" -> "i", so the list hides 46A for eastbound travel.
4. **Test page `tmc_incident_log_node_graph_test.html` (msgs 25-38)**: three additions, working copy left alone (read):
   - `<script id="node-graph">`: 3 nodes (US-1 SB/Sanford, Claude E Pope Memorial Hwy, Lufkin Rd) from a small uploaded GeoJSON of a `GetUpAndDownstreamPointsByNode` response, plus `getNetworkPoints(nodeId)`.
   - `<script id="segment-index">`: 1,260 exit-to-exit segments (fields `Highway_1, Dir, Begin_Exit, Corrected_, County_12, FID`, reprojected from EPSG:3857), start/end points only, about 266 KB, plus `getSegment()` and `findSegments()`. The page grew to 2,802 lines, about 580 KB.
   - Nothing in the page calls the three new functions yet (read: the chat names no call site).

## Checked against the project and live NCDOT data
| Chat item | Project now | Check | Verdict |
|---|---|---|---|
| I-40 46A hidden eastbound | Row has note "…no eastbound entrance; westbound left exit", flag "", shown both ways (read, `data/exit_index.json`) | NCDOT HighwayExitsER lists 46A on both I-40 Buncombe carriageways: 10000040011 (eastbound, measure 8.877) and 10600040011 (westbound, 20.816) (run) | **Conflicts. Do not adopt.** "No eastbound entrance" is not "no eastbound exit": the current row is right, and the edit would hide a real eastbound exit. |
| I-73 exit 70 MM 70.1 | Blank (read) | US 64 crosses I-73 at LRS 10.261-10.277 northbound; the MM 70 sign is at 10.062, so ≈ MM 70.2 (southbound gives the same) (run, gis11 roads layer + Mile Markers view) | **Fill, but with 70.2, not 70.1** (APPROXIMATE to 0.1). |
| I-40 exit 198 MM 197.8 | Blank (read) | The live roads layer shows no interchange near MM 197.8. The only I-74 junction with I-40 in Forsyth is the US 311 / I-74 interchange at LRS 14.15-14.90, ≈ MM 195.6-196.4, where the index's exit 196 row also sits (run) | **Not supported. Do not adopt.** Exit 198 needs a real source first. The new beltway ramps may not be in the Qtr layer yet (inferred). |
| "Two blank MMs" | 31 open rows have a blank MM (I-73 x7, I-74 x21, I-40 198, I-85 BUS 220, I-95 138A) (run) | n/a | The chat's gap list was incomplete. |
| Hand edits to the HTML | Since 28 Nov the page is built from the source tree; `npm test` runs the full_trial gate | n/a | Any adoption has to go through `data/exit_index.json` + `npm run build` + `npm test`, not the edited HTML. |
| node-graph / segment-index stores | Not in the project (run, grep) | The segment fields are the same family as detour record 937 (`Corrected_`, `Begin_Exit`, `County_12`), the project's only such record (read) | **New. A test only.** It's 3 sample nodes, and the segments carry start/end points only. Nothing uses them, and they double the page size. |

## New and useful: the exit list's I-795 rows in Wilson County use the wrong mileage
Live I-587 Wilson LRS (run, gis11, measure from I-95 = 0.000): NC 42 at **1.751**, Downing Rd at **3.453**, US 301 at **5.23-5.24**.
- The index's **I-587** rows agree: NC 42 1.8, Downing 3.5, US 301 5.2 (read).
- The index's **I-795** rows for the same interchanges say NC 42 **1.19**, Downing Road **3.80** (read). These are the AARoads figures the chat flagged as conflicting. The rows also put exit 5 "US 301" at 5.10 and exit 9 at 8.77, which are on a different (I-795 county) basis. So the I-795 Wilson rows mix two mile bases (inferred).
- Effect in the log: the exit dropdown shows wrong MMs for I-795 in Wilson County. Exit choice and county still work (inferred from `06_exit_lookup.js`, which uses the mile only in the label).

## Recommended next steps
1. Don't adopt the chat's edited HTML or its 46A change.
2. Make one source-tree change to `data/exit_index.json` (build, `npm test`, tool_versions, index row), under Austin's standing fix-the-flaw rule:
   - I-73 exit 70 MM 70.2.
   - I-795 Wilson rows: NC 42 and Downing at the live LRS values (1.8, 3.5), with exit labels kept.
   - Leave I-40 198 blank until a source gives its location.
3. Park the node-graph and segment-index idea under `proposed/` only if Austin wants it. It needs the full upstream/downstream data and the full segment file (both are only in the outside chat), plus a use in the page.
4. To bring the chat's outputs in (CSV, test page, 1,260-segment GeoJSON), Austin downloads them from the original chat into `~/Downloads`.
