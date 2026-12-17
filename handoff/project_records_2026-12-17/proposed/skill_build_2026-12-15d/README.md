# Skill build of 15 Dec 2026, fourth package ("15d"): Return Route with Identify Route Milepost (ledger L94)

**Installed by Austin 15 Dec ("I've updated the skill", 7:41 PM ET; ledger L95):** the synced installed copy has tree
`43c38930c0ef`, 58 files, equal to this package (run, `tree_hash.py`). Before the upload: Austin uploads `for_install/ncdot-traffic-incident-mapper_build_2026-12-15d.skill` in claude.ai, in
place of the installed 15b build (`proposed/skill_build_2026-12-15b/`, `3716e20e…`, L90). 15d supersedes the 15c
package (`proposed/skill_build_2026-12-15c/`, `8b04f2ec…`, L93), which was never uploaded: 15d holds all of 15c. After
the upload, check that the installed tree is `43c38930c0ef` (`proposed/skill_build_2026-11-27/scripts/tree_hash.py`).

| | |
|---|---|
| Package `for_install/ncdot-traffic-incident-mapper_build_2026-12-15d.skill` | sha256 `fa06f67ef9a4817ba7b56789e17f950eae7d64b9936776e5690bc663f385ad04`, 201,561 bytes, 58 files, tree `43c38930c0ef` |
| Built from | The 15c package, unpacked. Five files were taken from the Project's reference copy `skill/ncdot-traffic-incident-mapper/`, and one new fixture was added. The entry order and dates of the 15c package are kept, and the new fixture is added at the end. |
| Changed | `scripts/ncdot_tim.py`: new `snap <results.json> --x X --y Y` projects a point onto a Return Route result read with `returnM=true`. It prints the distance and measure on each carriageway, refuses a point more than 100 ft away, and prints the milepost-tool request for each carriageway. Also `route_snap`, `snap_report`, T4's note, and five selftest checks. `scripts/fixtures/return_route_events_2026-12-15.json` (new): three Return Route results cut by script from the L94 run, with the milepost tool's answers at the projected spots. `references/ncdot-services.md`: §1, §9 (measures with `returnM=true`) and new §11. `references/incident-playbook.md`: step 2. `SKILL.md`: Stage 3. `references/process-history.md`: Stage 28. |
| Not changed | Every other script and fixture |
| Checks (run) | `diff -ruN` of the 15c and 15d packages, unpacked, is `checks/package_2026-12-15c_to_2026-12-15d.diff` (six files). Every `.md` and `.py` in the package equals the reference copy. `ncdot_tim.py selftest` and `locate.py selftest` pass in the unpacked package. |

Way back: reinstall the 15b package, or use 15c for its L93 check alone. To restore the reference copy, run `patch -R -p1`
with `proposed/_history/2026-12-15_return_route_events.diff`.
