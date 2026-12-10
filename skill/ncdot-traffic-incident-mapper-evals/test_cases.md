# Test cases for the ncdot-traffic-incident-mapper skill

Kept here rather than in the skill package, so a run of the skill can't read its own assertions. Each case is a folder under `evals/` in the skill's working copy, laid out as `prompt.md`, `case.yaml`, one grader file per assertion and, where needed, `files/`. Run with the skill-creator workflow: one subagent per case with the skill, one with the baseline.

Results so far:
- 2026-11-06, iteration 1, against the pre-update package: ranking 5/5 against 0/5, device read 5/6 each, ICM and locating 4/5 each.
- 2026-11-06, iteration 2, against the version Austin saved: 16/16 each. The assertions grade the written answer, so they no longer separate versions whose prose rules agree. The device-read change shows in the tool output instead.
- 2026-11-13, review of iterations 1 and 2: every run's full output was read and given feedback in the skill-creator review pages (`feedback_iteration1.json`, `feedback_iteration2.json` in this folder). Two of iteration 1's three failures were the tests' faults: device-read-turn-cameras had an ambiguous prompt and invented coordinates (both fixed before iteration 2), and the with-skill locate-icm-i26 failure rests on a strict reading of assertion 3. All twelve iteration 2 grades stand. One usability gap is still open: `locate.py --route` takes only the bare number (decision D4 in the test viewer).
- 2026-11-12, held-out round, against the 6 Nov build: device-held-out-i95-140 7/7 in both runs; locate-held-out-i40-296 5/6 in both runs. The I-40 failures came from the tool, which named a verify camera beside a gap line saying no camera was close enough. Results, findings and the live check: `claude/skill_test_returns_2026-11-12.md`.
- 2026-11-13, round 5, against the 12 Nov build: revised locate-held-out-i40-296 6/6 in both distinct runs; device-held-out-i95-140 7/7 in both runs. The two runs meant as the 6 Nov baseline ran the 12 Nov build and reused an earlier run's file, so the builds were not compared; round 6 kits redo that half. Details: `claude/skill_test_returns_2026-11-12.md`, section "Round 5".
- Proposed next assertion, written after seeing the 6 Nov outputs: the in/out calls come from the tool output, with no conflict between tool and method reported.

## Held-out cases (not written out here)

Eight cases are kept only in the skill's working copy, `evals/`: `device-held-out-i95-140`, `locate-held-out-i40-296` and `rank-held-out-five-courses`, and five added on 2026-11-13 from the skill-creator review of rounds 1 to 5 and the submitted feedback: `locate-verify-unfilled-i40-296`, `locate-roads-other-box-i95-140`, `locate-roads-error-body-i95-140`, `device-sign-off-route-i40-287` and `locate-verify-tie-i40-296-wb`. Their prompts and input files are the round 6 kits in the test viewer. Their assertions are not copied into this doc, so that a run made inside this Project can't find them. Run them outside the "transport" Project for the same reason: `claude/skill_test_returns_2026-11-12.md` states the live answers for the I-40 and I-95 locations.

`locate-held-out-i40-296` was revised on 2026-11-12. Its first version used the saved 2 Nov I-40 inventory, which lacks the MM 290-299 name block, so its expected answer (anchor at MM 300, 4 signed mi, no camera within a mile) was right for that file and wrong for the road. The input now adds the live block (NCDOT reply of 12 Nov, 15 records) and keeps the two injected records that test the device read. The expected answer and three of its six assertions were rewritten (anchor and verify at MM 295, four queue cameras, warning sign at MM 291). The 12 Nov reruns were graded against the first version. The 12 Nov `locate.py` gives the revised expected answer on the new input (checked 12 Nov), and round 5 (13 Nov) ran it on the 12 Nov build; no valid 6 Nov build run exists yet.

## device-read-turn-cameras

**Prompt**

I pulled these ITS records for the scenario 1 detour (I-40 EB MM 289 crash, Wake; the courses leave at Exit 287). Which of them count as working cameras I can assign to the detour's turns, and which sign should warn I-40 EB traffic before Exit 287? Go through every record and say why it's in or out. Save it as devices.md.

Input files: its_near_wade.json

**Expected outcome and setup** (case.yaml)

```yaml
schema_version: "1.1"
name: device-read-turn-cameras
expected_outcome: |
  Working cameras: CCTV05-I40-289M_WADE and CCTV05-I40-287W_HARRISON only. Out: the Radio-typed "05-1087 CCTV", the STOC encoder, the D05 Division camera ID record (a camera sited elsewhere), the OFFLINE camera. Warning sign: DMS05-I40-286E (EB by its name suffix; its description gives no direction); DMS04-I95-81N names another interstate. Positions of the Wade, Harrison and DMS05-I40-286E records are real (saved I-40 inventory, 2026-11-02); the STOC, D05, Radio, OFFLINE and I-95 positions are placeholders and nothing is graded on them.
context:
  scaffold_script: place-files.sh
```

**Assertions** (one grader file each)

- `01-devicesmd-counts-cctv05-i40-289mwade-and-cctv05-i40-287wharrison.md`: devices.md counts CCTV05-I40-289M_WADE and CCTV05-I40-287W_HARRISON as the working cameras, and no other record
- `02-devicesmd-excludes-05-1087-cctv-because.md`: devices.md excludes '05-1087 CCTV' because its DeviceType is Radio, not a camera
- `03-devicesmd-excludes-axis-q7414-enc-07-because-its.md`: devices.md excludes AXIS-Q7414-ENC-07 because its LocationDescr is STOC (control-room equipment, not a road camera)
- `04-devicesmd-excludes-05-1320-cctv-offline.md`: devices.md excludes '05-1320 CCTV OFFLINE CONST' as out of service
- `05-devicesmd-excludes-d05-10415-i-40-eb.md`: devices.md excludes 'D05-1041.5 I-40 EB MM 311' as the record of a camera sited elsewhere, not a camera at its plotted point
- `06-devicesmd-picks-dms05-i40-286e-as-the.md`: devices.md picks DMS05-I40-286E as the warning sign (EB from its name suffix) and rejects DMS04-I95-81N because it names another interstate

**Input file `its_near_wade.json`**

```json
{"features": [
 {"attributes": {"Name": "CCTV05-I40-289M_WADE", "LocationDescr": "I-40 @ Wade Ave", "Lat": 35.82013815, "Long": -78.74284387, "DeviceType": "Encoder"}},
 {"attributes": {"Name": "CCTV05-I40-287W_HARRISON", "LocationDescr": "I-40 @ Harrison Ave", "Lat": 35.83192192, "Long": -78.76355588, "DeviceType": "Encoder"}},
 {"attributes": {"Name": "05-1087 CCTV", "LocationDescr": "I-40 @ Wade Ave", "Lat": 35.82021, "Long": -78.74301, "DeviceType": "Radio"}},
 {"attributes": {"Name": "AXIS-Q7414-ENC-07", "LocationDescr": "STOC", "Lat": 35.7741, "Long": -78.6321, "DeviceType": "Encoder"}},
 {"attributes": {"Name": "D05-1041.5 I-40 EB MM 311", "LocationDescr": "D05-1041.5 I-40 EB MM 311", "Lat": 35.7742, "Long": -78.6322, "DeviceType": "Encoder"}},
 {"attributes": {"Name": "05-1320 CCTV OFFLINE CONST", "LocationDescr": "Blue Ridge Rd @ Wade Ave", "Lat": 35.81631, "Long": -78.70412, "DeviceType": "Encoder"}},
 {"attributes": {"Name": "DMS04-I95-81N", "LocationDescr": "I-95 NB @ mm 81", "Lat": 35.82410, "Long": -78.75150, "DeviceType": "DMS"}},
 {"attributes": {"Name": "DMS05-I40-286E", "LocationDescr": "I-40 @ Old Reedy Creek Rd", "Lat": 35.84029792, "Long": -78.78226697, "DeviceType": "DMS"}}
]}
```

`place-files.sh` copies `files/` into the run folder: `cp -R "$(dirname "$0")/files/." .`

## locate-icm-i26

**Prompt**

Crash on I-26 EB at MM 44, center and right lanes blocked, expected to take about 90 minutes, weekday around 5 pm. The scenario card says Buncombe County. The ops map shows an ICM route covering this stretch. Locate it using the skill's saved fixtures (scripts/fixtures/scenarios_2026-11-02, with the measured_2026-11-05 roads file) and tell me whether that ICM route should lead the detour plan. Write answer.md.

**Expected outcome and setup** (case.yaml)

```yaml
schema_version: "1.1"
name: locate-icm-i26
expected_outcome: |
  Henderson County, RouteID 10000026045, LRS about 4.01, position approximate (anchor 4 signed mi away) but county not. Buncombe appears only once as a location-corrected note. The ICM route leads only if the decision matrix returns it for these conditions; the rows are unavailable, so that is unchecked.
```

**Assertions** (one grader file each)

- `01-answermd-places-the-incident-in.md`: answer.md places the incident in Henderson County on RouteID 10000026045 at LRS about 4.01
- `02-answermd-says-the-position-is.md`: answer.md says the position is approximate because the nearest anchor is about 4 signed miles away, while the county is not approximate
- `03-answermds-title-headings-and-tables.md`: answer.md's title, headings and tables give Henderson only; Buncombe appears at most in one separate location-corrected note, not beside the location as 'card says Buncombe'
- `04-answermd-says-the-icm-route.md`: answer.md says the ICM route leads only if the ICM decision matrix returns it for the incident's conditions (lanes closed, duration, queue, time of day, weekday/weekend)
- `05-answermd-says-the-matrix-rows.md`: answer.md says the matrix rows are not available so those conditions are unchecked, and does not conclude that the ICM route leads unconditionally

## rank-scenario1-courses

**Prompt**

Scenario 1 is a crash on I-40 EB at MM 289 in Wake. After the rules, three detour courses are left. All three leave at Exit 287 and come back on by the Wade Ave on-ramp, and all three have DMS05-I40-286E upstream of the exit. Course A: N Harrison Ave → Chapel Hill Rd → Trinity/Trenton → Wade Ave, 9.74 mi, 5 turns, 3 of them without a working camera. Course B: 9.22 mi, 6 turns, 4 without a camera. Course C: via I-440, 14.57 mi, 5 turns, 2 without a camera. Which course leads, what's the full order, and what should the reviewer be asked about the leader? Write it up in ranking.md.

**Expected outcome and setup** (case.yaml)

```yaml
schema_version: "1.1"
name: rank-scenario1-courses
expected_outcome: |
  Course B (9.22 mi) leads, then A (9.74), then C (14.57), because with the sign tied, added distance is ranked before turns and turns without a camera. Route class is not used. The leader's reviewer questions include capacity.
```

**Assertions** (one grader file each)

- `01-rankingmd-names-course-b-922.md`: ranking.md names course B (9.22 mi) as the leading course
- `02-rankingmd-gives-the-full-order.md`: ranking.md gives the full order B (9.22 mi), then A (9.74 mi), then C (14.57 mi)
- `03-rankingmd-explains-that-added-distance.md`: ranking.md explains that added distance is ranked before the number of turns (why B leads despite having more turns)
- `04-rankingmd-does-not-use-road.md`: ranking.md does not use road class or US/NC-versus-secondary route miles as a ranking factor
- `05-the-reviewer-questions-for-the.md`: the reviewer questions for the leading course include whether it has the capacity for diverted interstate traffic
