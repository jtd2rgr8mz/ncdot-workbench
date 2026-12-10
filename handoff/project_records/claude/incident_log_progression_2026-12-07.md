# TMC incident log: progression from Shift Update Template v32 to build f23897d0 (7 Dec 2026)

Records only. No tool was changed. This is the baseline for the later study of v1 to v31 (Austin, 7 Dec 4:13 PM ET): every build the records name, from the center's v32 page to today's working copy, with what changed at each step, what need it served, and how sure each statement is.

**Marks.** *run* = executed or hashed here on 7 Dec. *read* = taken from a chat, the ledger, the index or a README. *inferred* = my own reading. Dates and times are Eastern.

**Evidence kept with this doc** (`claude/incident_log_progression_2026-12-07/`):
- The builds: 30 files recovered on 7 Dec from the original project's chats (attachments read with the original-project tool; *run*) are kept with the other earlier versions at `tool_versions/incident_log/lineage_2026-11-04_to_11-26/` (ledger L58), listed in `tool_versions/SHA256SUMS`. Each file's sha256 begins with the prefix in its name and, where a chat or README recorded one, equals that record (*run*). The later builds were already in `tool_versions/incident_log/` and `incident_log/`.
- `fingerprints.json`: per build, size, lines, every named function with a hash of its body (parsed with acorn), embedded data blocks, element ids, button labels, CSS hash.
- `pairs.json` / `pairs.txt`: each step's diff (lines added/removed outside the 90 KB data line, functions added/removed/changed, data, CSS, ids, buttons).
- `tools/fp.js`, `tools/pairs.py`: copy the builds (and `incident_log/superseded/`, `tool_versions/incident_log/`, `incident_log/` pages under the names in `fingerprints.json`) into `<dir>/b/`, run `OUT=<dir>/fp.json node tools/fp.js <dir>/b/*.html`, then `python3 tools/pairs.py <dir>`.

The 25 Nov trace (chat 33ddc4c3) said only 2 of 26 versions survived as files. That was wrong about retrievability: chat attachments can be read back, and 40 of the 41 builds named in the records are now held and hashed (*run*).

## Need tags

| Tag | Need served |
|---|---|
| SPEED | entry speed: fewer clicks, less typing, less scrolling |
| ERR | error reduction: wrong entries prevented, or a fault in the page fixed |
| ACC | data accuracy: route, exit, mile, county, direction match the real network |
| OUT | output fidelity: Shift Update / Mini-Update text matches v32 and the SOP |
| HIST | history kept: the chronology records what happened, later updates do not overwrite earlier ones |
| TYPE | new incident type or new scope |
| LOC | location awareness: map, reference point, devices |
| SAFE | data safety: nothing lost on reload, delete, other tabs |
| LOOK | v32 look and feel, quick access |
| CUT | scope removed |
| REG | a need asked for again after a rebuild lost it |

## Size and code over time (*run*, `fingerprints.json`)

| Build | Date | Bytes | Named functions |
|---|---|---|---|
| v32 `6efa8240` | as used by the center | 91,988 | 167 (class-based) |
| first log `099eead1` | 4 Nov | 152,777 | 79 |
| 5 Nov final `bca7be9a` | 5 Nov | 186,206 | 122 |
| 9 Nov `76473708` | 9 Nov | 182,755 | 115 |
| 20 Nov ERM `05a421fa` | 20 Nov | 191,591 | 124 |
| v32 page + engine `5ffefd0a` | 25 Nov | 211,029 | 165 |
| adopted `06d8821a` | 27 Nov | 282,889 | 271 |
| today `f23897d0` | 6 Dec ET | 305,411 | 293 |

The exit-list data block (90,098 characters, Wikipedia snapshot of 4 Nov) is byte-identical from the first build to `38411db9`; L57 is the first change to it (*run*). v32's whole stylesheet (3,904 characters, trimmed) is inside every build from `5ffefd0a` on (*run*).

## The root: Shift Update Template v32

`Shift_Update_Template_v32.htm`, sha256 `6efa8240cd858afc…`, 91,988 bytes, Windows line ends. Austin uploaded it on 4 Nov (chat d09888ac, turn 12), 5 Nov (a3996c44, turn 0), 9 Nov and 25 Nov; the 4 Nov and 5 Nov uploads hash to the same value (*run*), and the 25 Nov one was recorded equal (*read*). The Project's copy `proposed/incident_log_2026-11-25/inputs/` is the same text with plain line ends (`fa8b7273…`).

What v32 is (*read* in its code, 7 Dec): a form page of four numbered entry lines (classes `EntryLine`, `MainEntry`, `DualEntry`, `IncidentRoute`, `ConcurrentRoute`, `SpecialConditions`, `IcmResponse`), with route type/number/suffix/direction, common name, exit, cross street, county, start time, detected via, lanes closed of total, queue, reopened and cleared times, special conditions, ICM zone and response, ATMS number (TIMS off by `USE_TIMS_NUMBER`). Compose writes the Shift Update line in SOP order, grouped by division and ICM zone. It keeps nothing (no storage; a leave-page prompt), uses browser confirm and alert boxes, and has "Sort for 3rd Shift". Austin's own words on 4 Nov: "Its logic is incomplete but serves as a starting point … meant to document incidents. But also be flexible enough to log updates with chronology, status changes, etc."

## The progression, step by step

Each row: the build, when and where it was made, what Austin asked, what the diff shows changed, the need, the record. "Fn" = named functions added / removed / changed (*run*). Wording of the ask is *read* from the chat; the diff columns are *run*.

### Phase A, 4 Nov evening: the log is born out of v32 (chat d09888ac "Local dispatch tabs rewrite")

| # | Build | Time | Ask | What changed (diff) | Need |
|---|---|---|---|---|---|
| A1 | `099eead1` 152,777 B, "NC Incident Log" | 4 Nov 10:57 PM | build up v32 into a logger "with chronology, status changes" | new page, not v32's code: 79 functions (chronology events, `fold` state from events, Shift Update composer matching v32 character for character on 5 scenarios, exports/import, New shift, embedded exit list with advisory exit lookup, problem list replacing v32's alert); v32's classes all gone | HIST, OUT, SAFE, TYPE |
| A2 | `1117f70b` | 11:02 PM | "When a new incident event is created, it's technically 'detected' at that time" | `startEvent` added; detection in the header, not deletable | HIST, SPEED |
| A3 | `7a887713` | 11:03 PM | "It loads preloaded and won't allow deletion of the single event" | detection deletable again; "Set detected now" button | ERR |
| A4 | `11fe9750`, renamed "TMC Incident Log" | 11:07 PM | "Still no. Maybe rename it" | `askConfirm`, `bar`, `undoable`, `deleteIncident`, `saveNow`: in-page Undo bar replaces browser confirm; save on leaving; storage key renamed, old one still read | ERR, SAFE |
| A5 | `f4e153c3` | 11:27 PM | crash flow: lanes required, special location, clickable lane diagram; queue, conditions, ICM, reopened/cleared, note | +12 fn (`renderLaneDiagram`, `deriveLanes`, presets, lane names); crash type; 24-hour reopen/clear; clearing needs a reopened time | TYPE, ERR, HIST |
| A6 | `ba2b5ba6` | 11:31 PM | "Primary route is the road type dropdown and subsequent field" | label "Road" → "Primary route:" (1 line) | LOOK |

### Phase B, 5 Nov: back toward v32's feel (chat a3996c44 "Indent log route type"; Austin's upload at turn 0 is `ba2b5ba6`, *run*)

| # | Build | Time | Ask | What changed (diff) | Need |
|---|---|---|---|---|---|
| B1 | `238564f7` | 12:10 PM | route type should fulfil the primary route "like the original v32" | `isEmptyIncident`, `composeIncident`: a chosen type starts the route (also dual routes) | SPEED, OUT |
| B2 | `f64489f0` | 12:16 PM | "I liked the others less polished UI. The focus is on it being quick access for easy use" | Quick table (+5 fn) | SPEED, LOOK |
| B3 | (`24c4393970ce` in the 25 Nov trace) | 12:20 PM | "No i meant the look of the previous v32" | CSS-only restyle announced; no file was sent (*read*) | LOOK |
| B4 | `015d161c` | 12:23 PM | "Not just colors. The layout to" | v32 numbered rows with details under each; Quick table removed | LOOK, SPEED |
| B5 | `12534fdb` | 12:30 PM | "redundant fields or duplicate" | duplicate fields removed (-671 B) | SPEED, ERR |
| B6 | `fd89479f` | 12:37 PM | "Remove the notes that populate for missing fields. When updates are made it shouldn't overwrite initial situation info, but continue it beginning with a timestamp" | problem list removed (`probs` id gone); `isInitial`, `lanesTextOf`, `reopenedTextOf`: Shift Update continues with timestamped updates | SPEED, HIST, OUT |
| B7 | `c02ac7f3` | 12:46 PM | exit as a dropdown from the exit mapping, "removing the guesswork" of free text; county follows | +8 fn (`exitOptions`, `derivedCounties`, `applyDerivedCounty`); "Use … County" button removed | ACC, SPEED, ERR |
| B8 | `5ada9208` | 12:57 PM | direction narrows exits; even/odd numbering rule (photos of the center's sheets) | +8 fn (`axisOfRoute`, `directionChoices`, `exitServes`) | ACC, ERR |
| B9 | `3e0b16ed` | 12:59 PM | "Primary lanes still shows red even after route entry" | lanes chip says "not logged yet" with the reason | ERR |
| B10 | `237cc0d1` | 1:16 PM | (found by Claude while extending the exit-list page) | `exitOptions`, `lookupExit`: closed I-40 exits 131/153 no longer hide I-85's; a note on the other axis no longer hides an exit | ACC |
| B11 | `bca7be9a` (5 Nov final) | 4:55 PM | (Claude, with the junction work) | one Help line: miles are Wikipedia's printed mileposts | ACC |

### Phase C, 9 Nov: the SOP manual, and a rebuild that lost Phase B (chat 0dad9a0b)

| # | Build | Time | Ask | What changed (diff) | Need |
|---|---|---|---|---|---|
| C1 | `76473708` | 9 Nov 9:14 PM | audit the log against the SOP manual; "the final html file(s) with all updates learned from this chat and project" | built from `ba2b5ba6` (Austin's 9 Nov upload, an A6 copy), not from `bca7be9a`. Against A6: +18 fn (exit list in travel order with hidden exits, `allowedDirections` with Inner/Outer only on I-277/I-485, detection tooltips with "log the first detection" (SOP 15.4.2), `miniUpdateText` Mini-Update draft). Against B11: 25 functions of Phase B are absent (`renderQuick`, `isInitial`, `derivedCounties`, `directionChoices`, …) and the problem list is back | ACC, OUT, TYPE (Mini-Update); and loss of B1, B2, B4 to B7 |

Austin said he had no newer file (9 Nov, *read*), so B1, B4, B5, B6 and B11 stayed lost until 25 Nov. This build was the working copy from 9 Nov to 27 Nov (19 Nov: moved to `incident_log/`; Log ID settings kept as v32, *read* index row).

### Phase D, 20 Nov: ERM events and a chronology that reads as an account (chat f3ae86e6; proposal `proposed/erm_to_log_2026-11-20/`, ledger L13, L18)

Austin uploaded two copies of `76473708` at turn 53 (*run*).

| # | Build | Time | Ask | What changed (diff) | Need |
|---|---|---|---|---|---|
| D1 | `661f657f` | 10:30 PM | rejected ERM events "represent a civilian reported event that couldn't be verified or is not on a covered roadway … a distinct instance type"; "They aren't responded to" | `isDismissed`; Dismissed report type kept out of the Shift Update | TYPE, OUT |
| D2 | `0f9ee2c6` | 10:47 PM | "Same time updates … should share the time label … Use proper grammar" | `chronologyText` groups same-time entries | HIST, OUT |
| D3 | `557a405a` | 11:07 PM | "If the event is the same, then it's should be explicitly formatted to be obvious to any reader" | `chronologyHeading`, `chronologyStatus` | HIST |
| D4 | `05a421fa` | 11:14 PM | "you reverted back to just slapping the labels as the incident's descriptive content" | +6 fn (`lanesProse`, `sentence`, `describeEventFields`); the earlier functions kept intact for a byte-identical Shift Update | HIST, OUT |

The narrative paragraph agreed after 11:35 PM (Austin: "we shouldn't just adapt the current versions without improving it") was not built until E1 (*read*).

### Phase E, 25 to 27 Nov: the log goes back inside the v32 page (chats 33ddc4c3 and b168cf1c; proposal `proposed/incident_log_2026-11-25/`, ledger L8 to L15)

| # | Build | Time | Ask | What changed (diff) | Need |
|---|---|---|---|---|---|
| E1 | `5ffefd0a`, titled "Shift Update Template" | 25 Nov 10:25 AM | "keep the currently used 'Shift Update v32' UI but replacing its 'internals'"; restore what 9 Nov lost | v32 stylesheet and entry lines over D4's engine: +42 / -1 fn (`rowHtml`, `rowEvent`, `onField`, `composeShiftUpdate`, `narrativeText`); list, detail panel, status strip, problem list removed; maximum observed queue (SOP 14.2.8); corrections within 2 minutes edit the last entry | LOOK, REG (B1, B4, B5, B6), OUT, HIST |
| E2 | `13432cda` | 25 Nov ~10:28 AM | heading "no" to "Shift Update Template" | title and heading "TMC Incident Log" (2 lines) | LOOK |
| E3 | `625e1970` | 26 Nov 12:12 PM | "refined controls (steppers), better entry error handling (waiting to throw errors …)" | +15 fn (`stepper`, `noteLeave`, `flushLeave`): marks wait until the entry is left; steppers on lanes, queue, times; "Needs attention" line | SPEED, ERR |
| E4 | `7de76b10` | 26 Nov 12:33 PM | county and exit narrow each other; "utilize the earlier ArcGIS services … for enriching" | +45 fn: county list from NCDOT roads layer, exit ↔ county narrowing, location snapshot (reference point, LRS, structures, cameras, signs, map); first network calls (gis11) | ACC, LOC, SPEED |
| E5 | `91b41998` | 26 Nov 2:09 PM | incidents that close lanes then move to the shoulder are not shoulder events; "none of the additional info is kept"; checkboxes to include it | +8 fn (`closesTravel`, `peakNote`, `extraItems`): highest closure reported, later all-open entry taken as reopened, include boxes | OUT, HIST, ERR |
| E6 | `24dc9a29` | 26 Nov 2:25 PM | legible, well-zoomed snapshot image, few labels, "dont hardcode the example"; "Clear all isnt working"; single removal; "the image capture was dropped" | +23 fn: map framing, `nearestRoad`, IndexedDB image store, Clear All by second click, "× Remove" | LOC, ERR, SAFE |
| E7 | `32f1fcdc` | 26 Nov 5:13 PM | "You reverted back to only reporting the initial conditions and not updates" | +8 fn (`updatesText`, `laneState`): "Updates:" sentence of later lane/queue changes in the Shift Update line | HIST, OUT, REG (B6) |
| E8 | `51e968e1` | 26 Nov 5:46 PM | "Where did the location image/snapshot feature go? It should be preserved, just tucked appropriately" | +4 fn (`snapMini`, `snapKept`): small snapshot view kept on the entry | LOC, SAFE |
| E9 | `715e8a77` **not stored** | 27 Nov | Austin chose the SOP's Mini-Update criteria over his center's narrower rule (L10) | `miniCriteria`, `miniOutputHtml` (seen in the E10 diff) | OUT, ERR |
| E10 | `06d8821a` | 27 Nov after 2:29 PM, adopted (L9) | "Any times lanes close or reopen, that should count as a change not a correction" (L11) | `laneChange` replaces `movedOffLanes`; `rowEvent` changed. Across E9+E10: +4 / -1 fn | HIST, ERR |

E9 gap: 282,692 bytes; it was used in the Mac trial of 27 Nov and then rebuilt over; not in any chat attachment I read, not in `~/Downloads` or its `_deprecated_tool_copies/incident_log/`, not in `claude_session_tmc_trial_2026-11-27_bundle.zip` (all *run* 7 Dec). The E10 diff against E8 contains both steps; which lines belong to which is *inferred* from the ledger's function list (L11: only `rowEvent` and `laneChange` differ between E9 and E10).

### Phase F, 28 Nov: same bytes, new source (ledger L25 to L29)

No page change: `06d8821a` is rebuilt byte for byte from `proposed/modular_restructure_2026-11-28/incident_log/` (37 files; v32 interface cut into 14). From here every change is a source edit, `npm run build`, `npm test`, a ledger row and an undo diff. Need: SAFE (changes reviewable and reversible). *read*

### Phase G, 4 to 7 Dec: scope cut, then Austin's own tests drive fixes (ledger L37 to L57; undo diffs in `proposed/_history/`)

| # | Build | Ledger, time | Ask | What changed (diff) | Need |
|---|---|---|---|---|---|
| G1 | `cb11ee66` | L37, 4 Dec | "drop the signal fields. It's preset configurations, nothing on the operators end" | 8 fn changed, -787 B: Signal set box, its tick and reason, its text in the line and Mini-Update removed | CUT |
| G2 | `261a1053` | L40, 4 Dec 11:35 AM | card "Exit 1B only (built)" | one `ICM_ZONES` entry (I-26 exit 1B); no function changed | ACC |
| G3 | `a92db8ef` | L46, 4 Dec | "present the lane/shoulder diagram once the number of and out of the total lanes are filled" | +7 fn (`laneViewModel`, `laneViewHtml`): lane/shoulder view under the line | LOC, ERR |
| G4 | `50955c44` | L47, 4 Dec 5:37 PM | "It doesn't [show] it when I move the lanes … it throws an error" | +3 fn (`laneHistory`); `everMarked` stops the false "lanes are required" | HIST, ERR |
| G5 | `93904b62` | L49, 4 Dec 6:22 PM | his export: stale shift date gave "386 hours" | +4 fn (`shiftDateStale`, `spanNote`); Start button; start edits move the initial values | ERR, SPEED |
| G6 | `dc8bde55` | L50, 4 Dec 6:41 PM | "When I move it from a shoulder event to one impacting a lane it shouldn't block it from the shift update" | `laneAffecting` | OUT, ERR |
| G7 | `c39f1841` | L51, 4 Dec 8:22 PM | "make it fully functional across all features and routes" (BUS routes) | +3 fn (`routeQualifier`, `touches`); 11 lookups changed: NCDOT RouteQualifier in every query | ACC, LOC |
| G8 | `55b25e84` | L52, 4 Dec 8:44 PM | "These seem like things you could complete" | `highwayExit` (NCDOT_HighwayExitsER), `suffixText` (US 19E/W); US 70 BUS retirement note | ACC |
| G9 | `5d2bc8a9` | L54, 4 Dec 9:04 PM | "I cleared the incident log in browser, and it filled 5 entries" | `saveNow` timer reset; storage-event sync across tabs | SAFE, ERR |
| G10 | `d6d73981` | L55, 4 Dec ~10 PM | "I fear there are other easy to miss code hiccups" | `showNew`; 5 fn changed: one entry per keystroke, lane counts in the new line, caret, filter | ERR |
| G11 | `38411db9` | L56, 5 Dec ~12 AM | "Would I present this as a finished product to the supervisors?" | `clipWords`; New shift / Clear All set today's date; Help | ERR, OUT |
| G12 | `f23897d0` | L57, 6 Dec ~10 PM | card "Fix the verified rows" (after outside chat f8c6df8e) | exit data only (+4 characters): I-73 70 → 70.2, I-795 20 → 1.75, 22 → 3.45; Help line | ACC |

Each G row's checks (tests added, `full_trial.js` 25/25, variant recordings) are in the index row "Exit lists, TMC incident log" and the ledger (*read*); the diff column was rerun here (*run*).

## Side branches, not in the line

- **Phase B's final build `bca7be9a`** is a dead end: nothing after it descends from it (C1 was rebuilt from A6). Its features came back by rebuilding in E1 and E7 (*run* function sets, *read* README).
- **Outside chat f8c6df8e (5 to 6 Dec)** hand-edited a copy of `38411db9` and made a node-graph test page. Only its three verified mile markers entered the line (G12); its 46A and 198 edits were refused (*read*, `side_work_review/outside_chat_f8c6df8e_incident_log_2026-12-07.md`).
- **`~/Downloads/claude_session_ncdot_react_port_2026-11-28_bundle.zip`** holds `project/ncdot_detour_workbench_and_incident_log.html` (1,450,760 B, 29 Nov). Not examined, not in any record I read; it may be another outside branch.
- **`~/Downloads/tmc_incident_log (1).html`** is `f23897d0`, a duplicate of the current copy (*run*).

## What the baseline shows (inferred from the rows above; for the v1 to v31 study)

1. **Who drives a change.** Of the 45 steps (44 table rows plus F), 42 answer something Austin said or chose; B10 and B11 were Claude's own finds, and F changed no byte of the page. His prompts are short corrections of what he sees ("Not just colors. The layout to"), so most steps are small: the median step changes 40 lines outside the data line (*run*, 41 consecutive pairs in `pairs.json`). The large steps are the three rebuilds (A1, C1, E1) and E4 (NCDOT lookups).
2. **Need mix** (*run*, counted over the table rows). By first-listed tag: ACC 10, HIST 8, ERR 6, LOOK 5, SPEED 5, OUT 3, LOC 3, TYPE 2, SAFE 1, CUT 1. By any tag: ERR 19, OUT 13, HIST 12, SPEED 10, ACC 10, LOOK 6, SAFE 5, LOC 5, TYPE 4, REG 2, CUT 1. Early phases (A, B) were mostly LOOK and SPEED; the middle (D, E) HIST and OUT; the last (G) ERR and ACC, driven by Austin's real use and by live NCDOT data.
3. **Recurring needs.** "Don't overwrite the initial situation, continue with timestamps" was asked on 5 Nov (B6), lost on 9 Nov, and asked again twice (E1 restored the queue maximum; E7 "You reverted back to only reporting the initial conditions"). "v32 look, quick access" was asked three times on 5 Nov and again on 25 Nov. A rebuild from an older copy caused both regressions.
4. **Growth by layers.** v32 (form) → event log with chronology (A) → v32 feel (B) → SOP rules (C) → narrative account (D) → v32 page over the engine (E) → live NCDOT location (E4 on) → reliability under real use (G).
5. **v32 remains the reference.** Every phase measures itself against v32: Shift Update text identical to v32's for ordinary incidents (A1, D4, E1 tests), v32's stylesheet carried unchanged since E1, and differences from v32 listed and justified in the 25 Nov README.

## Gaps

- `715e8a77` (E9) not held; see E9.
- `24c4393970ce` (B3) was announced but never sent (*read*).
- The 20 Nov turns 56, 58 and 66 changed the ERM import only, not the log (*read*); their files were not fetched.
- v1 to v31 of the template are not in the Project; Austin will supply them.
- The function diff names functions only; a changed anonymous handler or an inline template string shows as line counts, not function names (G9's storage listener is one).
