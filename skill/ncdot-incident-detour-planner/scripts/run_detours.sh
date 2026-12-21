#!/bin/sh
# Every self-test of the detour skill, offline (no network). Usage, from the skill folder: sh scripts/run_detours.sh
#   fetch.py selftest     place, network (paging, the resend, 2264 only), questions' browser script, a GP job
#   plan_map.py selftest  the map of scenario 1's plan: corridors, devices, the map checks
#   detour.js selftest    the ten saved networks against their saved results, and the question data
#   icm.py selftest       the ICM rows byte-exact and known lookups (a response, no response, no segment, shared ends)
#   signs.py selftest     the manual's sign set on the I-40 device reply of 2 Nov 2026
#   test_jobs.py          plan.py end to end (all seven steps, map exported) against a local stand-in for NCDOT
set -u
cd "$(dirname "$0")" || exit 2
OUT=${TMPDIR:-/tmp}/ncdot_detours_$$; mkdir -p "$OUT"; bad=0
for t in "python3 fetch.py selftest" "python3 plan_map.py selftest" "node detour.js selftest" "python3 icm.py selftest" "python3 signs.py selftest" "python3 test_jobs.py"; do
  if $t > "$OUT/out.txt" 2>&1; then echo "ok   $t"; else echo "FAIL $t"; grep -i "fail" "$OUT/out.txt" | head -10; bad=1; fi
done
rm -rf "$OUT"; [ $bad = 0 ] && echo "ALL PASS"; exit $bad
