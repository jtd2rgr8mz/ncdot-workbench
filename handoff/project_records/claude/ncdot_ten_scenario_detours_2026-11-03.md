# NCDOT detours for the ten ATMS training scenarios

Computed 2026-11-03 from the 65 NCDOT responses (22,973 features) captured on 2 Nov (lineage_2026-11-03.zip), by replaying them through the saved diversion-map code with no network. **Re-run 2026-11-05** with one rule changed (change 5 below: a ramp that crosses an interstate no longer connects to it); every table here is from the re-run. Planning sketch only: it applies the diversion method (every real course, rules that remove the rest, ranking, reviewer questions) to NCDOT road data. Truck limits, signal timing, capacity and turn restrictions are not in that data; the official incident plans govern.

## Bottom line

Read "those needing detours" as the three cards that end in a full closure: #3, #4 and #10. The other seven keep at least one lane open (or, for #6, a rolling roadblock), so no detour is needed on the card as written; their courses are in the scenario sections below as contingencies.

| Scenario | Leading course (surface roads) | Total mi (added) | Turns | Signable |
|---|---|---|---|---|
| 3 Overturned tractor trailer, I-85 SB MM 111 (Randolph; card says Orange) | exit and re-enter at one interchange, ramps only; with a surface road: N Main St [SR-1009] (2.63 mi, +0.12) | 2.51 (+0.00) | 0 | no |
| 4 Fatal crash, I-440 EB near Wade Ave (Wake) | Wade Ave [SR-1728] > Edwards Mill Rd [SR-3009] > Creedmoor Rd [SR-3009] > Glenwood Ave [US-70] | 11.80 (+2.49) | 5 | no |
| 10 Multi-vehicle crash, I-73 NB MM 96 (Guilford) | Rehobeth Church Rd [SR-1115] | 5.03 (+0.68) | 2 | no |

- **Effect of the 2026-11-05 junction fix:** no scenario gained or lost a course, and no leading course changed roads. #6 moved by 0.02 mi (16.78 to 16.80) and #10's added mileage fell by 0.03 mi because its normal route got 0.03 mi longer. Everything else is identical to the 2026-11-03 report.
- **#3 (I-85 SB, full closure):** the only courses found exit and re-enter at Exit 111 (N Main St). That is valid only if the closure sits between that interchange's ramps; the camera HPT-I85-111N_MAIN is 425 ft from both turns and can answer. If the closure reaches past the ramps, the next course would have to leave at an upstream exit. I could not compute that: with the closure widened to 0.5 mi or more, the captured 3-mi area holds no course, and the 6-mi query for #3 was not captured. It needs a live query.
- **#4 (I-440 EB, full closure):** eleven real courses, none signable (the only sign on the carriageway, DMS05-I440-12E_YONKERS, is downstream). Counting turns by street name puts the 11.80-mi course first. Counting by route number, as the archived search does, would put a 15.03-mi downtown course first on "2 turns", because six different streets there are all signed US-70. The list stops at 1.4 times the shortest course (about 15.4 mi), so a longer course is not shown.
- **#10 (I-73 NB, full closure):** four courses, all through ramps and local roads within about 1.5 mi of the I-73/I-85 system interchange, and none signable. The leader's only surface contact is a 0.05-mi stretch of Rehobeth Church Rd between two ramps; whether that is a real connection or an overpass is the first reviewer question. The junction fix cannot answer it, because it reads a ramp route's own measure and cannot tell whether two surface roads cross at grade. Low confidence.

## How the courses were ranked

Order applied (the proposed default from the diversion method, not yet confirmed by Austin): (1) a message sign upstream of the exit; (2) fewer turns, counted as a change of street name at a junction; (3) less mileage on secondary (SR) roads; (4) fewer turns without a camera within 1,000 ft; (5) added distance. "Added mi" is the course's total path length from 2 to 4 mi upstream to 1.5 to 5 mi downstream, minus the same stretch by the normal route. Cameras and signs come from the ITS device layer in the same capture.

## Scenarios

### 1 Multi-vehicle crash, I-40 EB MM 289 (Wake)

- Card: partial: left+center closed, right open (morning rush). Placed on 10000040092 at LRS 6.06; closure modelled as 0.25 mi each side.
- Search area: roads within 3 mi of the incident; path from 2 mi upstream to 1.5 mi downstream. Normal route over that stretch: 4.34 mi. Courses found: 3.
- Message signs on the affected carriageway: DMS05-I40-286E (LRS 3.3). A course is "signable" only if one lies upstream of its exit.

| # | Total mi | Added mi | Turns | Turns w/o camera | Mi on SR | Signable | Surface roads |
|---|---|---|---|---|---|---|---|
| 1 | 9.22 | +4.88 | 7 | 5 | 4.5 | yes | N Harrison Ave [SR-1652] 2.32 mi > NE Maynard Rd [NC-54] 1.38 mi > Chapel Hill Rd [NC-54] 0.75 mi > Trinity Rd [SR-1655] 1.25 mi > Trenton Rd [SR-1655] 0.61 mi > Wade Ave [SR-1728] 0.35 mi |
| 2 | 14.05 | +9.71 | 7 | 4 | 5.3 | yes | N Harrison Ave [SR-1652] 2.32 mi > NE Maynard Rd [NC-54] 1.38 mi > Chapel Hill Rd [NC-54] 2.78 mi > Hillsborough St [NC-54] 1.31 mi > Hillsborough St [SR-3007] 0.07 mi > Wade Ave [SR-1728] 2.91 mi |
| 3 | 12.91 | +8.57 | 9 | 4 | 5.4 | yes | N Harrison Ave [SR-1652] 2.32 mi > NE Maynard Rd [NC-54] 1.38 mi > Chapel Hill Rd [NC-54] 2.78 mi > Hillsborough St [NC-54] 0.66 mi > Blue Ridge Rd [SR-1664] 0.27 mi > Trinity Rd [SR-1656] 1.10 mi > Edwards Mill Rd [SR-3009] 0.61 mi > Wade Ave [SR-1728] 1.11 mi |

Leading course: leave by ramp (I 40 Exit 287 Ramp EB); rejoin by ramp (Wade Ave To I 40 Ramp EB). Ranked on the order above.

Reviewer questions on the leading course (a "no" removes it and the next row leads):
1. ramp -> N Harrison Ave [SR-1652] at 35.83096, -78.76562: is this turn permitted and at-grade? Camera CCTV05-I40-287W_HARRISON is 705 ft away.
2. N Harrison Ave [SR-1652] -> NE Maynard Rd [NC-54] at 35.80255, -78.78295: is this turn permitted and at-grade? No camera within 1,000 ft (nearest CCTV05-I40-290W_NC54, 11,914 ft).
3. NE Maynard Rd [NC-54] -> Chapel Hill Rd [NC-54] at 35.79516, -78.76343: is this turn permitted and at-grade? No camera within 1,000 ft (nearest CCTV05-I40-290W_NC54, 5,604 ft).
4. Chapel Hill Rd [NC-54] -> Trinity Rd [SR-1655] at 35.79472, -78.75085: is this turn permitted and at-grade? No camera within 1,000 ft (nearest CCTV05-I40-290W_NC54, 2,030 ft).
5. Trinity Rd [SR-1655] -> Trenton Rd [SR-1655] at 35.81158, -78.74526: is this turn permitted and at-grade? No camera within 1,000 ft (nearest CCTV05-I40-289.5M_TRINITY, 2,542 ft).
6. Trenton Rd [SR-1655] -> Wade Ave [SR-1728] at 35.81996, -78.74310: is this turn permitted and at-grade? Camera CCTV05-I40-289M_WADE is 98 ft away.

### 2 Vehicle fire, I-95 NB MM 142 (Nash; card says Johnston)

- Card: partial: right lane + shoulder closed. Placed on 10000095064 at LRS 16.82; closure modelled as 0.25 mi each side.
- Search area: roads within 6 mi of the incident; path from 4 mi upstream to 5 mi downstream. Normal route over that stretch: 11.98 mi. Courses found: 11.
- The 3-mi area held no diversion, so the 6-mi area was used (as the page does).
- Message signs on the affected carriageway in the search area: none found. No course can be signed from this data.

| # | Total mi | Added mi | Turns | Turns w/o camera | Mi on SR | Signable | Surface roads |
|---|---|---|---|---|---|---|---|
| 1 | 12.63 | +0.65 | 4 | 4 | 6.9 | no | N Halifax Rd [SR-1544] 6.91 mi > N Halifax Rd [SR-1544] 0.01 mi |
| 2 | 12.57 | +0.59 | 5 | 4 | 4.6 | no | Dortches Blvd [NC-43] 0.27 mi > N Halifax Rd [SR-1544] 4.55 mi > N Halifax Rd [SR-1544] 0.01 mi |
| 3 | 17.58 | +5.60 | 6 | 5 | 0.1 | no | Dortches Blvd [NC-43] 1.77 mi > Benvenue Rd [NC-43] 1.95 mi > Goldrock Rd [NC-48] 3.01 mi > NC 48 [NC-48] 2.99 mi > NC 48 [NC-4] 0.01 mi > N Halifax Rd [SR-1544] 0.12 mi |
| 4 | 16.72 | +4.74 | 7 | 6 | 0.1 | no | US 64 E [US-64] 3.60 mi > N Wesleyan Blvd [US-301] 1.03 mi > Benvenue Rd [NC-43] 0.62 mi > Goldrock Rd [NC-48] 3.01 mi > NC 48 [NC-48] 2.99 mi > NC 48 [NC-4] 0.01 mi > N Halifax Rd [SR-1544] 0.12 mi |

Leading course: leave by ramp (I95 N); rejoin by ramp (NC 4 I95 N Ramp). Ranked on the order above.

Reviewer questions on the leading course (a "no" removes it and the next row leads):
1. ramp -> N Halifax Rd [SR-1544] at 35.98100, -77.86844: is this turn permitted and at-grade? No camera within 1,000 ft (nearest CCTV04-I95-138M_US64, 2,532 ft).
2. N Halifax Rd [SR-1544] -> ramp at 36.06323, -77.82139: is this turn permitted and at-grade? No camera within 1,000 ft (nearest CCTV04-I95-145N_NC48, 1,119 ft).
3. ramp -> N Halifax Rd [SR-1544] at 36.06340, -77.82127: is this turn permitted and at-grade? No camera within 1,000 ft (nearest CCTV04-I95-145N_NC48, 1,188 ft).
4. N Halifax Rd [SR-1544] -> ramp at 36.06355, -77.82134: is this turn permitted and at-grade? No camera within 1,000 ft (nearest CCTV04-I95-145N_NC48, 1,211 ft).

### 3 Overturned tractor trailer, I-85 SB MM 111 (Randolph; card says Orange)

- Card: FULL closure (overturned tractor trailer, diesel). Placed on 10400085076 at LRS 1.06; closure modelled as 0.25 mi each side.
- Search area: roads within 3 mi of the incident; path from 2 mi upstream to 1.5 mi downstream. Normal route over that stretch: 2.51 mi. Courses found: 2.
- Message signs on the affected carriageway in the search area: none found. No course can be signed from this data.

| # | Total mi | Added mi | Turns | Turns w/o camera | Mi on SR | Signable | Surface roads |
|---|---|---|---|---|---|---|---|
| 1 | 2.51 | +0.00 | 0 | 0 | 0.0 | no | (ramps only, no surface road) |
| 2 | 2.63 | +0.12 | 2 | 0 | 0.1 | no | N Main St [SR-1009] 0.11 mi |

Leading course: leave by ramp; rejoin by ramp. Ranked on the order above.

Reviewer questions on the leading course (a "no" removes it and the next row leads):
1. Does the incident lie between this interchange's off-ramp and on-ramp? The course exits and re-enters at one interchange with no surface road; it is real only if so.

### 4 Fatal crash, I-440 EB near Wade Ave (Wake)

- Card: FULL closure after diversion (fatal-crash investigation). Placed on 10000440092 at LRS 3.93; closure modelled as 0.25 mi each side.
- Search area: roads within 6 mi of the incident; path from 4 mi upstream to 5 mi downstream. Normal route over that stretch: 9.31 mi. Courses found: 11.
- The 3-mi area held no diversion, so the 6-mi area was used (as the page does).
- Message signs on the affected carriageway: DMS05-I440-12E_YONKERS (LRS 11.5). A course is "signable" only if one lies upstream of its exit.

| # | Total mi | Added mi | Turns | Turns w/o camera | Mi on SR | Signable | Surface roads |
|---|---|---|---|---|---|---|---|
| 1 | 11.80 | +2.49 | 5 | 2 | 3.9 | no | Wade Ave [SR-1728] 0.48 mi > Edwards Mill Rd [SR-3009] 2.79 mi > Creedmoor Rd [SR-3009] 0.67 mi > Glenwood Ave [US-70] 0.87 mi |
| 2 | 12.94 | +3.63 | 5 | 1 | 5.2 | no | Wade Ave [SR-1728] 1.81 mi > Edwards Mill Rd [SR-3009] 2.77 mi > Creedmoor Rd [SR-3009] 0.67 mi > Glenwood Ave [US-70] 0.87 mi |
| 3 | 11.82 | +2.51 | 6 | 3 | 3.6 | no | Wade Ave [SR-1728] 0.14 mi > Edwards Mill Rd [SR-3009] 2.80 mi > Creedmoor Rd [SR-3009] 0.67 mi > Glenwood Ave [US-70] 0.87 mi |
| 4 | 15.03 | +5.72 | 7 | 6 | 0.0 | no | S Saunders St [US-70] 0.77 mi > S Mcdowell St [US-70] 1.27 mi > N Mcdowell St [US-70] 0.44 mi > Capital Blvd [US-70] 0.55 mi > Wade Ave [US-70] 0.53 mi > Glenwood Ave [US-70] 2.98 mi |

Leading course: leave by ramp (I 40 Exit 289 Ramp WB); rejoin by ramp (Glenwood Ave To I 440 Ramp EB). Ranked on the order above.

Reviewer questions on the leading course (a "no" removes it and the next row leads):
1. ramp -> Wade Ave [SR-1728] at 35.81157, -78.73019: is this turn permitted and at-grade? No camera within 1,000 ft (nearest CCTV05-EDWARDSMILL_WADE, 2,437 ft).
2. Wade Ave [SR-1728] -> Edwards Mill Rd [SR-3009] at 35.80744, -78.72327: is this turn permitted and at-grade? Camera CCTV05-EDWARDSMILL_WADE is 167 ft away.
3. Edwards Mill Rd [SR-3009] -> Creedmoor Rd [SR-3009] at 35.83764, -78.69078: is this turn permitted and at-grade? No camera within 1,000 ft (nearest CCTV05-EDWARDSMILL-S_GLENEDEN, 2,795 ft).
4. Creedmoor Rd [SR-3009] -> Glenwood Ave [US-70] at 35.84315, -78.68103: is this turn permitted and at-grade? Camera CCTV05-US70-NC50_2 is 119 ft away.
5. Glenwood Ave [US-70] -> ramp at 35.83515, -78.66927: is this turn permitted and at-grade? Camera CCTV05-I440-7W_US70 is 194 ft away.

### 5 Debris, I-26 EB MM 44 (Henderson; card says Buncombe)

- Card: partial: center+right closed, left narrowed. Placed on 10000026045 at LRS 4.1; closure modelled as 0.25 mi each side.
- Search area: roads within 6 mi of the incident; path from 4 mi upstream to 5 mi downstream. Normal route over that stretch: 9.23 mi. Courses found: 8.
- The 3-mi area held no diversion, so the 6-mi area was used (as the page does).
- Message signs on the affected carriageway in the search area: none found. No course can be signed from this data.

| # | Total mi | Added mi | Turns | Turns w/o camera | Mi on SR | Signable | Surface roads |
|---|---|---|---|---|---|---|---|
| 1 | 12.62 | +3.39 | 6 | 3 | 4.7 | no | Asheville Hwy [US-25 BUS] 3.36 mi > Brookside Camp Rd [SR-1528] 1.31 mi > Howard Gap Rd [SR-1006] 3.39 mi > Chimney Rock Rd [US-64] 0.75 mi > Four Seasons Blvd [US-64] 0.05 mi |
| 2 | 10.82 | +1.59 | 6 | 3 | 6.0 | no | Asheville Hwy [US-25 BUS] 0.28 mi > Naples Rd [SR-1534] 1.33 mi > Howard Gap Rd [SR-1006] 4.65 mi > Chimney Rock Rd [US-64] 0.75 mi > Four Seasons Blvd [US-64] 0.05 mi |
| 3 | 12.32 | +3.09 | 7 | 4 | 4.7 | no | Asheville Hwy [US-25 BUS] 3.07 mi > Hillgirt Rd [SR-1529] 0.28 mi > Brookside Camp Rd [SR-1528] 1.02 mi > Howard Gap Rd [SR-1006] 3.39 mi > Chimney Rock Rd [US-64] 0.75 mi > Four Seasons Blvd [US-64] 0.05 mi |
| 4 | 10.92 | +1.69 | 7 | 3 | 5.8 | no | Asheville Hwy [US-25 BUS] 0.55 mi > S Naples Rd [SR-1695] 0.23 mi > Naples Rd [SR-1534] 0.93 mi > Howard Gap Rd [SR-1006] 4.65 mi > Chimney Rock Rd [US-64] 0.75 mi > Four Seasons Blvd [US-64] 0.05 mi |

Leading course: leave by ramp (Ramp); rejoin by ramp (Ramp). Ranked on the order above.

Reviewer questions on the leading course (a "no" removes it and the next row leads):
1. ramp -> Asheville Hwy [US-25 BUS] at 35.39865, -82.50823: is this turn permitted and at-grade? Camera 14-0901 CCTV is 23 ft away.
2. Asheville Hwy [US-25 BUS] -> Brookside Camp Rd [SR-1528] at 35.36135, -82.48112: is this turn permitted and at-grade? No camera within 1,000 ft (nearest I-26 Brookside Camp Rd CCTV, 5,440 ft).
3. Brookside Camp Rd [SR-1528] -> Howard Gap Rd [SR-1006] at 35.37901, -82.47367: is this turn permitted and at-grade? No camera within 1,000 ft (nearest I-26 Brookside Camp Rd CCTV, 1,384 ft).
4. Howard Gap Rd [SR-1006] -> Chimney Rock Rd [US-64] at 35.34974, -82.43223: is this turn permitted and at-grade? No camera within 1,000 ft (nearest D13-1078 I-40 mm105 NC-18, 3,876 ft).
5. Chimney Rock Rd [US-64] -> Four Seasons Blvd [US-64] at 35.34140, -82.43999: is this turn permitted and at-grade? Camera D13-1078 I-40 mm105 NC-18 is 61 ft away.
6. Four Seasons Blvd [US-64] -> ramp at 35.34092, -82.44058: is this turn permitted and at-grade? Camera I-26 mm 49 CCTV is 136 ft away.

### 6 Wrong-way driver, I-77 SB MM 18 (Mecklenburg)

- Card: rolling roadblock, not a closure. Placed on 10400077060 at LRS 12.28; closure modelled as 0.25 mi each side.
- Search area: roads within 6 mi of the incident; path from 4 mi upstream to 5 mi downstream. Normal route over that stretch: 9.65 mi. Courses found: 5.
- The 3-mi area held no diversion, so the 6-mi area was used (as the page does).
- Message signs on the affected carriageway in the search area: none found. No course can be signed from this data.

| # | Total mi | Added mi | Turns | Turns w/o camera | Mi on SR | Signable | Surface roads |
|---|---|---|---|---|---|---|---|
| 1 | 16.80 | +7.15 | 2 | 0 | 0.0 | no | W W T Harris Bv [NC-24] 6.18 mi |
| 2 | 16.60 | +6.95 | 3 | 2 | 0.0 | no | Statesville Rd [US-21] 1.17 mi > W W T Harris Bv [NC-24] 5.73 mi |
| 3 | 10.22 | +0.57 | 4 | 3 | 2.5 | no | Statesville Rd [US-21] 3.44 mi > US-21 [US-21] 0.02 mi > Statesville Rd [US-21] 0.27 mi > Statesville Rd [SR-2691] 2.53 mi |
| 4 | 10.26 | +0.61 | 4 | 3 | 2.5 | no | Statesville Rd [US-21] 1.92 mi > Lakeview Rd [SR-2112] 0.62 mi > Reames Rd [SR-2110] 1.83 mi |

Leading course: leave by ramp (I-77 To W W T Harris Bv Ra SB); rejoin by ramp (S I-85 Ra). Ranked on the order above.

Reviewer questions on the leading course (a "no" removes it and the next row leads):
1. ramp -> W W T Harris Bv [NC-24] at 35.34871, -80.84906: is this turn permitted and at-grade? Camera CCTV-0I0077N0018.47 is 486 ft away.
2. W W T Harris Bv [NC-24] -> ramp at 35.31255, -80.76009: is this turn permitted and at-grade? Camera CCTV10-I85-45S_NC24 is 358 ft away.

### 7 Flooding, I-95 SB MM 10 (Robeson)

- Card: partial: right lane + shoulder closed, worsening. Placed on 10400095078 at LRS 28.26; closure modelled as 0.25 mi each side.
- Search area: roads within 3 mi of the incident; path from 2 mi upstream to 1.5 mi downstream. Normal route over that stretch: 3.71 mi. Courses found: 2.
- Message signs on the affected carriageway in the search area: none found. No course can be signed from this data.

| # | Total mi | Added mi | Turns | Turns w/o camera | Mi on SR | Signable | Surface roads |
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

| # | Total mi | Added mi | Turns | Turns w/o camera | Mi on SR | Signable | Surface roads |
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

| # | Total mi | Added mi | Turns | Turns w/o camera | Mi on SR | Signable | Surface roads |
|---|---|---|---|---|---|---|---|
| 1 | 3.61 | +0.10 | 0 | 0 | 0.0 | yes | (ramps only, no surface road) |
| 2 | 4.33 | +0.82 | 2 | 0 | 0.2 | yes | Aviation Pkwy [SR-3097] 0.19 mi |
| 3 | 4.04 | +0.53 | 4 | 0 | 0.4 | yes | Aviation Pkwy [SR-3097] 0.20 mi > Aviation Pkwy [SR-3097] 0.19 mi |

Leading course: leave by ramp (I 540 Exit 2 Ramp WB); rejoin by ramp (Aviation Pkwy To I 540 Ramp WB). Ranked on the order above.

Reviewer questions on the leading course (a "no" removes it and the next row leads):
1. Does the incident lie between this interchange's off-ramp and on-ramp? The course exits and re-enters at one interchange with no surface road; it is real only if so.

### 10 Multi-vehicle crash, I-73 NB MM 96 (Guilford)

- Card: FULL closure after diversion (multi-vehicle crash). Placed on 10000073041 at LRS 7.3; closure modelled as 0.25 mi each side.
- Search area: roads within 3 mi of the incident; path from 2 mi upstream to 1.5 mi downstream. Normal route over that stretch: 4.35 mi. Courses found: 4.
- Message signs on the affected carriageway: DMS07-I73-100N (LRS 11.3). A course is "signable" only if one lies upstream of its exit.

| # | Total mi | Added mi | Turns | Turns w/o camera | Mi on SR | Signable | Surface roads |
|---|---|---|---|---|---|---|---|
| 1 | 5.03 | +0.68 | 2 | 2 | 0.1 | no | Rehobeth Church Rd [SR-1115] 0.05 mi |
| 2 | 4.77 | +0.42 | 3 | 3 | 1.1 | no | Old Randleman Rd [SR-1104] 0.36 mi > Rehobeth Church Rd [SR-1115] 0.74 mi |
| 3 | 6.78 | +2.43 | 3 | 1 | 1.4 | no | Rehobeth Church Rd [SR-1115] 1.44 mi > US-29 [US-29] 2.09 mi |
| 4 | 4.62 | +0.27 | 3 | 3 | 1.7 | no | Old Randleman Rd [SR-1104] 0.25 mi > S Holden Rd [SR-1392] 1.46 mi |

Leading course: leave by ramp (I-85n On Ramp); rejoin by ramp (I-73n On Ramp). Ranked on the order above.

Reviewer questions on the leading course (a "no" removes it and the next row leads):
1. ramp -> Rehobeth Church Rd [SR-1115] at 36.00167, -79.82010: is this turn permitted and at-grade? No camera within 1,000 ft (nearest CCTV07-I85-122S_I73N, 2,082 ft).
2. Rehobeth Church Rd [SR-1115] -> ramp at 36.00239, -79.81985: is this turn permitted and at-grade? No camera within 1,000 ft (nearest CCTV07-I85-122S_I73N, 2,092 ft).

## What was seen, computed and inferred

- **Seen:** the ten scenario cards in the PDF; the contents of the lineage zip (checksums all pass); the captured NCDOT responses, including raw segment lists for I-26 and S Holden Rd, which agree with the courses.
- **Computed:** every course, rank, mileage, turn point and camera distance, from the 65 captured responses, run twice on 2026-11-05: once with the old junction rule (reproduces every 2026-11-03 leader and course count) and once with the new one. Scenario #1 reproduces the archive's own course list exactly: same three courses with identical legs, route-number turn counts and camera counts (9.22, 12.91 and 14.05 mi). The tables count turns by street name, so #1 shows more turns than the archive does. Coordinates are converted from NC State Plane with the skill's own function.
- **Inferred:** that each course is drivable. Direction on ramps is assumed from digitization, at-grade junctions off the interstate are assumed, and the ranking order is the proposed default.

## Changes I made to the archived search, and why

The archived search (PARETO2) was run unchanged first. I then added five things; the first three leave #1 unchanged, the fourth changes only how courses are ranked, and the fifth changes which ramp contacts count as connections. Please confirm or reject each.

1. **Same interstate across a county line.** The archived search treated the same carriageway under another county's RouteID as an exit, so #5 returned no courses (11 labels). Treating it as the same road gives 8 courses. #5's I-26 data also has a measure gap (Henderson County, 0.33 to 0.923 mi) that a differently identified interstate piece bridges; I did not check the other scenarios for gaps.
2. **Ramp stubs under 264 ft do not count as leaving a road.** The "no returning to a road already left" rule was discarding #2's shortest course because a 0.01-mi ramp stub on N Halifax Rd counted as leaving it. With the change #2's leader drops from 14.33 to 12.63 mi. #9's list also changes: two 4.22-mi courses give way to one 4.04-mi course.
3. **Courses with no surface road are kept apart from those with one.** In #3, #7, #8 and #9 an exit-and-re-enter at one interchange beat every real surface course on every measure and hid them. They are now listed but cannot hide the surface courses.
4. **Turns are counted by street name, not route number.** The archived count treats a run of different streets under one route number (US-70 through downtown Raleigh) as no turns. With the street-name count the leader changes in #4 (15.03 to 11.80 mi) and #5 (14.71 to 12.62 mi) and is unchanged elsewhere.
5. **A ramp that crosses an interstate does not connect to it (2026-11-05).** The old page joined any segment ends within a few feet, so a ramp passing over or under an interstate was treated as joining it. The rule now: a ramp touches an interstate only where the ramp's own route ends or begins. If the ramp's route continues past the contact (same RouteID, measure carries on, same point) and the continuation leaves on the opposite side of the interstate's line (angle at least about 20 degrees), the contact is a crossing and the ramp end gets its own node; geometry is not moved. It applies only to ramp-to-interstate contacts, because a ramp route legitimately runs on through an at-grade terminal on a surface road. Ramp ends treated as crossings, by scenario: #1 3, #2 4, #3 12, #4 10, #5 0, #6 20, #7 4, #8 5, #9 16, #10 17 (each crossing has a start and an end). The same list comes out of an independent Python check (detour_engine/junction_check.py) in every scenario, and in #6 it flags the three known crossings (RMP-6021, 6024, 6025) and none of the five hand-checked merges. What it changed: in #6 the old normal and primary routes used a ramp contact at the I-85/I-77 interchange that the rule classes as a crossing; they now go straight from I-85 SB to I-77 SB instead, and the #6 figures rise by 0.01 to 0.02 mi. In #10 the normal route lengthens by 0.03 mi. Nothing else changed.

## Open items and flags

- **The I-85 SB to I-77 SB connection in #6 is new.** With that ramp contact disconnected, the search reached I-77 SB through a freeway-to-freeway node where the two carriageway segments meet (the page allows interstate to interstate). That node was not checked against a map or a camera, so it is a reviewer question for #6, not a settled junction.
- **Overpass versus at-grade on surface roads cannot be decided from this data.** The fix covers ramps. A surface road that crosses an interstate or another ramp at a shared segment end is still treated by the old rule (interstate to non-ramp is forbidden; surface to surface is allowed). #10's Rehobeth Church Rd contact is the live example.
- **Earlier figures for #1 differ.** My session summary gave #1's three courses as 9.22, 9.74 and 14.57 mi. The archive's own PR2.json and a fresh replay both give 9.22, 12.91 and 14.05 mi, so I used those; the 9.74 and 14.57 figures are unexplained and should be treated as wrong.
- **Search bound.** #2, #4, #5 and #6 found nothing in the 3-mi area and used the 6-mi area. Courses are capped at 2 times the primary length (1.4 times for #4, where 2 times did not finish). A course beyond the cap is not listed.
- **#5 position is approximate.** The nearest device is 4.0 signed mi from MM 44 and the box spans the Buncombe/Henderson line; every #5 result inherits that. The card says Buncombe; the computed county is Henderson.
- **County findings still stand:** #2 (card Johnston, computed Nash) and #3 (card Orange, computed Randolph).
- **ICM:** whether an agency ICM response applies to #5 and #8 is unchecked, because the decision-matrix rows are not available. If one applies it leads only if the matrix returns it, and it must still pass the rules on this road data.
- **#4 and #6:** the fatal-crash investigation (#4) and the rolling roadblock (#6) go to the work-zone plan and the private operator, as carried forward from the earlier project notes (not rechecked in this session); the courses here are the NCDOT-data view only.
- **#4 exit ramp name:** the leading course leaves by a ramp the data names for I-40 WB Exit 289, although the incident is on the I-440 EB carriageway. Confirm that ramp is reachable from I-440 EB before relying on it.
- **Portable cameras:** per the earlier locate run, the #4 cameras are portable (P prefix) and one has a description naming I-40; they may have moved.
- **#6 has no message sign** on the affected carriageway in the area, so none of its five courses is signable.
