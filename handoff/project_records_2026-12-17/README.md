# The claude.ai project's records, copied on 17 Dec 2026

Byte-for-byte copies of the claude.ai project "transport" files that the third handoff (`../README.md` section 7, decision D43) brought, taken on 17 Dec 2026 with the project's ledger at row L100. `SHA256SUMS` lists each file's checksum, which equalled the project file's when copied (run). Like `../project_records/` (10 Dec) and `../project_records_2026-12-15/` (15 Dec), both unchanged, these are records: they are not edited here.

Read them as `../project_records/README.md` says: paths inside them are the project's paths under its `knowledge/` folder (`../RECONCILIATION.md` sections 4, 6 and 7 map them to this repository); "working copy", "current" and "in force" mean the project's state on 17 Dec; "Austin" is the user; "L<n>" is a row of the project's ledger and "D<n>" a decision of this repository.

| File | What it is |
|---|---|
| `claude/index.md` | The project's index on 17 Dec: every tool's working copy, version, checksum and history, the proposals, findings and open items. Its header line lists every change from L83 to L100 |
| `proposed/LEDGER.md` | Every decision on a proposal, L1 to L100, and the list of undo diffs (`proposed/_history/`, kept in the project) |
| `claude/ncdot_route_data_ways_of_working.md` | The standing rules for NCDOT route data, now rules 1 to 16 (9 to 16 are new since 15 Dec: positions from mile-marker signs, Claude-review questions, read a field's domain, a junction in the data is a claim about the ground, rest areas, Identify Route Milepost, Return Route, Return Route's codes). Read before any work on routes, mileposts or concurrencies |
| `unified/README.md` | Workbench builds 1.8.4 to 1.9.7 |
| `proposed/scenario_positions_from_signs_2026-12-15/` | Workbench 1.9.6 (L83): the scenarios placed at NCDOT's mile-marker signs; README, the source diff from 1.9.5, the scripts and their outputs |
| `proposed/claude_review_2026-12-15/` | Workbench 1.9.7 (L88, L89): the Claude-review questions of the lead courses, the two ramps that crossed a road on a bridge, the ramp-contact list of the ten networks; README, the source diff from 1.9.6, scripts and outputs |
| `proposed/identify_route_milepost_events_2026-12-15/` | The test of NCDOT's Identify Route Milepost tool on 27 live DriveNC events (L92, L93); README, `results.csv`, the stored run (`data/run_2026-12-15.json`), the summary script |
| `proposed/return_route_events_2026-12-15/` | The test of NCDOT's Return Route tool on the same events and the two tools together (L94 to L97); README, `results.csv`, the stored runs and codes in `data/`, and `tests/geometry_map_place.test.js`, the geometry map's offline test, which `npm test` runs from here (it reads `data/` and `../identify_route_milepost_events_2026-12-15/data/`) |
| `proposed/incident_log_05a421fa_review_2026-12-17/README.md`, `vs_12b683b8.diff` | The review of the incident log copy the user sent on 17 Dec (L99): what was taken, what was left out and why. The user's page itself (`tmc_incident_log_05a421fa.html`, 356,179 bytes) is not copied; the diff shows all of its changes against the build it came from |
| `proposed/skill_build_2026-12-15/README.md` to `proposed/skill_build_2026-12-16b/README.md` (six) | The skill builds 15, 15b, 15c, 15d, 16 and 16b: what each changed, its checks, its install state. The packages themselves stay in the project; the files of the 16b package are `../../skill/ncdot-traffic-incident-mapper/` |

Left out (in the project's files): `../TOOLS.md` section B.
