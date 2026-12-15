# Start here: the handoff of the transport project to this repository

Written 10 Dec 2026, brought up to date by the second handoff of 15 Dec (section 6), for an agent, or a person, who has this repository and nothing else. Read this file first, then the four files it names. Nothing here assumes that you have seen the chats, the claude.ai project or its memory.

**How each claim is known.** As everywhere in this repository: *run* means it was done and the result seen, *read* means it was read in a file or in the user's own words, *inferred* means it was reasoned but not seen. A guess is labelled APPROXIMATE.

## 1. What this work is

The project builds tools for operators in a North Carolina DOT traffic operations centre (the STOC / TMC control room), to be proposed to supervisors (D22). They help an operator handle a highway incident: where it is, what the rules say to do, which detour to use, and how to write it up in the shift's incident log. Every tool reads NCDOT's public ArcGIS services (mainly `gis11.services.ncdot.gov`) for road data. Live NCDOT data wins over any stored map, KMZ or operations map when they disagree (standing rule, `RULES.md`).

## 2. Where the work lived until today, and what changed

There were two records until 10 Dec 2026:

1. **The claude.ai project "transport"** (its shared folder, `knowledge/`, governed by `knowledge/claude/index.md`). It held every tool, its earlier versions, the decisions (ledger rows L1 to L61), the open items and the notes. Its own rule 7 said this repository was "read-only context" and "not counted" (read, `project_records/claude/index.md`, rule 7).
2. **This repository**, filled on 28 Nov from a standalone zip of the workbench and incident-log source (D1). Its D7 said it is the source of truth "as far as the git is concerned", kept separate: "Do not bleed contexts" (read, `DECISIONS.md`). Its own work since then (the live check, the git practices, the Courses-questions agenda, the operator app prototype, D1 to D32) never went back to the project.

On 10 Dec 2026, 1:26 PM ET, the user wrote: "Remember the repo now. We need to pass off our work to it. Just like if a new subagent with only the context we provide. Meaning we need to be specific and avoid assuming things/connections are obvious." (read). This handoff carries that out. Later that evening (7:57 PM ET) the user settled which record leads: "not reversing the read only part. Keep it in the project until a direct reconnecting to the repo. Like I did so here." (read). In one line: **the claude.ai project stays the record; this repository is a full snapshot of its work as of 10 Dec, brought up to 15 Dec by a second handoff (section 6), changed only when the user directly connects a thread or session to it.** Until then, a newer state of any tool may exist in the project. `RECONCILIATION.md` has the detail (section 3 lists what was left out).

## 3. The tools, and how they connect

| Tool | Folder here | What it is | Built / checked by |
|---|---|---|---|
| Detour workbench 1.9.5 | `workbench/` | Single HTML page: finds and ranks detour courses around a closed carriageway on NCDOT road data; router, incident plan (signs, cameras), map capture, KMZ. Since 1.9.5 it carries NCDOT's road network of 15 Dec and loads any of the ten scenarios from it, or live | `npm run build` gives `ncdot_detour_workbench.html`, sha256 `808ba202…` (12.8 MB); `npm test` |
| TMC incident log (15 Dec joined build `a7f1b3d4…`: the project's 14 Dec build `8adc2d96…` joined with this repository's D37 fixes, D42) | `incident_log/` | Single HTML page: a shift's incidents as a chronology; composes the Shift Update and Mini-Update text; exit list and NCDOT location snapshots | `npm run build` gives `tmc_incident_log.html`, sha256 `a7f1b3d4…`; `npm test` |
| Operator app prototype | `app/` | One app for one incident: since 11 Dec (D39) one map and one panel that run the two pages' logic from source, with the site lookup and the SOP rules (before D39: the two pages in frames); repository work D19 to D32, D39 | `npm run build:app`; `npm test` |
| ICM engine 1.1 | `icm_engine/` | Python: the ICM (Integrated Corridor Management) decision matrix of NCDOT's ICM Response Database, read from six backend tables in `icm_engine/data/` | `npm test` runs its 72 tests |
| Skill `ncdot-traffic-incident-mapper` (4 Dec build, with the project's 14 Dec reference text) | `skill/` | The claude.ai skill's text and scripts: how to locate an incident, pick cameras and signs, build a diversion, query NCDOT. Also the method text behind the workbench's rules | `npm test` runs its two self-tests |
| Geometry map | `geometry_map/` | Single offline HTML page of embedded road geometry (no routing), unchanged since 7 Nov | opened in a browser; no test |

How they relate (each is explained in `TOOLS.md`):

- The **skill's `references/diversion-method.md`** states the detour rules in words. The **workbench** implements them. When a rule changes, both change (for example L7 and L14 on 27 Nov). The skill is installed separately in the user's claude.ai account; this folder is its reference copy.
- The **incident log** and the **workbench** are independent pages. The **app** embeds both, unchanged, and hands an incident from one to the other through their own interfaces. A change to either page shows up in the app.
- The **ICM engine** answers "which ICM response applies here" from the backend tables. The incident log has an ICM zone list (`incident_log/src/log/01_config.js`, `ICM_ZONES`) copied from the centre's Shift Update Template v32. The two were reconciled for I-26 on 4 Dec (L40, L42). Nothing in the pages calls the engine yet.
- The **SOP** (the centre's Control Room SOP Manual VER 2-11) guides the app and the incident log. Its text is not in this repository (D23); files refer to it by section number.

## 4. What to read next

1. `TOOLS.md`: every tool and record: purpose, current version and checksum, where its history is, what is checked and what is not.
2. `RULES.md`: the user's standing rules, with their dates and words. They apply to every change.
3. `OPEN_ITEMS.md`: everything still open, from both records, in one list.
4. `RECONCILIATION.md`: how the project's records and this repository's records were joined, what conflicted, and what stays outside.
5. `project_records/`: the project's own documents, copied byte for byte on 10 Dec (see its README). Use them for history and detail. Their paths are the project's paths; `TOOLS.md` gives the path here for each tool.

Then the repository's own records: `README.md` (build and tests), `CONTRIBUTING.md` (how changes reach `main`), `DECISIONS.md` (decisions D1 onward), `AGENDA.md` (the work decided as next).

## 5. How to change anything

Follow `CONTRIBUTING.md`: a branch, `npm run build`, `npm test`, a pull request into `main` that the user merges. Never edit a built HTML page; edit its source. Record the decision as a new `DECISIONS.md` entry. Work done in the project goes in the project's ledger (`project_records/proposed/LEDGER.md` here is its 10 Dec copy, L1 to L61); when such work is next handed to this repository, it brings its L rows with it (`RECONCILIATION.md` section 2).

## 6. The second handoff, 15 Dec 2026

On 15 Dec, 9:13 AM ET, the user connected a session to this repository with "Hand off to the repo now" (read). It brought the project's work from ledger L63 to L80 (decision D42; the pull request lists every check):

- **Workbench 1.9.5**, byte for byte the project's working copy (`808ba202…`). New since 1.9.2: route evidence kept apart from movement evidence (1.9.3, L68), the carriageway followed through stretches NCDOT records under another interstate (1.9.4, L77), and NCDOT's road network of 15 Dec stored in the page (1.9.5, L79, L80). The store it is cut from, with the scripts that pulled and checked it, is in `project_records_2026-12-15/proposed/embedded_routing_network_2026-12-15/`.
- **The incident log, joined.** The project and this repository each changed the 10 Dec build: the project with L68, L71, L75 and L77 (exit notes, Surry and Yadkin in Division 11, 46 exit mile markers from NCDOT's mile-marker signs, the carriageway on shared stretches), this repository with D37 (the eight review fixes). The build here, `a7f1b3d4…`, has both, and is in neither record's working copy until the project adopts it.
- **New standing rules for NCDOT route data** (L76, L77): `project_records_2026-12-15/claude/ncdot_route_data_ways_of_working.md`, summarised in `RULES.md`. Read it before any work on routes, mileposts or concurrencies.
- **The project's records as of 15 Dec**: `project_records_2026-12-15/` (its README says what each file is). The 10 Dec copies in `project_records/` stay as they were.
- **Still open**, including what the project opened since 10 Dec: `OPEN_ITEMS.md`, section D.
