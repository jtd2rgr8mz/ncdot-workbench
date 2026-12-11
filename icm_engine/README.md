# ICM engine 1.1

Python code that answers one question: does an ICM response apply to this incident, and if so, what is it? ICM is NCDOT's Integrated Corridor Management. The traffic operations centre keeps its responses in an Access database, the ICM Response Database. That database maps an incident to a response: an alternate route, a set of message signs, and notes. The incident is described by its route, direction, mile-marker segment, lanes closed, expected duration, a queue question, the time of day and the day type. `icm_matrix.py` restates the database's decision logic outside Access. It reads the database's six matrix tables from `data/`.

This page is a summary. The full account is `handoff/TOOLS.md` A4 and `handoff/project_records/claude/icm_response_database_frontend.md`, which covers what the Access front end does, how it was read, and in §12 how the real rows were adopted. How each claim is known is marked: *run* (done and seen), *read* (read in a file or the user's words) or *inferred* (reasoned, not seen).

## Which build is current

- **Engine 1.1 with the I-26 numbering-jump fix.** `icm_matrix.py` sha256 `567c0ada4cebf607…`. The claude.ai project records it as its current copy (index, "Tool copies held in the Project"; ledger L33 and L42, read). The copy here is the same as the project's as of 10 Dec (`handoff/TOOLS.md` A4, read). The project stays the record, so a newer state may exist there (`handoff/RECONCILIATION.md` section 1).
- **History** (ledger, read). Engine 1.0 (3 to 4 Nov) was written from the Access front end alone, with no rows. The user supplied the backend on 3 Dec. Its six tables were extracted with phone numbers removed, and on 4 Dec the rows and engine 1.1 were adopted (L32, L33). L42 then stopped I-26 mile markers 2 to 30.9 from matching segment `DMI26E1-31` / `DMI26W31-1`. That segment runs from exit 1B to exit 31, and the mile markers between belong to other stretches.
- **Earlier versions.** Engine 1.0, and 1.1 before the jump fix, are in the project's `tool_versions/icm_engine/`. They are not in this repository.
- **One stale line in the project's index.** The index's "Working copies" row for the ICM engine still gives its version as "3 to 4 Nov". That row's own later text and the "Tool copies held in the Project" table both give engine 1.1 (read, `handoff/project_records/claude/index.md`). 1.1 is the current build.

## How to run it

There is no command-line program. `icm_matrix.py` is a module you import. It uses only Python's standard library. It was written to read the Access tables, so the arguments use the database's own values (route `I-40`, direction `WB`, segment label `301-299`, duration `<0.5 hour`, queue answer `-`). Run this from this folder:

```sh
python3 -B -c "
import icm_matrix as E, datetime as dt
M = E.load_dir('data')                          # the six tables in data/
seg = M.find_segment('I-40', 'WB', 300.0)[0]    # signed mile marker -> segment(s)
r = M.resolve('I-40', 'WB', seg.label, '1', '<0.5 hour', '-', dt.datetime(2026, 12, 8, 8, 0))
print(seg.DecisionMatrixId, r['status'], r['TimeOfDay'], r['DayOfWeek'])
"
```

Run on 11 Dec, this prints `DMI40W301-299 no_icm_response AM Peak Weekday`. That means the matrix holds a decision for those conditions, and the decision is "no ICM response".

The main calls (read in `icm_matrix.py`):

- `load_dir(path)` reads the tables. `tblDMRoutes.csv` and `tblDMRouteDecisions.csv` are required; the other four are optional.
- `routes()`, `directions(route)`, `segment_labels(route, direction)`, `lanes_closed_options(seg)`, `duration_options(...)` and `threshold_options(...)` give each choice, narrowed by the ones before it, as the Access input form does.
- `find_segment(route, direction, mm)` is an addition beyond Access, where the operator picks a segment from a list. It finds the segment from a signed mile marker and returns every match, so a boundary shared by two segments is visible. It refuses an LRS measure (`mm_system="lrs"`). The skill's `locate.py` converts an LRS measure to a signed mile marker first.
- `resolve(...)` returns one of four statuses: `response`, `no_icm_response`, `no_matching_decision` or `no_segment`. A `response` also carries the alternate route, signs, signals, trailblazers, towing and the basis of the decision.

`load_real_data.py` loads `data/` into a SQLite database built from any of the four schema files. It has `load_access` for the two Access-named schemas and `load_native` for the two SQLite-native ones.

**Not recorded:** the lowest Python version that works. The tests have been seen passing on Python 3 with SQLite 3.53.1 and on the GitHub check's Python (D34, read). No older version has been tried.

## Tests

```sh
cd icm_engine
for t in test_icm_matrix test_icm_schema_sqlite test_icm_schema_variants test_icm_real_data; do python3 -B -W ignore "$t.py" || exit 1; done
```

`npm test` runs this as its "ICM engine" step (`tests/run_all.sh`, read). There are 72 tests:

| File | Tests | What passing means (from each file's header, read) |
|---|---|---|
| `test_icm_matrix.py` | 11 | The engine does what the recovered Access code says, on invented fixtures (route `T1`). It does not show that the Access file behaves so when run: Access was never run. |
| `test_icm_schema_sqlite.py` | 35 | The two SQLite-native schema files load with foreign keys on, map back to the Access names, and agree with the engine on fixtures. |
| `test_icm_schema_variants.py` | 14 | The two Access-named schema files ("without forms" and "with forms") are consistent with each other. |
| `test_icm_real_data.py` | 12 | The data files match `data/SHA256SUMS`. No phone number appears, and the operator tables are absent. Every row loads into all four schemas. The engine and the schemas' own `response_detail` view agree on sample decisions. The I-26 jump holds. |

Only SQLite has been run. No other database has been tried with the schema files (read, test headers).

## Inputs, and where they live

| Input | Where | Notes |
|---|---|---|
| The six matrix tables | `data/*.csv`, checked by `data/SHA256SUMS` | 101 segments (`tblDMRoutes`), 14,009 decisions (`tblDMRouteDecisions`), 256 alternate routes, 3,539 sign rows, 6,850 signal rows, 222 trailblazer rows (`data/manifest.json`, and the counts test, run). The headers are the Access field names. `.gitattributes` keeps the files byte for byte, because some fields hold carriage returns. |
| What was extracted, and from what | `data/manifest.json` | The source file's sha256 and size, each table's columns, and how many phone numbers were removed. The operator log (`tblLog`) and the name table (`tblName`) are marked `copied: false`. |
| Map attachments | `data/attachments.tsv` lists them; the images are not here | Each image's name, size and sha256. Their bytes are not in the project or this repository (`load_real_data.py`, read). |
| The backend `ICM Response Database_Backend.accdb` | the user's Mac (sha256 `15ae5964…`) | Not copied: it is binary and names operators (`handoff/TOOLS.md` B, read). |
| The Access front end `Training_ICM_Response_Database_Frontend_New.accdb` | supplied by the user on 3 Nov; not in this repository | The engine's rules were read from it. The extraction bundle `icm_frontend_extraction.zip`, with the SQL, VBA and scripts, is named in the write-up §8. **Not recorded** where that zip is kept now. |
| The extraction and redaction steps | the project's `proposed/icm_backend_2026-12-03/` | Not copied here. The engine names the extraction script `extract_accdb.mjs`. |

**Coverage of the rows** (from the skill's `SKILL.md`, read; the segment ranges agree, run): I-26 exits 1 to 54, I-40 259 to 270 and 298 to 319, I-85 10 to 32, I-95 10 to 87. Anywhere else, the answer is "no ICM segment".

**Scope** (L35, L36, read). Signal timing plans and trailblazers are outside the project's objectives. Their tables stay in `data/` as extracted, and the engine still returns them. Turn-by-turn text for a detour comes from the finalized detour, not from this database. No ICM open item remains.

**Assumptions in the engine** (read in its docstrings): segment ends count as inside the segment, which nothing in Access states. Mile markers are compared as signed mile markers, not LRS measures.

## How it connects to the other tools

Nothing in this repository calls the engine. Neither page, nor the app, imports or runs it (read in `handoff/README.md` section 3; a search of `workbench/src` for "ICM" finds nothing, run). Its connections are through shared data and shared text:

- **Incident log.** The log has its own list of ICM zones (`ICM_ZONES` in `incident_log/src/log/01_config.js`), copied from the centre's Shift Update Template v32. The list is not read from `data/`. The zones match the coverage above. The two were reconciled by hand for I-26 on 4 Dec: L40 added the zone "I-26 ICM Zone at Brevard Rd (MM 1-1)" for this engine's `DMI26E1-31` segment, and L42 fixed the engine's side. A change to one is not carried to the other automatically. The log's sign scenario and ICM fields are free text. A pick list could come from `data/` (`handoff/OPEN_ITEMS.md` P6, inferred, waiting for the user's yes).
- **Skill.** `SKILL.md` stage I, "ICM response", tells Claude to locate the incident first (stage L, `locate.py`) and then use this engine and its rows. The skill names them by the project's paths (`icm_engine/…`), which are the same paths here. The method text `references/diversion-method.md` ("Agency ICM routes come first, but only when the matrix says so") states the rule that the engine decides.
- **Detour workbench.** No code connection. The rule above says an agency ICM route leads only when the matrix returns it. The workbench does not check the matrix (search, run). Per L35, turn-by-turn text comes from the workbench's finalized course, not from this database's `TurnByTurn` field. The workbench has no turn-by-turn output yet (`handoff/OPEN_ITEMS.md` P5).
- **Operator app.** No connection. `app/lib/rules.js` applies the SOP's rules, not the ICM matrix (read).

## Not checked, or not recorded

- Whether segment ends are inclusive in the centre's practice is not stated anywhere. The engine assumes they are.
- 3 of the 2,167 responses logged in 2026, and 197 of all 11,361 logged, are not reproduced by the engine (L34, run then). Why each differs is not recorded in this repository (the project's `proposed/icm_open_items_2026-12-04/` has the replay, not copied).
- Who keeps the backend at NCDOT, and how often it changes, is not recorded. The rows here are as extracted on 4 Dec.
