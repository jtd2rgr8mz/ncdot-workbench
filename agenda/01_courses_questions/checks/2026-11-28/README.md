# Checks of 28 Nov 2026: the inputs against this repo

These checks ran before anything was changed for agenda item 1, on `main` at `972239b` (US Eastern evening of 28 Nov).

1. `npm run build`, then `python3 inputs/patch_193.py workbench/dist/ncdot_detour_workbench.html out_193.html`. The patch applied all 8 edits; the input page was `3afd100c…` and the patched page `ca36a22e…` (835,902 bytes).
2. `node probe_ids.js out_193.html > runs_scenario1.json`. These are the 198 runs the patched page builds for scenario 1. Every row (id, route, street, segments, feet, shape) equals the matching run in `inputs/wake_i40_roadway_maps.html`, 198 of 198.
3. `node probe_runs.js out_193.html > questions_and_runs.json`. For each question on scenario 1's two courses, this records the two runs it sits between, whether each ends at or passes through the junction, and how many runs meet there. The page reported no errors, and the Data tab showed the run picker.

Both probes block every outside request, so they run offline. Run them from the repository root with Playwright available, as the tests are.
