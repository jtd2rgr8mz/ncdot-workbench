# Skill build 18 Dec 2026: the workbench in the skill, and NCDOT's truck restriction sources (ledger L104)

**SUPERSEDED, NEVER UPLOADED. Do not install this package.** Austin, 18 Dec 2026, 6:10 PM ET, set the rule that the
skill and the workbench are two separate products (index rule 8, ledger L105), which reverses his 9:46 AM "The skill
must include it". Build 18b (`proposed/skill_build_2026-12-18b/`, `00407acc…`) is this build without the workbench
page and without the text that made the skill depend on the workbench; it is the one to upload. The package below was
moved from `for_install/` to `superseded_do_not_install/`. The rest of this README is the record of 18 Dec morning.

**Was to be uploaded (no longer):** in claude.ai, upload `superseded_do_not_install/ncdot-traffic-incident-mapper_build_2026-12-18.skill` in
place of the installed 16 Dec build (`proposed/skill_build_2026-12-16/`, `fffc3c46…`; the synced copy had tree
`29a58608a036` on 18 Dec 15:00 UTC, run). It also replaces the 16b package (`93db7288…`, L97), which was never uploaded:
everything in 16b is in this build. After the upload, check that the installed tree is `a902cf07465b`
(`python3 -I -B proposed/skill_build_2026-11-27/scripts/tree_hash.py <synced skill folder>`).

Austin, 18 Dec 2026, 9:46 AM ET: "The skill must include it" (workbench 1.9.8, L103; built here with 1.9.9, L104).

| | |
|---|---|
| Package `superseded_do_not_install/ncdot-traffic-incident-mapper_build_2026-12-18.skill` | sha256 `aaf742bf8eacec3c1b8c1a529204b14ff6ad4eab83ca20373a8e927cf2cda472`, 9,656,441 bytes, 60 entries, tree `a902cf07465b` |
| Built from | The 16b package, entry order and dates kept for unchanged entries, by `scripts/build_2026_12_18.py` (each text replacement must match once) |
| Added | `assets/ncdot_detour_workbench.html`: workbench 1.9.9, `e4f324b1…`, 12,839,630 bytes, the Project's working copy byte for byte (run) |
| Changed (text) | `SKILL.md` (the detour paragraph names the page in `assets/`; stage list 30); `references/diversion-method.md` ("Where the tools stand" brought to 18 Dec with 1.9.8 and 1.9.9; truck restrictions no longer "not in the data"; the *Trucks* sources); `references/incident-playbook.md` (trucks); `references/ncdot-services.md` (new "Truck restrictions" section); `references/process-history.md` (Stage 30) |
| Not changed | Every script, fixture and other reference; the geometry map (`f6011b41…`, as in 16b) |
| Checks (run) | `checks/package_2026-12-16b_to_2026-12-18.diff` (text files; the page is new). `checks/installed_2026-12-16_vs_2026-12-18.txt`: against the installed copy, the same five text files differ, the geometry map differs (16b's form lists, L97) and the workbench page is new. `ncdot_tim.py selftest` and `locate.py selftest` pass in the unpacked package. The Project's reference copy `skill/ncdot-traffic-incident-mapper/` equals the package in every file it holds. |

Size: the page makes the package 9.7 MB (16b: 0.38 MB). claude.ai's skill size limit was not confirmed (inferred risk);
if the upload is refused, say so and a package without the page can be built from the same script.

Way back: reinstall the 16 Dec package (or upload 16b). To restore the reference copy, run `patch -R -p1` with
`proposed/_history/2026-12-18_truck_restrictions.diff` and delete `assets/ncdot_detour_workbench.html` from it.
