// Increment (run 15 Dec 2026 ~03:55 UTC, same tab, after pull_full_browser.js). Check 1a showed the workbench's 6-mile
// search box reaches roads up to 6·√2 ≈ 8.49 mi from the interstate at its corners (10 of 5,499 pieces in scenario 1's
// 6-mile box were outside the 6-mi corridor). This script recomputed the base (6-mi corridors + ICM routes: 252,967,
// unchanged) and fetched the road pieces within 8.5 statute mi of any interstate that the base lacked: 37,665 pieces,
// gzip 2,100,176 bytes, SHA-256 c4c4a132…, saved as parts/segs_inc_8p5mi.json.gz. Same fields and generalisation as
// the full pull. The JavaScript is the full pull's road section with distance 8.5 and the base subtracted; see the
// thread transcript of 15 Dec for the exact text sent.
