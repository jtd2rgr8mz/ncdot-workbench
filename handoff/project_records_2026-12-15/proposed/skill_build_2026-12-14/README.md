BUILT 14 Dec 2026 on Austin's "Make the changes where they matter" (thread "Review interstate route segmentation file", 7:35 PM ET; ledger L75). The Project's reference copy `skill/ncdot-traffic-incident-mapper/` now holds these two files. NOT YET INSTALLED: uploading the package to claude.ai is Austin's step; until then the installed copy is the 4 Dec build.

# Skill build of 14 Dec 2026: NCDOT's exits are live, and the signs are a fourth anchor

Text only. Base: the 4 Dec package `75bca48a…` (the installed one). Two files change (L76 added §8 "Comparing two routes with each other" and Stage 24 to the same two files, on Austin's 10:09 PM ET "apply … as a fix and as future instructions"; rebuilt from the first build with only those two entries replaced, same entry order and attributes; both selftests passed again, run):

- `references/ncdot-services.md` §2: ask NCDOT's services for `outSR=4269` or 2264, not 4326 (4326 is 2.6 to 2.8 ft off their own 2264 data; 4269 matches it to 0.003 ft; run 14 Dec on all 170 Interstates features). §3: the HighwayExit table is live on gis11 (`NCDOTApp_PIMSPub/NCDOT_PIMSNetworkSourceUploaded/MapServer/0`), which corrects the 4 Dec note "not on any map service"; NCDOT's mile-marker signs (`NCDOT_Mile_Markers_Published_View`) as a fourth anchor, with the records that must not be used blindly.
- `references/process-history.md`: Stage 23.

| Check (run 14 Dec) | Result |
|---|---|
| Package `for_install/ncdot-traffic-incident-mapper_build_2026-12-14.skill` | sha256 `48e59b7a991296a7ba18f66e33a32f1a53019caa9a0ac9873d85c61470fdf8de`, 181,360 bytes, 56 files (rebuilt for L77, 15 Dec UTC, with §2 saying when 4326 is right; the L76 build `d7dab4be…` is in `superseded/` as `…_second.skill`, the first build `cf857577…`, 180,135 bytes, as `…_first.skill`; both selftests passed on each, run); every other file byte-identical to the 4 Dec package |
| Before the edit, the Project copy of the two files equalled the 4 Dec package's | yes |
| `locate.py selftest`, `ncdot_tim.py selftest` from the unpacked package | both SELFTEST PASSED |
| `checks/project_copy_to_2026-12-14.diff` | the whole text change |

## To install (Austin)
Upload `for_install/ncdot-traffic-incident-mapper_build_2026-12-14.skill` in claude.ai (Settings, Capabilities, Skills), replacing the 4 Dec build.

## Way back
The 4 Dec package stays at `proposed/skill_build_2026-12-04/for_install/`; `patch -R -p1` with `checks/project_copy_to_2026-12-14.diff` from `skill/` (paths `before/`, `after/`) restores the Project copy.
