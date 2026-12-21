#!/bin/sh
# Refresh of the embedded routing network (20 Dec 2026, L120). Rebuilds, in a scratch folder and never over the record:
#   1. the store from the pulled parts (full_pull/build_store.py),
#   2. the page's cut of it (scripts/make_network_embed.py) and the workbench page (npm run build),
#   3. the prebuilt graph (scripts/prebuild_graph.js), and since 1.9.14 the page again with it (scripts/make_prebuilt_embed.py),
#   4. the checks: the prebuilt graph against the page's own graph for the ten scenarios x two areas
#      (check_prebuilt.js on full_pull/check4_inputs.json.gz).
# It prints each result's sha256 beside the one in the record, so an unchanged pull shows every line the same.
# Before it, a new pull is made in the built-in browser on a gis11 page (the container proxy blocks gis11), with
# full_pull/pull_full_browser.js and pull_increment_8p5mi_browser.js, read out and checked with full_pull/reassemble.py
# into a parts folder; then: sh refresh.sh <knowledge folder> <parts folder> <scratch folder>.
# Checks 1 to 3 against live boxes (check_vs_live.py, check_devices_geographic.py, check_icm_detours.py) and check 4's
# live inputs need a live pull of the same day (live_boxes_browser.js, live_fetchnetwork_browser.js); the junction-table
# check needs layer 49 rows (../junction_pilot_2026-12-20/pull_j49_browser.js). Install is a separate, recorded step.
set -eu
K=$1; P=$2; W=$3
E=$K/proposed/embedded_routing_network_2026-12-15; T=$K/proposed/modular_restructure_2026-11-28; H=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$W"; W=$(cd "$W" && pwd)
echo "---- 1. store"; rm -rf "$W/full_pull" "$W/pilot"; mkdir -p "$W/full_pull"; cp "$E/full_pull/build_store.py" "$W/full_pull/"; cp -r "$E/pilot" "$W/pilot"; ln -s "$(cd "$P" && pwd)" "$W/full_pull/parts"
python3 -I "$W/full_pull/build_store.py"; cat "$W/full_pull/build_store_output.txt"
ST=$(ls "$W"/full_pull/network_store_*.json.gz | head -1); echo "record: $(sha256sum "$E"/full_pull/network_store_2026-12-15.json.gz | cut -c1-64)"
echo "---- 2. page"; rm -rf "$W/tree"; mkdir -p "$W/tree"; (cd "$T" && tar cf - --exclude=node_modules --exclude=dist .) | (cd "$W/tree" && tar xf -)
python3 -I "$W/tree/scripts/make_network_embed.py" "$ST" "$W/tree/workbench/data/network_store.b64"
echo "embed $(sha256sum "$W/tree/workbench/data/network_store.b64" | cut -c1-64) record $(sha256sum "$T/workbench/data/network_store.b64" | cut -c1-64)"
(cd "$W/tree" && node build.mjs workbench) || true
PG=$W/tree/workbench/dist/ncdot_detour_workbench.html
echo "---- 3. prebuilt graph"; node "$T/scripts/prebuild_graph.js" "$PG" "$W/prebuilt_graph.json.gz"
python3 -c "import gzip,json,sys;a=json.load(gzip.open(sys.argv[1]));b=json.load(gzip.open(sys.argv[2]));print('junctions and pieces same as the record:',all(a[k]==b[k] for k in ['pieces','u','v','nodes','crossings','countyJoins','bridgeSplits','devices']))" "$W/prebuilt_graph.json.gz" "$H/prebuilt_graph.json.gz"
# since workbench 1.9.14 (L121) the page carries the prebuilt graph: cut it down and build the page again with it
python3 -I "$W/tree/scripts/make_prebuilt_embed.py" "$W/prebuilt_graph.json.gz" "$W/tree/workbench/data/network_store.b64" "$W/tree/workbench/data/prebuilt_graph.b64"
echo "prebuilt embed $(sha256sum "$W/tree/workbench/data/prebuilt_graph.b64" | cut -c1-64) record $(sha256sum "$T/workbench/data/prebuilt_graph.b64" | cut -c1-64)"
(cd "$W/tree" && node build.mjs workbench) || true
echo "---- 4. checks"; node "$H/check_prebuilt.js" "$PG" "$E/full_pull/check4_inputs.json.gz" "$W/prebuilt_graph.json.gz" "$W/check_prebuilt_out.json"
