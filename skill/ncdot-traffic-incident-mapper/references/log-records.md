# Placing a TMC log record on the map

Use this when the input is a row from NCDOT's operator logs (the TMCLog Access front end, `TMCLogFinal_vJ38.accdb`,
whose 56 linked tables live in SQL Server database `STOCLogs`), or anything shaped like one. Its location fields are
county, route type, route number, direction, mile marker and cross street. The schema facts below come from the
schema and design review of that file (Claude doc "TMCLogFinal_vJ38.accdb — Schema & Design Reference", 2026-11-02).

## Field mapping
| Log field | TMS / NCTA / Tow tables | IMAP tables | NCDOT side |
|---|---|---|---|
| County | `COUNTY` text, the county name | `COUNTY` int = `Counties.ID` | county code 001–100 (`MaintCntyCode`, last 3 digits of RouteID) |
| Route type | `RTE TYPE` text from `Routes.ROUTE` | presumably inside `ROUTE` text (format not seen) | `RouteClass` (1 Interstate, 2 US, 3 NC, 4 Secondary, 80 Ramp, ...) |
| Route number | `RTE #` text (`RTE#` in STOC Maintenance) | presumably inside `ROUTE` text | `RouteNumber` / RouteID digits 4–8 |
| Direction | `DIR` text from `Direction.Directions` | `DIR` from `Direction.[Direction AB]` | RouteID inventory digit; travel direction |
| Mile marker | `MM` int (`Mile Marker` text in Tow) | `MM` text | **signed** mile marker: convert with `references/locating.md` |
| Cross street | `CROSS ST` text | (none) | a check on the converted location, not a key |

## County codes
`Counties.ID` very likely equals NCDOT's county code (alphabetical 001–100). Evidence: the front end hard-codes
Eastern Triad as IDs 1, 17, 32, 41, 68, 76, 79 and Western Triad as 13, 29, 30, 34, 49, 80, 85, 86, 99. Read as NCDOT
codes, they are Alamance, Caswell, Durham, Guilford, Orange, Randolph, Rockingham / Cabarrus, Davidson, Davie,
Forsyth, Iredell, Rowan, Stokes, Surry, Yadkin. The roads layer puts every eastern one in Division 5, 7 or 8 and every
western one in 9, 10, 11 or 12, with no division on both sides (checked 2026-11-02). That is 16 IDs of 100, strong but
not proof: confirm against the server's `Counties` table when it is available. TMS rows carry the name, so match by
name (NCDOT's spelling: "New Hanover", "McDowell").

## Mile markers in the logs are signed
On the one real record recovered (the Access-generated `Paste Errors` table, ATMS event U26101600198, 2026-10-16:
Durham County, NC route, RTE # 549, West, MM 70, notes "NC-540"), MM 70 cannot be an LRS measure: NC-540 is only
0.47–0.50 mi long in Durham. Converted as a signed marker (NC-540 offset 36.3), MM 70 lands in Durham within ~0.5 mi
of I-40, matching the recorded county, on westbound RouteID `30600540032`. Route number 549 is a typo: Durham has no
NC-549 and does have NC-540. One row shows the method works; it does not show every operator logs signed markers on
every route type. Routes without exits (secondary roads) have no tested conversion.

## Procedure
1. Normalise: county name or ID → code; route type text → class; route number; direction → travel direction.
2. Convert the mile marker with `locate.py` (device anchors first, county chain as cross-check).
3. Compare the computed county with the logged one. A mismatch is a finding (typo in county, route or MM; or a
   stretch where the chain is unreliable). Report it; do not overwrite the log value.
4. If `CROSS ST` is filled, check that the converted point is near that road (an envelope query for the cross street's
   RouteID, or its name in junction StreetNames).
5. Report per row: inputs as logged, computed county/RouteID/LRS/point, the anchor used, and any mismatch.

## Not known
- Lookup table contents (`Routes`, `Direction`, `Counties`) were not in the .accdb; only the hard-coded IDs above.
- Whether IMAP `MM` (text) holds the same kind of value as TMS `MM` (int).
- How log rows link to TIMS and ATMS events beyond the typed IDs (`TIMS #`, `ATMS EVENT`), whose types differ by table.
