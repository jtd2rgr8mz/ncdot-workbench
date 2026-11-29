# Live check of 28 Nov 2026: kept evidence

The first full run of `tests/live/live_check.js`, taken from 6:33 to 6:35 PM US Eastern on 28 Nov 2026 (23:33 to 23:35 UTC). It is kept because live NCDOT data changes and this run cannot be repeated. The files are exactly as the run wrote them, and `SHA256SUMS` lists their checksums.

| File | What it is |
|---|---|
| `live_report.txt` | The run's printed report |
| `live_report.json` | The same, with every difference. Its paths are those of the cloud session that ran it, not paths in this repo |
| `live/s01.json` … `live/s10.json` | The ten fresh networks NCDOT returned, in the page's network-file format |
| `SHA256SUMS` | Checksums of the files above. To verify, run `sha256sum -c SHA256SUMS` in this folder |

**How it was made:** `node tests/live/live_check.js <out dir>`, on a cloud session that could reach `gis11.services.ncdot.gov` and nothing else outside. The page was built from the source at commit `a156f28`, and it was byte-identical to the reference (`3afd100c…`). The stored networks it compared against are those in `tests/fixtures/networks/`, taken 19 Nov 2026 at 04:17 UTC (the evening of 18 Nov, US Eastern).

## Result

- 10 of 10 scenarios loaded live. 8 were identical to the stored networks.
- `s04` and `s07` differ in one record. NCDOT's temporary message sign `DMS04-I95-78N (Temp CMS)` no longer appears in scenario 4's area, and now appears in scenario 7's. Neither scenario's quick routes or courses changed.
- Scenario 1's courses are 8.30 and 8.82 mi, the same as on the stored network.

## Using it

To run the ten-network test on these networks:

```sh
NETDIR=tests/live/checks/2026-11-28/live npm test
```

These networks have not replaced the stored ones in `tests/fixtures/networks/`. That would be a separate change, with its own decision.
