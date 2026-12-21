# Testing the NCDOT tools: protocol, channels, grading, reporting

Use this when the job is "test the tools", "finish the tests", "check this service still works", or as the first step
before relying on any tool output for a plan.

## 1. Generate the plan
```
python3 scripts/ncdot_tim.py testplan --lat <lat> --lon <lon> [--xy X Y] \
    [--county Mecklenburg --route-class Interstate --route-number 77 --qualifier "Normal Route"] \
    [--snapped X Y] [--buffer-ft 500] [--extent-ft 6000]
```
- `--xy` keeps everything on the exact EPSG 2264 input point. Lat/lon rounded to 6 decimals is only good to ~0.4 ft,
  which is why converting 35.121944, -80.919724 gives a 24.43 ft distance while the tool reported 24.53 from x 1426002,
  y 504859. Use the coordinates the other tools used.
- Run T3 (Identify Route Milepost) first, then rerun `testplan` with `--snapped` from its result to get T6.

Tests: T0 discovery, T1 project, T2 buffer, T3 Identify Route Milepost (async), T4 Return Route (async), T5 layout
templates, T6 distance, T7 bare PNG export, T8 Letter landscape PDF export. Extend with the label/declutter/ITS maps
(SKILL.md jobs 4-6, make and read a map) when the user wants the cartography tested too.

## 2. Send each request on the right channel
`testplan` labels each test:
- **cloud fetcher OK** (≤ ~240 chars; measured 2026-11-02, previously given as ~260): WebFetch works. Async jobs: poll with a changing dummy parameter (`&_=2`)
  because fetched URLs are cached for 15 minutes.
- **browser GET** (≤ ~3,000 chars): built-in browser, or the user pastes it.
- **browser HTML form (POST)**: open the task's HTML page (`.../execute` or `.../submitJob`), paste each parameter in
  its field. For printing set **Format** (output file type) and, separately, the response-format dropdown to JSON.

If an instruction says which browser to use, use only that one; if it is unavailable, say so and stop. Never re-send a
refused cloud fetch through curl or a script.

## 3. Grade
Save each raw response to a file and run `python3 scripts/ncdot_tim.py check <kind> <file> [--expect ...]`:
| kind | passes when |
|---|---|
| distance | `distance` within `--tol` (default 0.05 ft) of `--expect` |
| project | point within `--tol` ft of `--expect X Y` (use `--tol 5`; datum handling may shift it) |
| buffer | polygon area within 2 % of pi r^2 |
| gpjob | `esriJobSucceeded` (running = PENDING, not FAIL) |
| milepost / route | at least one feature; prints RouteID, Milepost/MEAS, Distance, snapped x/y |
| layouts | a non-empty template list |
| export | an Output_File URL with the requested extension; flags the default-PDF mistake |

Then do the checks a script cannot:
- Open every exported file. Render PDFs (`pdftoppm -r 100 -png file.pdf out`) and look at them. Describe what is there.
- Compare the `_ags_` id in the file name with the job response.
- Compute real ground coverage (aspect padding, layout scale) and say whether it matches what was asked.
- Cross-check tools against each other: T6 distance should equal T3's Distance; the T3 snapped point should sit
  between the right milepost ticks on a mileposts map.

## 4. Report
For each test: exact inputs, the raw response (or its key fields), PASS / FAIL / PENDING against the expected result,
and for exports the output URLs and a description of the image. Then, kept separate:
- **Seen** (what you directly looked at; note if the user ran it and pasted it),
- **Computed** (tool and script results),
- **Inferred** (everything else).
In an unattended run, send one notification with the outcome and the single most important finding; if the run could
not proceed (no browser, access denied), notify that, with the fix, and stop.
