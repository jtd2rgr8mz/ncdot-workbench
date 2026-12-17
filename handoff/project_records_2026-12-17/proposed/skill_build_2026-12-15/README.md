BUILT 15 Dec 2026 (ledger L83, L84). The Project's reference copy `skill/ncdot-traffic-incident-mapper/` holds these four files. INSTALLED 15 Dec: Installed by Austin 15 Dec ("Done! Uploaded", 3:27 PM ET); the installed copy synced to a session at 20:27 UTC has tree `e7c286021e92`, 56 files, equal to the package (run, `proposed/skill_build_2026-11-27/scripts/tree_hash.py`; ledger L85). It replaced the 4 Dec build; the 14 Dec package (`48e59b7a…`) was never uploaded.

# Skill build of 15 Dec 2026: scenarios placed from NCDOT's signs; gaps are Claude-review questions

Text only. Base: the 14 Dec package `48e59b7a…`. Four files change; every other entry is byte-identical, with the same order and attributes:
- `SKILL.md`: stages 7-9 text (Claude-review questions first, never a route failure), the files paragraph (the current course lists are on workbench 1.9.6), and the stage list through Stage 25.
- `references/diversion-method.md`: the objective and "Claude review, then the reviewer" (the sources to check for each kind of question, and the three outcomes), and "Where the tools stand" brought to 15 Dec, with the 27 Nov state kept as the record.
- `references/process-history.md`: Stage 25.
- `references/scenario-check-2026-11-02.md`: positions from NCDOT's mile-marker signs for #1, 2, 3, 5, 6, 7, 8 (device values kept); #5 is no longer APPROXIMATE.

| Check (run 15 Dec) | Result |
|---|---|
| Package `for_install/ncdot-traffic-incident-mapper_build_2026-12-15.skill` | sha256 `4e2dc618183b027cc4f9de73fa08751e9ab04a9b87335140e010ed5a701679c7`, 184,591 bytes, 56 files |
| `locate.py selftest`, `ncdot_tim.py selftest` from the unpacked package | both SELFTEST PASSED |
| `checks/package_2026-12-14_to_2026-12-15.diff` | the whole change: four files |

## To install (Austin)
Done 15 Dec (above). To install again: upload `for_install/ncdot-traffic-incident-mapper_build_2026-12-15.skill` in claude.ai (Settings, Capabilities, Skills), replacing the installed build.

## Way back
The 14 Dec package stays in `proposed/skill_build_2026-12-14/for_install/`. To restore the Project copy, run `patch -R -p1` with `checks/package_2026-12-14_to_2026-12-15.diff` inside `skill/` (the diff's paths start with `sk/` and `sk2/`, one level up).
