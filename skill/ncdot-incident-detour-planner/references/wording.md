# Evidence and operator wording

Cut by script on 2026-12-19 from the Project's incident-playbook.md (sections 5 and 6), unchanged: how the plan is reported (seen, computed, inferred) and the SOP manual's wording for the messages and the log.

## 5. Evidence discipline (this is what keeps the work strong)
Keep three buckets separate in every report:
1. **Seen**: things you observed directly (a rendered map you looked at, a JSON response you read, a device record).
2. **Computed**: results from this skill's scripts or a service operation, with the input that produced them.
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
