# What made each saved file, and the command that makes it again

Every file under `scripts/fixtures/` is a reply from NCDOT's public services, or a cut of one, saved
so the skill's tests run without a network. This page says, for each: when it was read, the request, how it was turned into
the file, the command that asks NCDOT the same question now, and the test that reads it. A fresh reply will differ where
NCDOT's data has changed since (devices renamed, roads re-measured): compare, don't overwrite, and say which you used.

Commands run from the skill folder. `fetch.py` needs a network that reaches gis11.services.ncdot.gov; where a proxy refuses them, add `--browser out.js` and paste `out.js` into a
browser tab on gis11 (`the Project's browser-and-routines.md`).

## scenarios_2026-11-02/ : the ten training scenarios, stage L
Read 2026-11-02 with the cloud page fetcher (short GET URLs, under 240 characters), the URLs `locate.py urls` prints. The
replies were cut in the chat to the devices of the blocks asked and saved as these files (lineage archive, turn 19; the
exact replies are not in the skill; the request column is read from that turn, the device counts from the files). The roads replies of 2 Nov were asked without M values; the measured ones are below.

| File | Request (NCDOT) | Make it again now | Read by |
|---|---|---|---|
| `its_I40.json` (26 devices, MM 280-308) | ITS devices, `Name LIKE '%I40-28%'`, `'%I40-29%'`, `'%I40-30%'` | `python3 scripts/fetch.py devices --route 40 --mm 289 --out its_I40.json` (and `--mm 303`) | `locate.py selftest`, `run_scenarios.sh` |
| `its_I95.json` (13) | `'%I95-1%'` and the MM 10 block | `fetch.py devices --route 95 --mm 142 ...` and `--mm 10` | same |
| `its_I85.json` (9) | `'%I85-1%'` | `fetch.py devices --route 85 --mm 111 ...` | same |
| `its_I26.json` (6) | `'%I26-%'` near MM 33-44 | `fetch.py devices --route 26 --mm 44 ...` | same |
| `its_I77.json` (9) | `'%I77-1%'` and the Mecklenburg `0I0077` names | `fetch.py devices --route 77 --mm 18 ...` | same |
| `its_I73.json` (5) | `'%I73-%'` | `fetch.py devices --route 73 --mm 96 ...` | same |
| `its_I440.json` (6), `its_I540.json` (7) | `'%I540%' OR '%I440%'`, split by route | `fetch.py devices --route 440 --mm 4 ...`; `--route 540 --mm 2` | same |
| `chain_I73.json`, `chain_I77.json`, `chain_I85.json`, `chain_I95.json` | roads layer, `RouteName='I-NN' AND EndMp1=MaxMp1` (the last piece in each county) | `python3 scripts/fetch.py chain --route 95 --out chain_I95.json` | `locate.py selftest`, `run_scenarios.sh` |
| `roads_S*.json` (attributes only) | roads layer, 800 ft box at the anchor device, interstates, no geometry | `python3 scripts/fetch.py roads --lat <anchor lat> --lon <anchor lon> --out ...` (now asks `returnM=true`, the measured form) | `locate.py selftest` (the approximate path) |
| `roads_S6_I77_SW18.47N_offline_1500ft.json` | the same, 1,500 ft box at `SW10-I77-18.47N` (an offline device) | `fetch.py roads --lat <its lat> --lon <its lon> --half-ft 1500 ...` (the device's Lat and Long in `its_I77.json`) | `locate.py selftest` |
| `scenario_runs.txt` | none: `locate.py` output on the files above (2 Nov) | kept as the record of 2 Nov | reference only |

### measured_2026-11-05/
| File | Request | Make it again now | Read by |
|---|---|---|---|
| `roadsM_S1...S10_*.json` | roads layer, the anchor's box, `returnM=true`, outSR 2264, read 2026-11-05 | `python3 scripts/fetch.py locate --route 40 --mm 289 --dir EB --out-dir run1` (fetches devices, chain and this box, then reports) | `locate.py selftest`, `run_scenarios.sh` |
| `scenario_runs_measured.txt` | none: `locate.py locate` on the files above, 2026-11-06 | `sh scripts/run_scenarios.sh` (offline, must be identical); `sh scripts/run_scenarios.sh --live` (fresh) | `run_scenarios.sh` |

## returns_2026-11-12/
Live replies of 12 Nov 2026 used to test two fixes in `locate.py` (a device block newer than the 2 Nov inventory, and a box
at a different anchor). `its_I40_block29_live.json`: `fetch.py devices --route 40 --mm 296`; `roads_I40_295E_TRAILWOOD.json`,
`roads_I95_141M_NC43.json`: `fetch.py roads --lat --lon` at those devices. Read by `locate.py selftest`.

## roads_error_2026-11-06/
`error_response.json`: the body of the roads layer's passing fault ("Failed to execute query.", HTTP 200), as returned.
`probe_output_*.json`: what `scripts/probe_roads_error.js` printed when run in a browser tab on gis11 (2026-11-06, about
600 requests); run it again the same way (under a minute, read-only). `roads_U2_I40_300W_tallbox.json`: a roads reply
for a tall box at I-40 MM 300. Read by `locate.py selftest` (an error body is refused, never read as "no roads").

## its_sample_2026-10-31.json
A cut of the ITS device layer (Mecklenburg names such as `CCTV-0I0077N0001.84`), read 2026-10-31 with
`fetch.py get "<ITS query URL from ncdot_tim.py urls>"`. Read by `ncdot_tim.py selftest` (device parsing).

## milepost_events_2026-12-15.json, return_route_events_2026-12-15.json
Cut by script from the Project's live runs of 15 Dec 2026 on 27 DriveNC events (`proposed/identify_route_milepost_events_2026-12-15/`,
`proposed/return_route_events_2026-12-15/`, ledger L92, L94): the Identify Route Milepost answers per event, and Return
Route results read with `env:outSR=2264` and `returnM=true` kept within 3,000 ft of each pin. Make one again now:
`python3 scripts/ncdot_tim.py testplan ...` or `snap ...` prints the submitJob URL; then
`python3 scripts/fetch.py gpjob "<submitJob URL>" --out job.json` and `python3 scripts/ncdot_tim.py check gpjob job.json`.
Read by `ncdot_tim.py selftest`.

## Checksums

```
5107bd33189a9996ee3ca2e1f32d11e2964b38b65a1c406089ac7a144e05abf9  ./its_sample_2026-10-31.json
188e9ade14cac46e973ec6d81a7257e4bbcf6af8b59a1467745b7d938eadcb2a  ./milepost_events_2026-12-15.json
caf8ca5cc0c06dcc537943156501b806c044b4d07636845aa6f27907c8cafc72  ./return_route_events_2026-12-15.json
c77b4cb09c8a836f8b26af2b07a8f0d803678954c6343c570980d9cebb5787b7  ./returns_2026-11-12/its_I40_block29_live.json
0bcac08c65a54f6830e63c514cc9b27ab36f63008b7041522aae93e5672df839  ./returns_2026-11-12/roads_I40_295E_TRAILWOOD.json
ec71da894a4eb0e0469c6aed98fe0f7a61ff38ef61ea89cb80ae304f6bb4e4df  ./returns_2026-11-12/roads_I95_141M_NC43.json
f928a0ca46fd34f5bbb5731da12940ef1417979ba831af86b3a4ed6fdc88965c  ./roads_error_2026-11-06/error_response.json
c908be61702fe9b56dbba1f42f1d1ec4d687d307f221f0aaadab07327d9edaed  ./roads_error_2026-11-06/probe_output_2026-11-06T2303Z.json
3cd5ea66f919bf102c6645beae4d381e0818b15c9909242b453417add8c0691f  ./roads_error_2026-11-06/probe_output_2026-11-06T2307Z.json
7a01f9b7b96dafa82ab58340a5e0b2f7c070ab5986c54d1aaa914a6af9a6b2bd  ./roads_error_2026-11-06/roads_U2_I40_300W_tallbox.json
60226fd1b32cfe8bb5a0af10f72a3083a106fd785384f79900e273efe9cc7154  ./scenarios_2026-11-02/chain_I73.json
70b03608a684b77eebf418aa6be5aace8fe32c8b1316a78b361cdc4b63b9b729  ./scenarios_2026-11-02/chain_I77.json
285281cb95c027909e38d805325533d34523cc48ef7155706817da7542d1e3db  ./scenarios_2026-11-02/chain_I85.json
a2d8525471b2cdd6c86d864c742a4f349079efeb244b49e8842c27a37cf70cca  ./scenarios_2026-11-02/chain_I95.json
f37c8aab43b4213d8ace3ee4b1c3ac73607d84b3f493d7cb7303b7cd90279ff0  ./scenarios_2026-11-02/its_I26.json
c78f981e60a160dd3ac77184fbc28fae4c2b02eaf156dc7f4ea7777a3bc6e880  ./scenarios_2026-11-02/its_I40.json
c0d41d70054045708cfa9445b26fd4bdc2b5f7c1e3f356dcd949f05f00ca2353  ./scenarios_2026-11-02/its_I440.json
7d77b2da1b17557efa8f5ac9a81ee6843c02fc6871f9880196c364b3b2c39055  ./scenarios_2026-11-02/its_I540.json
a507e5e6e9ad88d1275cd9f9d708095511f738834d57d9b43dabef3b5877212f  ./scenarios_2026-11-02/its_I73.json
eb65a0bca7db8c7d9aee4473a7dec41b4ba55eaf56c5d72a308f9ef8366bcc96  ./scenarios_2026-11-02/its_I77.json
9079541b08fd7919bdcac15188823902ad244a2944869a9e7e8bcd72a6de0eb1  ./scenarios_2026-11-02/its_I85.json
4fc626263873fa8df150973e0b18b75d353b7a08fcb8d149df94641ae56ed6e4  ./scenarios_2026-11-02/its_I95.json
00d59beceb5211f7ac920ea7bf950ee0aa6a4105edcf86d20b11d16158783624  ./scenarios_2026-11-02/measured_2026-11-05/roadsM_S10_I73_96N.json
dd51b884cccf4e455420a9519cc4533a1e9c3d52d856aece9d9fe9973454618f  ./scenarios_2026-11-02/measured_2026-11-05/roadsM_S1_I40_289M_WADE.json
5d22178eb37884a78fc512f99b3c48e12656f4c85856cd0dc4cf030e3272db26  ./scenarios_2026-11-02/measured_2026-11-05/roadsM_S2_I95_142S.json
7897ce0b1d712aa8883241d70ea3a9399e884f7e6d4f8675613c2b3147691247  ./scenarios_2026-11-02/measured_2026-11-05/roadsM_S3_I85_111N_MAIN.json
36ceaaa43b610919c6238a5bfb32ab7dd58379154493f9b12de031ef469e1728  ./scenarios_2026-11-02/measured_2026-11-05/roadsM_S4_I440_4W_WADE.json
33cf43ca51ee97705636a52a66561ce3098caa7f73653ca545b66d25f37aa39c  ./scenarios_2026-11-02/measured_2026-11-05/roadsM_S5_I26_40E_AIRPORT.json
a602cf70a561634cd53b16ddb4617ec424fe433e05956c57213fb829fa3abd9b  ./scenarios_2026-11-02/measured_2026-11-05/roadsM_S6_I77_N0018.47.json
47be900b6170d3fdb79c224e7e46dcbba63e1c006c6bc125691b9870c3704335  ./scenarios_2026-11-02/measured_2026-11-05/roadsM_S7_I95_10S.json
a517b642ee6964ba5605c7004221b7e8601a7c87107d9fc94f566221a4c6947a  ./scenarios_2026-11-02/measured_2026-11-05/roadsM_S8_I40_303W.json
d548e9963e7ecd29afdf9b3d84ffaf4501087bd4ca4d3da4227109e1b91c1e89  ./scenarios_2026-11-02/measured_2026-11-05/roadsM_S9_I540_2W_AVIATION.json
437272912fc6c696ac369a3c0de3b05a0a4fb7d9b84b855d6bedbea3e01258d1  ./scenarios_2026-11-02/measured_2026-11-05/scenario_runs_measured.txt
bd752a37ba3f855b9540288ba9b9a2a17327c54956152c789d218daf798e72c1  ./scenarios_2026-11-02/roads_S10_I73_96N.json
ba04be61c6d89c5d2d55f3d852347fd16e4010bb4737ee7e8005c34136482b72  ./scenarios_2026-11-02/roads_S1_I40_289M_WADE.json
eeb58f8fa8708f8bf01dbce3474c8a586f982a062aa5fd1df7efe85edc20ef32  ./scenarios_2026-11-02/roads_S2_I95_142S.json
2df92326792958d284fc56a44ed6ec45e883c6ff977f051ae213110dedfb34fb  ./scenarios_2026-11-02/roads_S3_I85_111N_MAIN.json
fe853af5960a765881dff8b93e98ed09494fc87e5d9bcfdb12cf860ef803c6fd  ./scenarios_2026-11-02/roads_S4_I440_4W_WADE.json
ae9b85d61d24238b84a491bca1213252a1f034f0324565b0b8cedb21129e72d8  ./scenarios_2026-11-02/roads_S5_I26_40E_AIRPORT.json
7473fd4463885bfb54b419ef257ce0001d90dd2b807bdf2efd2e29484e1bc405  ./scenarios_2026-11-02/roads_S6_I77_N0018.47.json
cf4447fe25939a5aaedcaba7a27f717c182b8a916bd930c99944fad2d41e3833  ./scenarios_2026-11-02/roads_S6_I77_SW18.47N_offline_1500ft.json
601a34acc8605a45bf42b5a40b27a5a220f1ba55eeca1bb8325e692d0326b3db  ./scenarios_2026-11-02/roads_S7_I95_10S.json
c546f2973629ecf7202cb85e347f2ceee8346ff4fc6f060bd4c1d47e377460ea  ./scenarios_2026-11-02/roads_S8_I40_303W.json
63f059f74e1c56688baf3b1ce206b600524f50e4d20a605d06d58912be105cf3  ./scenarios_2026-11-02/roads_S9_I540_2W_AVIATION.json
af8dfbbc0622348786b5100e11248c2c5e003b05e79b57238467372d771687a6  ./scenarios_2026-11-02/scenario_runs.txt
```
