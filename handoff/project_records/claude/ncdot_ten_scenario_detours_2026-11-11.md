# NCDOT detours for the ten ATMS training scenarios

Computed from the 65 NCDOT responses (22,973 features) captured on 2 Nov (lineage_2026-11-03.zip), by replaying them through the saved diversion-map code with no network, under the reference rules of 2026-11-11: the scenario #1 prototype's turn rule, the device read, measures and ranking order decided 2026-11-03 (see change 6), the "no returning to a road" rule dropped, and the 2026-11-05 junction rule (change 5). Scenario #1 reproduces the prototype's three courses; the other nine have no second implementation to check against. Planning sketch only: it applies the diversion method (every real course, rules that remove the rest, ranking, reviewer questions) to NCDOT road data. Truck limits, signal timing, capacity and turn restrictions are not in that data; the official incident plans govern.

This report replaces claude/ncdot_ten_scenario_detours_2026-11-03.md, whose leading courses and turn counts are out of date.

## Bottom line

Read "those needing detours" as the three cards that end in a full closure: #3, #4 and #10. The other seven keep at least one lane open (or, for #6, a rolling roadblock), so no detour is needed on the card as written; their courses are in the scenario sections below as contingencies.

| Scenario | Leading course (surface roads) | Total mi (added) | Turns | Signable |
|---|---|---|---|---|
| 3 Overturned tractor trailer, I-85 SB MM 111 (Randolph; card says Orange) | exit and re-enter at one interchange, ramps only; with a surface road: N Main St [SR-1009] (2.63 mi, +0.12) | 2.51 (+0.00) | 0 | no |
| 4 Fatal crash, I-440 EB near Wade Ave (Wake) | Jones Franklin Rd [SR-1319] > Hillsborough St [SR-5808] > Hillsborough St [NC-54] > Blue Ridge Rd [SR-1664] > Duraleigh Rd [SR-1664] > Edwards Mill Rd [SR-3009] > Creedmoor Rd [SR-3009] > Glenwood Ave [US-70] | 10.98 (+1.67) | 6 | no |
| 10 Multi-vehicle crash, I-73 NB MM 96 (Guilford) | Old Randleman Rd [SR-1104] > S Holden Rd [SR-1392] | 4.62 (+0.27) | 3 | no |

- **#3 (I-85 SB, full closure):** the leading course exits and re-enters at one interchange with no surface road. That is valid only if the closure sits between that interchange's ramps. If the closure reaches past the ramps, the next course has to leave at an upstream exit; with the closure widened to 0.5 mi or more the captured 3-mi area held no course (2026-11-03 run, not repeated), and the 6-mi query for #3 was not captured, so it needs a live query.
- **#4 (I-440 EB, full closure):** 6 courses, 0 signable. Leader: Jones Franklin Rd [SR-1319] > Hillsborough St [SR-5808] > Hillsborough St [NC-54] > Blue Ridge Rd [SR-1664] > Duraleigh Rd [SR-1664] > Edwards Mill Rd [SR-3009] > Creedmoor Rd [SR-3009] > Glenwood Ave [US-70], 10.98 mi (+1.67), 6 turns. Turns follow the prototype's rule (a run of different streets all signed US-70 counts as turns; a route-number change on one street does not). The list stops at 1.4 times the primary length (the 2.0 run did not finish), so a longer course is not shown.
- **#10 (I-73 NB, full closure):** 5 courses near the I-73/I-85 system interchange, 0 signable. Leader: Old Randleman Rd [SR-1104] > S Holden Rd [SR-1392], 4.62 mi (+0.27). The 5.03-mi course whose only surface contact is 0.05 mi (a possible overpass) no longer leads.

## How the courses were ranked

Order applied (decided 2026-11-03): (1) a message sign upstream of the exit; (2) added distance, with courses within 0.05 mi of each other counted as equal; (3) fewer turns; (4) fewer turns without a camera within 1,000 ft; then distance. A turn is a change of street at a junction that touches a surface road, except that the same street under a new route number is not a turn, and the same route going straight on (under 30 degrees) under a new street name is not a turn. Distance comes before turns so that one turn never outweighs any amount of extra length. Secondary-route (SR) miles is shown in the tables but is not a measure: route system does not say how much traffic a road can carry, so capacity is a reviewer question on each course. "Added mi" is the course's total path length from 2 to 4 mi upstream to 1.5 to 5 mi downstream, minus the same stretch by the normal route. Cameras and signs come from the ITS device layer in the same capture.

## Scenarios

### 1 Multi-vehicle crash, I-40 EB MM 289 (Wake)

- Card: partial: left+center closed, right open (morning rush). Placed on 10000040092 at LRS 6.06; closure modelled as 0.25 mi each side.
- Search area: roads within 3 mi of the incident; path from 2 mi upstream to 1.5 mi downstream. Normal route over that stretch: 4.34 mi. Courses found: 3.
- Device read: 22 device entries are not counted as cameras at their plotted point (control-room equipment, out of service, or a Division camera ID whose record sits at the centre).
- Message signs on the affected carriageway: DMS05-I40-286E (LRS 3.3). A course is "signable" only if one lies upstream of its exit.
- A fourth course, 14.05 mi (N Harrison Ave, NE Maynard Rd, Chapel Hill Rd on NC-54, Hillsborough St, then 0.12 mi of I-440 EB to Wade Ave), is found by the search but beaten on every measure by the 9.74 mi course (shorter, fewer turns, the same turns without a camera, the same sign), so it is not listed. The scenario #1 prototype page lists it because it does not apply that test to finished courses.

| # | Total mi | Added mi | Turns | Turns w/o camera | Mi on SR (not ranked) | Signable | Surface roads |
|---|---|---|---|---|---|---|---|
| 1 | 9.22 | +4.88 | 6 | 4 | 4.5 | yes | N Harrison Ave [SR-1652] 2.32 mi > NE Maynard Rd [NC-54] 1.38 mi > Chapel Hill Rd [NC-54] 0.75 mi > Trinity Rd [SR-1655] 1.25 mi > Trenton Rd [SR-1655] 0.61 mi > Wade Ave [SR-1728] 0.35 mi |
| 2 | 9.74 | +5.40 | 5 | 3 | 6.4 | yes | N Harrison Ave [SR-1652] 3.07 mi > Chapel Hill Rd [SR-3081] 1.15 mi > Chapel Hill Rd [NC-54] 0.75 mi > Trinity Rd [SR-1655] 1.25 mi > Trenton Rd [SR-1655] 0.61 mi > Wade Ave [SR-1728] 0.35 mi |
| 3 | 14.57 | +10.23 | 5 | 2 | 7.2 | yes | N Harrison Ave [SR-1652] 3.07 mi > Chapel Hill Rd [SR-3081] 1.15 mi > Chapel Hill Rd [NC-54] 2.78 mi > Hillsborough St [NC-54] 1.31 mi > Hillsborough St [SR-3007] 0.07 mi > Wade Ave [SR-1728] 2.91 mi |

Leading course: leave by ramp (I 40 Exit 287 Ramp EB); rejoin by ramp (Wade Ave To I 40 Ramp EB). Ranked on the order above.

Reviewer questions on the leading course (a "no" removes it and the next row leads):
1. ramp -> N Harrison Ave [SR-1652] at 35.83096, -78.76562: is this turn permitted and at-grade? Camera CCTV05-I40-287W_HARRISON is 705 ft away.
2. N Harrison Ave [SR-1652] -> NE Maynard Rd [NC-54] at 35.80255, -78.78295: is this turn permitted and at-grade? No camera within 1,000 ft (nearest CCTV05-I40-290W_NC54, 11,914 ft).
3. NE Maynard Rd [NC-54] -> Chapel Hill Rd [NC-54] at 35.79516, -78.76343: is this turn permitted and at-grade? No camera within 1,000 ft (nearest CCTV05-I40-290W_NC54, 5,604 ft).
4. Chapel Hill Rd [NC-54] -> Trinity Rd [SR-1655] at 35.79472, -78.75085: is this turn permitted and at-grade? No camera within 1,000 ft (nearest CCTV05-I40-290W_NC54, 2,030 ft).
5. Trenton Rd [SR-1655] -> Wade Ave [SR-1728] at 35.81996, -78.74310: is this turn permitted and at-grade? Camera CCTV05-I40-289M_WADE is 98 ft away.
6. Wade Ave [SR-1728] -> ramp at 35.81606, -78.73919: is this turn permitted and at-grade? No camera within 1,000 ft (nearest CCTV05-I40-289M_WADE, 1,833 ft).
7. Can every road on this course carry the diverted traffic (lanes, signals, trucks)? Route system does not answer it.

Also for the 14.57 mi course: it runs 0.12 mi on I-440 EB between the Hillsborough St on-ramp and the Exit 4 off-ramp. Is that link a real connection? This data cannot tell. The junction rule flags none of the ramps it uses.

### 2 Vehicle fire, I-95 NB MM 142 (Nash; card says Johnston)

- Card: partial: right lane + shoulder closed. Placed on 10000095064 at LRS 16.82; closure modelled as 0.25 mi each side.
- Search area: roads within 6 mi of the incident; path from 4 mi upstream to 5 mi downstream. Normal route over that stretch: 11.98 mi. Courses found: 3.
- The 3-mi area held no diversion, so the 6-mi area was used (as the page does).
- Message signs on the affected carriageway in the search area: none found. No course can be signed from this data.

| # | Total mi | Added mi | Turns | Turns w/o camera | Mi on SR (not ranked) | Signable | Surface roads |
|---|---|---|---|---|---|---|---|
| 1 | 12.57 | +0.59 | 5 | 4 | 4.6 | no | Dortches Blvd [NC-43] 0.27 mi > N Halifax Rd [SR-1544] 4.55 mi > N Halifax Rd [SR-1544] 0.01 mi |
| 2 | 12.63 | +0.65 | 4 | 4 | 6.9 | no | N Halifax Rd [SR-1544] 6.91 mi > N Halifax Rd [SR-1544] 0.01 mi |
| 3 | 17.58 | +5.60 | 4 | 3 | 0.1 | no | Dortches Blvd [NC-43] 1.77 mi > Benvenue Rd [NC-43] 1.95 mi > Goldrock Rd [NC-48] 3.01 mi > NC 48 [NC-48] 2.99 mi > NC 48 [NC-4] 0.01 mi > N Halifax Rd [SR-1544] 0.12 mi |

Leading course: leave by ramp (I95 N Nc43 Ramp); rejoin by ramp (NC 4 I95 N Ramp). Ranked on the order above.

Reviewer questions on the leading course (a "no" removes it and the next row leads):
1. ramp -> Dortches Blvd [NC-43] at 36.01325, -77.86157: is this turn permitted and at-grade? Camera CCTV04-I95-141M_NC43 is 453 ft away.
2. Dortches Blvd [NC-43] -> N Halifax Rd [SR-1544] at 36.01147, -77.85718: is this turn permitted and at-grade? No camera within 1,000 ft (nearest CCTV04-I95-141M_NC43, 1,904 ft).
3. N Halifax Rd [SR-1544] -> ramp at 36.06323, -77.82139: is this turn permitted and at-grade? No camera within 1,000 ft (nearest CCTV04-I95-145N_NC48, 1,119 ft).
4. ramp -> N Halifax Rd [SR-1544] at 36.06340, -77.82127: is this turn permitted and at-grade? No camera within 1,000 ft (nearest CCTV04-I95-145N_NC48, 1,188 ft).
5. N Halifax Rd [SR-1544] -> ramp at 36.06355, -77.82134: is this turn permitted and at-grade? No camera within 1,000 ft (nearest CCTV04-I95-145N_NC48, 1,211 ft).
6. Can every road on this course carry the diverted traffic (lanes, signals, trucks)? Route system does not answer it.

### 3 Overturned tractor trailer, I-85 SB MM 111 (Randolph; card says Orange)

- Card: FULL closure (overturned tractor trailer, diesel). Placed on 10400085076 at LRS 1.06; closure modelled as 0.25 mi each side.
- Search area: roads within 3 mi of the incident; path from 2 mi upstream to 1.5 mi downstream. Normal route over that stretch: 2.51 mi. Courses found: 2.
- Message signs on the affected carriageway in the search area: none found. No course can be signed from this data.

| # | Total mi | Added mi | Turns | Turns w/o camera | Mi on SR (not ranked) | Signable | Surface roads |
|---|---|---|---|---|---|---|---|
| 1 | 2.51 | +0.00 | 0 | 0 | 0.0 | no | (ramps only, no surface road) |
| 2 | 2.63 | +0.12 | 2 | 0 | 0.1 | no | N Main St [SR-1009] 0.11 mi |

Leading course: leave by ramp; rejoin by ramp. Ranked on the order above.

Reviewer questions on the leading course (a "no" removes it and the next row leads):
1. Does the incident lie between this interchange's off-ramp and on-ramp? The course exits and re-enters at one interchange with no surface road; it is real only if so.

### 4 Fatal crash, I-440 EB near Wade Ave (Wake)

- Card: FULL closure after diversion (fatal-crash investigation). Placed on 10000440092 at LRS 3.93; closure modelled as 0.25 mi each side.
- Search area: roads within 6 mi of the incident; path from 4 mi upstream to 5 mi downstream. Normal route over that stretch: 9.31 mi. Courses found: 6.
- Device read: 22 device entries are not counted as cameras at their plotted point (control-room equipment, out of service, or a Division camera ID whose record sits at the centre).
- The 3-mi area held no diversion, so the 6-mi area was used (as the page does).
- Message signs on the affected carriageway: DMS05-I440-12E_YONKERS (LRS 11.5). A course is "signable" only if one lies upstream of its exit.

| # | Total mi | Added mi | Turns | Turns w/o camera | Mi on SR (not ranked) | Signable | Surface roads |
|---|---|---|---|---|---|---|---|
| 1 | 10.98 | +1.67 | 6 | 1 | 5.7 | no | Jones Franklin Rd [SR-1319] 1.09 mi > Hillsborough St [SR-5808] 0.52 mi > Hillsborough St [NC-54] 0.66 mi > Blue Ridge Rd [SR-1664] 1.86 mi > Duraleigh Rd [SR-1664] 0.24 mi > Edwards Mill Rd [SR-3009] 1.33 mi > Creedmoor Rd [SR-3009] 0.67 mi > Glenwood Ave [US-70] 0.87 mi |
| 2 | 11.54 | +2.23 | 5 | 1 | 5.0 | no | Western Blvd [SR-1012] 0.25 mi > Blue Ridge Rd [SR-1664] 2.55 mi > Duraleigh Rd [SR-1664] 0.24 mi > Edwards Mill Rd [SR-3009] 1.33 mi > Creedmoor Rd [SR-3009] 0.67 mi > Glenwood Ave [US-70] 0.87 mi |
| 3 | 11.80 | +2.49 | 4 | 1 | 3.9 | no | Wade Ave [SR-1728] 0.48 mi > Edwards Mill Rd [SR-3009] 2.79 mi > Creedmoor Rd [SR-3009] 0.67 mi > Glenwood Ave [US-70] 0.87 mi |
| 4 | 12.10 | +2.79 | 5 | 0 | 4.1 | no | Hillsborough St [SR-3007] 0.01 mi > Hillsborough St [NC-54] 0.66 mi > Blue Ridge Rd [SR-1664] 1.86 mi > Duraleigh Rd [SR-1664] 0.24 mi > Edwards Mill Rd [SR-3009] 1.33 mi > Creedmoor Rd [SR-3009] 0.67 mi > Glenwood Ave [US-70] 0.87 mi |

2 more course(s) are in detours_all.json.

Leading course: leave by ramp (I 440 Exit 1c Ramp EB); rejoin by ramp (Glenwood Ave To I 440 Ramp EB). Ranked on the order above.

Reviewer questions on the leading course (a "no" removes it and the next row leads):
1. ramp -> Jones Franklin Rd [SR-1319] at 35.76967, -78.72323: is this turn permitted and at-grade? Camera PCCTV05-I440-1M_JONESFRANKLIN is 309 ft away.
2. Jones Franklin Rd [SR-1319] -> Hillsborough St [SR-5808] at 35.78520, -78.72166: is this turn permitted and at-grade? No camera within 1,000 ft (nearest I-440 @ Athens Dr, 4,461 ft).
3. Hillsborough St [NC-54] -> Blue Ridge Rd [SR-1664] at 35.79448, -78.70626: is this turn permitted and at-grade? Camera 05-1319 Encoder is 92 ft away.
4. Duraleigh Rd [SR-1664] -> Edwards Mill Rd [SR-3009] at 35.82389, -78.70692: is this turn permitted and at-grade? Camera CCTV05-EDWARDSMILL_DURALEIGH is 71 ft away.
5. Creedmoor Rd [SR-3009] -> Glenwood Ave [US-70] at 35.84315, -78.68103: is this turn permitted and at-grade? Camera CCTV05-US70-NC50_2 is 119 ft away.
6. Glenwood Ave [US-70] -> ramp at 35.83515, -78.66927: is this turn permitted and at-grade? Camera CCTV05-I440-7W_US70 is 194 ft away.
7. Can every road on this course carry the diverted traffic (lanes, signals, trucks)? Route system does not answer it.

### 5 Debris, I-26 EB MM 44 (Henderson; card says Buncombe)

- Card: partial: center+right closed, left narrowed. Placed on 10000026045 at LRS 4.1; closure modelled as 0.25 mi each side.
- Search area: roads within 6 mi of the incident; path from 4 mi upstream to 5 mi downstream. Normal route over that stretch: 9.23 mi. Courses found: 2.
- Device read: 3 device entries are not counted as cameras at their plotted point (control-room equipment, out of service, or a Division camera ID whose record sits at the centre).
- The 3-mi area held no diversion, so the 6-mi area was used (as the page does).
- Message signs on the affected carriageway in the search area: none found. No course can be signed from this data.

| # | Total mi | Added mi | Turns | Turns w/o camera | Mi on SR (not ranked) | Signable | Surface roads |
|---|---|---|---|---|---|---|---|
| 1 | 10.82 | +1.59 | 5 | 3 | 6.0 | no | Asheville Hwy [US-25 BUS] 0.28 mi > Naples Rd [SR-1534] 1.33 mi > Howard Gap Rd [SR-1006] 4.65 mi > Chimney Rock Rd [US-64] 0.75 mi > Four Seasons Blvd [US-64] 0.05 mi |
| 2 | 14.71 | +5.48 | 3 | 1 | 0.0 | no | Asheville Hwy [US-25 BUS] 6.32 mi > N Church St [US-25 BUS] 0.33 mi > 6th Ave W [US-64] 0.10 mi > 6th Ave E [US-64] 0.10 mi > Martin Luther King Jr Blvd [US-64] 1.03 mi > Four Seasons Blvd [US-64] 0.94 mi > Chimney Rock Rd [US-64] 2.06 mi > Four Seasons Blvd [US-64] 0.05 mi |

Leading course: leave by ramp (Ramp); rejoin by ramp (Ramp). Ranked on the order above.

Reviewer questions on the leading course (a "no" removes it and the next row leads):
1. ramp -> Asheville Hwy [US-25 BUS] at 35.39865, -82.50823: is this turn permitted and at-grade? Camera 14-0901 CCTV is 23 ft away.
2. Asheville Hwy [US-25 BUS] -> Naples Rd [SR-1534] at 35.39537, -82.50535: is this turn permitted and at-grade? No camera within 1,000 ft (nearest 14-0901 CCTV, 1,450 ft).
3. Naples Rd [SR-1534] -> Howard Gap Rd [SR-1006] at 35.39325, -82.48648: is this turn permitted and at-grade? No camera within 1,000 ft (nearest I-26 Naples Rd CCTV, 3,387 ft).
4. Howard Gap Rd [SR-1006] -> Chimney Rock Rd [US-64] at 35.34974, -82.43223: is this turn permitted and at-grade? No camera within 1,000 ft (nearest I-26 mm 49 CCTV, 3,924 ft).
5. Four Seasons Blvd [US-64] -> ramp at 35.34092, -82.44058: is this turn permitted and at-grade? Camera I-26 mm 49 CCTV is 136 ft away.
6. Can every road on this course carry the diverted traffic (lanes, signals, trucks)? Route system does not answer it.

### 6 Wrong-way driver, I-77 SB MM 18 (Mecklenburg)

- Card: rolling roadblock, not a closure. Placed on 10400077060 at LRS 12.28; closure modelled as 0.25 mi each side.
- Search area: roads within 6 mi of the incident; path from 4 mi upstream to 5 mi downstream. Normal route over that stretch: 9.65 mi. Courses found: 2.
- Device read: 31 device entries are not counted as cameras at their plotted point (control-room equipment, out of service, or a Division camera ID whose record sits at the centre).
- The 3-mi area held no diversion, so the 6-mi area was used (as the page does).
- Message signs on the affected carriageway in the search area: none found. No course can be signed from this data.

| # | Total mi | Added mi | Turns | Turns w/o camera | Mi on SR (not ranked) | Signable | Surface roads |
|---|---|---|---|---|---|---|---|
| 1 | 10.22 | +0.57 | 2 | 1 | 2.5 | no | Statesville Rd [US-21] 3.44 mi > US-21 [US-21] 0.02 mi > Statesville Rd [US-21] 0.27 mi > Statesville Rd [SR-2691] 2.53 mi |
| 2 | 11.36 | +1.71 | 2 | 0 | 0.1 | no | Old Statesville Rd [NC-115] 4.12 mi > Sunset Rd [NC-115] 0.01 mi > Sunset Rd [US-21] 0.57 mi > Sunset Rd [SR-2108] 0.13 mi |

Leading course: leave by ramp (I-485 Ra); rejoin by ramp (S I-85 Exit 39 Ra). Ranked on the order above.

Reviewer questions on the leading course (a "no" removes it and the next row leads):
1. ramp -> Statesville Rd [US-21] at 35.36321, -80.83831: is this turn permitted and at-grade? No camera within 1,000 ft (nearest CCTV10-I485-23O_NC115, 3,173 ft).
2. Statesville Rd [SR-2691] -> ramp at 35.27425, -80.83613: is this turn permitted and at-grade? Camera CCTV-0I0085S0039.10 is 498 ft away.
3. Can every road on this course carry the diverted traffic (lanes, signals, trucks)? Route system does not answer it.

### 7 Flooding, I-95 SB MM 10 (Robeson)

- Card: partial: right lane + shoulder closed, worsening. Placed on 10400095078 at LRS 28.26; closure modelled as 0.25 mi each side.
- Search area: roads within 3 mi of the incident; path from 2 mi upstream to 1.5 mi downstream. Normal route over that stretch: 3.71 mi. Courses found: 2.
- Device read: 1 device entries are not counted as cameras at their plotted point (control-room equipment, out of service, or a Division camera ID whose record sits at the centre).
- Message signs on the affected carriageway in the search area: none found. No course can be signed from this data.

| # | Total mi | Added mi | Turns | Turns w/o camera | Mi on SR (not ranked) | Signable | Surface roads |
|---|---|---|---|---|---|---|---|
| 1 | 3.73 | +0.02 | 0 | 0 | 0.0 | no | (ramps only, no surface road) |
| 2 | 3.89 | +0.18 | 2 | 0 | 0.0 | no | S Chicken Rd [US-301] 0.16 mi |

Leading course: leave by ramp (Rd); rejoin by ramp (Rd). Ranked on the order above.

Reviewer questions on the leading course (a "no" removes it and the next row leads):
1. Does the incident lie between this interchange's off-ramp and on-ramp? The course exits and re-enters at one interchange with no surface road; it is real only if so.

### 8 Fallen tree, I-40 WB MM 303 (Wake)

- Card: partial: center+right closed. Placed on 10600040092 at LRS 6.72; closure modelled as 0.25 mi each side.
- Search area: roads within 3 mi of the incident; path from 2 mi upstream to 1.5 mi downstream. Normal route over that stretch: 3.84 mi. Courses found: 2.
- Message signs on the affected carriageway: DMS05-I40-305W (LRS 5.7). A course is "signable" only if one lies upstream of its exit.

| # | Total mi | Added mi | Turns | Turns w/o camera | Mi on SR (not ranked) | Signable | Surface roads |
|---|---|---|---|---|---|---|---|
| 1 | 3.88 | +0.04 | 0 | 0 | 0.0 | yes | (ramps only, no surface road) |
| 2 | 4.04 | +0.20 | 2 | 0 | 0.2 | yes | Jones Sausage Rd [SR-5220] 0.16 mi |

Leading course: leave by ramp (I 40 Exit 303 Ramp WB); rejoin by ramp (Jones Sausage Rd To I 40 Ramp WB). Ranked on the order above.

Reviewer questions on the leading course (a "no" removes it and the next row leads):
1. Does the incident lie between this interchange's off-ramp and on-ramp? The course exits and re-enters at one interchange with no surface road; it is real only if so.

### 9 Disabled bus, I-540 WB near Aviation Pkwy (Wake)

- Card: partial: right lane + shoulder closed. Placed on 10600540092 at LRS 23.47; closure modelled as 0.25 mi each side.
- Search area: roads within 3 mi of the incident; path from 2 mi upstream to 1.5 mi downstream. Normal route over that stretch: 3.51 mi. Courses found: 3.
- Message signs on the affected carriageway: DMS05-I540-1.5W (LRS 24.2); DMS05-I540-2.4W (LRS 22.9). A course is "signable" only if one lies upstream of its exit.

| # | Total mi | Added mi | Turns | Turns w/o camera | Mi on SR (not ranked) | Signable | Surface roads |
|---|---|---|---|---|---|---|---|
| 1 | 3.61 | +0.10 | 0 | 0 | 0.0 | yes | (ramps only, no surface road) |
| 2 | 4.04 | +0.53 | 4 | 0 | 0.4 | yes | Aviation Pkwy [SR-3097] 0.20 mi > Aviation Pkwy [SR-3097] 0.19 mi |
| 3 | 4.33 | +0.82 | 2 | 0 | 0.2 | yes | Aviation Pkwy [SR-3097] 0.19 mi |

Leading course: leave by ramp (I 540 Exit 2 Ramp WB); rejoin by ramp (Aviation Pkwy To I 540 Ramp WB). Ranked on the order above.

Reviewer questions on the leading course (a "no" removes it and the next row leads):
1. Does the incident lie between this interchange's off-ramp and on-ramp? The course exits and re-enters at one interchange with no surface road; it is real only if so.

### 10 Multi-vehicle crash, I-73 NB MM 96 (Guilford)

- Card: FULL closure after diversion (multi-vehicle crash). Placed on 10000073041 at LRS 7.3; closure modelled as 0.25 mi each side.
- Search area: roads within 3 mi of the incident; path from 2 mi upstream to 1.5 mi downstream. Normal route over that stretch: 4.35 mi. Courses found: 5.
- Message signs on the affected carriageway: DMS07-I73-100N (LRS 11.3). A course is "signable" only if one lies upstream of its exit.

| # | Total mi | Added mi | Turns | Turns w/o camera | Mi on SR (not ranked) | Signable | Surface roads |
|---|---|---|---|---|---|---|---|
| 1 | 4.62 | +0.27 | 3 | 3 | 1.7 | no | Old Randleman Rd [SR-1104] 0.25 mi > S Holden Rd [SR-1392] 1.46 mi |
| 2 | 5.03 | +0.68 | 2 | 2 | 0.1 | no | Rehobeth Church Rd [SR-1115] 0.05 mi |
| 3 | 5.00 | +0.65 | 4 | 2 | 2.3 | no | Old Randleman Rd [SR-1104] 0.25 mi > S Holden Rd [SR-1392] 1.54 mi > S Holden Rd [SR-1117] 0.54 mi > US-29 [US-29] 0.70 mi |
| 4 | 6.78 | +2.43 | 3 | 1 | 1.4 | no | Rehobeth Church Rd [SR-1115] 1.44 mi > US-29 [US-29] 2.09 mi |

1 more course(s) are in detours_all.json.

Leading course: leave by ramp (Exit 94 Old Randleman Rd); rejoin by ramp (I-73n On Ramp). Ranked on the order above.

Reviewer questions on the leading course (a "no" removes it and the next row leads):
1. ramp -> Old Randleman Rd [SR-1104] at 35.98832, -79.82453: is this turn permitted and at-grade? No camera within 1,000 ft (nearest CCTV07-I85-122S_I73N, 5,507 ft).
2. Old Randleman Rd [SR-1104] -> S Holden Rd [SR-1392] at 35.98575, -79.82775: is this turn permitted and at-grade? No camera within 1,000 ft (nearest CCTV07-I85-122S_I73S, 6,379 ft).
3. S Holden Rd [SR-1392] -> ramp at 36.00395, -79.83348: is this turn permitted and at-grade? No camera within 1,000 ft (nearest CCTV07-I85-122S_I73S, 1,589 ft).
4. Can every road on this course carry the diverted traffic (lanes, signals, trucks)? Route system does not answer it.

## What was seen, computed and inferred

- **Seen:** the ten scenario cards in the PDF; the contents of the lineage zip (checksums all pass); the captured NCDOT responses, including raw segment lists for I-26 and S Holden Rd, which agree with the courses.
- **Computed:** every course, rank, mileage, turn point and camera distance, from the 65 captured responses. Coordinates are converted from NC State Plane with the skill's own function. On 2026-11-11 the scenario #1 prototype page was also run headless; the harness gives its three courses with the same turn and no-camera counts.
- **Inferred:** that each course is drivable. Direction on ramps is assumed from digitization, at-grade junctions off the interstate are assumed.

## Changes made to the archived search, and why

The archived search (PARETO2) was run unchanged first. Six things were then added or changed.

1. **Same interstate across a county line.** The archived search treated the same carriageway under another county's RouteID as an exit, so #5 returned no courses (11 labels). Treating it as the same road gives 8 courses (2026-11-03 run). #5's I-26 data also has a measure gap (Henderson County, 0.33 to 0.923 mi) that a differently identified interstate piece bridges; the other scenarios were not checked for gaps.
2. **Ramp stubs under 264 ft do not count as leaving a road.** This was added to stop the "no returning to a road already left" rule discarding #2's shortest course because of a 0.01-mi ramp stub on N Halifax Rd. That rule is now removed (change 6), so the stub change is probably no longer needed; it was left in place and not tested without.
3. **Courses with no surface road are kept apart from those with one.** In #3, #7, #8 and #9 an exit-and-re-enter at one interchange beat every real surface course on every measure and hid them. They are now listed but cannot hide the surface courses.
4. **Turns follow the scenario #1 prototype's rule (2026-11-11).** The archived search counted a turn at every route-number change, so a same-street route change (NC-54 to SR-3081, both Chapel Hill Rd) cost two turns and hid the 9.74 and 14.57 mi courses of #1. A turn is now a change of street at a junction that touches a surface road, except the same street under a new route number, and the same route going straight on (under 30 degrees) under a new street name. The search and the reviewer-question list use the same rule.
5. **A ramp that crosses an interstate does not connect to it (2026-11-05).** A ramp touches an interstate only where the ramp's own route ends or begins. If the ramp's route continues past the contact (same RouteID, measure carries on, same point) and the continuation leaves on the opposite side of the interstate's line (angle at least about 20 degrees), the contact is a crossing and the ramp end gets its own node; geometry is not moved. It applies only to ramp-to-interstate contacts. Ramp ends treated as crossings, by scenario: #1 3, #2 4, #3 12, #4 10, #5 0, #6 20, #7 4, #8 5, #9 16, #10 17 (each crossing has a start and an end). An independent Python check (detour_engine/junction_check.py) gave the same list in every scenario on 2026-11-05.
6. **Rules decided 2026-11-03 applied.** Device read: an Encoder counts as a camera for a turn only if its location is a road location; control-room equipment (STOC, MRTMC), cameras marked OFFLINE, and Division camera IDs whose record sits at the centre are not counted. Measures: secondary-route miles is dropped from the "beaten on every measure" filter. Ranking: the order in the ranking section. The "no returning to a road already left" rule is removed from the search (it was dropped 2026-11-03; on #1, with the old turn count, removing it alone changed no course, checked 2026-11-11; not checked on the other scenarios). The figures for #1 (9.22, 9.74 and 14.57 mi) match the 2026-11-03 prototype; the archived search had given 9.22, 12.91 and 14.05 mi. Course counts are much lower than in the 2026-11-03 / 2026-11-05 report because the "beaten on every measure" test no longer counts secondary-route miles: a LEGACY rerun on 2026-11-11 gives the earlier 11 courses for #2 and 8 for #5, this report gives 3 and 2. That follows from the decided measures, not from the turn rule; courses that differed from a shorter one only in secondary-route miles are now beaten.

## Open items and flags

- **Fewer courses than the earlier report.** #2 has 3 courses (11 before), #4 has 6 (11), #5 has 2 (8), #6 has 2 (5). Cause checked on #2 and #5 only: the decided measures (change 6). A reviewer who wants the longer lists can ask for the LEGACY run; the decided method says secondary-route miles is not a measure.
- **Only #1 has a second implementation to check against.** The other nine scenarios changed in six cases (#1, #2, #4, #5, #6, #10) when the turn rule changed; none of those changes has been compared with another program.
- **#1, the 14.05 mi course is excluded for value, not reality.** It is beaten on every measure by the 9.74 mi course. The scenario #1 prototype page lists it because it does not apply that test to finished courses.
- **#1, the 14.57 mi course** runs 0.12 mi on I-440 EB between the Hillsborough St on-ramp and the Exit 4 off-ramp. The junction rule flags none of the ramps it uses, so the rule does not remove it; whether the link is a real connection is a reviewer question.
- **The prototype page predates the decided camera read.** Its embedded network (2 Nov) holds 22 devices the decided read drops, and its code has no such filter. The saved page therefore shows seven courses; with the read applied it shows four, and the final test leaves three.
- **Route Tracer V8 is not aligned** with the reference turn rule. Its notes give 9.22 and 14.05 mi for #1 under the decided rules; those figures do not match this report. The rev 5.1 source is not in the Project.
- **The I-85 SB to I-77 SB connection in #6** is a freeway-to-freeway node not checked against a map or a camera; it is a reviewer question for #6, not a settled junction.
- **Overpass versus at-grade on surface roads cannot be decided from this data.** The junction fix covers ramps only.
- **Search bound.** #2, #4, #5 and #6 found nothing in the 3-mi area and used the 6-mi area. Courses are capped at 2 times the primary length (1.4 times for #4, where 2 times did not finish). A course beyond the cap is not listed.
- **#5 position is approximate.** The nearest device is 4.0 signed mi from MM 44 and the box spans the Buncombe/Henderson line; every #5 result inherits that. The card says Buncombe; the computed county is Henderson.
- **County findings still stand:** #2 (card Johnston, computed Nash) and #3 (card Orange, computed Randolph).
- **ICM:** whether an agency ICM response applies to #5 and #8 is unchecked, because the decision-matrix rows are not available. If one applies it leads only if the matrix returns it, and it must still pass the rules on this road data.
- **#4 and #6:** the fatal-crash investigation (#4) and the rolling roadblock (#6) go to the work-zone plan and the private operator, as carried forward from the earlier project notes (not rechecked); the courses here are the NCDOT-data view only.
- **#4 exit ramp name:** the 2026-11-03 leader left by a ramp the data names for I-40 WB Exit 289, although the incident is on the I-440 EB carriageway. Confirm that ramp is reachable from I-440 EB before relying on it. The leader may differ in this run; check the first reviewer question.
- **Portable cameras:** per the earlier locate run, the #4 cameras are portable (P prefix) and one has a description naming I-40; they may have moved.
- **The nearest-system-interchange queue** is not yet a measure.
