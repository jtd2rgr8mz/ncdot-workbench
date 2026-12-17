# Skill build of 15 Dec 2026, third package ("15c"): Identify Route Milepost answers graded against the event (ledger L93)

**Superseded before upload by 15d** (`proposed/skill_build_2026-12-15d/`, ledger L94), which holds all of 15c. Upload 15d, not this package.

Not installed yet: Austin uploads `for_install/ncdot-traffic-incident-mapper_build_2026-12-15c.skill` in claude.ai, in
place of the 15b build (`proposed/skill_build_2026-12-15b/`, `3716e20e…`, installed 15 Dec, L90). After the upload,
check that the installed tree is `63c74f452b11` (`proposed/skill_build_2026-11-27/scripts/tree_hash.py`).

| | |
|---|---|
| Package `for_install/ncdot-traffic-incident-mapper_build_2026-12-15c.skill` | sha256 `8b04f2ec657267df396eabb81206f41eb2daa1db6679bf25fef751e7220e9227`, 191,444 bytes, 57 files, tree `63c74f452b11` |
| Built from | the 15b package, unpacked, with five files taken from the Project's reference copy `skill/ncdot-traffic-incident-mapper/` and one new fixture; entry order and dates of the 15b package kept, the new fixture added at the end |
| Changed | `scripts/ncdot_tim.py`: `check milepost <results.json> --expect-route I-77 --expect-dir S` grades each answer of the Identify Route Milepost tool against the road and direction the event names, and fails a ramp, another road, the other carriageway, or empty segment fields (a multi-point job); `route_label`; T3's note; seven selftest checks. `scripts/fixtures/milepost_events_2026-12-15.json` (new): six of the tool's own answers cut by script from the L92 run. `references/ncdot-services.md` §1 and new §10. `references/incident-playbook.md` step 2. `SKILL.md` Stage 3. `references/process-history.md` Stage 27 |
| Not changed | every other script and fixture |
| Checks (run) | `diff -ruN` of the two unpacked packages is `checks/package_2026-12-15b_to_2026-12-15c.diff` (six files); every `.md` and `.py` of the package equals the reference copy; `ncdot_tim.py selftest` and `locate.py selftest` pass in the unpacked package; the new check run over all 27 answers of the L92 run passes 23 and fails the same four the test found (#3 ramp, #8 other carriageway, #15 US-29, #17 US-264) |

Way back: reinstall the 15b package; to restore the reference copy, `patch -R -p1` with
`proposed/_history/2026-12-15_milepost_findings_applied.diff`.
