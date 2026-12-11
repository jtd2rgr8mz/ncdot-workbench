# Item 2: the operator app prototype, for supervisors

**Status:** on `main`: prototype 1 (#9, D25), prototype 2, the rule-based drafts (#11), and the one interface (#19, D39, in force by D40). On 11 Dec the app's four interfaces were replaced by one map and one panel for one incident, running the two pages' logic from source. The duty table below describes the app before D39; the section "After D39" at the end says what changed for each duty. "Done" and "Next" are current.

## Why

The app is a proposed tool for TMC operators. It supports their duties as the SOP defines them, and it will be proposed to supervisors (D22). The first deliverable is a **prototype**:
- it shows the app and its features working, in full;
- it carries none of the weight of a full app with a backend;
- it drops nothing the eventual full application needs.

## Decided

- **Delivery:** one HTML file first, which a supervisor opens with no install. After that, check whether Vercel can host the prototype (D22).
- **Git:** the prototype is built from `main`. Each version shown to supervisors is marked with a tag (`demo-v1`, …). There is no long-lived prototype branch (D22).
- **Scope:** one app, not three tools. The existing single-file pages keep working and stay byte-exact (D19, D22). Until D39 the app held them as they were, in frames; since D39 it runs their logic files from source, unchanged, in one interface.
- **The SOP** (Control Room SOP Manual VER 2-11, 06.24.2026) guides the app; it doesn't limit it. Its text is not in this repository, which refers to it by section number only (D23).
- **The flow below is approved** (D24). Where the code and the SOP differ, the code is kept for now, and each difference is listed under "Return later" (D24).

## The SOP as a guide

The SOP guides the app; it doesn't limit it. Nothing the existing code does is dropped because the SOP doesn't mention it. The app is meant to improve the current system and be a tool for operators, so it builds on the two tools rather than rewriting them to fit the SOP's wording.

## The duties, in the order an incident runs

**Served** means the existing code does it. **Partly** means it does some of it. **Not** means nothing does it yet.

| # | Duty (SOP) | What the SOP requires, in short | Today | Where |
|---|---|---|---|---|
| 1 | Shift sweep and exchange (2.7, 2.9, 14.1.6, 15.1.3) | Within 15 minutes: review what is active or ongoing, the previous Shift Update and the log entries | **Not** | The incident log keeps a log, but has no "start of shift" view |
| 2 | Detect and investigate (4.1, 4.6, 4.10) | Check the CAD feed and the traffic maps every 15 minutes; prioritise higher order routes (2.5); compare sources | **Not** (outside systems) | The app can't read the CAD feed or HERE. It can keep a 15-minute check reminder |
| 3 | Locate the incident (4.1.6, 5.4–5.7, 2.5, 2.6) | Route, direction (odd = N/S, even = E/W, Inner/Outer only on I-277 and I-485), nearest signed cross street, mile marker, county; concurrent routes named by the higher order rule | **Partly** | Site lookup gives the road, milepost, county, nearby roads and structures. The incident log has the direction rules and the county and exit narrowing. Nothing gives "nearest signed cross street (Exit n)", and nothing applies the concurrent-route naming rule |
| 4 | Confirmed or verified (4.2–4.5) | Confirmed: on CCTV, or reported by NCDOT, or by SHP/LE with a unit on scene. Verified: an impact is seen, or SHP/LE has no unit there yet. Each status leads to a different response | **Not** as a status | The incident log records the detection source, not the confirmation status |
| 5 | Log the detection method (15.4) | The first way it was detected, not how it was confirmed | **Served** | Incident log, detection source (15.4.2) |
| 6 | Classify: major, intermediate or minor (15.12) | Set by the facility, the closure, the expected clearance time and the incident features | **Partly** | The Mini-Update criteria use the 15.12.2 major test. There is no full classification |
| 7 | TIMS entry (5.3, 5.8–5.10, 5.12, 5.17, 5.20) | Whether to enter it; the incident type ("Reported Incident" until confirmed); the impact level (HIGH, MEDIUM or LOW by route type, lanes and 15.12 class, never lowered); the condition; the Reason text ("The left lane is closed near Gorman St (Exit 295)", "due to a reported incident" if only verified); DOT Notes ("Detected via …, Confirmed via …, initials") | **Not** | Nothing drafts TIMS fields. These are clear, rule-based drafts |
| 8 | DMS selection (6.5, 6.6) | Signs within the affected area or before a decision point. The 20/10 rule, **scaled by expected duration** (1 h: 20/10 mi; 2 h: 40/20 mi). Ramps and shoulders: the affected route only, within 10 mi | **Partly** | The workbench incident plan selects signs at a fixed 20 mi on the route and 10 mi on adjacent routes. It doesn't scale with duration and has no ramp or shoulder rule |
| 9 | DMS wording (6.3, 6.7–6.13, 7.8–7.13, App. D) | At most 2 panels of 2–3 rows each, all caps, set words ("CRASH", "CLOSED"), distance wording ("5 MILES AHEAD" or "NEAR EXIT 285"), the detour and alternate templates, approved abbreviations, the priority order when a sign is in use | **Not** | Nothing drafts messages. The templates are fixed enough to fill from the incident and the detour |
| 10 | Detour or alternate route: when (7.1, 7.2) | Detour: all lanes closed for an extended period. Alternate: 50% or more of lanes closed at peak with a mile or more of queue, and expected to last 30 minutes or more | **Not** as a prompt | — |
| 11 | Detour: plan a viable one (7.3.1) | Leave before the incident and return after it; road class (interstate to interstate is best; a small US/NC road or an SR needs approval); avoid tolls, roundabouts, rail crossings and town centres; shortest, with fewest turns; faster than staying | **Partly** | Workbench course search: leave before, rejoin after, road-class rule, turns counted; quick routes. Not checked: tolls, roundabouts, rail crossings, town centres, travel time against staying |
| 12 | Detour: write it (5.18, 7.4–7.6) | Turn by turn, one turn per sentence, exit numbers and common names, the direction of travel, both directions written separately | **Partly** | The workbench lists course turns. It doesn't write the TIMS sentence form |
| 13 | Junction movements (supports 11 and 12) | Whether each turn on the course can actually be made | **Served** | Site lookup answers, and Courses (agenda item 1, #6) |
| 14 | Cameras (4.8, 4.9) | Get a visual. Watch the incident, the whole queue and the end of the queue | **Partly** | The workbench incident plan names a verify camera. There is no "end of queue" camera |
| 15 | Contacting NCDOT, SHP and LE (3.7, 3.15, 3.17–3.20) | When to contact NCDOT; what to ask SHP/LE; when the CAD-feed call is allowed (30 min after the report is entered, or 15 min after a unit arrives); agreed call-back times | **Not** | Fits as checklists and timers on the incident |
| 16 | Special Alert check (10.7) | A 2-digit interstate or NC 12, and either a full closure with one B criterion or congestion over 5 mi | **Not** | The Mini-Update draft only reminds you of the 30-minute rule. The criteria themselves aren't checked |
| 17 | Mini-Updates (14.3) | Criteria (14.3.1, 14.3.3); the quick initial update; follow-ups hourly up to 4 h, then every 2 h; the subject format (14.3.8); content (14.3.9); writer and reviewer named (14.1.5) | **Served** | Incident log: criteria, draft, subject line, reminders. There are no timers for when each follow-up is due |
| 18 | Log entry (15.5, 15.6) | One row per incident or action, with the log fields; the maximum lanes closed and the maximum queue are never lowered; 24-hour times | **Served** | Incident log: v32 entries, chronology, maximum queue (14.2.8), lane impact |
| 19 | Shift Update (14.2) | Times 1:15 PM, 9:15 PM, 5:15 AM; which incidents to include (14.2.6); sections by Division; the line format (14.2.8, queue in ¼ mi steps); concurrent routes get one line with both TIMS numbers (14.2.9) | **Served** | Incident log, Shift Update. Division sections and the 14.2.9 rule are not checked here |
| 20 | Incident over (2.4) | Lanes and responders clear, or the end time passes, or the POC confirms. Only then do response measures stop | **Partly** | The log records times. Nothing prompts the operator to undo the DMS, TIMS entry and alerts |
| 21 | Major incident timeline (15.11, 15.13–15.15) | When it's needed (by Division and duration), the header fields, one line per action, DMS and detour text included | **Not** | The chronology already holds most of the body |
| 22 | Shift end (2.10) | Hand off unfinished tasks | **Not** | Fits as a hand-off view of what is still open |

**Not in the incident flow, and kept for later:**
- IMAP dispatch and its own log (ch. 8, 15.7–15.10);
- weather and the road closure report (ch. 9);
- the Amber, Blue, Fugitive and Silver alert checklists (ch. 10, App. A–C);
- NCTA (ch. 11);
- ramp meters (ch. 12);
- dashcam images (ch. 13);
- HELP and WEA (ch. 16);
- protests (ch. 17);
- video recording (ch. 18);
- device malfunctions (ch. 19).

The structure proposed below leaves room for them.

## The flow: one incident, carried through one app (approved 29 Nov)

The prototype is built around **one incident record** that every screen reads and adds to. It is kept in the browser and can be exported. The app **drafts and checks; the operator decides and sends.** It doesn't write to TIMS, Vanguard or email. That keeps it a decision aid that supervisors can judge without any change to the systems already in use.

1. **New incident: where.**
   - The operator gives a point, or a route and mile marker.
   - The site lookup fills in the road, direction choices, county, milepost and nearby structures.
   - Still to add: the nearest signed cross street with its exit (3), and concurrent-route naming (3).
2. **What and how sure.**
   - The incident type, lanes closed out of lanes available, and the expected duration.
   - The detection method (5) and the confirmed or verified status (4).
   - From these the app works out the 15.12 class (6), the TIMS impact level and condition (7), and whether a detour or alternate route is called for (10).
3. **Response, drafted.**
   - The TIMS Reason text and DOT Notes (7).
   - The detour or alternate route, from the course search with the viability checks (11), written as TIMS sentences (12).
   - The DMS list under the 20/10 rule, scaled by duration (8), and the messages from the templates (9).
   - The Special Alert check (16).
4. **While it runs.**
   - The chronology and log entry (18).
   - Mini-Update criteria, draft and follow-up timers (17).
   - CAD-feed call and call-back timers (15).
   - Maximum queue and lanes closed, never lowered.
5. **Over.**
   - The 2.4 check, and a list of what to undo: DMS, TIMS, alerts (20).
   - The final Mini-Update.
   - The timeline when 15.13 calls for one (21).
   - The incident's line for the Shift Update (19).
6. **Shift view.** What is open, what is due (Shift Update times, Mini-Update follow-ups), and a hand-off list (1, 22).

**The prototype must demonstrate steps 1–5 on one recorded incident**, scenario 1 with the I-40 closure the workbench already holds. Demo mode uses recorded NCDOT replies, so it works anywhere. Step 6 can be a simple list.

**New work, all rule-based and testable offline:**
- the confirmation status (4);
- the 15.12 classification (6);
- TIMS drafts (7);
- duration-scaled DMS selection (8);
- DMS wording (9);
- the detour triggers (10);
- the extra viability checks (11);
- the sentence form of detours (12);
- the Special Alert check (16);
- timers (15, 17);
- the "over" check (20);
- the timeline (21).

The rest is reused from the incident log, the workbench and the site lookup without changing the two pages.

## Return later: where the code is kept over the SOP

Where existing code already decides something, the prototype keeps the code's behaviour. Each SOP difference is recorded below so the work can be picked up later. Where no code exists yet, the prototype doesn't build a rule for that point. It stays on the return list instead.

**Return later (code kept, SOP differs):**

| # | Point | The code does (kept) | The SOP says | Where |
|---|---|---|---|---|
| R1 | DMS selection distance | Fixed 20 mi on the route and 10 mi on adjacent routes | 20/10 scaled by expected duration in hours (40/20 for 2 h) | 6.5.6; `workbench/src/app/12_incident_plan.js` |
| R2 | DMS on ramp or shoulder incidents | Same selection as for lanes | The affected route only, within 10 mi unless at a decision point | 6.6; same file |
| R3 | Detour viability | Leave before, rejoin after, road-class rule, turns counted | Also avoid tolls (unless coordinated with NCTA), roundabouts, rail crossings and town centres; travel time must beat staying | 7.3.1; `workbench/src/app/09_course_search.js` |
| R4 | Detection method | The 15.4 codes 1–11 | 15.5 and 15.7 list different "Detected Via" names | 15.4, 15.5, 15.7; incident log |
| R5 | Inner/Outer in the log | Allowed on I-277 and I-485 | Not listed for logs (only N, S, E, W, Both) | 5.4.1, 14.3.8, 15.5; incident log |
| R6 | Incident class | The incident log's 15.12.2 major test, used for its Mini-Update criteria (kept). **Ruled 29 Nov (D29):** the app's class (`app/lib/rules.js`) reads 15.12.4 as the band between minor and major | Intermediate and minor are defined too. 15.12.4 prints "120 minutes or less" | 15.12; `incident_log/src/log/v32_interface/09_mini_update_criteria.js` |
| R7 | Shift Update layout | Lines in the 14.2.8 format | Division sections (14.2.7). A concurrent interstate is one line with both TIMS numbers (14.2.9) | 14.2.7, 14.2.9; incident log |
| R8 | Mini-Update follow-ups | Reminder text only | Follow-up due hourly up to 4 h, then every 2 h | 14.3.5; `incident_log/src/log/11_mini_update_draft.js` |

## Places where the SOP disagrees with itself

These are listed in the manifest that came with the SOP files. Under the 29 Nov ruling, the code's behaviour is kept for each one; R4 to R6 above carry them.

1. **Detection codes 1–11 (15.4) and "Detected Via" names (15.5, 15.7)** don't map one to one. The incident log uses 15.4 (kept, R4).
2. **Inner and Outer** are allowed for TIMS and Mini-Updates (5.4.1, 14.3.8) but aren't listed for logs (15.5). The incident log allows them on I-277 and I-485 (kept, R5).
3. **The intermediate test (15.12.4)** prints "120 minutes or less". Read as printed, almost every lane-closing crash qualifies. Ruled on 29 Nov: read as the band between minor and major, an expected clearance over 30 minutes that doesn't reach the major thresholds (R6, D29).
4. **"NA" in the IM log (15.7.2) and "don't enter NA" (15.8.2)** only matter for the IMAP log, which is not in the prototype.

## Done

- **Prototype 1** (#9, D25):
  - `npm run build:app` writes the app as one file. It opens from disk and starts in Demo mode (recorded NCDOT replies); Live mode asks NCDOT, which answers a page opened from disk.
  - The Incidents screen covers flow steps 1 to 3 in part: where (the site lookup), what and how sure (confirmed or verified), and hand-on to the incident log entry and the workbench scenario.
  - The workbench and the incident log are inside the app, unchanged.

- **Prototype 2**, the rule-based drafts (`app/lib/rules.js`), shown on the Incidents screen as step 3, "What the rules say":
  - the 15.12 class (6), with intermediate as ruled in D29;
  - the TIMS incident type, impact level (never lowered), condition, Reason and DOT Notes, each with a Copy button (7);
  - whether a detour or an alternate route is called for (10);
  - the Special Alert check (16).

  Each shows its reasons with the SOP sections. Step 2 gains the expected times, queue, peak hours, the cross street (offered from the site's junctions), and what is involved.

- **The one interface** (#19, D39): one map and one panel in place of the four interfaces.
  - The six steps on one incident record: Where, What, Rules, Detour, Signs and cameras, Log.
  - The workbench's course search, quick routes and sign and camera plan, and the incident log's Shift Update line, Mini-Update criteria and draft, run from the two pages' own source.
  - From the earlier "Next" list, done here: the workbench's DMS selection shown (kept, R1, R2); the detour written turn by turn (12); Mini-Update follow-up times (17); the list of what to take down when it is over (20); the Shift Update line (19).
  - Editing on the map: draw with Follow roads or straight lines, snapping, drag a point, pull the line, remove, undo and redo, polygon selection with "avoid these roads", measure, notes.

## Next (each its own pull request)

1. Bring in what the two pages have and the app still lacks (D41's Gap): from the workbench, map capture, saved views for scenarios 2 to 10, the Position menu, kept routes and the legend; from the incident log, its forms (notes, ICM, conditions, typed times), location snapshot, import and export, New shift, the chronology outputs. The user's four parts are the workbench's tabs "but more than that too" (D41); whether the geometry map belongs in the same interface is still open.
2. Check Live mode in a browser: the live path was run in Node only (D39).
3. DMS message drafts from the SOP's templates (9). They need the template text, which is kept out of this repository (D23).
4. The detour text: exit numbers and local names, and both directions written separately (12); the viability checks of R3 (11).
5. A detour off the Interstates: the course search follows a one-way Interstate carriageway, so elsewhere the detour is drawn by hand.
6. While it runs, and after: CAD-feed call and call-back timers (15); the timeline (21); the shift view and hand-off (1, 22).
7. Demo mode beyond scenario 1: roads for the other stored scenarios.
8. Before showing supervisors: tag `demo-v1`, then check Vercel hosting. Nothing is deployed without the user's go-ahead.

## How much of the SOP was read for this map

- **In full:**
  - chapter 2 (general operating);
  - chapter 4 (detection, verification, confirmation);
  - chapter 7 (detours and alternate routes);
  - 14.1–14.3 (Shift Updates and Mini-Updates);
  - 15.1–15.6 and 15.11–15.15 (logs, incident criteria, timelines).
- **The parts that bear on an incident:**
  - 5.1–5.23 (TIMS);
  - 6.1–6.13 (DMS use, selection and wording);
  - 3.6, 3.7, 3.15, 3.17–3.20 (documentation, contacting NCDOT, SHP/LE);
  - 1.4 (roles);
  - 8.18 (IMAP priorities);
  - 10.7–10.8 (Special Alert criteria and headlines).
- **By section heading only (from the table of contents):** the rest of chapters 1, 3, 5, 6, 8, 9 and 10; chapters 11–13 and 16–19; the appendices. Appendix D (DMS abbreviations) will be needed when DMS wording is built.

## After D39 (11 Dec): one interface

The four interfaces (Incidents, Site lookup, and the two pages in frames) became one map and one panel (`README.md`, "The application"; `DECISIONS.md` D39). The "Scope" line under "Decided" changes in one respect: the app no longer holds the two pages as they are; it runs their logic files from source, unchanged, and both pages still build byte-exact.

What this did to the duty table above:

| Duty | Before | Now |
|---|---|---|
| 3 Locate | Partly | The exit is chosen from the incident log's exit list for the route, direction and county; a shared carriageway is named by its highest route (L61). Still not done: the nearest exit worked out from the position (the list has signed mile markers, the lookup has county mileposts) |
| 8 DMS selection | Partly | The workbench's selection (kept, R1, R2) is shown in the app, and the operator ticks what is used |
| 11 Detour, plan | Partly | The course search runs at the incident's own location in Live mode, not only at the ten scenarios; roads can be avoided by selecting them. The viability checks of R3 are still not made |
| 12 Detour, write | Partly | Written turn by turn, one turn per sentence, from the path. A draft: exit numbers and both directions are the operator's |
| 14 Cameras | Partly | The workbench's verify, queue (upstream) and downstream cameras are shown; the operator ticks them |
| 17 Mini-Updates | Served | The time each one was sent is recorded, and the next follow-up's due time is shown (R8) |
| 20 Incident over | Partly | A list of what was put in place, to take down, from the incident's own record |

What is still open is listed under "Next" above.
