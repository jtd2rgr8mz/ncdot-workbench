-- ICM decision-matrix schema, SQLite-native. Same content as icm_schema.sql (the Access-named file), renamed and typed for SQLite, plus the additions listed below:
-- snake_case names with no object-type prefixes, STRICT tables, CHECKs only where the recovered VBA fixes the allowed values, and
-- case-insensitive collation on the columns that queries match on, because Access compares text case-insensitively by default
-- and SQLite does not. access_table_map / access_column_map record every old name, so CSV exports of the real backend (which
-- use the Access names) can be loaded by mapping their headers. 2026-12-04: checked against the real backend (sha256 15ae5964...). Every row of
-- its six matrix tables loads with load_real_data.py (test_icm_real_data.py). Changed to fit it: trailblazer_scenario added and trailblazer
-- made a detail table with the backend's column names, and the decision table's eight-way key is an index, not unique.
-- Names, keys and the joins are read from the front end. TYPES ARE INFERRED (the front end does not store the linked tables'
-- types) and every inference is marked.
--   * A clock time is TEXT in 24-hour 'HH:MM' (or 'HH:MM:SS'), which is what the engine reads, a 12-hour export must be converted.
--   * The references from a decision to its detail tables (detour_route, trailblazer_scenario, sign_scenario, signal_action_set) are foreign
--     keys, so the matrix tables form one connected set. The front end cannot show whether the backend enforces them: its queries right-join
--     the details from the decisions, which tolerates a decision that names something with no rows. A real export containing such rows is
--     therefore rejected here, and that would be a finding about the data.
--   * sign_scenario and signal_action_set are tables added here (the Access database has no such tables). Several sign or signal rows share
--     one scenario name and a foreign key needs a unique parent, so each name is stored once. They have no Access name, so access_table_map has no row for them.
--   * db_table / db_column (added) list the real tables and columns, so the name maps, data_object and the cascade lists are foreign keys into them instead of free text.
--     response_log and operator_name stay unkeyed to the matrix on purpose: they are a log of what operators saw, and a log row must survive later edits to the matrix.
--   * Load real data parents first: route_segment, detour_route, then sign_scenario, signal_action_set and trailblazer_scenario (the distinct names found in the
--     sign, signal, trailblazer and decision exports), then sign_detail, signal_detail, trailblazer and decision. load_real_data.py does this.
-- RUN ORDER. Statements run top to bottom in five groups: 1 setting, 2 tables (a table that is referenced comes before the tables that reference it),
-- 3 indexes, 4 data (parents before children, so foreign keys hold while loading), 5 views. No statement depends on one later in the file.
-- Statements marked [layer] belong to the front-end layer, the rest are exactly the statements of icm_schema_sqlite.sql, in the same relative order.

-- ======================================================================================================================
-- 1. SETTING
-- Applies to the connection that runs this file, re-issue it on every new connection.
-- ======================================================================================================================

-- per connection, SQLite leaves it off by default
PRAGMA foreign_keys = ON;

-- ======================================================================================================================
-- 2. TABLES
-- Decision matrix first, then the name maps, then the front-end layer.
-- ======================================================================================================================

-- 2a. Decision matrix. A table that is referenced comes before the tables that reference it (the four parents before decision, sign_detail and signal_detail).
-- one row per route + direction + mile-marker segment
-- text: code filters it quoted
-- UNRESOLVED: text in form code, bare number in two saved filters
-- off_peak_* and overnight_end are used only by the superseded qryTimeFrame
-- Access attachment field, see access_column_map
-- implied: the form picks the first match and expects one
CREATE TABLE route_segment (
  segment_id TEXT NOT NULL PRIMARY KEY COLLATE NOCASE,
  route TEXT NOT NULL COLLATE NOCASE,
  direction TEXT NOT NULL COLLATE NOCASE,
  begin_mm TEXT NOT NULL,
  end_mm TEXT NOT NULL,
  lanes TEXT,
  queue_threshold_question TEXT,
  am_peak_start TEXT CHECK (am_peak_start IS NULL OR time(am_peak_start) IS NOT NULL),
  am_peak_end TEXT CHECK (am_peak_end IS NULL OR time(am_peak_end) IS NOT NULL),
  pm_peak_start TEXT CHECK (pm_peak_start IS NULL OR time(pm_peak_start) IS NOT NULL),
  pm_peak_end TEXT CHECK (pm_peak_end IS NULL OR time(pm_peak_end) IS NOT NULL),
  off_peak_day_start TEXT CHECK (off_peak_day_start IS NULL OR time(off_peak_day_start) IS NOT NULL),
  off_peak_day_end TEXT CHECK (off_peak_day_end IS NULL OR time(off_peak_day_end) IS NOT NULL),
  off_peak_evening_start TEXT CHECK (off_peak_evening_start IS NULL OR time(off_peak_evening_start) IS NOT NULL),
  off_peak_evening_end TEXT CHECK (off_peak_evening_end IS NULL OR time(off_peak_evening_end) IS NOT NULL),
  overnight_start TEXT CHECK (overnight_start IS NULL OR time(overnight_start) IS NOT NULL),
  overnight_end TEXT CHECK (overnight_end IS NULL OR time(overnight_end) IS NOT NULL),
  heavy_towing TEXT,
  light_towing TEXT,
  map_file_name TEXT,
  special_notes TEXT,
  map_attachment BLOB,
  UNIQUE (route, direction, begin_mm, end_mm)
) STRICT;
CREATE TABLE detour_route (
  detour_route TEXT NOT NULL PRIMARY KEY COLLATE NOCASE,
  turn_by_turn TEXT,
  cctv TEXT,
  additional_details TEXT,
  map_attachment BLOB
) STRICT;
-- added 2026-12-04: one row per trailblazer scenario name, parent of trailblazer and decision (the backend holds several trailblazer rows per scenario)
CREATE TABLE trailblazer_scenario (
  trailblazer_scenario TEXT NOT NULL PRIMARY KEY COLLATE NOCASE
) STRICT;
-- added: one row per scenario name, parent of sign_detail and decision
CREATE TABLE sign_scenario (
  sign_scenario TEXT NOT NULL PRIMARY KEY COLLATE NOCASE
) STRICT;
-- added: one row per action-set name, parent of signal_detail and decision
CREATE TABLE signal_action_set (
  signal_action_set TEXT NOT NULL PRIMARY KEY COLLATE NOCASE
) STRICT;
-- the matrix: one row per set of conditions on a segment
-- numeric: code uses it unquoted
-- a bucket LABEL ('<0.5 hour', '>0.5-2< hours', '>2 hours'), not minutes
-- 'Yes', 'No', or '-' where no queue question applies (backend 2026-12-04)
-- 'None' = no ICM response (a None row is seeded in section 4, and NOCASE makes 'none' match it)
-- no unique key on the eight-way match: the backend repeats 20 such keys (2026-12-04), indexed below instead
CREATE TABLE decision (
  decision_id INTEGER PRIMARY KEY,
  segment_id TEXT NOT NULL COLLATE NOCASE REFERENCES route_segment(segment_id),
  lanes_closed INTEGER NOT NULL,
  lanes_open TEXT,
  duration_bucket TEXT NOT NULL COLLATE NOCASE,
  queue_threshold_met TEXT NOT NULL COLLATE NOCASE,
  time_of_day TEXT NOT NULL COLLATE NOCASE CHECK (time_of_day IN ('AM Peak', 'PM Peak', 'Off Peak Day', 'Off Peak Evening', 'Overnight')),
  day_type TEXT NOT NULL COLLATE NOCASE CHECK (day_type IN ('Weekday', 'Weekend')),
  detour_route TEXT COLLATE NOCASE REFERENCES detour_route(detour_route),
  sign_scenario TEXT COLLATE NOCASE REFERENCES sign_scenario(sign_scenario),
  signal_action_set TEXT COLLATE NOCASE REFERENCES signal_action_set(signal_action_set),
  trailblazer_scenario TEXT COLLATE NOCASE REFERENCES trailblazer_scenario(trailblazer_scenario),
  basis_of_decision TEXT,
  detour_file_name TEXT
) STRICT;
-- many rows per scenario (one per trailblazer), with the backend's column names (2026-12-04)
CREATE TABLE trailblazer (
  trailblazer_scenario TEXT NOT NULL COLLATE NOCASE REFERENCES trailblazer_scenario(trailblazer_scenario),
  ctb TEXT,
  standard_direction TEXT,
  icm_direction TEXT,
  UNIQUE (trailblazer_scenario, ctb)
) STRICT;
-- many rows per scenario
CREATE TABLE sign_detail (
  sign_detail_id INTEGER PRIMARY KEY,
  sign_scenario TEXT NOT NULL COLLATE NOCASE REFERENCES sign_scenario(sign_scenario),
  sign_id TEXT,
  panel1_line1 TEXT,
  panel1_line2 TEXT,
  panel1_line3 TEXT,
  panel2_line1 TEXT,
  panel2_line2 TEXT,
  panel2_line3 TEXT
) STRICT;
-- many rows per set
CREATE TABLE signal_detail (
  signal_detail_id INTEGER PRIMARY KEY,
  signal_action_set TEXT NOT NULL COLLATE NOCASE REFERENCES signal_action_set(signal_action_set),
  signal_id TEXT,
  system TEXT,
  plan TEXT,
  owner TEXT,
  cycle_length TEXT,
  deactivation_delay TEXT,
  special_signal_notes TEXT
) STRICT;

-- 2b. Registry of the real tables and columns, then the name maps that point at it (parent before child).
-- Registry: one row per data table and per column, so the maps, data_object and the cascade lists can be foreign keys instead of free text.
-- Its rows are the PRAGMA table_info output of the tables below, nothing is added. sign_scenario and signal_action_set are in it, though they have no Access name.
CREATE TABLE db_table (
  native_table TEXT NOT NULL PRIMARY KEY
) STRICT;
CREATE TABLE db_column (
  native_table TEXT NOT NULL REFERENCES db_table(native_table),
  native_column TEXT NOT NULL,
  PRIMARY KEY (native_table, native_column)
) STRICT;
-- Where each native name came from. Table rows first, then column rows, the file's own rows cover the six matrix tables.
CREATE TABLE access_table_map (
  access_table TEXT NOT NULL PRIMARY KEY,
  native_table TEXT NOT NULL UNIQUE REFERENCES db_table(native_table),
  UNIQUE (access_table, native_table)
) STRICT;
CREATE TABLE access_column_map (
  access_table TEXT NOT NULL,
  access_column TEXT NOT NULL,
  native_table TEXT NOT NULL,
  native_column TEXT NOT NULL,
  note TEXT,
  PRIMARY KEY (access_table, access_column),
  FOREIGN KEY (native_table, native_column) REFERENCES db_column(native_table, native_column),
  FOREIGN KEY (access_table, native_table) REFERENCES access_table_map(access_table, native_table)
) STRICT;

-- ======================================================================================================================
-- FRONT-END LAYER: the Access forms ("frm", "sfrm"), what they bind to, and how they connect. Statements marked [layer] below
-- belong to it, the unmarked ones are the decision-matrix schema. The layer's tables hold no ICM data. Names of Access objects (forms,
-- controls, queries, macros, module variables) are kept verbatim as VALUES, because they identify objects in the .accdb, names of
-- TABLES and COLUMNS are the native ones, so the layer joins to the real tables (prose notes are carried over word for word and
-- can still use Access table and column names, access_column_map translates them). Rows were carried over from the Access-named
-- icm_schema_with_forms.sql, which was read from the front end file (form blobs, VBA, embedded macro XML, reconstructed query
-- SQL) on 2026-11-03/04, none of it was run in Access.
--   * Form names for the stored form blobs were assigned by content (record source, control names, captions), not from an
--     id table. Each pairing is a content match.
--   * basis = 'read' (the name, caption or expression is in the file), 'inferred' (a binding assumed from a control
--     named like a field), 'not_decoded' (the property or macro body exists and was not read).
--   * Query-parameter expressions are written in SQLite syntax (||), the Access originals used &.
--   * Not covered: control positions and formatting, the five macro bodies (mcr30Yes, mcr30No, mcr120Yes, mcr120No,
--     mcrNo30), form timer intervals, tblFileOutput (fields never seen), the duplicate qryAppend and the three
--     "qrySign Query" variants (all read FROM qrySign or repeat qryAppend).
-- ======================================================================================================================

-- 2c. [layer] Tables the forms bind to, then the layer's own tables (a table that is referenced comes first).
-- Tables the forms bind to that the decision-matrix schema leaves out. Types inferred from control formats, every
-- column below is copied from a form's field list. Dates and times are ISO-8601 text.
-- inferred autonumber
-- UNRESOLVED: listed by frmLog only, not by frmLogDisplay
-- UNRESOLVED: listed by frmLog only, not by frmLogDisplay
-- copies of what was shown, not keys: no foreign key to the matrix
CREATE TABLE response_log (
  log_id INTEGER PRIMARY KEY,
  user_name TEXT,
  logged_at TEXT,
  checked INTEGER CHECK (checked IN (0, 1)),
  icm_route TEXT,
  direction TEXT,
  incident_location TEXT,
  lanes_closed TEXT,
  lanes_open TEXT,
  expected_duration TEXT,
  threshold_question TEXT,
  threshold_met TEXT,
  day_type TEXT,
  current_time_expected_duration TEXT,
  is_weekend_response_more_appropriate TEXT,
  input_date TEXT,
  input_time TEXT,
  detour_route TEXT,
  sign_scenario TEXT,
  turn_by_turn TEXT,
  trailblazer_scenario TEXT,
  signal_action_set TEXT,
  heavy_towing TEXT,
  light_towing TEXT,
  deactivation_delay TEXT,
  basis_of_decision TEXT,
  special_signal_notes TEXT,
  additional_details TEXT,
  special_notes TEXT
) STRICT;
CREATE TABLE operator_name (
  name_id INTEGER PRIMARY KEY,
  user_name TEXT,
  recorded_at TEXT,
  checked INTEGER CHECK (checked IN (0, 1))
) STRICT;
-- every table or query a form, control or query can point at
-- native name for a table, the Access name for a query (queries have no native form)
-- db_table: the registry row of a table object, NULL for a query
-- queries only
CREATE TABLE data_object (
  name TEXT NOT NULL PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('table', 'query')),
  db_table TEXT REFERENCES db_table(native_table),
  reference TEXT CHECK (reference IN ('used by a form or VBA', 'used by another query only', 'no reference found')),
  note TEXT,
  CHECK ((kind = 'table') = (db_table IS NOT NULL)),
  CHECK (db_table IS NULL OR db_table = name)
) STRICT;
-- NULL = unbound
CREATE TABLE form (
  name TEXT NOT NULL PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('start', 'input', 'output', 'subform', 'dialog', 'log', 'helper', 'test', 'unreferenced')),
  record_source TEXT REFERENCES data_object(name),
  note TEXT
) STRICT;
-- a native column when the form is bound to a table, otherwise a query column or an expression starting with =
-- lists built in code are described in cascade_step, not here
-- applies to control_source / row_source
CREATE TABLE form_control (
  form TEXT NOT NULL REFERENCES form(name),
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('combo', 'text', 'date', 'checkbox', 'button', 'subform', 'tab', 'label', 'field')),
  caption TEXT,
  control_source TEXT,
  row_source_type TEXT,
  row_source TEXT,
  basis TEXT NOT NULL CHECK (basis IN ('read', 'inferred', 'not_decoded')),
  note TEXT,
  PRIMARY KEY (form, name)
) STRICT;
-- a control whose starting value is an expression or a literal, the log copies the input and output forms this way
-- the control the expression reads, when it reads one
-- set when the expression reads a field inside a subform control
CREATE TABLE control_default (
  form TEXT NOT NULL,
  control TEXT NOT NULL,
  expression TEXT NOT NULL,
  from_form TEXT,
  from_control TEXT,
  from_subform_field TEXT,
  PRIMARY KEY (form, control),
  FOREIGN KEY (form, control) REFERENCES form_control(form, name),
  FOREIGN KEY (from_form, from_control) REFERENCES form_control(form, name)
) STRICT;
-- a subform shown inside another form
-- no link fields were read: the hosted forms get their rows from queries that read frmInput
CREATE TABLE form_embed (
  parent_form TEXT NOT NULL,
  control TEXT NOT NULL,
  hosted_form TEXT NOT NULL REFERENCES form(name),
  tab_page TEXT,
  PRIMARY KEY (parent_form, control),
  FOREIGN KEY (parent_form, control) REFERENCES form_control(form, name)
) STRICT;
-- the input form's chain: choosing one control fills or narrows the next
-- the control filled ...
-- ... or the module variable set (DecisionMatrixId)
-- every AfterUpdate first clears all controls below it, in seq order
CREATE TABLE cascade_step (
  cascade_id TEXT NOT NULL PRIMARY KEY,
  seq INTEGER NOT NULL UNIQUE,
  trigger_form TEXT NOT NULL,
  trigger_control TEXT,
  trigger_event TEXT NOT NULL,
  target_form TEXT,
  target_control TEXT,
  target_variable TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('list', 'first_value', 'variable', 'rule')),
  list_object TEXT REFERENCES data_object(name),
  list_field TEXT,
  list_field2 TEXT,
  separator TEXT,
  note TEXT,
  FOREIGN KEY (target_form, target_control) REFERENCES form_control(form, name),
  FOREIGN KEY (trigger_form, trigger_control) REFERENCES form_control(form, name),
  FOREIGN KEY (list_object, list_field) REFERENCES db_column(native_table, native_column),
  FOREIGN KEY (list_object, list_field2) REFERENCES db_column(native_table, native_column)
) STRICT;
-- the WHERE of each cascade step: list_object.filter_field = a control, a part of one, or a variable
CREATE TABLE cascade_filter (
  cascade_id TEXT NOT NULL REFERENCES cascade_step(cascade_id),
  seq INTEGER NOT NULL,
  filter_field TEXT NOT NULL,
  from_control TEXT,
  from_variable TEXT,
  part TEXT,
  PRIMARY KEY (cascade_id, seq),
  CHECK ((from_control IS NULL) <> (from_variable IS NULL))
) STRICT;
-- what opens, closes or runs what
-- from_control NULL = a form event (Timer)
-- via = the macro or function that does it
CREATE TABLE form_navigation (
  nav_id INTEGER PRIMARY KEY,
  from_form TEXT NOT NULL REFERENCES form(name),
  from_control TEXT,
  event TEXT,
  action TEXT NOT NULL CHECK (action IN ('OpenForm', 'RunMacro', 'QuitAccess', 'MacroNotRead')),
  to_form TEXT REFERENCES form(name),
  via TEXT,
  condition TEXT,
  basis TEXT NOT NULL CHECK (basis IN ('read', 'inferred', 'not_decoded')),
  note TEXT,
  FOREIGN KEY (from_form, from_control) REFERENCES form_control(form, name)
) STRICT;
-- what each query reads FROM
CREATE TABLE query_source (
  query_name TEXT NOT NULL REFERENCES data_object(name),
  source_object TEXT NOT NULL REFERENCES data_object(name),
  PRIMARY KEY (query_name, source_object)
) STRICT;
-- a query condition that reads a form control: the query only runs while that form is open
-- the data side of the comparison, native table and column names, SQLite syntax
-- only the three live parameterized queries are listed, qryOpen, qryAppend and qryTimeFrame follow the same pattern
CREATE TABLE query_param (
  query_name TEXT NOT NULL REFERENCES data_object(name),
  seq INTEGER NOT NULL,
  data_expr TEXT NOT NULL,
  form_name TEXT NOT NULL,
  control_name TEXT NOT NULL,
  PRIMARY KEY (query_name, seq),
  FOREIGN KEY (form_name, control_name) REFERENCES form_control(form, name)
) STRICT;

-- ======================================================================================================================
-- 3. INDEXES
-- The joins the Access queries make, each follows the table it indexes.
-- ======================================================================================================================

-- Indexes for the joins the Access queries make, and for the eight-way lookup (not unique: see decision).
CREATE INDEX decision_lookup ON decision (segment_id, lanes_closed, duration_bucket, queue_threshold_met, time_of_day, day_type);
CREATE INDEX decision_detour_route ON decision (detour_route);
CREATE INDEX decision_sign_scenario ON decision (sign_scenario);
CREATE INDEX decision_signal_action_set ON decision (signal_action_set);
CREATE INDEX decision_trailblazer_scenario ON decision (trailblazer_scenario);
CREATE INDEX sign_detail_scenario ON sign_detail (sign_scenario);
CREATE INDEX signal_detail_action_set ON signal_detail (signal_action_set);
CREATE INDEX trailblazer_scenario_rows ON trailblazer (trailblazer_scenario);

-- ======================================================================================================================
-- 4. DATA
-- Sentinel row, then name-map rows (table rows before column rows), then the front-end layer rows in foreign-key order.
-- ======================================================================================================================

-- 4a. Sentinel row. Decisions store the text None in detour_route to mean no ICM response, so that value has to exist as a detour_route row for the
-- foreign key to accept it. If a real export of the detour table already has a None row, load that export with INSERT OR REPLACE.
INSERT INTO detour_route (detour_route) VALUES ('None');

-- 4b. Registry rows, generated from the tables above (PRAGMA table_info), tables before columns.
INSERT INTO db_table (native_table) VALUES
  ('route_segment'),
  ('decision'),
  ('detour_route'),
  ('sign_detail'),
  ('signal_detail'),
  ('trailblazer'),
  ('sign_scenario'),
  ('signal_action_set'),
  ('trailblazer_scenario');
INSERT INTO db_column (native_table, native_column) VALUES
  ('route_segment', 'segment_id'),
  ('route_segment', 'route'),
  ('route_segment', 'direction'),
  ('route_segment', 'begin_mm'),
  ('route_segment', 'end_mm'),
  ('route_segment', 'lanes'),
  ('route_segment', 'queue_threshold_question'),
  ('route_segment', 'am_peak_start'),
  ('route_segment', 'am_peak_end'),
  ('route_segment', 'pm_peak_start'),
  ('route_segment', 'pm_peak_end'),
  ('route_segment', 'off_peak_day_start'),
  ('route_segment', 'off_peak_day_end'),
  ('route_segment', 'off_peak_evening_start'),
  ('route_segment', 'off_peak_evening_end'),
  ('route_segment', 'overnight_start'),
  ('route_segment', 'overnight_end'),
  ('route_segment', 'heavy_towing'),
  ('route_segment', 'light_towing'),
  ('route_segment', 'map_file_name'),
  ('route_segment', 'special_notes'),
  ('route_segment', 'map_attachment'),
  ('decision', 'decision_id'),
  ('decision', 'segment_id'),
  ('decision', 'lanes_closed'),
  ('decision', 'lanes_open'),
  ('decision', 'duration_bucket'),
  ('decision', 'queue_threshold_met'),
  ('decision', 'time_of_day'),
  ('decision', 'day_type'),
  ('decision', 'detour_route'),
  ('decision', 'sign_scenario'),
  ('decision', 'signal_action_set'),
  ('decision', 'trailblazer_scenario'),
  ('decision', 'basis_of_decision'),
  ('decision', 'detour_file_name'),
  ('detour_route', 'detour_route'),
  ('detour_route', 'turn_by_turn'),
  ('detour_route', 'cctv'),
  ('detour_route', 'additional_details'),
  ('detour_route', 'map_attachment'),
  ('sign_detail', 'sign_detail_id'),
  ('sign_detail', 'sign_scenario'),
  ('sign_detail', 'sign_id'),
  ('sign_detail', 'panel1_line1'),
  ('sign_detail', 'panel1_line2'),
  ('sign_detail', 'panel1_line3'),
  ('sign_detail', 'panel2_line1'),
  ('sign_detail', 'panel2_line2'),
  ('sign_detail', 'panel2_line3'),
  ('signal_detail', 'signal_detail_id'),
  ('signal_detail', 'signal_action_set'),
  ('signal_detail', 'signal_id'),
  ('signal_detail', 'system'),
  ('signal_detail', 'plan'),
  ('signal_detail', 'owner'),
  ('signal_detail', 'cycle_length'),
  ('signal_detail', 'deactivation_delay'),
  ('signal_detail', 'special_signal_notes'),
  ('trailblazer', 'trailblazer_scenario'),
  ('trailblazer', 'ctb'),
  ('trailblazer', 'standard_direction'),
  ('trailblazer', 'icm_direction'),
  ('sign_scenario', 'sign_scenario'),
  ('signal_action_set', 'signal_action_set'),
  ('trailblazer_scenario', 'trailblazer_scenario');

-- 4c. Name maps for the decision-matrix tables.
INSERT INTO access_table_map (access_table, native_table) VALUES
  ('tblDMRoutes', 'route_segment'),
  ('tblDMRouteDecisions', 'decision'),
  ('tblAltDetourRouteInfo', 'detour_route'),
  ('tblSignDetails', 'sign_detail'),
  ('tblSignalDetails', 'signal_detail'),
  ('tblCTB', 'trailblazer');
INSERT INTO access_column_map (access_table, access_column, native_table, native_column, note) VALUES
  ('tblDMRoutes', 'DecisionMatrixId', 'route_segment', 'segment_id', NULL),
  ('tblDMRoutes', 'DMSections', 'route_segment', 'route', 'values like ''I-40'' (backend 2026-12-04)'),
  ('tblDMRoutes', 'Direction', 'route_segment', 'direction', NULL),
  ('tblDMRoutes', 'BeginMM', 'route_segment', 'begin_mm', NULL),
  ('tblDMRoutes', 'EndMM', 'route_segment', 'end_mm', NULL),
  ('tblDMRoutes', 'Lanes', 'route_segment', 'lanes', NULL),
  ('tblDMRoutes', 'QueueThresholdQuestion', 'route_segment', 'queue_threshold_question', NULL),
  ('tblDMRoutes', 'AmPeakStart', 'route_segment', 'am_peak_start', NULL),
  ('tblDMRoutes', 'AmPeakEnd', 'route_segment', 'am_peak_end', NULL),
  ('tblDMRoutes', 'PmPeakStart', 'route_segment', 'pm_peak_start', NULL),
  ('tblDMRoutes', 'PmPeakEnd', 'route_segment', 'pm_peak_end', NULL),
  ('tblDMRoutes', 'OffPeakDayStart', 'route_segment', 'off_peak_day_start', NULL),
  ('tblDMRoutes', 'OffPeakDayEnd', 'route_segment', 'off_peak_day_end', NULL),
  ('tblDMRoutes', 'OffPeakEveningStart', 'route_segment', 'off_peak_evening_start', NULL),
  ('tblDMRoutes', 'OffPeakEveningEnd', 'route_segment', 'off_peak_evening_end', NULL),
  ('tblDMRoutes', 'OvernightStart', 'route_segment', 'overnight_start', NULL),
  ('tblDMRoutes', 'OvernightEnd', 'route_segment', 'overnight_end', NULL),
  ('tblDMRoutes', 'HeavyTowing', 'route_segment', 'heavy_towing', NULL),
  ('tblDMRoutes', 'LightTowing', 'route_segment', 'light_towing', NULL),
  ('tblDMRoutes', 'MapAttach', 'route_segment', 'map_attachment', 'an Access attachment field. Added to icm_schema.sql on 2026-12-04, when the backend showed it'),
  ('tblDMRoutes', 'MapFileName', 'route_segment', 'map_file_name', NULL),
  ('tblDMRoutes', 'DMSpecialNotes', 'route_segment', 'special_notes', NULL),
  ('tblDMRouteDecisions', 'ID', 'decision', 'decision_id', NULL),
  ('tblDMRouteDecisions', 'DecisionMatrixId', 'decision', 'segment_id', NULL),
  ('tblDMRouteDecisions', 'LanesClosed', 'decision', 'lanes_closed', NULL),
  ('tblDMRouteDecisions', 'LanesOpen', 'decision', 'lanes_open', NULL),
  ('tblDMRouteDecisions', 'ExpectedDurationMinutes', 'decision', 'duration_bucket', 'renamed for meaning: the values are bucket labels, not minutes'),
  ('tblDMRouteDecisions', 'QueueThresholdMet', 'decision', 'queue_threshold_met', NULL),
  ('tblDMRouteDecisions', 'TimeOfDay', 'decision', 'time_of_day', NULL),
  ('tblDMRouteDecisions', 'DayOfWeek', 'decision', 'day_type', 'renamed for meaning: the values are Weekday or Weekend, not days'),
  ('tblDMRouteDecisions', 'AltDetourRoute', 'decision', 'detour_route', NULL),
  ('tblDMRouteDecisions', 'SignScenario', 'decision', 'sign_scenario', NULL),
  ('tblDMRouteDecisions', 'SigTimingActionSet', 'decision', 'signal_action_set', NULL),
  ('tblDMRouteDecisions', 'CTBScenario', 'decision', 'trailblazer_scenario', NULL),
  ('tblDMRouteDecisions', 'BasisOfDecision', 'decision', 'basis_of_decision', NULL),
  ('tblDMRouteDecisions', 'AltDetourFileName', 'decision', 'detour_file_name', NULL),
  ('tblAltDetourRouteInfo', 'AltDetourRoute', 'detour_route', 'detour_route', NULL),
  ('tblAltDetourRouteInfo', 'TurnByTurn', 'detour_route', 'turn_by_turn', NULL),
  ('tblAltDetourRouteInfo', 'CCTV', 'detour_route', 'cctv', NULL),
  ('tblAltDetourRouteInfo', 'AdditionalDetails', 'detour_route', 'additional_details', NULL),
  ('tblAltDetourRouteInfo', 'AttachADR_Map', 'detour_route', 'map_attachment', NULL),
  ('tblSignDetails', 'ID', 'sign_detail', 'sign_detail_id', NULL),
  ('tblSignDetails', 'SignScenario', 'sign_detail', 'sign_scenario', NULL),
  ('tblSignDetails', 'SignID', 'sign_detail', 'sign_id', NULL),
  ('tblSignDetails', 'Panel1-1', 'sign_detail', 'panel1_line1', NULL),
  ('tblSignDetails', 'Panel1-2', 'sign_detail', 'panel1_line2', NULL),
  ('tblSignDetails', 'Panel1-3', 'sign_detail', 'panel1_line3', NULL),
  ('tblSignDetails', 'Panel2-1', 'sign_detail', 'panel2_line1', NULL),
  ('tblSignDetails', 'Panel2-2', 'sign_detail', 'panel2_line2', NULL),
  ('tblSignDetails', 'Panel2-3', 'sign_detail', 'panel2_line3', NULL),
  ('tblSignalDetails', 'ID', 'signal_detail', 'signal_detail_id', NULL),
  ('tblSignalDetails', 'SigTimingActionSet', 'signal_detail', 'signal_action_set', NULL),
  ('tblSignalDetails', 'SignalID', 'signal_detail', 'signal_id', NULL),
  ('tblSignalDetails', 'System', 'signal_detail', 'system', NULL),
  ('tblSignalDetails', 'Plan', 'signal_detail', 'plan', NULL),
  ('tblSignalDetails', 'Owner', 'signal_detail', 'owner', NULL),
  ('tblSignalDetails', 'CycleLength', 'signal_detail', 'cycle_length', NULL),
  ('tblSignalDetails', 'DeactivationDelay', 'signal_detail', 'deactivation_delay', NULL),
  ('tblSignalDetails', 'Special Signal Notes', 'signal_detail', 'special_signal_notes', NULL),
  ('tblCTB', 'CTBScenario', 'trailblazer', 'trailblazer_scenario', NULL),
  ('tblCTB', 'CTB', 'trailblazer', 'ctb', NULL),
  ('tblCTB', 'Standard Direction', 'trailblazer', 'standard_direction', 'column names read from the backend 2026-12-04, replacing the guessed Standard and ICM'),
  ('tblCTB', 'ICM Direction', 'trailblazer', 'icm_direction', NULL);

-- 4d. [layer] Registry rows for the two tables the layer adds, then their name-map rows (tblLog, tblName), after the matrix rows they extend.
INSERT INTO db_table (native_table) VALUES
  ('response_log'),
  ('operator_name');
INSERT INTO db_column (native_table, native_column) VALUES
  ('response_log', 'log_id'),
  ('response_log', 'user_name'),
  ('response_log', 'logged_at'),
  ('response_log', 'checked'),
  ('response_log', 'icm_route'),
  ('response_log', 'direction'),
  ('response_log', 'incident_location'),
  ('response_log', 'lanes_closed'),
  ('response_log', 'lanes_open'),
  ('response_log', 'expected_duration'),
  ('response_log', 'threshold_question'),
  ('response_log', 'threshold_met'),
  ('response_log', 'day_type'),
  ('response_log', 'current_time_expected_duration'),
  ('response_log', 'is_weekend_response_more_appropriate'),
  ('response_log', 'input_date'),
  ('response_log', 'input_time'),
  ('response_log', 'detour_route'),
  ('response_log', 'sign_scenario'),
  ('response_log', 'turn_by_turn'),
  ('response_log', 'trailblazer_scenario'),
  ('response_log', 'signal_action_set'),
  ('response_log', 'heavy_towing'),
  ('response_log', 'light_towing'),
  ('response_log', 'deactivation_delay'),
  ('response_log', 'basis_of_decision'),
  ('response_log', 'special_signal_notes'),
  ('response_log', 'additional_details'),
  ('response_log', 'special_notes'),
  ('operator_name', 'name_id'),
  ('operator_name', 'user_name'),
  ('operator_name', 'recorded_at'),
  ('operator_name', 'checked');

INSERT INTO access_table_map (access_table, native_table) VALUES
  ('tblLog', 'response_log'),
  ('tblName', 'operator_name');
INSERT INTO access_column_map (access_table, access_column, native_table, native_column, note) VALUES
  ('tblLog', 'RecordID', 'response_log', 'log_id', NULL),
  ('tblLog', 'User_Name', 'response_log', 'user_name', NULL),
  ('tblLog', 'Date_Time_stamp', 'response_log', 'logged_at', NULL),
  ('tblLog', 'Check', 'response_log', 'checked', NULL),
  ('tblLog', 'ICMRoute', 'response_log', 'icm_route', NULL),
  ('tblLog', 'Direction', 'response_log', 'direction', NULL),
  ('tblLog', 'IncidentLocation', 'response_log', 'incident_location', NULL),
  ('tblLog', 'LanesClosed', 'response_log', 'lanes_closed', NULL),
  ('tblLog', 'LanesOpen', 'response_log', 'lanes_open', NULL),
  ('tblLog', 'ExpectedDuration', 'response_log', 'expected_duration', NULL),
  ('tblLog', 'ThresholdQues', 'response_log', 'threshold_question', NULL),
  ('tblLog', 'ThresholdMetQues', 'response_log', 'threshold_met', NULL),
  ('tblLog', 'DayOfWeek', 'response_log', 'day_type', 'same renaming as decision.day_type'),
  ('tblLog', 'CurrentTime_ExpectedDuration', 'response_log', 'current_time_expected_duration', 'name kept as read' || char(59) || ' the form fills it from the time-of-day dropdown'),
  ('tblLog', 'IsWeekendResponseMoreAppropriate', 'response_log', 'is_weekend_response_more_appropriate', NULL),
  ('tblLog', 'InputDate', 'response_log', 'input_date', NULL),
  ('tblLog', 'InputTime', 'response_log', 'input_time', NULL),
  ('tblLog', 'AltDetourRoute', 'response_log', 'detour_route', NULL),
  ('tblLog', 'SignScenario', 'response_log', 'sign_scenario', NULL),
  ('tblLog', 'TurnByTurn', 'response_log', 'turn_by_turn', NULL),
  ('tblLog', 'CTBScenario', 'response_log', 'trailblazer_scenario', NULL),
  ('tblLog', 'SignalTimingActionSet', 'response_log', 'signal_action_set', NULL),
  ('tblLog', 'HeavyTowing', 'response_log', 'heavy_towing', NULL),
  ('tblLog', 'LightTowing', 'response_log', 'light_towing', NULL),
  ('tblLog', 'DeactivationDelay', 'response_log', 'deactivation_delay', NULL),
  ('tblLog', 'BasisOfDecision', 'response_log', 'basis_of_decision', NULL),
  ('tblLog', 'Special Signal Notes', 'response_log', 'special_signal_notes', NULL),
  ('tblLog', 'AdditionalDetails', 'response_log', 'additional_details', NULL),
  ('tblLog', 'DMSpecialNotes', 'response_log', 'special_notes', NULL),
  ('tblName', 'NameID', 'operator_name', 'name_id', NULL),
  ('tblName', 'UserName', 'operator_name', 'user_name', NULL),
  ('tblName', 'Date/Time', 'operator_name', 'recorded_at', NULL),
  ('tblName', 'MyCheckedBox', 'operator_name', 'checked', NULL);

-- 4e. [layer] Front-end layer rows: data_object, form, form_control, then the tables that reference form_control, then the cascade, navigation and query tables.
INSERT INTO data_object (name, kind, db_table, reference, note) VALUES
  ('route_segment', 'table', 'route_segment', NULL, NULL),
  ('decision', 'table', 'decision', NULL, NULL),
  ('detour_route', 'table', 'detour_route', NULL, NULL),
  ('sign_detail', 'table', 'sign_detail', NULL, NULL),
  ('signal_detail', 'table', 'signal_detail', NULL, NULL),
  ('trailblazer', 'table', 'trailblazer', NULL, NULL),
  ('response_log', 'table', 'response_log', NULL, NULL),
  ('operator_name', 'table', 'operator_name', NULL, NULL),
  ('qryInput_Map', 'query', NULL, 'used by a form or VBA', NULL),
  ('qryOutput', 'query', NULL, 'used by a form or VBA', NULL),
  ('qryOutput_Map', 'query', NULL, 'used by a form or VBA', NULL),
  ('qrySign', 'query', NULL, 'used by a form or VBA', NULL),
  ('qrySignal', 'query', NULL, 'used by a form or VBA', NULL),
  ('qrySignalNotes', 'query', NULL, 'used by a form or VBA', NULL),
  ('qryCTB', 'query', NULL, 'used by a form or VBA', NULL),
  ('qryTblDMRoutes', 'query', NULL, 'used by a form or VBA', NULL),
  ('qryTblDMRouteDecisions', 'query', NULL, 'used by a form or VBA', NULL),
  ('qryInput', 'query', NULL, 'used by another query only', NULL),
  ('qryOpen', 'query', NULL, 'no reference found', NULL),
  ('qryAllTest', 'query', NULL, 'no reference found', NULL),
  ('qryAppend', 'query', NULL, 'no reference found', NULL),
  ('qryTimeFrame', 'query', NULL, 'no reference found', NULL);

INSERT INTO form (name, role, record_source, note) VALUES
  ('frmSplash', 'start', NULL, 'Start screen: Input Incident Parameters, Open Response Logs, Exit Database. Timer quits Access.'),
  ('frmInput', 'input', NULL, 'Unbound. Cascading dropdowns' || char(59) || ' see cascade_step. Timer quits Access (saving all).'),
  ('frmOutput', 'output', 'qryOutput', 'Result form. Timer re-check at 30-minute steps opens frm30 or frm120Over.'),
  ('sfrmInput_Map', 'subform', 'qryInput_Map', 'Carries its own saved filter (I40, EB, 298-301, AM Peak, ''<0.5-2< hours'', 2 lanes closed), a second one besides qryAllTest''s. The query reads frmInput controls, so the filter is probably not what drives the form (inferred).'),
  ('sfrmOutPut_Map', 'subform', 'qryOutput_Map', NULL),
  ('sfrmSign', 'subform', 'qrySign', 'Hosted in frmOutput under the control name sfrmOpen2. Also opened on its own by a click on SignScenario.'),
  ('sfrmSignal', 'subform', 'qrySignal', 'Hosted in frmOutput under the control name sfrmMod2. Also opened on its own by a click on SigTimingActionSet.'),
  ('sfrmCTB', 'subform', 'qryCTB', NULL),
  ('frmSignalNotes', 'unreferenced', 'qrySignalNotes', 'No opener found in the decoded code or macro XML' || char(59) || ' macro bodies were not decoded, so ''unreferenced'' is not ''unused''.'),
  ('frm30', 'dialog', NULL, '''30 minute update request''. Buttons run macros whose bodies were not decoded.'),
  ('frm120Over', 'dialog', NULL, '''The initial expected duration has been surpassed''. Buttons run macros whose bodies were not decoded.'),
  ('frmLog', 'log', 'response_log', 'Never shown to the operator: opened in add mode by modLog, in edit mode by modUndo. Its defaults copy the input and output forms.'),
  ('frmLogDisplay', 'log', 'response_log', 'Log viewer' || char(59) || ' jumps to the last record on load.'),
  ('frmName', 'helper', 'operator_name', 'Records the operator name (=GetUserName())' || char(59) || ' run through macro modName from the start screen button.'),
  ('frmTestTimer', 'test', NULL, 'Timer test. Its stored name inside the blob is frmHello' || char(59) || ' it opens frmHello, which is not an object in this file.');

INSERT INTO form_control (form, name, kind, caption, control_source, row_source_type, row_source, basis, note) VALUES
  ('frmSplash', 'cmdOpenInput', 'button', 'Input Incident Parameters', NULL, NULL, NULL, 'read', NULL),
  ('frmSplash', 'cmdOpenResponse', 'button', 'Open Response Logs', NULL, NULL, NULL, 'read', NULL),
  ('frmSplash', 'cmdExitdb', 'button', 'Exit Database', NULL, NULL, NULL, 'read', NULL),
  ('frmInput', 'cmbICM_Route', 'combo', 'ICM Route', NULL, 'Value List', 'I-26' || char(59) || 'I-40' || char(59) || 'I-85' || char(59) || 'I-95', 'read', 'Design-time list' || char(59) || ' Load_ICM_Routes replaces it with DISTINCT tblDMRoutes.DMSections. This list spells routes with a hyphen, the saved test filters do not (they use I40): which spelling the data uses is unresolved.'),
  ('frmInput', 'cmbDirection', 'combo', 'Direction', NULL, 'Value List', NULL, 'read', 'List built by cascade C02.'),
  ('frmInput', 'cmbIncidentLocation', 'combo', 'Incident Location', NULL, 'Value List', NULL, 'read', 'List built by cascade C03' || char(59) || ' each entry reads ''BeginMM-EndMM''.'),
  ('frmInput', 'cmbLanesClosed', 'combo', 'Lanes Closed', NULL, 'Value List', NULL, 'read', 'List built by cascade C05.'),
  ('frmInput', 'txtLaneOpen', 'text', 'Lanes Open', NULL, NULL, NULL, 'read', 'Filled by cascade C06.'),
  ('frmInput', 'cmbExpectedDuration', 'combo', 'Expected Duration', NULL, 'Value List', NULL, 'read', 'List built by cascade C07.'),
  ('frmInput', 'txtQues', 'text', NULL, NULL, NULL, NULL, 'read', 'Default text ''Threshold Question''' || char(59) || ' filled by cascade C08.'),
  ('frmInput', 'cmbThersholdMetQues', 'combo', NULL, NULL, 'Value List', NULL, 'read', 'Name is spelled so in the file. List built by cascade C09.'),
  ('frmInput', 'cmbTimeOfDay', 'combo', 'Current Time + Expected Duration', NULL, NULL, NULL, 'read', 'Set by the time-of-day rule, cascade C10.'),
  ('frmInput', 'cmbDayOfWeek', 'combo', 'Day of Week', NULL, NULL, NULL, 'read', 'Set by the weekday/weekend rule, cascade C11.'),
  ('frmInput', 'cmbWeekendResponse', 'combo', 'Is Weekend Response More Appropriate?', NULL, 'Value List', '"No"' || char(59) || '"Yes"', 'read', 'Default "No". The text [cmbDayOfWeek]="Weekend" appears beside it' || char(59) || ' which property it sets was not decoded.'),
  ('frmInput', 'checkManualDateTime', 'checkbox', 'Manual Date and Time', NULL, NULL, NULL, 'read', 'Default No.'),
  ('frmInput', 'datNowDate', 'date', 'Date', NULL, NULL, NULL, 'read', NULL),
  ('frmInput', 'dNT', 'date', 'Time', NULL, NULL, NULL, 'read', 'Long Time format.'),
  ('frmInput', 'txtExpectedDurationMinutes', 'text', NULL, NULL, NULL, NULL, 'read', 'Set to the duration in minutes when Preview is clicked' || char(59) || ' frmOutput''s timer reads it.'),
  ('frmInput', 'sfrmInput_Map', 'subform', NULL, NULL, NULL, NULL, 'read', NULL),
  ('frmInput', 'cmdPreviewResponses', 'button', 'Preview Response', NULL, NULL, NULL, 'read', NULL),
  ('frmInput', 'cmdClear', 'button', 'Clear Form', NULL, NULL, NULL, 'read', NULL),
  ('frmInput', 'cmdCloseInput', 'button', 'Close Form', NULL, NULL, NULL, 'read', NULL),
  ('frmInput', 'cmdQuit', 'button', 'Quit', NULL, NULL, NULL, 'read', NULL),
  ('frmOutput', 'DeactivationDelay', 'field', 'Signal Deactivation Delay', 'DeactivationDelay', NULL, NULL, 'inferred', 'Source assumed to be the qryOutput column of the same name.'),
  ('frmOutput', 'AltDetourRoute', 'field', 'Alternate Route', 'AltDetourRoute', NULL, NULL, 'inferred', 'Source assumed to be the qryOutput column of the same name.'),
  ('frmOutput', 'SignScenario', 'field', 'Sign Scenario', 'SignScenario', NULL, NULL, 'inferred', 'Source assumed to be the qryOutput column of the same name.'),
  ('frmOutput', 'TurnByTurn', 'field', 'Turn By Turn', 'TurnByTurn', NULL, NULL, 'inferred', 'Source assumed to be the qryOutput column of the same name.'),
  ('frmOutput', 'SigTimingActionSet', 'field', 'Signal Timing Action Set', 'SigTimingActionSet', NULL, NULL, 'inferred', 'Source assumed to be the qryOutput column of the same name.'),
  ('frmOutput', 'HeavyTowing', 'field', 'Heavy Towing', 'HeavyTowing', NULL, NULL, 'inferred', 'Source assumed to be the qryOutput column of the same name.'),
  ('frmOutput', 'LightTowing', 'field', 'Light Towing', 'LightTowing', NULL, NULL, 'inferred', 'Source assumed to be the qryOutput column of the same name.'),
  ('frmOutput', 'BasisOfDecision', 'field', 'Basis for Decision', 'BasisOfDecision', NULL, NULL, 'inferred', 'Source assumed to be the qryOutput column of the same name.'),
  ('frmOutput', 'CTBScenario', 'field', 'Changeable Trailblazers', 'CTBScenario', NULL, NULL, 'inferred', 'Source assumed to be the qryOutput column of the same name.'),
  ('frmOutput', 'AdditionalDetails', 'field', 'AdditionalDetails', 'AdditionalDetails', NULL, NULL, 'inferred', 'Source assumed to be the qryOutput column of the same name.'),
  ('frmOutput', 'DMSpecialNotes', 'field', 'Special Notes', 'DMSpecialNotes', NULL, NULL, 'inferred', 'Source assumed to be the qryOutput column of the same name.'),
  ('frmOutput', 'Text37', 'text', NULL, '=IIf(DCount("[Special Signal Notes]","qrysignal")>0,"Check Special Signal Notes on the Sig...', NULL, NULL, 'read', 'Calculated hint' || char(59) || ' expression text was cut at 90 characters when read.'),
  ('frmOutput', 'TabCtl11', 'tab', NULL, NULL, NULL, NULL, 'read', 'Pages: Map, Signs, Signals, CTB.'),
  ('frmOutput', 'sfrmOutPut_Map', 'subform', NULL, NULL, NULL, NULL, 'read', 'Tab page Map.'),
  ('frmOutput', 'sfrmOpen2', 'subform', NULL, NULL, NULL, NULL, 'read', 'Tab page Signs' || char(59) || ' hosts form sfrmSign.'),
  ('frmOutput', 'sfrmMod2', 'subform', NULL, NULL, NULL, NULL, 'read', 'Tab page Signals' || char(59) || ' hosts form sfrmSignal. The page flag shows =[qrySignal]![Special Signal Notes].'),
  ('frmOutput', 'sfrmCTB', 'subform', NULL, NULL, NULL, NULL, 'read', 'Tab page CTB.'),
  ('frmOutput', 'cmdClose', 'button', 'Close Form', NULL, NULL, NULL, 'read', NULL),
  ('frmOutput', 'cmdOpenLog', 'button', 'Open Log', NULL, NULL, NULL, 'read', NULL),
  ('frmOutput', 'cmdExecuteAndLog', 'button', 'Exec&ute  and Log Response', NULL, NULL, NULL, 'read', NULL),
  ('frmOutput', 'cmdUndo', 'button', 'Undo Response Execution and Delete Log', NULL, NULL, NULL, 'read', NULL),
  ('frmOutput', 'lblExecuteWarning', 'label', 'You are only previewing, you have not Executed and Log this response', NULL, NULL, NULL, 'read', NULL),
  ('frmOutput', 'lblNoResponse', 'label', 'No ICM response necessary, follow typical Incident Management Standard Operating Procedure', NULL, NULL, NULL, 'read', NULL),
  ('frmOutput', 'lblWarning', 'label', 'You have successfully executed and logged this response.', NULL, NULL, NULL, 'read', NULL),
  ('sfrmInput_Map', 'MapAttach', 'field', NULL, 'MapAttach', NULL, NULL, 'inferred', NULL),
  ('sfrmInput_Map', 'MMSegment', 'field', NULL, 'MMSegment', NULL, NULL, 'inferred', NULL),
  ('sfrmOutPut_Map', 'AttachADR_Map', 'field', NULL, 'AttachADR_Map', NULL, NULL, 'inferred', NULL),
  ('sfrmOutPut_Map', 'DecisionMatrixId', 'field', NULL, 'DecisionMatrixId', NULL, NULL, 'inferred', NULL),
  ('sfrmOutPut_Map', 'AltDetourRoute', 'field', NULL, 'AltDetourRoute', NULL, NULL, 'inferred', NULL),
  ('sfrmSign', 'SignScenario', 'field', NULL, 'SignScenario', NULL, NULL, 'inferred', NULL),
  ('sfrmSign', 'SignID', 'field', NULL, 'SignID', NULL, NULL, 'inferred', NULL),
  ('sfrmSign', 'Panel1-1', 'field', NULL, 'Panel1-1', NULL, NULL, 'inferred', NULL),
  ('sfrmSign', 'Panel1-2', 'field', NULL, 'Panel1-2', NULL, NULL, 'inferred', NULL),
  ('sfrmSign', 'Panel1-3', 'field', NULL, 'Panel1-3', NULL, NULL, 'inferred', NULL),
  ('sfrmSign', 'Panel2-1', 'field', NULL, 'Panel2-1', NULL, NULL, 'inferred', NULL),
  ('sfrmSign', 'Panel2-2', 'field', NULL, 'Panel2-2', NULL, NULL, 'inferred', NULL),
  ('sfrmSign', 'Panel2-3', 'field', NULL, 'Panel2-3', NULL, NULL, 'inferred', NULL),
  ('sfrmSignal', 'SigTimingActionSet', 'field', NULL, 'SigTimingActionSet', NULL, NULL, 'inferred', NULL),
  ('sfrmSignal', 'SignaID', 'field', NULL, 'SignalID', NULL, NULL, 'inferred', 'Control is named SignaID in the file' || char(59) || ' bound field assumed SignalID.'),
  ('sfrmSignal', 'System', 'field', NULL, 'System', NULL, NULL, 'inferred', NULL),
  ('sfrmSignal', 'Owner', 'field', NULL, 'Owner', NULL, NULL, 'inferred', NULL),
  ('sfrmSignal', 'Plan', 'field', NULL, 'Plan', NULL, NULL, 'inferred', NULL),
  ('sfrmSignal', 'CycleLength', 'field', NULL, 'CycleLength', NULL, NULL, 'inferred', NULL),
  ('sfrmSignal', 'DeactivationDelay', 'field', NULL, 'DeactivationDelay', NULL, NULL, 'inferred', NULL),
  ('sfrmSignal', 'Special Signal Notes', 'field', NULL, 'Special Signal Notes', NULL, NULL, 'inferred', NULL),
  ('sfrmCTB', 'CTBScenario', 'field', NULL, 'CTBScenario', NULL, NULL, 'inferred', NULL),
  ('sfrmCTB', 'CTB', 'field', NULL, 'CTB', NULL, NULL, 'inferred', NULL),
  ('sfrmCTB', 'Standard Direction', 'field', NULL, 'Standard Direction', NULL, NULL, 'inferred', 'Query column names, also tblCTB''s own column names (backend read 2026-12-04).'),
  ('sfrmCTB', 'ICM Direction', 'field', NULL, 'ICM Direction', NULL, NULL, 'inferred', 'Query column names, also tblCTB''s own column names (backend read 2026-12-04).'),
  ('frmSignalNotes', 'ID', 'field', NULL, 'ID', NULL, NULL, 'inferred', NULL),
  ('frmSignalNotes', 'Special Signal Notes', 'field', NULL, 'Special Signal Notes', NULL, NULL, 'inferred', NULL),
  ('frm30', 'cmdYes30', 'button', 'Yes', NULL, NULL, NULL, 'read', NULL),
  ('frm30', 'cmdNo30', 'button', 'No', NULL, NULL, NULL, 'read', NULL),
  ('frm120Over', 'cmdYes120over', 'button', 'Yes', NULL, NULL, NULL, 'read', NULL),
  ('frm120Over', 'cmdNo120over', 'button', 'No - Rerun ICM', NULL, NULL, NULL, 'read', NULL),
  ('frmLog', 'RecordID', 'field', NULL, 'log_id', NULL, NULL, 'read', NULL),
  ('frmLog', 'User_Name', 'field', NULL, 'user_name', NULL, NULL, 'read', NULL),
  ('frmLog', 'Date_Time_stamp', 'field', NULL, 'logged_at', NULL, NULL, 'read', 'General Date format' || char(59) || ' no default expression was read.'),
  ('frmLog', 'CheckedBox', 'field', NULL, 'checked', NULL, NULL, 'read', 'modLog sets this True before saving so the record is written.'),
  ('frmLog', 'ICMRoute', 'field', NULL, 'icm_route', NULL, NULL, 'read', NULL),
  ('frmLog', 'Direction', 'field', NULL, 'direction', NULL, NULL, 'read', NULL),
  ('frmLog', 'IncidentLocation', 'field', NULL, 'incident_location', NULL, NULL, 'read', NULL),
  ('frmLog', 'LanesClosed', 'field', NULL, 'lanes_closed', NULL, NULL, 'read', NULL),
  ('frmLog', 'LanesOpen', 'field', NULL, 'lanes_open', NULL, NULL, 'read', NULL),
  ('frmLog', 'ExpectedDuration', 'field', NULL, 'expected_duration', NULL, NULL, 'read', NULL),
  ('frmLog', 'ThresholdMetQues', 'field', NULL, 'threshold_met', NULL, NULL, 'read', NULL),
  ('frmLog', 'DayOfWeek', 'field', NULL, 'day_type', NULL, NULL, 'read', NULL),
  ('frmLog', 'CurrentTime_ExpectedDuration', 'field', NULL, 'current_time_expected_duration', NULL, NULL, 'read', NULL),
  ('frmLog', 'IsWeekendResponseMoreAppropriate', 'field', NULL, 'is_weekend_response_more_appropriate', NULL, NULL, 'read', NULL),
  ('frmLog', 'InputDate', 'field', NULL, 'input_date', NULL, NULL, 'read', NULL),
  ('frmLog', 'InputTime', 'field', NULL, 'input_time', NULL, NULL, 'read', NULL),
  ('frmLog', 'AltDetourRoute', 'field', NULL, 'detour_route', NULL, NULL, 'read', NULL),
  ('frmLog', 'SignScenario', 'field', NULL, 'sign_scenario', NULL, NULL, 'read', NULL),
  ('frmLog', 'TurnByTurn', 'field', NULL, 'turn_by_turn', NULL, NULL, 'read', NULL),
  ('frmLog', 'ChangeableTrailblazers', 'field', NULL, 'trailblazer_scenario', NULL, NULL, 'read', NULL),
  ('frmLog', 'SignalTimingActionSet', 'field', NULL, 'signal_action_set', NULL, NULL, 'read', NULL),
  ('frmLog', 'HeavyTowing', 'field', NULL, 'heavy_towing', NULL, NULL, 'read', NULL),
  ('frmLog', 'LightTowing', 'field', NULL, 'light_towing', NULL, NULL, 'read', NULL),
  ('frmLog', 'DeactivationDelay', 'field', NULL, 'deactivation_delay', NULL, NULL, 'read', NULL),
  ('frmLog', 'BasisOfDecision', 'field', NULL, 'basis_of_decision', NULL, NULL, 'read', NULL),
  ('frmLog', 'ThresholdQues', 'field', NULL, 'threshold_question', NULL, NULL, 'read', NULL),
  ('frmLog', 'Special Signal Notes', 'field', NULL, 'special_signal_notes', NULL, NULL, 'read', 'Reads the subform''s current record only, so a signal set with several rows would log one row''s note.'),
  ('frmLog', 'AdditionalDetails', 'field', NULL, 'additional_details', NULL, NULL, 'read', NULL),
  ('frmLog', 'DMSpecialNotes', 'field', NULL, 'special_notes', NULL, NULL, 'read', 'Default points at the form''s own control, so it cannot supply a value' || char(59) || ' looks like a carried-over reference. Not tested.'),
  ('frmLogDisplay', 'RecordID', 'field', NULL, 'log_id', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'User_Name', 'field', NULL, 'user_name', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'Date_Time_stamp', 'field', NULL, 'logged_at', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'ICMRoute', 'field', NULL, 'icm_route', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'Direction', 'field', NULL, 'direction', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'IncidentLocation', 'field', NULL, 'incident_location', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'LanesClosed', 'field', NULL, 'lanes_closed', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'LanesOpen', 'field', NULL, 'lanes_open', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'ExpectedDuration', 'field', NULL, 'expected_duration', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'ThresholdQues', 'field', NULL, 'threshold_question', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'ThresholdMetQues', 'field', NULL, 'threshold_met', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'DayOfWeek', 'field', NULL, 'day_type', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'CurrentTime_ExpectedDuration', 'field', NULL, 'current_time_expected_duration', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'IsWeekendResponseMoreAppropriate', 'field', NULL, 'is_weekend_response_more_appropriate', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'InputDate', 'field', NULL, 'input_date', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'InputTime', 'field', NULL, 'input_time', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'AltDetourRoute', 'field', NULL, 'detour_route', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'SignScenario', 'field', NULL, 'sign_scenario', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'TurnByTurn', 'field', NULL, 'turn_by_turn', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'CTBScenario', 'field', NULL, 'trailblazer_scenario', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'SignalTimingActionSet', 'field', NULL, 'signal_action_set', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'HeavyTowing', 'field', NULL, 'heavy_towing', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'LightTowing', 'field', NULL, 'light_towing', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'DeactivationDelay', 'field', NULL, 'deactivation_delay', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'BasisOfDecision', 'field', NULL, 'basis_of_decision', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'Special Signal Notes', 'field', NULL, 'special_signal_notes', NULL, NULL, 'read', NULL),
  ('frmName', 'NameID', 'field', NULL, 'name_id', NULL, NULL, 'read', NULL),
  ('frmName', 'UserName', 'field', NULL, 'user_name', NULL, NULL, 'read', NULL),
  ('frmName', 'Date/Time', 'field', NULL, 'recorded_at', NULL, NULL, 'read', NULL),
  ('frmName', 'MyCheckedBox', 'field', NULL, 'checked', NULL, NULL, 'read', NULL);

INSERT INTO control_default (form, control, expression, from_form, from_control, from_subform_field) VALUES
  ('frmLog', 'User_Name', '=GetUserName()', NULL, NULL, NULL),
  ('frmLog', 'ICMRoute', '=[Forms]![frmInput]![cmbICM_Route]', 'frmInput', 'cmbICM_Route', NULL),
  ('frmLog', 'Direction', '=[Forms]![frmInput]![cmbDirection]', 'frmInput', 'cmbDirection', NULL),
  ('frmLog', 'IncidentLocation', '=[Forms]![frmInput]![cmbIncidentLocation]', 'frmInput', 'cmbIncidentLocation', NULL),
  ('frmLog', 'LanesClosed', '=[Forms]![frmInput]![cmbLanesClosed]', 'frmInput', 'cmbLanesClosed', NULL),
  ('frmLog', 'LanesOpen', '=[Forms]![frmInput]![txtLaneOpen]', 'frmInput', 'txtLaneOpen', NULL),
  ('frmLog', 'ExpectedDuration', '=[Forms]![frmInput]![cmbExpectedDuration]', 'frmInput', 'cmbExpectedDuration', NULL),
  ('frmLog', 'ThresholdMetQues', '=[Forms]![frmInput]![cmbThersholdMetQues]', 'frmInput', 'cmbThersholdMetQues', NULL),
  ('frmLog', 'DayOfWeek', '=[Forms]![frmInput]![cmbDayOfWeek]', 'frmInput', 'cmbDayOfWeek', NULL),
  ('frmLog', 'CurrentTime_ExpectedDuration', '=[Forms]![frmInput]![cmbTimeOfDay]', 'frmInput', 'cmbTimeOfDay', NULL),
  ('frmLog', 'IsWeekendResponseMoreAppropriate', '=[Forms]![frmInput]![cmbWeekendResponse]', 'frmInput', 'cmbWeekendResponse', NULL),
  ('frmLog', 'InputDate', '=[Forms]![frmInput]![datNowDate]', 'frmInput', 'datNowDate', NULL),
  ('frmLog', 'InputTime', '=Forms!frmInput![dNT]', 'frmInput', 'dNT', NULL),
  ('frmLog', 'AltDetourRoute', '=[Forms]![frmOutput]![AltDetourRoute]', 'frmOutput', 'AltDetourRoute', NULL),
  ('frmLog', 'SignScenario', '=[Forms]![frmOutput]![SignScenario]', 'frmOutput', 'SignScenario', NULL),
  ('frmLog', 'TurnByTurn', '=[Forms]![frmOutput]![TurnByTurn]', 'frmOutput', 'TurnByTurn', NULL),
  ('frmLog', 'ChangeableTrailblazers', '=[Forms]![frmOutput]![CTBScenario]', 'frmOutput', 'CTBScenario', NULL),
  ('frmLog', 'SignalTimingActionSet', '=[Forms]![frmOutput]![SigTimingActionSet]', 'frmOutput', 'SigTimingActionSet', NULL),
  ('frmLog', 'HeavyTowing', '=[Forms]![frmOutput]![HeavyTowing]', 'frmOutput', 'HeavyTowing', NULL),
  ('frmLog', 'LightTowing', '=[Forms]![frmOutput]![LightTowing]', 'frmOutput', 'LightTowing', NULL),
  ('frmLog', 'DeactivationDelay', '=[Forms]![frmOutput]![DeactivationDelay]', 'frmOutput', 'DeactivationDelay', NULL),
  ('frmLog', 'BasisOfDecision', '=[Forms]![frmOutput]![BasisOfDecision]', 'frmOutput', 'BasisOfDecision', NULL),
  ('frmLog', 'ThresholdQues', '=[Forms]![frmInput]![txtQues]', 'frmInput', 'txtQues', NULL),
  ('frmLog', 'Special Signal Notes', '=[Forms]![frmOutput]![sfrmMod2].[Form]![Special Signal Notes]', 'frmOutput', 'sfrmMod2', 'Special Signal Notes'),
  ('frmLog', 'AdditionalDetails', '=[Forms]![frmOutput]![AdditionalDetails]', 'frmOutput', 'AdditionalDetails', NULL),
  ('frmLog', 'DMSpecialNotes', '=[Forms]![frmLog]![DMSpecialNotes]', 'frmLog', 'DMSpecialNotes', NULL),
  ('frmName', 'UserName', '=GetUserName()', NULL, NULL, NULL),
  ('frmInput', 'cmbWeekendResponse', '"No"', NULL, NULL, NULL),
  ('frmInput', 'checkManualDateTime', 'No', NULL, NULL, NULL),
  ('frmInput', 'txtQues', '"Threshold Question"', NULL, NULL, NULL);

INSERT INTO form_embed (parent_form, control, hosted_form, tab_page) VALUES
  ('frmInput', 'sfrmInput_Map', 'sfrmInput_Map', NULL),
  ('frmOutput', 'sfrmOutPut_Map', 'sfrmOutPut_Map', 'Map'),
  ('frmOutput', 'sfrmOpen2', 'sfrmSign', 'Signs'),
  ('frmOutput', 'sfrmMod2', 'sfrmSignal', 'Signals'),
  ('frmOutput', 'sfrmCTB', 'sfrmCTB', 'CTB');

INSERT INTO cascade_step (cascade_id, seq, trigger_form, trigger_control, trigger_event, target_form, target_control, target_variable, kind, list_object, list_field, list_field2, separator, note) VALUES
  ('C01', 1, 'frmInput', NULL, 'Load', 'frmInput', 'cmbICM_Route', NULL, 'list', 'route_segment', 'route', NULL, NULL, NULL),
  ('C02', 2, 'frmInput', 'cmbICM_Route', 'AfterUpdate', 'frmInput', 'cmbDirection', NULL, 'list', 'route_segment', 'direction', NULL, NULL, NULL),
  ('C03', 3, 'frmInput', 'cmbDirection', 'AfterUpdate', 'frmInput', 'cmbIncidentLocation', NULL, 'list', 'route_segment', 'begin_mm', 'end_mm', '-', NULL),
  ('C04', 4, 'frmInput', 'cmbIncidentLocation', 'AfterUpdate', NULL, NULL, 'DecisionMatrixId', 'variable', 'route_segment', 'segment_id', NULL, NULL, 'First match. Also requeries the map subform sfrmInput_Map.'),
  ('C05', 5, 'frmInput', 'cmbIncidentLocation', 'AfterUpdate', 'frmInput', 'cmbLanesClosed', NULL, 'list', 'decision', 'lanes_closed', NULL, NULL, NULL),
  ('C06', 6, 'frmInput', 'cmbLanesClosed', 'AfterUpdate', 'frmInput', 'txtLaneOpen', NULL, 'first_value', 'decision', 'lanes_open', NULL, NULL, NULL),
  ('C07', 7, 'frmInput', 'cmbLanesClosed', 'AfterUpdate', 'frmInput', 'cmbExpectedDuration', NULL, 'list', 'decision', 'duration_bucket', NULL, NULL, NULL),
  ('C08', 8, 'frmInput', 'cmbExpectedDuration', 'AfterUpdate', 'frmInput', 'txtQues', NULL, 'first_value', 'route_segment', 'queue_threshold_question', NULL, NULL, NULL),
  ('C09', 9, 'frmInput', 'cmbExpectedDuration', 'AfterUpdate', 'frmInput', 'cmbThersholdMetQues', NULL, 'list', 'decision', 'queue_threshold_met', NULL, NULL, NULL),
  ('C10', 10, 'frmInput', 'cmbThersholdMetQues', 'AfterUpdate', 'frmInput', 'cmbTimeOfDay', NULL, 'rule', 'route_segment', NULL, NULL, NULL, 'Rule over AmPeak*, PmPeak* and OvernightStart plus dNT and the duration bucket (cmbExpectedDuration to 30/90/120 minutes)' || char(59) || ' see the front-end write-up section 4.'),
  ('C11', 11, 'frmInput', 'cmbWeekendResponse', 'AfterUpdate', 'frmInput', 'cmbDayOfWeek', NULL, 'rule', NULL, NULL, NULL, NULL, 'Weekend if datNowDate is a Saturday or Sunday or cmbWeekendResponse is Yes. Also run from the date, time and manual-entry controls.');

INSERT INTO cascade_filter (cascade_id, seq, filter_field, from_control, from_variable, part) VALUES
  ('C02', 1, 'route', 'cmbICM_Route', NULL, NULL),
  ('C03', 1, 'route', 'cmbICM_Route', NULL, NULL),
  ('C03', 2, 'direction', 'cmbDirection', NULL, NULL),
  ('C04', 1, 'route', 'cmbICM_Route', NULL, NULL),
  ('C04', 2, 'direction', 'cmbDirection', NULL, NULL),
  ('C04', 3, 'begin_mm', 'cmbIncidentLocation', NULL, 'before the dash'),
  ('C04', 4, 'end_mm', 'cmbIncidentLocation', NULL, 'after the dash'),
  ('C05', 1, 'segment_id', NULL, 'DecisionMatrixId', NULL),
  ('C06', 1, 'segment_id', NULL, 'DecisionMatrixId', NULL),
  ('C06', 2, 'lanes_closed', 'cmbLanesClosed', NULL, NULL),
  ('C07', 1, 'segment_id', NULL, 'DecisionMatrixId', NULL),
  ('C07', 2, 'lanes_closed', 'cmbLanesClosed', NULL, NULL),
  ('C08', 1, 'segment_id', NULL, 'DecisionMatrixId', NULL),
  ('C09', 1, 'segment_id', NULL, 'DecisionMatrixId', NULL),
  ('C09', 2, 'lanes_closed', 'cmbLanesClosed', NULL, NULL),
  ('C09', 3, 'duration_bucket', 'cmbExpectedDuration', NULL, NULL),
  ('C10', 1, 'segment_id', NULL, 'DecisionMatrixId', NULL);

INSERT INTO form_navigation (nav_id, from_form, from_control, event, action, to_form, via, condition, basis, note) VALUES
  (1, 'frmSplash', 'cmdOpenInput', 'OnClick', 'OpenForm', 'frmInput', NULL, NULL, 'read', 'Then runs macro modName, which opens frmName in add mode, saves and closes (records the operator name).'),
  (2, 'frmSplash', 'cmdOpenInput', 'OnClick', 'RunMacro', 'frmName', 'modName', NULL, 'read', NULL),
  (3, 'frmSplash', 'cmdOpenResponse', 'OnClick', 'OpenForm', 'frmLogDisplay', NULL, NULL, 'read', NULL),
  (4, 'frmSplash', 'cmdExitdb', NULL, 'QuitAccess', NULL, NULL, NULL, 'read', NULL),
  (5, 'frmSplash', NULL, 'Timer', 'QuitAccess', NULL, NULL, NULL, 'read', 'Quits Access, saving all, so the file is not left locked.'),
  (6, 'frmInput', 'cmdPreviewResponses', 'OnClick', 'OpenForm', 'frmOutput', NULL, 'all six dropdown values must still be in their lists' || char(59) || ' an open frmOutput is closed first', 'read', NULL),
  (7, 'frmInput', 'cmdCloseInput', NULL, 'MacroNotRead', NULL, NULL, NULL, 'not_decoded', 'Caption is Close Form' || char(59) || ' the macro''s action was not read.'),
  (8, 'frmInput', 'cmdQuit', NULL, 'QuitAccess', NULL, NULL, NULL, 'read', NULL),
  (9, 'frmInput', NULL, 'Timer', 'QuitAccess', NULL, NULL, NULL, 'read', NULL),
  (10, 'frmOutput', 'SignScenario', 'OnClick', 'OpenForm', 'sfrmSign', NULL, NULL, 'read', NULL),
  (11, 'frmOutput', 'SigTimingActionSet', 'OnClick', 'OpenForm', 'sfrmSignal', NULL, NULL, 'read', NULL),
  (12, 'frmOutput', 'cmdOpenLog', NULL, 'OpenForm', 'frmLogDisplay', NULL, NULL, 'read', NULL),
  (13, 'frmOutput', 'cmdExecuteAndLog', 'OnClick', 'OpenForm', 'frmLog', 'modLog', NULL, 'read', 'Add mode' || char(59) || ' sets CheckedBox True, saves, closes.'),
  (14, 'frmOutput', 'cmdUndo', 'OnClick', 'OpenForm', 'frmLog', 'modUndo', NULL, 'read', 'Edit mode' || char(59) || ' goes to the last record and deletes it. Not filtered to the current user in the code read.'),
  (15, 'frmOutput', 'cmdClose', NULL, 'MacroNotRead', NULL, NULL, NULL, 'not_decoded', 'Caption is Close Form' || char(59) || ' the macro''s action was not read.'),
  (16, 'frmOutput', NULL, 'Timer', 'OpenForm', 'frm30', NULL, 'elapsed minutes < expected duration minutes', 'read', 'Elapsed time advances 30 per tick' || char(59) || ' the tick length is a form property that was not decoded.'),
  (17, 'frmOutput', NULL, 'Timer', 'OpenForm', 'frm120Over', NULL, 'elapsed minutes >= expected duration minutes', 'read', NULL),
  (18, 'frm30', 'cmdYes30', NULL, 'RunMacro', NULL, 'mcr30Yes', NULL, 'not_decoded', 'Macro body not decoded.'),
  (19, 'frm30', 'cmdNo30', NULL, 'RunMacro', NULL, 'mcrNo30', NULL, 'not_decoded', 'Macro body not decoded.'),
  (20, 'frm120Over', 'cmdYes120over', NULL, 'RunMacro', NULL, 'mcr120Yes', NULL, 'not_decoded', 'Macro body not decoded.'),
  (21, 'frm120Over', 'cmdNo120over', NULL, 'RunMacro', NULL, 'mcr120No', NULL, 'not_decoded', 'Macro body not decoded.');

INSERT INTO query_source (query_name, source_object) VALUES
  ('qryInput', 'route_segment'),
  ('qryInput', 'decision'),
  ('qryInput', 'detour_route'),
  ('qryInput', 'signal_detail'),
  ('qryInput', 'sign_detail'),
  ('qryInput_Map', 'qryInput'),
  ('qryOpen', 'qryInput'),
  ('qryOutput', 'route_segment'),
  ('qryOutput', 'decision'),
  ('qryOutput', 'detour_route'),
  ('qryOutput', 'signal_detail'),
  ('qryOutput', 'sign_detail'),
  ('qryOutput', 'trailblazer'),
  ('qryOutput_Map', 'route_segment'),
  ('qryOutput_Map', 'decision'),
  ('qryOutput_Map', 'detour_route'),
  ('qryOutput_Map', 'signal_detail'),
  ('qryOutput_Map', 'sign_detail'),
  ('qrySign', 'qryOutput'),
  ('qrySign', 'sign_detail'),
  ('qrySignal', 'qryOutput'),
  ('qrySignal', 'signal_detail'),
  ('qrySignalNotes', 'qryOutput'),
  ('qrySignalNotes', 'signal_detail'),
  ('qryCTB', 'qryOutput'),
  ('qryCTB', 'trailblazer'),
  ('qryAllTest', 'detour_route'),
  ('qryAllTest', 'decision'),
  ('qryAllTest', 'route_segment'),
  ('qryAllTest', 'signal_detail'),
  ('qryAllTest', 'sign_detail'),
  ('qryAppend', 'route_segment'),
  ('qryAppend', 'signal_detail'),
  ('qryAppend', 'detour_route'),
  ('qryAppend', 'decision'),
  ('qryTimeFrame', 'route_segment'),
  ('qryTblDMRoutes', 'route_segment'),
  ('qryTblDMRouteDecisions', 'decision');

INSERT INTO query_param (query_name, seq, data_expr, form_name, control_name) VALUES
  ('qryInput_Map', 1, 'qryInput.DMSections', 'frmInput', 'cmbICM_Route'),
  ('qryInput_Map', 2, 'qryInput.Direction', 'frmInput', 'cmbDirection'),
  ('qryInput_Map', 3, 'qryInput.BeginMM || ''-'' || qryInput.EndMM', 'frmInput', 'cmbIncidentLocation'),
  ('qryOutput', 1, 'route_segment.route', 'frmInput', 'cmbICM_Route'),
  ('qryOutput', 2, 'route_segment.direction', 'frmInput', 'cmbDirection'),
  ('qryOutput', 3, 'route_segment.begin_mm || ''-'' || route_segment.end_mm', 'frmInput', 'cmbIncidentLocation'),
  ('qryOutput', 4, 'decision.duration_bucket', 'frmInput', 'cmbExpectedDuration'),
  ('qryOutput', 5, 'decision.time_of_day', 'frmInput', 'cmbTimeOfDay'),
  ('qryOutput', 6, 'decision.lanes_closed', 'frmInput', 'cmbLanesClosed'),
  ('qryOutput', 7, 'decision.queue_threshold_met', 'frmInput', 'cmbThersholdMetQues'),
  ('qryOutput', 8, 'decision.day_type', 'frmInput', 'cmbDayOfWeek'),
  ('qryOutput_Map', 1, 'route_segment.route', 'frmInput', 'cmbICM_Route'),
  ('qryOutput_Map', 2, 'route_segment.direction', 'frmInput', 'cmbDirection'),
  ('qryOutput_Map', 3, 'route_segment.begin_mm || ''-'' || route_segment.end_mm', 'frmInput', 'cmbIncidentLocation'),
  ('qryOutput_Map', 4, 'decision.duration_bucket', 'frmInput', 'cmbExpectedDuration'),
  ('qryOutput_Map', 5, 'decision.time_of_day', 'frmInput', 'cmbTimeOfDay'),
  ('qryOutput_Map', 6, 'decision.lanes_closed', 'frmInput', 'cmbLanesClosed'),
  ('qryOutput_Map', 7, 'decision.queue_threshold_met', 'frmInput', 'cmbThersholdMetQues'),
  ('qryOutput_Map', 8, 'decision.day_type', 'frmInput', 'cmbDayOfWeek');

-- ======================================================================================================================
-- 5. VIEWS
-- Last: a view reads tables that are already created and loaded.
-- ======================================================================================================================

-- qryOutput without its form parameters: the inner join of segment to decision, with the detail tables left-joined from the
-- decision (SQLite's form of the Access RIGHT JOINs, which keep a decision that has no sign, signal set or detour route).
-- Like the original, it returns one row per sign x signal pair. Trailblazer text is not selected, as in qryOutput.
CREATE VIEW response_detail AS
SELECT s.segment_id, d.decision_id, s.route, s.direction, s.begin_mm || '-' || s.end_mm AS incident_location,
       d.duration_bucket, d.time_of_day, d.lanes_closed, d.lanes_open, d.queue_threshold_met, d.day_type,
       s.queue_threshold_question, d.detour_route, r.turn_by_turn, r.additional_details, r.map_attachment AS detour_map_attachment,
       s.map_attachment AS segment_map_attachment, s.heavy_towing, s.light_towing, s.special_notes, d.basis_of_decision,
       d.signal_action_set, g.signal_detail_id, g.signal_id, g.system, g.owner, g.plan, g.cycle_length, g.deactivation_delay,
       g.special_signal_notes, d.trailblazer_scenario, d.sign_scenario, n.sign_detail_id, n.sign_id,
       n.panel1_line1, n.panel1_line2, n.panel1_line3, n.panel2_line1, n.panel2_line2, n.panel2_line3
FROM decision d
JOIN route_segment s ON s.segment_id = d.segment_id
LEFT JOIN detour_route r ON r.detour_route = d.detour_route
LEFT JOIN signal_detail g ON g.signal_action_set = d.signal_action_set
LEFT JOIN sign_detail n ON n.sign_scenario = d.sign_scenario;
-- The form's eight conditions become named parameters (the Access queries read them from frmInput):
--   SELECT * FROM response_detail
--   WHERE route = :route AND direction = :direction AND incident_location = :incident_location
--     AND duration_bucket = :duration_bucket AND time_of_day = :time_of_day AND lanes_closed = :lanes_closed
--     AND queue_threshold_met = :queue_threshold_met AND day_type = :day_type,
-- [layer]
-- Which tables does a form depend on? Follows its record source through queries, the forms embedded in it, and its cascade lists.
CREATE VIEW form_data_dependency AS
WITH RECURSIVE
  form_tree(root, form) AS (
    SELECT name, name FROM form
    UNION SELECT t.root, e.hosted_form FROM form_tree t JOIN form_embed e ON e.parent_form = t.form),
  obj_tree(root, obj) AS (
    SELECT t.root, f.record_source FROM form_tree t JOIN form f ON f.name = t.form WHERE f.record_source IS NOT NULL
    UNION SELECT t.root, c.list_object FROM form_tree t JOIN cascade_step c ON c.target_form = t.form WHERE c.list_object IS NOT NULL
    UNION SELECT o.root, s.source_object FROM obj_tree o JOIN query_source s ON s.query_name = o.obj)
SELECT DISTINCT o.root AS form_name, o.obj AS table_name
FROM obj_tree o JOIN data_object d ON d.name = o.obj AND d.kind = 'table';
-- [layer]
-- Which form must be open for a query to run? Follows queries that read other queries (qrySign reads qryOutput, which reads frmInput).
CREATE VIEW query_needs_open_form AS
WITH RECURSIVE q(root, query) AS (
    SELECT name, name FROM data_object WHERE kind = 'query'
    UNION SELECT q.root, s.source_object FROM q JOIN query_source s ON s.query_name = q.query)
SELECT DISTINCT q.root AS query_name, p.form_name
FROM q JOIN query_param p ON p.query_name = q.query;
-- [layer]
-- Where does each logged field come from? One hop: the log control, its field, the control it copies, and that control's own source.
CREATE VIEW log_field_lineage AS
SELECT c.control_source AS log_field, d.expression, d.from_form, d.from_control, d.from_subform_field,
       s.control_source AS source_control_source
FROM form_control c
JOIN control_default d ON d.form = c.form AND d.control = c.name
LEFT JOIN form_control s ON s.form = d.from_form AND s.name = d.from_control
WHERE c.form = 'frmLog';
