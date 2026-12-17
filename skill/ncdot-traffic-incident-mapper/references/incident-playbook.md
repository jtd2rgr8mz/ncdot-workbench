# Incident diversion and ITS-use playbook

This is how to turn the GIS facts into a traffic-incident-management (TIM) sketch. The output is a planning aid. Say so,
and point to the agency's official incident/detour plans as the authority wherever they exist.

## 1. Fix the incident location in both milepost systems
If the incident arrives as route + direction + mile marker (the usual case for reports, logs and scenario cards), run
`scripts/locate.py` as in `references/locating.md`: device anchor → county, RouteIDs, LRS, point, and the cameras and
signs around it. Use the computed location (county, RouteID, LRS) everywhere in the output: titles, tables, maps. Don't carry the
report's place name next to it. Stated counties are often wrong; three of the ten training scenarios gave one that the
data doesn't support. If the report named a different county, say so once, in a separate "location corrected" line,
so the sender can fix their source. If it arrives as a point:
1. Convert the location to EPSG 2264 (`ncdot_tim.py point`).
2. Get the LRS route + measure (Identify Route Milepost, or read the hatch numbers on a rendered map). The tool returns
   the nearest route of any class, so check the answer is the reported road and direction (ncdot-services §10). If it
   is not, get the reported road from Return Route, project the point onto it (`ncdot_tim.py snap`) and ask the tool
   at the projected spot; a point more than 100 ft from that road is off, so say so (ncdot-services §11).
   The roads layer's pieces of the reported road give the same measure and the RouteID with no job (§11); the
   incident log's location snapshot does this for typed coordinates.
3. Get the signed milepost / nearest exit from ITS device names (`locate.py anchors`); ramp StreetNames are weaker,
   because a ramp can join the mainline well past its crossroad.
4. Name the direction of travel. Inner and Outer are used only for I-485 and I-277 (the NCDOT Control Room SOP manual,
   VER 2-11, §5.4.1 and §14.3.8; §14.3.8 adds "in Charlotte"), and are written in full, never abbreviated. On those two
   routes give Inner/Outer *and* the compass direction on that side (on the south side of a clockwise-Inner loop,
   Inner = westbound, Outer = eastbound). Every other route, I-440 and I-540 included, takes N/S/E/W by route number,
   or "Both Directions" written in full. Confirm the direction against device descriptions ("Prior to I-77") rather
   than assuming.

## 2. Scenario table
Make one row per realistic blockage, not one generic answer:
- each direction of each mainline through the area,
- the system-to-system ramps (a ramp closure needs a loop-around through the next service interchange),
- optionally, the incident inside the interchange that blocks several movements.

Columns: incident location | upstream warning device(s) | last exit before the incident | best course (method:
`diversion-method.md`) with its open reviewer questions | rejoin point | cameras that watch each part.

## 3. Choosing diversion routes
Choose by `references/diversion-method.md`. It lays out every real course, removes options with no reality or value,
ranks what remains, and turns data gaps into reviewer questions. The points below feed that method and stay in force:
- The next service interchanges and the arterials that connect them are where real courses usually come from. On a
  beltway, the beltway itself is often the first diversion for the radial interstate, and vice versa.
- A course through the system interchange nearest the incident runs into the queue that forms there. The decided
  measures don't capture this yet, so state it as a note on the course (see the method).
- Every road a course names must be visible and labelled on a rendered map, or labelled as an inference. Connection
  comes from the road data (segment ends meeting, ramp-only access to the interstate). A rendered corridor map
  (`corridors` in the webmap config) is how the reviewer sees it. Lines crossing on a map don't prove an at-grade
  connection; each such crossing becomes a reviewer question naming the camera that can answer it.
- Arterial capacity is far below interstate capacity. State the escalation logic: short incidents mean inform and
  clear; long full closures mean active diversion, with signal-timing coordination with the local signal owner (in
  Charlotte, the City of Charlotte).
- Truck suitability (industrial corridors, turn radii, posted restrictions) is not in the data. It is a reviewer
  question on the course.
- Call each output course a "detour" or an "alternate" by the manual's triggers, and say which trigger applied
  (`diversion-method.md`, "Flags from the SOP manual"). The word "detour" in this playbook's headings and in the method's
  title is the general sense, a way around the incident, unless a course has been labelled.

## 4. Device roles
For each device, give one concrete job in the scenario:
- **Verify**: the camera nearest the incident (confirm lanes blocked, severity, responders on scene).
- **Queue**: cameras upstream in the affected direction, in order, so the TMC can see how far the queue has grown.
- **Diversion**: cameras at each exit, turn and rejoin point of the detour; name the stretches with no coverage.
  Count only working cameras at road locations. Encoders listed at a control centre (STOC, MRTMC), names marked
  OFFLINE, and Division camera IDs for cameras sited elsewhere don't count (see "Which devices count" in the method).
- **Downstream / opposite direction**: rubbernecking and clearance confirmation.
- **Warn**: message signs (DMS) that tell approaching traffic. The first job is the sign upstream of the last exit in the
  affected direction, which is also the first ranking measure. The manual's full sign set is in 4a below. A DMS downstream of the incident is
  useless for that incident; say which incidents it *does* serve.
- **Comms**: hubs/switches that many devices depend on. A single hub failure can blind several cameras at once; treat it
  as a resilience note, and say the inventory does not show which device uses which hub.

Report gaps explicitly: a direction with no upstream DMS, a detour junction with no camera.

### 4a. The manual's sign set (SOP manual VER 2-11, ch06; added 2026-11-09)
The manual asks for more signs than the one upstream of the exit. The ranking measure is unchanged (it still asks only
for a sign upstream of the exit); this set is the list of actions attached to a course. Build it in this order:
1. **Required (§6.5.3):** any DMS within the area the incident affects, for example one inside the queue.
2. **Should (§6.5.4):** any DMS at or before a key decision point, for example before the exit where a detour or
   alternate begins.
3. **20/10 rule (§6.5.6),** a general guideline whose distances scale with the expected duration in hours, H:
   - affected route: DMS within the affected area and within 20×H miles of the incident or the end of the queue;
   - adjacent routes: DMS on adjacent routes within the DMS activation area for the affected route and within 10×H miles
     of the adjacent route's intersection with the affected route;
   - if the duration reaches into another Division or state, the list says "discuss with a supervisor/POC first" and does
     not select those signs.
4. **Ramp or shoulder incident (§6.6):** only DMS on the route where the ramp or shoulder is affected, within 10 miles,
   unless a farther one is at or before a key decision point. No adjacent routes.
5. **Reported wrong-way driver (§6.18):** all DMS within a 20-mile radius on the main route and within 10 miles on
   adjacent routes.

For each sign the list shows its distance, its position (affected route or adjacent), and which of the five items put it
there.

What the data cannot settle, and how the list handles it:
- **"Affected area" and "activation area"** are used in §6.5.6 but not defined there. The list does not invent a
  boundary. The 20×H and 10×H distances are the only limits computed, each sign is marked inside or outside them, and
  the area itself is stated as unconfirmed. The manual's tool for it is the NC Operations Map (§6.5.1).
- **The end of the queue** is unknown before an incident, so distances run from the incident point and the list says so.
  A sign inside the queue (item 1) stays a stated unknown.
- **Expected duration.** H is an input. If none is given, run H = 1 and label the list "duration not given, 1 hour
  assumed".
- **Live status and current message.** The inventory has no live status (the manual's statuses are Comm Error, Offline
  and Pixel Error, ch19) and no current message. The list says "status not checked" and, for each sign, that its current
  message and priority must be checked before activation: a higher-priority message (§6.3.1) is not overwritten without
  noting its wording and restoring it afterward. Signs that are needed but not working go on the Mini-Update (§14.3.9).

Wording by sign position (§6.13, §6.14, §6.15), when the sketch drafts sign text:
- Affected route, 0-20 miles: "[X] MILES AHEAD". 20+ miles: "NEAR EXIT [X]" (or "NEAR [CITY]" / "NEAR [STATE LINE]" if no
  exit is near). In areas with many interconnected interstates, use "NEAR EXIT [X]" even within 20 miles.
- Adjacent route: never miles. Use "NEAR EXIT [X]", "NEAR [CITY]" or "NEAR [STATE LINE]" at any distance.
- Template for the affected route: incident type | distance | lanes closed or driver action (for example
  "CRASH | 5 MILES AHEAD | RIGHT LANE CLOSED"). The adjacent-route templates add the affected route and direction.

This part of the playbook is written here only. `ncdot_tim.py devices` and `locate.py` still return the signs upstream of
the exit and do not build this set; that is a code change, not made.

## 5. Evidence discipline (this is what keeps the work strong)
Keep three buckets separate in every report:
1. **Seen**: things you observed directly (a rendered map you looked at, a JSON response you read, a device record).
2. **Computed**: results from `ncdot_tim.py` or a service operation, with the input that produced them.
3. **Inferred**: road identities read from shape alone, direction conventions, junction types, operational status,
   anything about the real world that the data does not state. Where an inferred item decides whether a detour course
   is real (a junction type, a ramp's direction), it becomes a reviewer question on that course (`diversion-method.md`).

Never move a claim into "Seen" because it is plausible. If the user ran the request and pasted the result, say that you
are relying on their paste. If a check was not run, the honest wording is "not checked", not "should work".

## 6. Operator wording (SOP manual VER 2-11, added 2026-11-09)
When the sketch quotes or drafts text an operator would post or log, use the manual's wording:
- "Crash", not "Vehicle Accident"; "Closed", not "Blocked".
- Exit number in parentheses.
- No SR numbers in a detour sign message; use the road's common name.
- Message-sign text uses "N-BND" style or plain N/S/E/W, never "NB" or "EB" (Appendix D).
- Sign wording differs by label: "FOLLOW DETOUR" for a detour; "USE ALTERNATE" or "SEEK ALTERNATE" for an alternate.

The manual is the authority on this wording. The full list of rules is in the Project doc
`claude/ncdot_sop_manual_requirements_2026-11-09.md`, and the manual's text is in `sop_manual/`.
