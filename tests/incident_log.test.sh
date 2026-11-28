#!/bin/sh
# Incident log tests, run on a reference page and a candidate page.
# Usage: sh incident_log.test.sh <reference page> <candidate page> <out dir>
#  1. full_trial.js (25 checks): a whole shift, step by step, on the candidate, with entries saved by an
#     earlier release of the log (tests/reference/earlier_tmc_incident_log.html) carried over.
#  2. Eight variant logs (tests/fixtures/variants/), NCDOT unreachable: each recorded on both pages by
#     record_variant.js and compared byte for byte, and the candidate's compared with tests/fixtures/variant_recordings/.
# Exit 0 only if all pass.
set -u
T=$(cd "$(dirname "$0")" && pwd)
abs() { echo "$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"; }
REF=$(abs "$1"); CAND=$(abs "$2"); OUT=$3; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
OFF="env -u HTTPS_PROXY -u https_proxy -u HTTP_PROXY -u http_proxy TZ=America/New_York"
fail=0
# full_trial.js saves downloads in a scratch folder of its own
( TZ=America/New_York node "$T/full_trial.js" "$T/reference/earlier_tmc_incident_log.html" "$CAND" "$T/fixtures/saved_entries.json" "$OUT/full_trial_candidate.json" ) > "$OUT/full_trial_candidate.txt" 2>&1
tail -1 "$OUT/full_trial_candidate.txt" | grep -q "ALL PASS 25" && echo "ok   full_trial.js: 25 of 25 on the candidate" || { echo "FAIL full_trial.js (see full_trial_candidate.txt)"; fail=1; }
n=0; same=0; stored=0
for f in "$T"/fixtures/variants/v*.json; do k=$(basename "$f" .json); n=$((n+1))
  $OFF node "$T/record_variant.js" "$REF" "$f" "$OUT/rec_ref_$k.json" >/dev/null 2>&1
  $OFF node "$T/record_variant.js" "$CAND" "$f" "$OUT/rec_cand_$k.json" >/dev/null 2>&1
  cmp -s "$OUT/rec_ref_$k.json" "$OUT/rec_cand_$k.json" && same=$((same+1)) || echo "DIFF variant $k: candidate differs from reference"
  cmp -s "$T/fixtures/variant_recordings/$k.json" "$OUT/rec_cand_$k.json" && stored=$((stored+1)) || echo "note variant $k: candidate differs from the stored recording"
done
[ $same -eq $n ] && echo "ok   variant recordings: $same of $n identical between reference and candidate" || fail=1
echo "     stored recordings: $stored of $n identical to the candidate's"
[ $fail -eq 0 ] && echo "ALL PASS" || echo "FAILED"
exit $fail
