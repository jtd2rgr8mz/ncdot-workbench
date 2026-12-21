#!/bin/sh
# Every self-test of the incident skill, offline (no network). Usage, from the skill folder: sh scripts/selftest.sh
#   ncdot_tim.py selftest  projection, device read, checks, snap, map builder
#   locate.py selftest     mile marker -> anchor, county, RouteID, LRS on the saved 2 Nov 2026 replies
#   fetch.py selftest      every job (locate, place, devices-at, test, map, connect, county-chain, logrow) against a local
#                          stand-in for NCDOT answering with saved NCDOT replies (scripts/test_jobs.py)
#   run_scenarios.sh       the ten training scenarios located from saved replies
set -u
cd "$(dirname "$0")" || exit 2
OUT=${TMPDIR:-/tmp}/ncdot_incident_$$; mkdir -p "$OUT"; bad=0
for t in "python3 ncdot_tim.py selftest" "python3 locate.py selftest" "python3 fetch.py selftest" "sh run_scenarios.sh"; do
  if $t > "$OUT/out.txt" 2>&1; then echo "ok   $t"; else echo "FAIL $t"; grep -i "fail" "$OUT/out.txt" | head -10; bad=1; fi
done
rm -rf "$OUT"; [ $bad = 0 ] && echo "ALL PASS"; exit $bad
