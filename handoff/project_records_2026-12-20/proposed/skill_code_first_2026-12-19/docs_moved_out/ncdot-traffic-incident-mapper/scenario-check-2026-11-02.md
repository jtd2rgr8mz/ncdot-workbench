# Worked example: ten training scenarios located with NCDOT data (2026-11-02, measured 2026-11-06)

Source: `ATMS_Scenarios_Updated_10.8.26.pdf`, a one-page card of ten incidents (route, direction, mile marker or
crossroad, incident, lane and roadway status). This page gives each incident's verified location from the GIS and ITS
data: county, RouteID, LRS, the camera that verifies it, the signs that can warn upstream traffic, and where coverage
is missing. Use these locations, not the place names on the card.

It cannot check lane status, incident type, or response procedures; it uses no live device status (the ITS layer is
an inventory); and it does not choose diversion routes. That is the separate detour skill's job. Routes for these ten scenarios
are drawn in `ncdot_diversion_map_v2.html` (lineage archive, not part of this skill): courses that passed that page's
rules, picked by shortest distance; none is established as the best detour.

Every figure below comes from `scripts/fixtures/scenarios_2026-11-02/measured_2026-11-05/scenario_runs_measured.txt`,
produced by `scripts/locate.py` from the saved NCDOT responses (device inventory 2026-11-02; roads with measures,
`returnM=true`, 2026-11-05). Rerun it with the commands at the end.

## Location by scenario
| # | Incident | Location (anchor device) | Verify camera | Warning DMS upstream (direction) |
|---|---|---|---|---|
| 1 | I-40 EB MM 289 | Wake; EB `10000040092` LRS 6.29, NCDOT's MM 289 sign (device anchor `CCTV05-I40-289M_WADE` at Wade Ave gave 5.95, before 15 Dec) | `CCTV05-I40-289M_WADE` | `DMS05-I40-286E` (MM 286) |
| 2 | I-95 NB MM 142 | Nash; NB `10000095064` LRS 17.33, NCDOT's MM 142 sign (device anchor `DMS04-I95-142S` gave 16.89, before 15 Dec) | `CCTV04-I95-141M_NC43` | none found |
| 3 | I-85 SB MM 111 | Randolph; SB `10400085076` LRS 1.10, NCDOT's MM 111 sign (device anchor `HPT-I85-111N_MAIN`, N Main St ramps, gave 1.00, before 15 Dec) | `HPT-I85-111N_MAIN` | none found |
| 4 | I-440 EB near Wade Ave | Wake; inventory `10000440092` LRS 3.88, I-440 MM 4 (`PCCTV05-I440-4W_WADE`) | `PCCTV05-I440-4W_WADE` (portable) | none found on I-440 |
| 5 | I-26 EB MM 44 | Henderson; EB `10000026045` LRS 3.53, NCDOT's MM 44 sign (before 15 Dec ~4.01, APPROXIMATE, counted 4 mi from the Exit 40 camera `CCTV13-I26-40E_AIRPORT`) | none within 1 mi (nearest MM 40) | none found |
| 6 | I-77 SB MM 18 | Mecklenburg; SB `10400077060` LRS 11.93, NCDOT's MM 18 sign (interpolated between `CCTV-0I0077S0017.45` and `-N0018.47`, Harris Blvd, it was 12.24, before 15 Dec) | `CCTV-0I0077N0018.47` | none found for SB |
| 7 | I-95 SB MM 10 | Robeson; SB `10400095078` LRS 28.63, NCDOT's MM 10 sign (device anchor `CCTV06-I95-10S_US301` gave 28.27, before 15 Dec) | `CCTV06-I95-10S_US301` | none found |
| 8 | I-40 WB MM 303 | Wake (Jones Sausage Rd, Garner area); WB `10600040092` LRS 7.24, between NCDOT's MM 302 and 304 signs (no MM 303 sign; the device anchor gave 6.77, before 15 Dec) | `CCTV05-I40-303W_JONESSAUSAGE` | `DMS05-I40-305W`, `DMS05-I40-307.5W` |
| 9 | I-540 WB near Aviation Pkwy | Wake; WB `10600540092` LRS 23.68, I-540 MM 2 (`CCTV05-I540-2W_AVIATION`) | `CCTV05-I540-2W_AVIATION` | `DMS05-I540-2.4W` (Globe Rd, 0.4 mi upstream) |
| 10 | I-73 NB MM 96 | Guilford; NB `10000073041` LRS 7.51, at I-85 (`CCTV07-I73-96N_I85S`) | `CCTV07-I73-96N_I85S` | none found |

LRS is measured. Since 15 Dec 2026, where the card gives a mile marker and NCDOT's mile-marker signs settle it (rules of
`proposed/interstate_route_segments_2026-12-14/tools/signed_milepost.py`; signs read live from
`NCDOT_Mile_Markers_Published_View` on 15 Dec and equal to the 14 Dec pull), the position is the sign's own measure: #1, #2,
#3, #5, #6, #7 and #8. Elsewhere the anchor device is projected onto the roads line returned with `returnM=true`: #4 and #9
(the card names a place, not a mile marker) and #10 (no MM 96 sign; the nearest signs, 95 and 98, are 3 mi apart, too far
to interpolate). Why: a device named for a mile marker sits at a rounded mile, so its position is good to about ±0.5 mi
(`locating.md` §5); the sign is the mile marker itself. The device positions were 0.09 to 0.49 mi off the signs. Before
15 Dec every position was from a device; those values are kept in the table for the record. Workbench 1.9.6 uses the new
positions (ledger L83).

## How sure each placement is
- **Since 15 Dec, #1, 2, 3, 5, 6, 7, 8** are placed at NCDOT's own mile-marker signs (above). The notes below describe the
  device placements of 6 Nov, which still hold for #4, #9 and #10.
- **#1, 2, 3, 4, 7, 8, 9, 10:** a device named for the scenario's mile marker exists; county and RouteID were read from
  the roads layer at that device. Two independent methods agree on #2 (chain: Nash, LRS 17.36 vs 16.89; the MM 142 sign, 17.33, sides with the chain) and #3
  (chain: Randolph, LRS 6.28 vs 6.31 on the NB inventory route). On #10 the chain gets the county right but the LRS
  22.3 mi wrong; the device anchor is the one to use.
- **#6:** interpolated between devices 1 signed mile apart; the SB LRS (12.24) agrees with Mecklenburg's length
  (30.22 − 18 = 12.22). That agreement assumed one signed mile per measure mile; the MM 18 sign is at 11.93 (15 Dec). Wrong-way handling and the rolling roadblock are outside what this data can test.
- **#5:** no longer approximate (15 Dec). Before, the nearest device was 4 signed miles away, so the point was marked
  approximate: the Exit 40 device sits 0.009 mi into Henderson on the measured EB line, and MM 44 was counted 4 miles
  further. NCDOT's signs show why that was off: Henderson's EB route starts at signed mile 40.48, not 40, so the device is
  at about MM 40.5 and the count landed at about MM 44.5. The MM 44 sign is at LRS 3.53, with signs 43 and 45 1 mi either
  side (run). The county was never in doubt.
- **#4:** relies on portable cameras whose descriptions name I-40 rather than I-440 ("I-40 @ mm 301"). The roads layer
  confirms the position is on I-440, so the descriptions are wrong, not the location. The cameras may have moved since
  publication. "Eastbound" on the loop's west side runs north, read from device coordinates.

## Coverage gaps worth flagging in a response plan
- No upstream DMS found for #2, #3, #4, #5, #6, #7 and #10 in the inventory queries run. For #6 (wrong-way driver in
  the I-77 SB lanes) the only nearby sign, `DMS10-I77-23.5N`, serves the northbound carriageway (direction read from its
  name and the description "I-77 N"). The traffic at risk is southbound, approaching from the north, and no
  southbound sign was found between MM 18 and 24.
- No camera within 1 mi of #5.
- "Not found" means not in the responses fetched (name-pattern queries; some devices use other names). It does not
  mean none exist.

## Rerun
```
cd scripts && F=fixtures/scenarios_2026-11-02 && L="python3 locate.py locate"
$L $F/its_I40.json  --route 40  --mm 289 --dir EB --roads $F/measured_2026-11-05/roadsM_S1_I40_289M_WADE.json
$L $F/its_I95.json  --route 95  --mm 142 --dir NB --roads $F/measured_2026-11-05/roadsM_S2_I95_142S.json --chain $F/chain_I95.json
$L $F/its_I85.json  --route 85  --mm 111 --dir SB --roads $F/measured_2026-11-05/roadsM_S3_I85_111N_MAIN.json --chain $F/chain_I85.json
$L $F/its_I440.json --route 440 --mm 4   --dir EB --roads $F/measured_2026-11-05/roadsM_S4_I440_4W_WADE.json
$L $F/its_I26.json  --route 26  --mm 44  --dir EB --roads $F/measured_2026-11-05/roadsM_S5_I26_40E_AIRPORT.json
$L $F/its_I77.json  --route 77  --mm 18  --dir SB --roads $F/measured_2026-11-05/roadsM_S6_I77_N0018.47.json --chain $F/chain_I77.json
$L $F/its_I95.json  --route 95  --mm 10  --dir SB --roads $F/measured_2026-11-05/roadsM_S7_I95_10S.json --chain $F/chain_I95.json
$L $F/its_I40.json  --route 40  --mm 303 --dir WB --roads $F/measured_2026-11-05/roadsM_S8_I40_303W.json
$L $F/its_I540.json --route 540 --mm 2   --dir WB --roads $F/measured_2026-11-05/roadsM_S9_I540_2W_AVIATION.json
$L $F/its_I73.json  --route 73  --mm 96  --dir NB --roads $F/measured_2026-11-05/roadsM_S10_I73_96N.json --chain $F/chain_I73.json
```
For #4 and #9 the card gives a crossroad, not a mile marker; the MM used is the one in the name of the device at that
crossroad (`PCCTV05-I440-4W_WADE`, `CCTV05-I540-2W_AVIATION`).
