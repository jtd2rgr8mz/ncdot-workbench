# Skill build of 16 Dec 2026: Return Route's codes, and the geometry map as the test page (ledger L96)

**Installed by Austin** (the synced copy had tree `29a58608a036`, 59 files, on 17 Dec 03:10 UTC, run; superseded by 16b, L97). Before the upload: in claude.ai, upload `for_install/ncdot-traffic-incident-mapper_build_2026-12-16.skill`
in place of the installed 15d build (`proposed/skill_build_2026-12-15d/`, `fa06f67e…`, L94, installed L95). After the
upload, check that the installed tree is `29a58608a036`
(`python3 -I -B proposed/skill_build_2026-11-27/scripts/tree_hash.py <synced skill folder>`).

| | |
|---|---|
| Package `for_install/ncdot-traffic-incident-mapper_build_2026-12-16.skill` | sha256 `fffc3c4660275f2f507333591c33c1375662036bd6279cb792c6f174069c7516`, 374,927 bytes, 59 files, tree `29a58608a036` |
| Built from | The 15d package. Five files were taken from the Project's reference copy `skill/ncdot-traffic-incident-mapper/`, and one new file was added at the end. The entry order and dates of the 15d package are kept; the new entry is dated 16 Dec. |
| Changed | `scripts/ncdot_tim.py`: the codes the Return Route tool sends for each class and qualifier choice (`ROUTE_CLASS_CODE`, `ROUTE_QUAL_CODE`), `route_sql` (reads the SQL line in a job's messages), `sql_against`, `check gpjob <status.json> --expect-request 'County\|Class\|Number\|Qualifier'` (fails when the job searched other codes than asked), T4's note, and three selftest checks. `references/ncdot-services.md` §9 (the codes, qualified routes work, and the ramp proof of 16 Dec, which replaces a 30 Oct test and a 10 Nov note that had not been rechecked) and §11 (the roads layer gives the same measure). `references/incident-playbook.md` step 2. `SKILL.md` Stage 1 (the geometry map as the visual tool-test page), Stage 3 (the SQL check), and the stage list. `references/process-history.md` Stage 29. New: `assets/ncdot_geometry_map_offline.html`, the geometry map `b11ef889…` (equal to the Project's working copy `geometry_map/ncdot_geometry_map_offline.html`). |
| Not changed | Every other script and fixture |
| Checks (run) | `diff -ruN` of the 15d and 16 Dec packages, unpacked, is `checks/package_2026-12-15d_to_2026-12-16.diff` (six files; most of its size is the new map). Every file of the reference copy equals the package's. `ncdot_tim.py selftest` and `locate.py selftest` pass in the unpacked package. |

Evidence: `proposed/return_route_events_2026-12-15/data/return_route_codes_2026-12-15.json` (one Return Route job per
choice, read 16 Dec 01:41 UTC) and `data/roads_layer_measure_check_2026-12-16.json` (42 of 42 spots).

Way back: reinstall the 15d package. To restore the reference copy, run `patch -R -p1` with
`proposed/_history/2026-12-16_return_route_codes.diff`.
