# Skill build 16b (16 Dec 2026 ET): the geometry map's form as choice lists (ledger L97)

**Awaits upload by Austin:** in claude.ai, upload `for_install/ncdot-traffic-incident-mapper_build_2026-12-16b.skill`
in place of the installed 16 Dec build (`proposed/skill_build_2026-12-16/`, `fffc3c46…`, L96; installed: the synced
copy had tree `29a58608a036` on 17 Dec 03:10 UTC, run). After the upload, check that the installed tree is
`230770dd030d` (`python3 -I -B proposed/skill_build_2026-11-27/scripts/tree_hash.py <synced skill folder>`).

| | |
|---|---|
| Package `for_install/ncdot-traffic-incident-mapper_build_2026-12-16b.skill` | sha256 `93db7288331d94747283be5cb2050762db74fb50ce7148fcb9d4e5118134afaa`, 378,605 bytes, 59 files, tree `230770dd030d` |
| Built from | The 16 Dec package, with the entry order and dates kept. Three files were taken from the Project's reference copy `skill/ncdot-traffic-incident-mapper/`. |
| Changed | `assets/ncdot_geometry_map_offline.html`: the geometry map `f6011b41…` (the Project's working copy, L97). `SKILL.md` Stage 1: the form's lists. `references/process-history.md` Stage 29: the 16b note. |
| Not changed | Every script, fixture and other reference |
| Checks (run) | `checks/package_2026-12-16_to_2026-12-16b.diff` (three files). Every file of the reference copy equals the package's. `ncdot_tim.py selftest` and `locate.py selftest` pass in the unpacked package. |

Way back: reinstall the 16 Dec package. To restore the reference copy, run `patch -R -p1` with
`proposed/_history/2026-12-17_geometry_map_form_lists.diff`.
