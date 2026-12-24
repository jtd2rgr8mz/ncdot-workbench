# The claude.ai project's records, copied on 23 Dec 2026

Byte-for-byte copies of the claude.ai project "transport" files that the fifth handoff (`../README.md` section 9, decision D46) brought, taken on 23 Dec 2026 with the project's ledger at row L134. `SHA256SUMS` lists each file's checksum except this README's; checked against the project's own files after copying, every one equal (run, `sha256sum -c` from the project's `knowledge/` folder). Like the earlier records folders beside it, all unchanged, these are records, not working copies: the tools themselves are in this repository's tool folders (`../TOOLS.md`).

Read them as `../project_records/README.md` says: paths inside them are the project's paths under its `knowledge/` folder (`../RECONCILIATION.md` sections 4 and 6 to 9 map them to this repository); "working copy", "current" and "in force" mean the project's state on 23 Dec; "Austin" is the user; "L<n>" is a row of the project's ledger and "D<n>" a decision of this repository.

| File | What it is |
|---|---|
| `claude/index.md` | The project's index on 23 Dec: every tool's working copy, version, checksum and history, the proposals, findings and open items |
| `proposed/LEDGER.md` | Every decision on a proposal, L1 to L134, and the list of undo diffs (`proposed/_history/`, kept in the project) |
| `claude/ncdot_route_data_ways_of_working.md` | The standing rules for NCDOT route data, now rules 1 to 33 (29 to 33 are new since 20 Dec: tests that wait for what they check, the GeoJSON export and its drawing styles, the wording of a ramp, failed look-ups). Read before any work on routes, mileposts or concurrencies |
| `proposed/geojson_export_2026-12-21/` (whole) | Workbench 1.9.18 and the incident log's GeoJSON export (L132): what each file holds, its checks, and samples |
| `proposed/geojson_styles_2026-12-22/` (whole) | Workbench 1.9.19, the incident log `2d92342b…` and the geometry map `66633e57…` (L133): the table of icons and colors, its checks, samples, and the geometry map's test |
| `proposed/workbench_1.9.20_2026-12-23/README.md` | Workbench 1.9.20 (L134): ramp wording, failed look-ups, detours that share a road |

Left out (in the project's files): the earlier tool copies in `tool_versions/`, the undo diffs, the dashboard's data, the standalone source zip, and `../TOOLS.md` section B.
