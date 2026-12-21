---
name: route_movement_evidence_2026-12-14
description: "14 Dec: route evidence, movement evidence and interchange notes kept apart in the workbench sign check and the incident log's exit-list notes (L68)"
updated: 2026-12-14
---

# Route evidence, movement evidence and interchange notes, kept apart (14 Dec 2026, ledger L68)

**Status: installed 14 Dec 2026 (UTC) as workbench 1.9.3 and the incident log build `a7ba5143…`**, on Austin's request in the thread "Separate route, movement and interchange evidence". The previous pages are in `tool_versions/` (way back at the end). This folder is the record and the evidence.

**Decided 20 Dec UTC (ledger L117), Austin's card "Keep hidden, reason shown":** an exit that only the exit list's wording supports stays hidden for that direction, with the reason shown under the exit; live NCDOT data still overrules a note.

Austin's request, in short: separate the evidence that a record belongs to a route direction from the evidence of which movements an interchange allows, and from notes about the interchange; let only confirmed movements on the route itself affect a classification; keep signing, history, connected roads and construction visible but apart; flag incomplete movement data instead of guessing; then test the result independently and challenge it, rather than repeat the classification.

## 1. What counts as evidence

Three kinds of text, defined here and used the same way in both tools.

| Kind | What it says | Where it is found | What it may decide |
|---|---|---|---|
| **Route evidence** | Which carriageway (direction of travel) a record belongs to | A message sign's name suffix (`DMS05-I40-285W` = W); a direction word right after the sign's own route at the start of its description, or after its milepost (`I-40 EB MM 291`, `I-73 NB @ mm 100`); a road piece's own name ending in a direction (`I 40 EB`); NCDOT RouteID's direction digit (digit 2 of the 11: `4` = SB, `6` = WB; `0` = the inventory direction) | The workbench's check of a sign against the road it sits on |
| **Movement evidence** | Which ramps exist: exit or entrance, from or to which direction of the route | Ramp names (`I 40 Exit 293 Ramp WB`, `Aviation Pkwy To I 540 Ramp EB`); in the exit list, a clause about the route's own movements in a certain wording (`Westbound exit and eastbound entrance`, `No westbound exit`, `Northbound exit only`) | Whether an exit is offered for a direction of travel in the incident log. Never which carriageway a sign is on |
| **Interchange notes (context)** | Anything else about the place: connected roads and destinations, signing, history, construction and openings, the form of the interchange, managed lanes | Words about another road (`(S of NC 54 SB)`, `US 220 south exit 79`, `No access from US 421 south to I-40 west`); `Signed …`, `Formerly …`, `Opened …`, `Will …`, `HOV`, `toll` | Nothing. Shown, apart, for reference |

Two flags sit beside these:

- **Incomplete**: a clause that speaks of the route's own movements in a wording that does not say which direction has which ramp (`southbound access is via exit 85`, `part of exit 13`, an opening date with an unclear movement). Shown as "Movement data incomplete (not used)"; it hides nothing and nothing is inferred from it.
- **Contradicted**: a movement clause that live NCDOT road data contradicts (section 4). Shown as "Contradicted by NCDOT road data (not used)", with the NCDOT evidence; it hides nothing. Live NCDOT data wins over the exit list, as the project instructions say.

## 2. What changed

### Workbench 1.9.2 → 1.9.3 (`12_incident_plan.js`, `00_header.js`)

Before: the sign check took any NB/SB/EB/WB word anywhere in a sign's description and in the names of the road it sat on, so a ramp name or a word about another road could make a "clash" between a sign and its road.
After: it compares route evidence only (table above). A road piece that is a ramp gives no direction, nor does a name with "To" in it; a sign's description gives a direction only right after its own route. The text of a clash is unchanged.

### Incident log `47298adc…` → `a7ba5143…` (`06_exit_lookup.js`, `07_county_and_exit_narrow.js`, `added.css`)

Before: an exit was hidden for a direction of travel when its exit-list note matched one of four wordings anywhere in the note, whatever the clause was about.
After: each note is split into clauses (at `;`, at sentence ends, but not after `Bus.`, `St.` and the like, and before `Northbound …`, `Formerly …`, `Opened …`, `Signed …`, `Leads to …`, `Will …`, `Was …`), and each clause is given one kind: movement, connected, signing, history, construction, facility (interchange), other, incomplete, contradicted, plus "cut" when the stored note stops at the list's 90-character limit. Only a movement clause on the route's own axis in a certain wording can hide an exit, and notes whose movement clauses disagree hide nothing. A movement on the other axis (a north/south movement on an east/west route) is shown as a connected road's direction. The chosen exit's note is now shown under the exit cell, grouped by kind, with every word of the source note kept.

## 3. Before and after (run)

**Workbench sign check, ten 18 Nov networks** (`probe/clash_probe.js`; outputs `probe/clash_pairs_1.9.2.json`, `probe/clash_pairs_1.9.3.json`): sign-to-road clash pairs 30 → 25. The sign plans are identical in all ten, and no page error. The five pairs removed are all in scenario 9 and all came from movement evidence or context, not route evidence:

| Sign | Its description | Road it was checked against | Why the old clash was false |
|---|---|---|---|
| DMS05-I540-1.5W | I-540 @ Pleasant Grove | ramp `I 540 Exit 2 Ramp EB` | ramp name (movement) |
| DMS05-I540-2.4W | I-540 @ Globe Rd | ramp `Aviation Pkwy To I 540 Ramp EB` | ramp name (movement) |
| DMS05-NC540Toll-68.7E_NC54 | NC540 @ MM 68.7 (S of NC 54 SB) | `NC 540 Hwy NB` (two pieces, 173 and 326 ft) | "SB" belongs to NC 54, another road (context) |
| DMS05-NC540Toll-68.7E_NC54 | same | ramp `Nc 540 To NC 147 Hwy Ramp NB` | ramp name (movement) and context |

The 25 kept are route against route (for example DMS05-I40-285W beside the `I 40 EB` carriageway, and the same sign against `NC 540 Hwy SB` whose RouteID digit says WB); they are kept as the check meant them.

**Incident log exit list** (`exit_note_classes.json`, by `probe/classify_all_notes.js`): 481 notes, 762 clauses: connected 278, signing 120, construction 126, movement 60, facility about 54, history about 39, other about 9, incomplete about 6, contradicted 1; 67 notes flagged cut at 90 characters. Hidden exits differ from the previous rule in exactly four places, each named in `tests/exit_notes.test.js`:

| Exit (route, number, county) | Direction | Change | Why |
|---|---|---|---|
| I-73 97B, Guilford | northbound | now hidden | "Southbound exits and northbound entrance": the plural was missed before. NCDOT agrees (section 4) |
| I-85 BUS 220, Guilford | southbound | now hidden | "Northbound exit and southbound left entrance": the old wordings missed "left entrance". Not checkable against NCDOT (section 5) |
| I-85 BUS 132, Guilford | southbound | now hidden | "Northbound exit only": the old wordings had no "exit only". Not checkable against NCDOT (section 5) |
| I-85 174A, Durham | northbound | now shown | "southbound exit and northbound entrance", which NCDOT contradicts (section 4) |

## 4. Independent test against live NCDOT road data (run, 14 Dec, Austin's desktop browser)

The exit list's movement claims were tested against a source the classification never read: NCDOT's StateMaintainedRoadsQtr layer on gis11 (read only). For each of the 61 movement clauses (`live_test/movement_claims.json`), `live_test/live_ramps.js` asked for ramp pieces (RouteClass 80 to 82) in that county whose names carry the exit number, and read from each piece's ends which carriageway it leaves or joins. Results: `live_test/ramp_results_2026-12-14.json`.

- 14 claims had ramps named by their exit; 13 agree with the note: I-40 72 (westbound entrance), I-73 97A and 97B (southbound exit), I-77 8, 9A, 10A and 11B, I-85 122, I-95 40, I-440 12 (both directions), I-40 301, and I-40 212A (APPROXIMATE: its ramp leaves a piece coded NB, see section 5).
- 1 is contradicted: **I-85 174A, Durham**. The note says "southbound exit and northbound entrance", so the old rule hid 174A for northbound travel. NCDOT has an exit ramp from I-85 northbound for this exit, "Hillandale I85 N Exit 174a" (RouteID 80002348032), besides "Hillandale I85 S Exit 174a" (`live_test/i85_174_durham_pieces_2026-12-14.txt`). The old build hid an exit that exists; the new one shows it and marks the clause contradicted (fixed under Austin's 4 Dec rule that a tool giving wrong results is fixed, not only logged).
- 47 had no ramp named by the exit number (I-440 1D's only ramps are named 1 and 1C). They stay as the exit list says, unverified.

## 5. Challenge tests and findings

`tests/exit_notes.test.js` (23 checks with the previous `06_exit_lookup.js`, 22 without; part of `npm test` since 14 Dec) does not repeat the classification: it uses wordings built to trap it (history that names directions, signing inside a sentence with history, an opening date, connected-road access, managed lanes, another axis, an uncertain wording, `Bus.` mid-sentence), checks over the whole list that no note text is lost and that every hidden exit traces to one movement clause, that every 90-character note is flagged cut, and names every difference from the previous rule. While writing it, it caught one flaw in the new code (a note of 90 characters ending in a space was not flagged cut), fixed before install.

Findings, not fixed here (in the index's Open items):

- **NCDOT road data has no I-85 BUS pieces in Guilford** (no route qualifier 9 for I-85 there, read 14 Dec). The two new hides on I-85 BUS rest on the exit list's wording alone.
- **The Direction field follows another route on shared stretches.** In Guilford, pieces named for I-40 carry Direction NB or EB, never WB. The incident log's NCDOT location lookup keeps only pieces whose Direction equals the entry's (`12_ncdot_lookups.js`), so on such stretches it may find none and fall back to both carriageways (inferred, not run).
- **47 movement claims have no ramp named by exit** and remain unverified; another source (NCDOT's HighwayExitsER layer, or imagery) would be needed.

## 6. Checks before install (run)

- `npm test` in the source tree: all 17 parts pass with the new pages as reference (exit-list notes 23 of 23; full trial 25 of 25). Against the old pages, the only differences are the intended ones: the variant recordings differ only by the exit-note panel's text in `dom.entries`, and the look screenshots by that panel.
- The pages compared with the previous ones: workbench only `VERSION` and the direction functions; incident log only the CSS, the note code in `06_exit_lookup.js` and the exit cell.
- The standalone source zip (`downloads/ncdot-detour-workbench-and-incident-log.zip`) refreshed: from a clean unzip, the build is IDENTICAL and `npm test` passes.

## 7. Way back

- Pages: write `tool_versions/workbench/ncdot_detour_workbench_1.9.2.html` (`3afd100c…`) back to `unified/ncdot_detour_workbench.html`, and `tool_versions/incident_log/tmc_incident_log_2026-12-10_esri_scale.html` (`47298adc…`) back to `incident_log/tmc_incident_log.html`.
- Source: `patch -p1 -R < proposed/_history/2026-12-14_route_movement_evidence_source.diff` from `knowledge/`, then `npm run build` in `proposed/modular_restructure_2026-11-28/`; both pages then build to `3afd100c…` and `47298adc…`.
- Records: `patch -p1 -R` with `proposed/_history/2026-12-14_route_movement_evidence_records.diff` from `knowledge/`.
- Source zip: `tool_versions/source_zip/ncdot-detour-workbench-and-incident-log_2026-12-10_esri_scale.zip` (`a494e0e6…`).
