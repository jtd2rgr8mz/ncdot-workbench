# Skill build of 15 Dec 2026, second package ("15b"): the OI/OO correction and workbench 1.9.7 (ledger L87, L88)

INSTALLED 15 Dec 2026, 5:13 PM ET (ledger L90): Austin uploaded it in claude.ai, replacing the 15 Dec build; the synced copy's tree is `e4ea086c837d`, 56 files, no file different from the package (run with `tree_hash.py` and `diff -rq`)
(`proposed/skill_build_2026-12-15/`, `4e2dc618…`, installed 15 Dec, L85). After the upload, check that the installed
tree is `e4ea086c837d` (`proposed/skill_build_2026-11-27/scripts/tree_hash.py`).

| | |
|---|---|
| Package `for_install/ncdot-traffic-incident-mapper_build_2026-12-15b.skill` | sha256 `3716e20e3c17be836f1d6c45c545b43083733e1802ac8ea33b60fc315b6b337b`, 185,442 bytes, 56 files, tree `e4ea086c837d` |
| Built from | the 15 Dec package, unpacked, with three files taken from the Project's reference copy `skill/ncdot-traffic-incident-mapper/` |
| Changed | `references/diversion-method.md`: RoadData 16's `OI`/`OO` are Oneway Inventory and Oneway Opposite, the carriageway (L87; my own error of earlier on 15 Dec); "Where the tools stand": workbench 1.9.7 and the course lists (L88). `references/process-history.md`: Stage 26. `SKILL.md`: the stage list names Stage 26. |
| Not changed | every script and fixture; entry order and dates of the 15 Dec package kept |
| Checks (run) | `diff -ruN` of the two unpacked packages is `checks/package_2026-12-15_to_2026-12-15b.diff` (three files); every `.md` and `.py` of the package equals the reference copy; `locate.py selftest` and `ncdot_tim.py selftest` pass |

Way back: reinstall the 15 Dec package; to restore the reference copy, `patch -R -p1` with the diff inside a folder
holding `old/` and `new/` copies, or use `proposed/_history/2026-12-15_oi_oo_codes.diff` and
`proposed/_history/2026-12-15_claude_review_1.9.7.diff`.
