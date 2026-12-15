Status, 11 Dec 2026 8:21 AM ET: INSTALLED by Austin (ledger L67); the installed skill matches `for_install/` byte for byte.

# PROPOSED, NOT IN FORCE: plot command for the polyline-codec skill (11 Dec 2026)

Austin, 11 Dec 2026 8:03 AM ET: "Visually map/plot the polyline. You may need to expand functionality."

## What it adds
`scripts/plot_polyline.py` and `scripts/test_plot_polyline.py` (standard library only), and a SKILL.md section
"Plotting". The other four scripts are byte-identical to the installed skill (installed 11 Dec, ledger L65).
- SVG: the line, its vertices, labelled start/end, legend, scale bar, north arrow; optional Esri source vertices.
- Frame 2264 (NC State Plane via ncdot_bridge.py, to scale in grid feet) or local (approximate, outside NC).
- HTML with NCDOT's own map behind the line (`--basemap ncdot`): MapServer export of State Maintained Roads and
  Milepost Hatching for the plot's extent, placed by the extent NCDOT returns.

## Files
- `for_install/polyline-codec_plot_2026-12-11.skill` (sha256 `61e0f036…`); unzipped in `for_install/polyline-codec/`.
  SKILL.md `911b8fd7…`, plot_polyline.py `35c20457…`, test_plot_polyline.py `a9b00a0c…`.
- `skill_md.diff`: installed SKILL.md (`34453d0c…`) -> proposed.
- The plots of Austin's URL: `/mnt/project-files/polyline_plots_2026-12-11/` (outside `knowledge/`).

## Checks (run 11 Dec 2026)
- test_plot_polyline.py 15 of 15: frame choice, to scale (pixel length x ft/px = planar length within 0.04 ft on the
  test path), north up, refusals (outside NC for 2264, basemap without HTML or 2264, truncated string, names, empty).
- test_polyline_codec.py and test_ncdot_bridge.py pass with the new files in place.
- Live, desktop browser: the HTML page for Austin's URL loaded both NCDOT layers; drawn extent off by 0.22 px
  (the map height rounds to whole pixels). The line lies on NCDOT's route RST-4619 "N I-77 Welcome Center Ra"
  (RouteID 81004619060, BeginMp1 0, EndMp1 0.509), found by roads-layer queries at four vertices, 15 ft tolerance;
  the polyline's planar length 2,684.81 ft = 0.5085 mi agrees with that EndMp1.

## Way back
Not installed. After installing: reinstall `proposed/polyline_ncdot_bridge_2026-12-10/for_install/` (`7ae7abe5…`).
