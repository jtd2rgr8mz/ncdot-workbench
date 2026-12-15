# The claude.ai project's records, copied on 15 Dec 2026

Byte-for-byte copies of the claude.ai project "transport" files that the second handoff (`../README.md` section 6, decision D42) brought, taken on 15 Dec 2026 with the project's ledger at row L80. `SHA256SUMS` lists each file's checksum, which equalled the project file's when copied (run). Like `../project_records/` (the 10 Dec copies, unchanged), these are records: they are not edited here.

Read them as `../project_records/README.md` says: paths inside them are the project's paths under its `knowledge/` folder (`../RECONCILIATION.md` sections 4 and 6 map them); "working copy", "current" and "in force" mean the project's state on 15 Dec; "Austin" is the user; "L<n>" is a row of the project's ledger and "D<n>" a decision of this repository.

| File | What it is |
|---|---|
| `claude/index.md` | The project's index on 15 Dec: every tool's working copy, version, checksum and history, the proposals, findings and open items |
| `proposed/LEDGER.md` | Every decision on a proposal, L1 to L80 |
| `unified/README.md` | Workbench builds 1.8.4 to 1.9.5 |
| `claude/ncdot_route_data_ways_of_working.md` | The standing rules for NCDOT route data (L76, L77): 4269 or 2264, not 4326; both carriageways on concurrencies; offsets within one pull are not projection; qualifier and inventory; examples as methods; feature geometry for handoffs; sign anchors. Read before any work on routes, mileposts or concurrencies |
| `proposed/polyline_ncdot_bridge_2026-12-10/README.md`, `proposed/polyline_plot_2026-12-11/README.md` | The polyline-codec skill joined to NCDOT's ArcGIS server, and its plot command (L64 to L67, installed in the user's account; that skill is not in this repository) |
| `proposed/route_movement_evidence_2026-12-14/README.md` | Route evidence, movement evidence and interchange notes kept apart (L68: workbench 1.9.3, incident log `a7ba5143…`) |
| `proposed/erm_logging_fullrow_2026-12-14/README.md` | Proposal, not in force (L69) |
| `proposed/live_data_review_2026-12-14/README.md` | Which embedded data should stay and which should be fetched live; every source tested from the built-in browser (L70, L71) |
| `proposed/interstate_route_segments_2026-12-14/README.md` | NCDOT's 170 interstate county routes, the gis11 sweep, mile-marker signs and route junctions (L72 to L76) |
| `proposed/skill_build_2026-12-14/README.md` | The skill build of 14 Dec, awaiting upload |
| `proposed/workbench_1.9.5_2026-12-15/README.md`, `README_1.9.5.md` | Workbench 1.9.5: the change, its checks, the rollback (L79, L80) |
| `proposed/embedded_routing_network_2026-12-15/README.md` | The plan for the apps' embedded routing network, the pilot and the checks (L78) |
| `proposed/embedded_routing_network_2026-12-15/full_pull/network_store_2026-12-15.json.gz` | The full store of 15 Dec (sha256 `9e9340f9…`, 11.9 MB): roads within 8.5 mi of every interstate, the ICM freeways and routes, every primary-class piece statewide (324,311), all 7,666 devices, 14,372 structures. `scripts/make_network_embed.py` cuts the workbench's `network_store.b64` from it; decoding needs `pilot/compact.py` |
| `proposed/embedded_routing_network_2026-12-15/full_pull/*.py`, `*.js`, `*_output.txt`, `parts_manifest.json`, `checks/` | How the store was pulled (in a browser, from gis11), reassembled and checked against live NCDOT (checks 1 to 4), with each script's output |

Left out (in the project's files): `../TOOLS.md` section B.
