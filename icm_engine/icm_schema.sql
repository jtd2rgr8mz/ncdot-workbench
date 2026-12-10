-- Portable schema for an ICM decision-matrix backend. Column names are the original Access field names.
-- Names, keys and the five joins are read from the front end. TYPES ARE INFERRED (the front end does not store
-- the linked tables' types) and every inference is marked. Nothing here has been checked against the real backend.
-- 2026-12-04: checked against the real backend (ICM Response Database_Backend.accdb, sha256 15ae5964...): all rows of the six tables load.
-- Changed to fit it: tblDMRoutes gains MapAttach, tblCTB holds several rows per scenario with the columns the backend has, and the
-- decision table has no unique key (the backend repeats 20 eight-way keys). Real column types: BeginMM/EndMM text, LanesClosed/LanesOpen
-- double, Lanes long, the peak and overnight times date/time. The backend has no CCTV column in tblAltDetourRouteInfo (kept, always empty).
CREATE TABLE tblDMRoutes (                 -- one row per route + direction + mile-marker segment
  DecisionMatrixId TEXT PRIMARY KEY,       -- text: code filters it quoted
  DMSections TEXT NOT NULL, Direction TEXT NOT NULL,
  BeginMM TEXT NOT NULL, EndMM TEXT NOT NULL,   -- UNRESOLVED: text in form code, bare number in two saved filters
  Lanes TEXT, QueueThresholdQuestion TEXT,
  AmPeakStart TIME, AmPeakEnd TIME, PmPeakStart TIME, PmPeakEnd TIME,
  OffPeakDayStart TIME, OffPeakDayEnd TIME, OffPeakEveningStart TIME, OffPeakEveningEnd TIME,
  OvernightStart TIME, OvernightEnd TIME,   -- OffPeak*/OvernightEnd only used by the superseded qryTimeFrame
  HeavyTowing TEXT, LightTowing TEXT, MapFileName TEXT, DMSpecialNotes TEXT,
  MapAttach BLOB,                          -- Access attachment field (added 2026-12-04, it is in the backend)
  UNIQUE (DMSections, Direction, BeginMM, EndMM)        -- implied: the form picks the first match and expects one
);
CREATE TABLE tblDMRouteDecisions (         -- the matrix: one row per set of conditions on a segment
  ID INTEGER PRIMARY KEY,
  DecisionMatrixId TEXT NOT NULL REFERENCES tblDMRoutes(DecisionMatrixId),
  LanesClosed INTEGER NOT NULL,            -- numeric: code uses it unquoted
  LanesOpen TEXT,
  ExpectedDurationMinutes TEXT NOT NULL,   -- a bucket LABEL: '<0.5 hour', '>0.5-2< hours', '>2 hours' (the third read from the backend 2026-12-04)
  QueueThresholdMet TEXT NOT NULL,         -- 'Yes', 'No', or '-' where no queue question applies (backend 2026-12-04)
  TimeOfDay TEXT NOT NULL,                 -- AM Peak | PM Peak | Off Peak Day | Off Peak Evening | Overnight
  DayOfWeek TEXT NOT NULL,                 -- Weekday | Weekend
  AltDetourRoute TEXT,                     -- 'None' or 'none' = no ICM response
  SignScenario TEXT, SigTimingActionSet TEXT, CTBScenario TEXT,
  BasisOfDecision TEXT, AltDetourFileName TEXT
  -- no unique key on the eight-way match: the backend repeats 20 such keys (2026-12-04); qryOutput takes the first match
);
CREATE TABLE tblAltDetourRouteInfo (AltDetourRoute TEXT PRIMARY KEY, TurnByTurn TEXT, CCTV TEXT, AdditionalDetails TEXT, AttachADR_Map BLOB);
CREATE TABLE tblSignDetails (ID INTEGER PRIMARY KEY, SignScenario TEXT NOT NULL, SignID TEXT,
  "Panel1-1" TEXT, "Panel1-2" TEXT, "Panel1-3" TEXT, "Panel2-1" TEXT, "Panel2-2" TEXT, "Panel2-3" TEXT);  -- many rows per scenario
CREATE TABLE tblSignalDetails (ID INTEGER PRIMARY KEY, SigTimingActionSet TEXT NOT NULL, SignalID TEXT, System TEXT, Plan TEXT,
  Owner TEXT, CycleLength TEXT, DeactivationDelay TEXT, "Special Signal Notes" TEXT);                       -- many rows per set
CREATE TABLE tblCTB (CTBScenario TEXT NOT NULL, CTB TEXT, "Standard Direction" TEXT, "ICM Direction" TEXT, UNIQUE (CTBScenario, CTB));  -- several rows per scenario (2026-12-04)
-- Joins as in qryOutput: tblDMRoutes INNER to decisions on DecisionMatrixId; the other four RIGHT-joined FROM decisions
-- (a decision with no sign, signal set, alternate route or CTB scenario still returns).
-- tblLog holds one row per executed response; see icm_response_database_frontend.md section 3 for its fields.
