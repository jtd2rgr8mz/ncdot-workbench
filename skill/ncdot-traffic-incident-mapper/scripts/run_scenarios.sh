#!/bin/sh
# The ten training scenarios, rerun from the skill's own saved NCDOT replies (no network). Usage, from the skill folder:
#   sh scripts/run_scenarios.sh            stage L: locate all ten and compare with the saved report
#   sh scripts/run_scenarios.sh --live     the same ten locations fetched again from NCDOT (scripts/fetch.py locate, into
#                                          runs/<date>/), reported, and compared with the saved report: differences are
#                                          NCDOT's data changing (devices renamed, roads re-measured), not failures
# Scenario card: the Project's scenario-check-2026-11-02.md. The saved report is what locate.py printed on 2026-11-06 from
# the 2026-11-02 device inventory and the 2026-11-05 roads replies (returnM=true).
set -u
cd "$(dirname "$0")" || exit 2
F=fixtures/scenarios_2026-11-02; M=$F/measured_2026-11-05; OUT=${TMPDIR:-/tmp}/ncdot_scenarios_$$; mkdir -p "$OUT"
LIST='40 289 EB its_I40.json roadsM_S1_I40_289M_WADE.json -
95 142 NB its_I95.json roadsM_S2_I95_142S.json chain_I95.json
85 111 SB its_I85.json roadsM_S3_I85_111N_MAIN.json chain_I85.json
440 4 EB its_I440.json roadsM_S4_I440_4W_WADE.json -
26 44 EB its_I26.json roadsM_S5_I26_40E_AIRPORT.json -
77 18 SB its_I77.json roadsM_S6_I77_N0018.47.json chain_I77.json
95 10 SB its_I95.json roadsM_S7_I95_10S.json chain_I95.json
40 303 WB its_I40.json roadsM_S8_I40_303W.json -
540 2 WB its_I540.json roadsM_S9_I540_2W_AVIATION.json -
73 96 NB its_I73.json roadsM_S10_I73_96N.json chain_I73.json'
if [ "${1:-}" = "--live" ]; then
  D=../runs/$(date +%Y-%m-%d); mkdir -p "$D"; i=0
  echo "$LIST" | while read -r r mm dir its roads chain; do i=$((i+1)); echo "== $i"
    python3 fetch.py locate --route "$r" --mm "$mm" --dir "$dir" --out-dir "$D/s$i" 2>"$D/s$i.err" || echo "  NOT LOCATED: scenario $i ($(tail -1 "$D/s$i.err"))"; done > "$D/scenario_runs_live.txt"
  echo "live report: $D/scenario_runs_live.txt"; diff "$M/scenario_runs_measured.txt" "$D/scenario_runs_live.txt" > "$D/changes.diff" && echo "same as the saved report" || echo "differs from the saved report: $D/changes.diff (NCDOT's data, read it)"
  n=$(grep -c "Affected carriageway" "$D/scenario_runs_live.txt"); echo "$n of 10 scenarios located with a RouteID and LRS"
  [ "$n" = 10 ] && exit 0; grep "NOT LOCATED" "$D/scenario_runs_live.txt"; exit 1
fi
i=0; echo "$LIST" | while read -r r mm dir its roads chain; do i=$((i+1)); echo "== $i"
  if [ "$chain" = "-" ]; then python3 locate.py locate "$F/$its" --route "$r" --mm "$mm" --dir "$dir" --roads "$M/$roads"
  else python3 locate.py locate "$F/$its" --route "$r" --mm "$mm" --dir "$dir" --roads "$M/$roads" --chain "$F/$chain"; fi; done > "$OUT/scenario_runs.txt"
bad=0
if cmp -s "$OUT/scenario_runs.txt" "$M/scenario_runs_measured.txt"; then echo "ok   stage L: the ten locations equal the saved report"; else echo "FAIL stage L: differs from the saved report"; diff "$M/scenario_runs_measured.txt" "$OUT/scenario_runs.txt" | head -20; bad=1; fi
rm -rf "$OUT"; [ $bad = 0 ] && echo "ALL PASS"; exit $bad
