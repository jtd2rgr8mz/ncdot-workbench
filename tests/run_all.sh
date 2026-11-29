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
step "incident log trial and variants"  sh "$T/incident_log.test.sh" "$LREF" "$LC" "$OUT/incident_log"
step "incident log look"                node "$T/look.test.js" incident_log "$LREF" "$LC" "$OUT/look" "$T/fixtures/saved_entries.json"
ten() { node "$T/ten_networks.js" "$NETDIR" "$WREF" > "$OUT/ten_reference.json" && node "$T/ten_networks.js" "$NETDIR" "$WC" > "$OUT/ten_candidate.json" && cmp "$OUT/ten_reference.json" "$OUT/ten_candidate.json"; }
step "workbench on the ten stored networks" ten
step "site lookup (recorded NCDOT replies)" node "$T/site/site.test.mjs" "$OUT/site"
step "app: site lookup screen (recorded replies)" node "$T/site/screen.test.js" "$OUT/screen"
step "app: the rules (class, impact, routes, Special Alert, TIMS drafts)" node "$T/app/rules.test.mjs"
app_file() { node "$HERE/app/build.mjs" "$OUT/ncdot_operator_app.html" && node "$T/app/app.test.js" "$OUT/ncdot_operator_app.html" "$OUT/app"; }
step "app: one incident through the single-file app (demo)" app_file
printf "%b\n" "$R" | tee "$OUT/summary.txt"
echo "outputs in $OUT"
! grep -q '^FAIL' "$OUT/summary.txt"
