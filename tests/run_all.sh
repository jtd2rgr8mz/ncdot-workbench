#!/bin/sh
# Every test, in one command: npm test, or
#   sh tests/run_all.sh [<out dir>]
# Reference = the pages in tests/reference/; candidate = the pages built from this source into <out dir>.
# The run stops at nothing: every part runs and the summary at the end says which failed.
# Needs Node with Playwright (Chromium) and the TypeScript compiler (tsc) on PATH.
#   REF_WORKBENCH=<page> / REF_INCIDENT_LOG=<page> compare against other reference pages.
#   NETDIR=<folder with s01..s10.json> runs the ten-network test on other network files.
set -u
HERE=$(cd "$(dirname "$0")/.." && pwd); T=$HERE/tests
OUT=${1:-$(mktemp -d)}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
WREF=${REF_WORKBENCH:-$T/reference/ncdot_detour_workbench.html}; LREF=${REF_INCIDENT_LOG:-$T/reference/tmc_incident_log.html}
WC=$OUT/ncdot_detour_workbench.html; LC=$OUT/tmc_incident_log.html
NETDIR=${NETDIR:-$T/fixtures/networks}
R=""
step() { name=$1; shift; echo "---- $name"; if "$@"; then R="$R\nok   $name"; else R="$R\nFAIL $name"; fi; }
build_note() { node "$HERE/build.mjs" "$1" "$2"; s=$?; [ $s -eq 0 ] || echo "(a page that differs from build.json's checksum is expected after an intended change)"; return 0; }
echo "---- build"; build_note "$HERE/workbench" "$WC"; build_note "$HERE/incident_log" "$LC"
step "workbench module tests"           node "$T/workbench.test.js" "$WREF" "$WC" "$OUT/workbench"
step "workbench look"                   node "$T/look.test.js" workbench "$WREF" "$WC" "$OUT/look"
step "graph cross-check (workbench)"    node "$T/graph_crosscheck.js" "$WC" "$OUT/graph_crosscheck.json"
S=$T/fixtures/stored_network
step "workbench on the network stored in the page: same input as live NCDOT, junctions from the prebuilt graph (20 Dec, ledger L121), routes as 1.9.7, 10 scenarios x 2 areas (15 Dec, ledger L79, L88)" node "$T/stored_network.test.js" "$WC" "$S/check4_inputs.json.gz" "$S/check4_graphs_out.json" "$S/stored_network_expect_1.9.14.json" "$S/stored_network_expect_1.9.7.json"
step "workbench starts from any interstate place: route, direction and mile marker by NCDOT's signs, or a click on the map (20 Dec, ledger L122)" node "$T/incident_entry.test.js" "$WC" "$OUT"
step "workbench is one incident flow with tools on demand: no tabs, turn-by-turn detour, only unanswered questions shown (20 Dec, ledger L123)" node "$T/operator_flow.test.js" "$WC"
step "workbench places and detours an incident on any road, any phrasing: NC-540 to NC-54 (exit 69) (20 Dec, ledger L124)" node "$T/any_route.test.js" "$WC"
step "workbench looks its questions up before asking: 15 Dec review, incident plan, NCDOT road data (17-18 Dec, ledger L103, L104)" node "$T/question_answers.test.js" "$WC"
step "workbench truck question checks the clearance under structures over the course (20 Dec, ledger L115)" node "$T/truck_clearance.test.js" "$WC"
step "workbench GeoJSON export: valid RFC 7946, NCDOT RouteIDs and measures, the same content as its JSON, a drawing style on every feature; Copy, Share and KMZ kept (21-22 Dec, ledger L132, L133)" node "$T/geojson_workbench.test.js" "$WC"
step "workbench words a ramp by its side of the road, asks again for a failed look-up, keeps failures out of the evidence, names the detours that share a road (23 Dec, ledger L134)" node "$T/ramp_and_lookup.test.js" "$WC"
step "workbench sign named for an interstate sharing the pavement counts; another interstate's is set aside (19 Dec, ledger L113)" node "$T/shared_sign_names.test.js" "$WC"
step "workbench carriageway across a stretch recorded under another interstate (14 Dec, ledger L77)" node "$T/concurrency_carriageway.test.js" "$WC"
step "incident log trial and variants"  sh "$T/incident_log.test.sh" "$LREF" "$LC" "$OUT/incident_log"
step "incident log look"                node "$T/look.test.js" incident_log "$LREF" "$LC" "$OUT/look" "$T/fixtures/saved_entries.json"
I=$T/incident_log; F=$T/fixtures/incident_log
step "incident log exit-list notes: movements apart from context (14 Dec, ledger L68)" node "$I/exit_notes.test.js" "$HERE/incident_log/src/log/06_exit_lookup.js" "$HERE/incident_log/data/exit_index.json"
step "incident log exit mileposts against NCDOT's mile-marker signs (14 Dec, ledger L75)" node "$I/exit_mileposts.test.js" "$HERE/incident_log/data/exit_index.json" "$F/ncdot_sign_mileposts_2026-12-14.txt"
step "incident log county list against NCDOT's county layer (14 Dec, ledger L71)" node "$I/county_divisions.test.js" "$HERE/incident_log/src/log/01_config.js" "$HERE/incident_log/src/log/02_small_helpers.js" "$F/ncdot_counties_divisions_2026-12-14.txt"
step "incident log lane view (Austin's 4 Dec test entry)" node "$I/lane_view.test.js" "$LC" "$F/austin_test_2026-12-04_lane_moves.json" "$OUT/lane_view_candidate.png"
step "incident log shoulder entry moved to a lane (Austin's 4 Dec export)" node "$I/shoulder_to_lane.test.js" "$LC" "$F/austin_export_2026-12-04_shoulder_to_lane.json"
step "incident log snapshot on a Business route (Austin's US 70 BUS entry)" node "$I/bus_snapshot.test.js" "$LC" "$F/austin_export_2026-12-04_shoulder_to_lane.json"
step "incident log snapshot on a stretch two interstates share: side from the route's own inventory digit (14 Dec, ledger L77)" node "$I/concurrency_side.test.js" "$LC" "$F/austin_export_2026-12-04_shoulder_to_lane.json"
step "incident log snapshot at typed coordinates: placed on the entry's carriageway within 100 ft, else not placed (15-16 Dec, ledger L93, L96)" node "$I/typed_coordinates.test.js" "$LC" "$F/austin_export_2026-12-04_shoulder_to_lane.json"
step "incident log in two tabs (Austin's cleared log refilled, 4 Dec)" node "$I/two_tabs.test.js" "$LC" "$F/austin_export_2026-12-04_stale_shift_date.json"
step "incident log new line on an empty log (Austin's 5 identical entries, 4 Dec)" node "$I/new_line_lanes.test.js" "$LC"
step "incident log one record per moment: no reopened, cleared or initial closure logged twice (16 Dec, ledger L98)" node "$I/one_record.test.js" "$LC" "$F/austin_test_2026-12-04_lane_moves.json"
step "incident log lane counts kept after clearing (17 Dec, ledger L99)" node "$I/kept_lanes.test.js" "$LC" "$F/austin_screenshot_2026-12-17_cleared_lanes.json"
step "incident log cross street and exit fill each other (17 Dec, ledger L100)" node "$I/exit_cross.test.js" "$LC"
step "incident log lanes reopened keep a closed shoulder, Cleared resolves all, line counts and diagram one entry (19 Dec, ledger L111)" node "$I/reopen_clear.test.js" "$LC"
step "incident log exits of US and NC routes from NCDOT's exit table: US 1 (18 Dec, ledger L107)" node "$I/us_route_exits.test.js" "$LC"
step "incident log location in words: \"US-1 S at Tryon Road\" fills a new entry (20 Dec, ledger L114)" node "$I/location_in_words.test.js" "$LC"
step "incident log snapshot lists truck restrictions within 3 mi (18 Dec, ledger L106)" node "$I/truck_snapshot.test.js" "$LC" "$F/austin_export_2026-12-04_shoulder_to_lane.json"
step "incident log: interstate coded under an NC number, shared-pavement side with no direction, Route5-6 (19 Dec, ledger L113)" node "$I/number_coded_interstate.test.js" "$LC" "$F/austin_export_2026-12-04_shoulder_to_lane.json"
step "incident log random actions, empty log (seed 31)" node "$I/random_actions.test.js" "$LC" "$F/empty_log.json" 31 60
step "incident log random actions, Austin's lane test (seed 42)" node "$I/random_actions.test.js" "$LC" "$F/austin_test_2026-12-04_lane_moves.json" 42 60
step "incident log shift buttons: Export, Import, New shift, Clear All, Undo (5 Dec)" node "$I/shift_flows.test.js" "$LC" "$F/austin_export_2026-12-04_stale_shift_date.json" "$F/austin_test_2026-12-04_lane_moves.json"
step "incident log clean-up: numbering from 1, unfilled entries quiet until Compose, snapshot map (10 Dec)" env TZ=America/New_York node "$I/cleanup.test.js" "$LC" "$OUT/snapshot_map_candidate.png"
step "incident log snapshot map: Esri layers asked for at the scale Esri serves (10 Dec)" env TZ=America/New_York node "$I/basemap_scale.test.js" "$LC"
step "incident log review of PR #14: two tabs, snapshot number, US 19E/W, inset route, Start, quiet after Undo/Import, fallback (11 Dec)" env TZ=America/New_York node "$I/review_fixes.test.js" "$LC"
step "incident log GeoJSON export: valid RFC 7946, points from the location snapshots, every value kept; Export and Import unchanged (21-22 Dec, ledger L132, L133)" env TZ=America/New_York node "$I/geojson_log.test.js" "$LC"
ten() { node "$T/ten_networks.js" "$NETDIR" "$WREF" > "$OUT/ten_reference.json" && node "$T/ten_networks.js" "$NETDIR" "$WC" > "$OUT/ten_candidate.json" && cmp "$OUT/ten_reference.json" "$OUT/ten_candidate.json"; }
step "workbench on the ten stored networks" ten
step "site lookup (recorded NCDOT replies)" node "$T/site/site.test.mjs" "$OUT/site"
step "app: the rules (class, impact, routes, Special Alert, TIMS drafts)" node "$T/app/rules.test.mjs"
step "app: the workbench's and the incident log's logic run from their source, and the log entry kept in step" node "$T/app/engines.test.mjs"
step "app: map editing (snap, follow roads, control points, undo, polygon select, turn by turn)" node "$T/app/editor.test.mjs"
app_file() { node "$HERE/app/build.mjs" "$OUT/ncdot_operator_app.html" && node "$T/app/app.test.js" "$OUT/ncdot_operator_app.html" "$OUT/app" "$WC" "$LC"; }
step "app: one incident through the one interface, edited on the map, same results as the two pages (demo)" app_file
# The geometry map (since the third handoff, 17 Dec, D43): its offline test answers every NCDOT request from the stored live runs
# of 15-16 Dec kept in the project's records snapshot (ledger L94 to L97).
step "geometry map: pin placed on the named road, form filled from the milepost tool, choice lists, Return Route SQL checked (ledger L94-L97)" node "$HERE/handoff/project_records_2026-12-17/proposed/return_route_events_2026-12-15/tests/geometry_map_place.test.js" "$HERE/geometry_map/ncdot_geometry_map_offline.html"
step "geometry map: an interstate NCDOT codes in part under an NC number (I-74 / NC 74, Forsyth), shared-pavement side (19 Dec, ledger L113)" node "$T/geometry_map/number_coded.test.js" "$HERE/geometry_map/ncdot_geometry_map_offline.html"
step "geometry map GeoJSON download: a drawing style on every feature, otherwise the export of the 19 Dec page (22 Dec, ledger L133)" node "$T/geometry_map/geojson_style.test.js" "$T/reference/earlier_ncdot_geometry_map_offline.html" "$HERE/geometry_map/ncdot_geometry_map_offline.html"
# The other tools (since the 10 Dec handoff; see handoff/TOOLS.md). Python 3 standard library only.
icm() { (cd "$HERE/icm_engine" && for t in test_icm_matrix test_icm_schema_sqlite test_icm_schema_variants test_icm_real_data; do python3 -B -W ignore "$t.py" || exit 1; done); }
step "ICM engine: 72 tests (11 engine, 35 SQLite schema, 14 schema variants, 12 on the real backend rows)" icm
# The two skills (since the fourth handoff, 21 Dec, ledger L110, L112, L116): each runs its own offline self-tests, with saved NCDOT replies.
skill() { sh "$HERE/skill/ncdot-traffic-incident-mapper/scripts/selftest.sh"; }
detour_skill() { sh "$HERE/skill/ncdot-incident-detour-planner/scripts/run_detours.sh"; }
step "skill (incident): ncdot_tim.py, locate.py, fetch.py jobs and the ten scenarios, offline (build 19k)" skill
step "skill (detour planner): fetch.py, plan_map.py, detour.js, icm.py, signs.py and plan.py end to end, offline (build 20a)" detour_skill
printf "%b\n" "$R" | tee "$OUT/summary.txt"
echo "outputs in $OUT"
! grep -q '^FAIL' "$OUT/summary.txt"
