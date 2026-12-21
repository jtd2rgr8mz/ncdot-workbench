# The incident record: location, evidence and wording

This skill's own copy of three sections of the incident playbook (copied 2026-12-19; the playbook itself, with the
scenario table, diversion routes, device roles and the sign set, is in the separate detour skill). Use it whenever a
location is reported, logged or quoted.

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

## 2. Evidence discipline (this is what keeps the work strong)
Keep three buckets separate in every report:
1. **Seen**: things you observed directly (a rendered map you looked at, a JSON response you read, a device record).
2. **Computed**: results from `ncdot_tim.py` or a service operation, with the input that produced them.
3. **Inferred**: road identities read from shape alone, direction conventions, junction types, operational status,
   anything about the real world that the data does not state. Where an inferred item decides whether a detour course
   is real (a junction type, a ramp's direction), it becomes a reviewer question on that course
   (the detour skill's method).

Never move a claim into "Seen" because it is plausible. If the user ran the request and pasted the result, say that you
are relying on their paste. If a check was not run, the honest wording is "not checked", not "should work".

## 3. Operator wording (SOP manual VER 2-11, added 2026-11-09)
When the sketch quotes or drafts text an operator would post or log, use the manual's wording:
- "Crash", not "Vehicle Accident"; "Closed", not "Blocked".
- Exit number in parentheses.
- No SR numbers in a detour sign message; use the road's common name.
- Message-sign text uses "N-BND" style or plain N/S/E/W, never "NB" or "EB" (Appendix D).
- Sign wording differs by label: "FOLLOW DETOUR" for a detour; "USE ALTERNATE" or "SEEK ALTERNATE" for an alternate.

The manual is the authority on this wording. The full list of rules is in the Project doc
`claude/ncdot_sop_manual_requirements_2026-11-09.md`, and the manual's text is in `sop_manual/`.
