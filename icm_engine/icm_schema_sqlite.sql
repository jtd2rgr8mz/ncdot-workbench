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
--   * db_table / db_column (added) list the real tables and columns, so the name maps are foreign keys into them instead of free text.
--   * Load real data parents first: route_segment, detour_route, then sign_scenario, signal_action_set and trailblazer_scenario (the distinct names found in the
--     sign, signal, trailblazer and decision exports), then sign_detail, signal_detail, trailblazer and decision. load_real_data.py does this.
-- RUN ORDER. Statements run top to bottom in five groups: 1 setting, 2 tables (a table that is referenced comes before the tables that reference it),
-- 3 indexes, 4 data (parents before children, so foreign keys hold while loading), 5 views. No statement depends on one later in the file.

-- ======================================================================================================================
-- 1. SETTING
-- Applies to the connection that runs this file, re-issue it on every new connection.
-- ======================================================================================================================

-- per connection, SQLite leaves it off by default
PRAGMA foreign_keys = ON;

-- ======================================================================================================================
-- 2. TABLES
-- Decision matrix first, then the registry and the name maps.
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
-- Sentinel row, registry rows, then name-map rows (table rows before column rows).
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

-- ======================================================================================================================
-- 5. VIEWS
-- Last: a view reads tables that are already created.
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
