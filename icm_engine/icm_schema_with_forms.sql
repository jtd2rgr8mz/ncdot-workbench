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

-- ======================================================================================================================
-- FRONT-END LAYER: the forms ("frm", "sfrm"), what they bind to, and how they connect. Everything above this line is the
-- decision-matrix schema, byte for byte; nothing above is changed. Names with the ui_ prefix describe the Access front end
-- and carry no ICM data. Read from the front end file (form blobs, VBA, embedded macro XML, reconstructed query SQL) on
-- 2026-11-03/04; none of it was run in Access.
--   * Form names for the stored form blobs were assigned by content (record source, control names, captions), not from an
--     id table. Each pairing is a content match.
--   * basis = 'read' (the name, caption or expression is in the file), 'inferred' (a binding assumed from a control
--     named like a field), 'not_decoded' (the property or macro body exists and was not read).
--   * Not covered: control positions and formatting; the five macro bodies (mcr30Yes, mcr30No, mcr120Yes, mcr120No,
--     mcrNo30); form timer intervals; tblFileOutput (fields never seen); the duplicate qryAppend and the three
--     "qrySign Query" variants (all read FROM qrySign or repeat qryAppend).
-- ======================================================================================================================

-- Tables the forms bind to that the decision-matrix schema leaves out. Types inferred from control formats; every
-- column below is copied from a form's field list.
CREATE TABLE tblLog (
  RecordID INTEGER PRIMARY KEY,            -- inferred autonumber
  User_Name TEXT, Date_Time_stamp TIMESTAMP,
  "Check" BOOLEAN,                         -- UNRESOLVED: listed by frmLog only, not by frmLogDisplay
  ICMRoute TEXT, Direction TEXT, IncidentLocation TEXT, LanesClosed TEXT, LanesOpen TEXT, ExpectedDuration TEXT,
  ThresholdQues TEXT, ThresholdMetQues TEXT, DayOfWeek TEXT, CurrentTime_ExpectedDuration TEXT,
  IsWeekendResponseMoreAppropriate TEXT, InputDate DATE, InputTime TIME,
  AltDetourRoute TEXT, SignScenario TEXT, TurnByTurn TEXT, CTBScenario TEXT, SignalTimingActionSet TEXT,
  HeavyTowing TEXT, LightTowing TEXT, DeactivationDelay TEXT, BasisOfDecision TEXT, "Special Signal Notes" TEXT,
  AdditionalDetails TEXT, DMSpecialNotes TEXT   -- UNRESOLVED: listed by frmLog only, not by frmLogDisplay
);                                         -- copies of what was shown, not keys: no foreign key to the matrix
CREATE TABLE tblName (NameID INTEGER PRIMARY KEY, UserName TEXT, "Date/Time" TIMESTAMP, MyCheckedBox BOOLEAN);

CREATE TABLE ui_DataObject (               -- every table or query a form, control or query can point at
  ObjectName TEXT PRIMARY KEY,
  Kind TEXT NOT NULL CHECK (Kind IN ('table','query')),
  Reference TEXT CHECK (Reference IN ('used by a form or VBA','used by another query only','no reference found')),  -- queries only
  Note TEXT
);
CREATE TABLE ui_Form (
  FormName TEXT PRIMARY KEY,
  Role TEXT NOT NULL CHECK (Role IN ('start','input','output','subform','dialog','log','helper','test','unreferenced')),
  RecordSource TEXT REFERENCES ui_DataObject(ObjectName),   -- NULL = unbound
  Note TEXT
);
CREATE TABLE ui_Control (
  FormName TEXT NOT NULL REFERENCES ui_Form(FormName),
  ControlName TEXT NOT NULL,
  ControlKind TEXT NOT NULL CHECK (ControlKind IN ('combo','text','date','checkbox','button','subform','tab','label','field')),
  Caption TEXT,
  ControlSource TEXT,                      -- a field or query column, or an expression starting with =
  RowSourceType TEXT, RowSource TEXT,      -- lists built in code are described in ui_Cascade, not here
  Basis TEXT NOT NULL CHECK (Basis IN ('read','inferred','not_decoded')),  -- applies to ControlSource / RowSource
  Note TEXT,
  PRIMARY KEY (FormName, ControlName)
);
CREATE TABLE ui_ControlDefault (           -- a control whose starting value is an expression or a literal; the log copies the input and output forms this way
  FormName TEXT NOT NULL, ControlName TEXT NOT NULL,
  Expression TEXT NOT NULL,
  FromForm TEXT, FromControl TEXT,         -- the control the expression reads, when it reads one
  FromSubformField TEXT,                   -- set when the expression reads a field inside a subform control
  PRIMARY KEY (FormName, ControlName),
  FOREIGN KEY (FormName, ControlName) REFERENCES ui_Control(FormName, ControlName),
  FOREIGN KEY (FromForm, FromControl) REFERENCES ui_Control(FormName, ControlName)
);
CREATE TABLE ui_Embed (                    -- a subform shown inside another form
  ParentForm TEXT NOT NULL, ControlName TEXT NOT NULL, HostedForm TEXT NOT NULL REFERENCES ui_Form(FormName), TabPage TEXT,
  PRIMARY KEY (ParentForm, ControlName),
  FOREIGN KEY (ParentForm, ControlName) REFERENCES ui_Control(FormName, ControlName)
);                                         -- no link fields were read: the hosted forms get their rows from queries that read frmInput
CREATE TABLE ui_Cascade (                  -- the input form's chain: choosing one control fills or narrows the next
  CascadeId TEXT PRIMARY KEY, Seq INTEGER NOT NULL UNIQUE,
  TriggerForm TEXT NOT NULL, TriggerControl TEXT, TriggerEvent TEXT NOT NULL,
  TargetForm TEXT, TargetControl TEXT,     -- the control filled ...
  TargetVariable TEXT,                     -- ... or the module variable set (DecisionMatrixId)
  Kind TEXT NOT NULL CHECK (Kind IN ('list','first_value','variable','rule')),
  ListObject TEXT REFERENCES ui_DataObject(ObjectName), ListField TEXT, ListField2 TEXT, Separator TEXT,
  Note TEXT,
  FOREIGN KEY (TargetForm, TargetControl) REFERENCES ui_Control(FormName, ControlName),
  FOREIGN KEY (TriggerForm, TriggerControl) REFERENCES ui_Control(FormName, ControlName)
);                                         -- every AfterUpdate first clears all controls below it, in Seq order
CREATE TABLE ui_CascadeFilter (            -- the WHERE of each cascade step: ListObject.FilterField = a control, a part of one, or a variable
  CascadeId TEXT NOT NULL REFERENCES ui_Cascade(CascadeId), Seq INTEGER NOT NULL,
  FilterField TEXT NOT NULL,
  FromControl TEXT, FromVariable TEXT, Part TEXT,
  PRIMARY KEY (CascadeId, Seq),
  CHECK ((FromControl IS NULL) <> (FromVariable IS NULL))
);
CREATE TABLE ui_Navigation (               -- what opens, closes or runs what
  NavId INTEGER PRIMARY KEY,
  FromForm TEXT NOT NULL REFERENCES ui_Form(FormName), FromControl TEXT, Event TEXT,   -- FromControl NULL = a form event (Timer)
  Action TEXT NOT NULL CHECK (Action IN ('OpenForm','RunMacro','QuitAccess','MacroNotRead')),
  ToForm TEXT REFERENCES ui_Form(FormName), Via TEXT,   -- Via = the macro or function that does it
  Condition TEXT, Basis TEXT NOT NULL CHECK (Basis IN ('read','inferred','not_decoded')), Note TEXT,
  FOREIGN KEY (FromForm, FromControl) REFERENCES ui_Control(FormName, ControlName)
);
CREATE TABLE ui_QuerySource (              -- what each query reads FROM
  QueryName TEXT NOT NULL REFERENCES ui_DataObject(ObjectName), SourceObject TEXT NOT NULL REFERENCES ui_DataObject(ObjectName),
  PRIMARY KEY (QueryName, SourceObject)
);
CREATE TABLE ui_QueryParam (               -- a query condition that reads a form control: the query only runs while that form is open
  QueryName TEXT NOT NULL REFERENCES ui_DataObject(ObjectName), Seq INTEGER NOT NULL,
  DataExpr TEXT NOT NULL,                  -- the data side of the comparison, as written in the query
  FormName TEXT NOT NULL, ControlName TEXT NOT NULL,
  PRIMARY KEY (QueryName, Seq),
  FOREIGN KEY (FormName, ControlName) REFERENCES ui_Control(FormName, ControlName)
);                                         -- only the three live parameterized queries are listed; qryOpen, qryAppend and qryTimeFrame follow the same pattern


INSERT INTO ui_DataObject (ObjectName, Kind, Reference) VALUES
  ('tblDMRoutes', 'table', NULL),
  ('tblDMRouteDecisions', 'table', NULL),
  ('tblAltDetourRouteInfo', 'table', NULL),
  ('tblSignDetails', 'table', NULL),
  ('tblSignalDetails', 'table', NULL),
  ('tblCTB', 'table', NULL),
  ('tblLog', 'table', NULL),
  ('tblName', 'table', NULL),
  ('qryInput_Map', 'query', 'used by a form or VBA'),
  ('qryOutput', 'query', 'used by a form or VBA'),
  ('qryOutput_Map', 'query', 'used by a form or VBA'),
  ('qrySign', 'query', 'used by a form or VBA'),
  ('qrySignal', 'query', 'used by a form or VBA'),
  ('qrySignalNotes', 'query', 'used by a form or VBA'),
  ('qryCTB', 'query', 'used by a form or VBA'),
  ('qryTblDMRoutes', 'query', 'used by a form or VBA'),
  ('qryTblDMRouteDecisions', 'query', 'used by a form or VBA'),
  ('qryInput', 'query', 'used by another query only'),
  ('qryOpen', 'query', 'no reference found'),
  ('qryAllTest', 'query', 'no reference found'),
  ('qryAppend', 'query', 'no reference found'),
  ('qryTimeFrame', 'query', 'no reference found');

INSERT INTO ui_Form (FormName, Role, RecordSource, Note) VALUES
  ('frmSplash', 'start', NULL, 'Start screen: Input Incident Parameters, Open Response Logs, Exit Database. Timer quits Access.'),
  ('frmInput', 'input', NULL, 'Unbound. Cascading dropdowns; see ui_Cascade. Timer quits Access (saving all).'),
  ('frmOutput', 'output', 'qryOutput', 'Result form. Timer re-check at 30-minute steps opens frm30 or frm120Over.'),
  ('sfrmInput_Map', 'subform', 'qryInput_Map', 'Carries its own saved filter (I40, EB, 298-301, AM Peak, ''<0.5-2< hours'', 2 lanes closed), a second one besides qryAllTest''s. The query reads frmInput controls, so the filter is probably not what drives the form (inferred).'),
  ('sfrmOutPut_Map', 'subform', 'qryOutput_Map', NULL),
  ('sfrmSign', 'subform', 'qrySign', 'Hosted in frmOutput under the control name sfrmOpen2. Also opened on its own by a click on SignScenario.'),
  ('sfrmSignal', 'subform', 'qrySignal', 'Hosted in frmOutput under the control name sfrmMod2. Also opened on its own by a click on SigTimingActionSet.'),
  ('sfrmCTB', 'subform', 'qryCTB', NULL),
  ('frmSignalNotes', 'unreferenced', 'qrySignalNotes', 'No opener found in the decoded code or macro XML; macro bodies were not decoded, so ''unreferenced'' is not ''unused''.'),
  ('frm30', 'dialog', NULL, '''30 minute update request''. Buttons run macros whose bodies were not decoded.'),
  ('frm120Over', 'dialog', NULL, '''The initial expected duration has been surpassed''. Buttons run macros whose bodies were not decoded.'),
  ('frmLog', 'log', 'tblLog', 'Never shown to the operator: opened in add mode by modLog, in edit mode by modUndo. Its defaults copy the input and output forms.'),
  ('frmLogDisplay', 'log', 'tblLog', 'Log viewer; jumps to the last record on load.'),
  ('frmName', 'helper', 'tblName', 'Records the operator name (=GetUserName()); run through macro modName from the start screen button.'),
  ('frmTestTimer', 'test', NULL, 'Timer test. Its stored name inside the blob is frmHello; it opens frmHello, which is not an object in this file.');

INSERT INTO ui_Control (FormName, ControlName, ControlKind, Caption, ControlSource, RowSourceType, RowSource, Basis, Note) VALUES
  ('frmSplash', 'cmdOpenInput', 'button', 'Input Incident Parameters', NULL, NULL, NULL, 'read', NULL),
  ('frmSplash', 'cmdOpenResponse', 'button', 'Open Response Logs', NULL, NULL, NULL, 'read', NULL),
  ('frmSplash', 'cmdExitdb', 'button', 'Exit Database', NULL, NULL, NULL, 'read', NULL),
  ('frmInput', 'cmbICM_Route', 'combo', 'ICM Route', NULL, 'Value List', 'I-26;I-40;I-85;I-95', 'read', 'Design-time list; Load_ICM_Routes replaces it with DISTINCT tblDMRoutes.DMSections. This list spells routes with a hyphen, the saved test filters do not (they use I40): which spelling the data uses is unresolved.'),
  ('frmInput', 'cmbDirection', 'combo', 'Direction', NULL, 'Value List', NULL, 'read', 'List built by cascade C02.'),
  ('frmInput', 'cmbIncidentLocation', 'combo', 'Incident Location', NULL, 'Value List', NULL, 'read', 'List built by cascade C03; each entry reads ''BeginMM-EndMM''.'),
  ('frmInput', 'cmbLanesClosed', 'combo', 'Lanes Closed', NULL, 'Value List', NULL, 'read', 'List built by cascade C05.'),
  ('frmInput', 'txtLaneOpen', 'text', 'Lanes Open', NULL, NULL, NULL, 'read', 'Filled by cascade C06.'),
  ('frmInput', 'cmbExpectedDuration', 'combo', 'Expected Duration', NULL, 'Value List', NULL, 'read', 'List built by cascade C07.'),
  ('frmInput', 'txtQues', 'text', NULL, NULL, NULL, NULL, 'read', 'Default text ''Threshold Question''; filled by cascade C08.'),
  ('frmInput', 'cmbThersholdMetQues', 'combo', NULL, NULL, 'Value List', NULL, 'read', 'Name is spelled so in the file. List built by cascade C09.'),
  ('frmInput', 'cmbTimeOfDay', 'combo', 'Current Time + Expected Duration', NULL, NULL, NULL, 'read', 'Set by the time-of-day rule, cascade C10.'),
  ('frmInput', 'cmbDayOfWeek', 'combo', 'Day of Week', NULL, NULL, NULL, 'read', 'Set by the weekday/weekend rule, cascade C11.'),
  ('frmInput', 'cmbWeekendResponse', 'combo', 'Is Weekend Response More Appropriate?', NULL, 'Value List', '"No";"Yes"', 'read', 'Default "No". The text [cmbDayOfWeek]="Weekend" appears beside it; which property it sets was not decoded.'),
  ('frmInput', 'checkManualDateTime', 'checkbox', 'Manual Date and Time', NULL, NULL, NULL, 'read', 'Default No.'),
  ('frmInput', 'datNowDate', 'date', 'Date', NULL, NULL, NULL, 'read', NULL),
  ('frmInput', 'dNT', 'date', 'Time', NULL, NULL, NULL, 'read', 'Long Time format.'),
  ('frmInput', 'txtExpectedDurationMinutes', 'text', NULL, NULL, NULL, NULL, 'read', 'Set to the duration in minutes when Preview is clicked; frmOutput''s timer reads it.'),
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
  ('frmOutput', 'Text37', 'text', NULL, '=IIf(DCount("[Special Signal Notes]","qrysignal")>0,"Check Special Signal Notes on the Sig...', NULL, NULL, 'read', 'Calculated hint; expression text was cut at 90 characters when read.'),
  ('frmOutput', 'TabCtl11', 'tab', NULL, NULL, NULL, NULL, 'read', 'Pages: Map, Signs, Signals, CTB.'),
  ('frmOutput', 'sfrmOutPut_Map', 'subform', NULL, NULL, NULL, NULL, 'read', 'Tab page Map.'),
  ('frmOutput', 'sfrmOpen2', 'subform', NULL, NULL, NULL, NULL, 'read', 'Tab page Signs; hosts form sfrmSign.'),
  ('frmOutput', 'sfrmMod2', 'subform', NULL, NULL, NULL, NULL, 'read', 'Tab page Signals; hosts form sfrmSignal. The page flag shows =[qrySignal]![Special Signal Notes].'),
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
  ('sfrmSignal', 'SignaID', 'field', NULL, 'SignalID', NULL, NULL, 'inferred', 'Control is named SignaID in the file; bound field assumed SignalID.'),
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
  ('frmLog', 'RecordID', 'field', NULL, 'RecordID', NULL, NULL, 'read', NULL),
  ('frmLog', 'User_Name', 'field', NULL, 'User_Name', NULL, NULL, 'read', NULL),
  ('frmLog', 'Date_Time_stamp', 'field', NULL, 'Date_Time_stamp', NULL, NULL, 'read', 'General Date format; no default expression was read.'),
  ('frmLog', 'CheckedBox', 'field', NULL, 'Check', NULL, NULL, 'read', 'modLog sets this True before saving so the record is written.'),
  ('frmLog', 'ICMRoute', 'field', NULL, 'ICMRoute', NULL, NULL, 'read', NULL),
  ('frmLog', 'Direction', 'field', NULL, 'Direction', NULL, NULL, 'read', NULL),
  ('frmLog', 'IncidentLocation', 'field', NULL, 'IncidentLocation', NULL, NULL, 'read', NULL),
  ('frmLog', 'LanesClosed', 'field', NULL, 'LanesClosed', NULL, NULL, 'read', NULL),
  ('frmLog', 'LanesOpen', 'field', NULL, 'LanesOpen', NULL, NULL, 'read', NULL),
  ('frmLog', 'ExpectedDuration', 'field', NULL, 'ExpectedDuration', NULL, NULL, 'read', NULL),
  ('frmLog', 'ThresholdMetQues', 'field', NULL, 'ThresholdMetQues', NULL, NULL, 'read', NULL),
  ('frmLog', 'DayOfWeek', 'field', NULL, 'DayOfWeek', NULL, NULL, 'read', NULL),
  ('frmLog', 'CurrentTime_ExpectedDuration', 'field', NULL, 'CurrentTime_ExpectedDuration', NULL, NULL, 'read', NULL),
  ('frmLog', 'IsWeekendResponseMoreAppropriate', 'field', NULL, 'IsWeekendResponseMoreAppropriate', NULL, NULL, 'read', NULL),
  ('frmLog', 'InputDate', 'field', NULL, 'InputDate', NULL, NULL, 'read', NULL),
  ('frmLog', 'InputTime', 'field', NULL, 'InputTime', NULL, NULL, 'read', NULL),
  ('frmLog', 'AltDetourRoute', 'field', NULL, 'AltDetourRoute', NULL, NULL, 'read', NULL),
  ('frmLog', 'SignScenario', 'field', NULL, 'SignScenario', NULL, NULL, 'read', NULL),
  ('frmLog', 'TurnByTurn', 'field', NULL, 'TurnByTurn', NULL, NULL, 'read', NULL),
  ('frmLog', 'ChangeableTrailblazers', 'field', NULL, 'CTBScenario', NULL, NULL, 'read', NULL),
  ('frmLog', 'SignalTimingActionSet', 'field', NULL, 'SignalTimingActionSet', NULL, NULL, 'read', NULL),
  ('frmLog', 'HeavyTowing', 'field', NULL, 'HeavyTowing', NULL, NULL, 'read', NULL),
  ('frmLog', 'LightTowing', 'field', NULL, 'LightTowing', NULL, NULL, 'read', NULL),
  ('frmLog', 'DeactivationDelay', 'field', NULL, 'DeactivationDelay', NULL, NULL, 'read', NULL),
  ('frmLog', 'BasisOfDecision', 'field', NULL, 'BasisOfDecision', NULL, NULL, 'read', NULL),
  ('frmLog', 'ThresholdQues', 'field', NULL, 'ThresholdQues', NULL, NULL, 'read', NULL),
  ('frmLog', 'Special Signal Notes', 'field', NULL, 'Special Signal Notes', NULL, NULL, 'read', 'Reads the subform''s current record only, so a signal set with several rows would log one row''s note.'),
  ('frmLog', 'AdditionalDetails', 'field', NULL, 'AdditionalDetails', NULL, NULL, 'read', NULL),
  ('frmLog', 'DMSpecialNotes', 'field', NULL, 'DMSpecialNotes', NULL, NULL, 'read', 'Default points at the form''s own control, so it cannot supply a value; looks like a carried-over reference. Not tested.'),
  ('frmLogDisplay', 'RecordID', 'field', NULL, 'RecordID', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'User_Name', 'field', NULL, 'User_Name', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'Date_Time_stamp', 'field', NULL, 'Date_Time_stamp', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'ICMRoute', 'field', NULL, 'ICMRoute', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'Direction', 'field', NULL, 'Direction', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'IncidentLocation', 'field', NULL, 'IncidentLocation', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'LanesClosed', 'field', NULL, 'LanesClosed', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'LanesOpen', 'field', NULL, 'LanesOpen', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'ExpectedDuration', 'field', NULL, 'ExpectedDuration', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'ThresholdQues', 'field', NULL, 'ThresholdQues', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'ThresholdMetQues', 'field', NULL, 'ThresholdMetQues', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'DayOfWeek', 'field', NULL, 'DayOfWeek', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'CurrentTime_ExpectedDuration', 'field', NULL, 'CurrentTime_ExpectedDuration', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'IsWeekendResponseMoreAppropriate', 'field', NULL, 'IsWeekendResponseMoreAppropriate', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'InputDate', 'field', NULL, 'InputDate', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'InputTime', 'field', NULL, 'InputTime', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'AltDetourRoute', 'field', NULL, 'AltDetourRoute', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'SignScenario', 'field', NULL, 'SignScenario', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'TurnByTurn', 'field', NULL, 'TurnByTurn', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'CTBScenario', 'field', NULL, 'CTBScenario', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'SignalTimingActionSet', 'field', NULL, 'SignalTimingActionSet', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'HeavyTowing', 'field', NULL, 'HeavyTowing', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'LightTowing', 'field', NULL, 'LightTowing', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'DeactivationDelay', 'field', NULL, 'DeactivationDelay', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'BasisOfDecision', 'field', NULL, 'BasisOfDecision', NULL, NULL, 'read', NULL),
  ('frmLogDisplay', 'Special Signal Notes', 'field', NULL, 'Special Signal Notes', NULL, NULL, 'read', NULL),
  ('frmName', 'NameID', 'field', NULL, 'NameID', NULL, NULL, 'read', NULL),
  ('frmName', 'UserName', 'field', NULL, 'UserName', NULL, NULL, 'read', NULL),
  ('frmName', 'Date/Time', 'field', NULL, 'Date/Time', NULL, NULL, 'read', NULL),
  ('frmName', 'MyCheckedBox', 'field', NULL, 'MyCheckedBox', NULL, NULL, 'read', NULL);

INSERT INTO ui_ControlDefault (FormName, ControlName, Expression, FromForm, FromControl, FromSubformField) VALUES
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

INSERT INTO ui_Embed (ParentForm, ControlName, HostedForm, TabPage) VALUES
  ('frmInput', 'sfrmInput_Map', 'sfrmInput_Map', NULL),
  ('frmOutput', 'sfrmOutPut_Map', 'sfrmOutPut_Map', 'Map'),
  ('frmOutput', 'sfrmOpen2', 'sfrmSign', 'Signs'),
  ('frmOutput', 'sfrmMod2', 'sfrmSignal', 'Signals'),
  ('frmOutput', 'sfrmCTB', 'sfrmCTB', 'CTB');

INSERT INTO ui_Cascade (CascadeId, Seq, TriggerForm, TriggerControl, TriggerEvent, TargetForm, TargetControl, TargetVariable, Kind, ListObject, ListField, ListField2, Separator, Note) VALUES
  ('C01', 1, 'frmInput', NULL, 'Load', 'frmInput', 'cmbICM_Route', NULL, 'list', 'tblDMRoutes', 'DMSections', NULL, NULL, NULL),
  ('C02', 2, 'frmInput', 'cmbICM_Route', 'AfterUpdate', 'frmInput', 'cmbDirection', NULL, 'list', 'tblDMRoutes', 'Direction', NULL, NULL, NULL),
  ('C03', 3, 'frmInput', 'cmbDirection', 'AfterUpdate', 'frmInput', 'cmbIncidentLocation', NULL, 'list', 'tblDMRoutes', 'BeginMM', 'EndMM', '-', NULL),
  ('C04', 4, 'frmInput', 'cmbIncidentLocation', 'AfterUpdate', NULL, NULL, 'DecisionMatrixId', 'variable', 'tblDMRoutes', 'DecisionMatrixId', NULL, NULL, 'First match. Also requeries the map subform sfrmInput_Map.'),
  ('C05', 5, 'frmInput', 'cmbIncidentLocation', 'AfterUpdate', 'frmInput', 'cmbLanesClosed', NULL, 'list', 'tblDMRouteDecisions', 'LanesClosed', NULL, NULL, NULL),
  ('C06', 6, 'frmInput', 'cmbLanesClosed', 'AfterUpdate', 'frmInput', 'txtLaneOpen', NULL, 'first_value', 'tblDMRouteDecisions', 'LanesOpen', NULL, NULL, NULL),
  ('C07', 7, 'frmInput', 'cmbLanesClosed', 'AfterUpdate', 'frmInput', 'cmbExpectedDuration', NULL, 'list', 'tblDMRouteDecisions', 'ExpectedDurationMinutes', NULL, NULL, NULL),
  ('C08', 8, 'frmInput', 'cmbExpectedDuration', 'AfterUpdate', 'frmInput', 'txtQues', NULL, 'first_value', 'tblDMRoutes', 'QueueThresholdQuestion', NULL, NULL, NULL),
  ('C09', 9, 'frmInput', 'cmbExpectedDuration', 'AfterUpdate', 'frmInput', 'cmbThersholdMetQues', NULL, 'list', 'tblDMRouteDecisions', 'QueueThresholdMet', NULL, NULL, NULL),
  ('C10', 10, 'frmInput', 'cmbThersholdMetQues', 'AfterUpdate', 'frmInput', 'cmbTimeOfDay', NULL, 'rule', 'tblDMRoutes', NULL, NULL, NULL, 'Rule over AmPeak*, PmPeak* and OvernightStart plus dNT and the duration bucket (cmbExpectedDuration to 30/90/120 minutes); see the front-end write-up section 4.'),
  ('C11', 11, 'frmInput', 'cmbWeekendResponse', 'AfterUpdate', 'frmInput', 'cmbDayOfWeek', NULL, 'rule', NULL, NULL, NULL, NULL, 'Weekend if datNowDate is a Saturday or Sunday or cmbWeekendResponse is Yes. Also run from the date, time and manual-entry controls.');

INSERT INTO ui_CascadeFilter (CascadeId, Seq, FilterField, FromControl, FromVariable, Part) VALUES
  ('C02', 1, 'DMSections', 'cmbICM_Route', NULL, NULL),
  ('C03', 1, 'DMSections', 'cmbICM_Route', NULL, NULL),
  ('C03', 2, 'Direction', 'cmbDirection', NULL, NULL),
  ('C04', 1, 'DMSections', 'cmbICM_Route', NULL, NULL),
  ('C04', 2, 'Direction', 'cmbDirection', NULL, NULL),
  ('C04', 3, 'BeginMM', 'cmbIncidentLocation', NULL, 'before the dash'),
  ('C04', 4, 'EndMM', 'cmbIncidentLocation', NULL, 'after the dash'),
  ('C05', 1, 'DecisionMatrixId', NULL, 'DecisionMatrixId', NULL),
  ('C06', 1, 'DecisionMatrixId', NULL, 'DecisionMatrixId', NULL),
  ('C06', 2, 'LanesClosed', 'cmbLanesClosed', NULL, NULL),
  ('C07', 1, 'DecisionMatrixId', NULL, 'DecisionMatrixId', NULL),
  ('C07', 2, 'LanesClosed', 'cmbLanesClosed', NULL, NULL),
  ('C08', 1, 'DecisionMatrixId', NULL, 'DecisionMatrixId', NULL),
  ('C09', 1, 'DecisionMatrixId', NULL, 'DecisionMatrixId', NULL),
  ('C09', 2, 'LanesClosed', 'cmbLanesClosed', NULL, NULL),
  ('C09', 3, 'ExpectedDurationMinutes', 'cmbExpectedDuration', NULL, NULL),
  ('C10', 1, 'DecisionMatrixId', NULL, 'DecisionMatrixId', NULL);

INSERT INTO ui_Navigation (NavId, FromForm, FromControl, Event, Action, ToForm, Via, Condition, Basis, Note) VALUES
  (1, 'frmSplash', 'cmdOpenInput', 'OnClick', 'OpenForm', 'frmInput', NULL, NULL, 'read', 'Then runs macro modName, which opens frmName in add mode, saves and closes (records the operator name).'),
  (2, 'frmSplash', 'cmdOpenInput', 'OnClick', 'RunMacro', 'frmName', 'modName', NULL, 'read', NULL),
  (3, 'frmSplash', 'cmdOpenResponse', 'OnClick', 'OpenForm', 'frmLogDisplay', NULL, NULL, 'read', NULL),
  (4, 'frmSplash', 'cmdExitdb', NULL, 'QuitAccess', NULL, NULL, NULL, 'read', NULL),
  (5, 'frmSplash', NULL, 'Timer', 'QuitAccess', NULL, NULL, NULL, 'read', 'Quits Access, saving all, so the file is not left locked.'),
  (6, 'frmInput', 'cmdPreviewResponses', 'OnClick', 'OpenForm', 'frmOutput', NULL, 'all six dropdown values must still be in their lists; an open frmOutput is closed first', 'read', NULL),
  (7, 'frmInput', 'cmdCloseInput', NULL, 'MacroNotRead', NULL, NULL, NULL, 'not_decoded', 'Caption is Close Form; the macro''s action was not read.'),
  (8, 'frmInput', 'cmdQuit', NULL, 'QuitAccess', NULL, NULL, NULL, 'read', NULL),
  (9, 'frmInput', NULL, 'Timer', 'QuitAccess', NULL, NULL, NULL, 'read', NULL),
  (10, 'frmOutput', 'SignScenario', 'OnClick', 'OpenForm', 'sfrmSign', NULL, NULL, 'read', NULL),
  (11, 'frmOutput', 'SigTimingActionSet', 'OnClick', 'OpenForm', 'sfrmSignal', NULL, NULL, 'read', NULL),
  (12, 'frmOutput', 'cmdOpenLog', NULL, 'OpenForm', 'frmLogDisplay', NULL, NULL, 'read', NULL),
  (13, 'frmOutput', 'cmdExecuteAndLog', 'OnClick', 'OpenForm', 'frmLog', 'modLog', NULL, 'read', 'Add mode; sets CheckedBox True, saves, closes.'),
  (14, 'frmOutput', 'cmdUndo', 'OnClick', 'OpenForm', 'frmLog', 'modUndo', NULL, 'read', 'Edit mode; goes to the last record and deletes it. Not filtered to the current user in the code read.'),
  (15, 'frmOutput', 'cmdClose', NULL, 'MacroNotRead', NULL, NULL, NULL, 'not_decoded', 'Caption is Close Form; the macro''s action was not read.'),
  (16, 'frmOutput', NULL, 'Timer', 'OpenForm', 'frm30', NULL, 'elapsed minutes < expected duration minutes', 'read', 'Elapsed time advances 30 per tick; the tick length is a form property that was not decoded.'),
  (17, 'frmOutput', NULL, 'Timer', 'OpenForm', 'frm120Over', NULL, 'elapsed minutes >= expected duration minutes', 'read', NULL),
  (18, 'frm30', 'cmdYes30', NULL, 'RunMacro', NULL, 'mcr30Yes', NULL, 'not_decoded', 'Macro body not decoded.'),
  (19, 'frm30', 'cmdNo30', NULL, 'RunMacro', NULL, 'mcrNo30', NULL, 'not_decoded', 'Macro body not decoded.'),
  (20, 'frm120Over', 'cmdYes120over', NULL, 'RunMacro', NULL, 'mcr120Yes', NULL, 'not_decoded', 'Macro body not decoded.'),
  (21, 'frm120Over', 'cmdNo120over', NULL, 'RunMacro', NULL, 'mcr120No', NULL, 'not_decoded', 'Macro body not decoded.');

INSERT INTO ui_QuerySource (QueryName, SourceObject) VALUES
  ('qryInput', 'tblDMRoutes'),
  ('qryInput', 'tblDMRouteDecisions'),
  ('qryInput', 'tblAltDetourRouteInfo'),
  ('qryInput', 'tblSignalDetails'),
  ('qryInput', 'tblSignDetails'),
  ('qryInput_Map', 'qryInput'),
  ('qryOpen', 'qryInput'),
  ('qryOutput', 'tblDMRoutes'),
  ('qryOutput', 'tblDMRouteDecisions'),
  ('qryOutput', 'tblAltDetourRouteInfo'),
  ('qryOutput', 'tblSignalDetails'),
  ('qryOutput', 'tblSignDetails'),
  ('qryOutput', 'tblCTB'),
  ('qryOutput_Map', 'tblDMRoutes'),
  ('qryOutput_Map', 'tblDMRouteDecisions'),
  ('qryOutput_Map', 'tblAltDetourRouteInfo'),
  ('qryOutput_Map', 'tblSignalDetails'),
  ('qryOutput_Map', 'tblSignDetails'),
  ('qrySign', 'qryOutput'),
  ('qrySign', 'tblSignDetails'),
  ('qrySignal', 'qryOutput'),
  ('qrySignal', 'tblSignalDetails'),
  ('qrySignalNotes', 'qryOutput'),
  ('qrySignalNotes', 'tblSignalDetails'),
  ('qryCTB', 'qryOutput'),
  ('qryCTB', 'tblCTB'),
  ('qryAllTest', 'tblAltDetourRouteInfo'),
  ('qryAllTest', 'tblDMRouteDecisions'),
  ('qryAllTest', 'tblDMRoutes'),
  ('qryAllTest', 'tblSignalDetails'),
  ('qryAllTest', 'tblSignDetails'),
  ('qryAppend', 'tblDMRoutes'),
  ('qryAppend', 'tblSignalDetails'),
  ('qryAppend', 'tblAltDetourRouteInfo'),
  ('qryAppend', 'tblDMRouteDecisions'),
  ('qryTimeFrame', 'tblDMRoutes'),
  ('qryTblDMRoutes', 'tblDMRoutes'),
  ('qryTblDMRouteDecisions', 'tblDMRouteDecisions');

INSERT INTO ui_QueryParam (QueryName, Seq, DataExpr, FormName, ControlName) VALUES
  ('qryInput_Map', 1, 'qryInput.DMSections', 'frmInput', 'cmbICM_Route'),
  ('qryInput_Map', 2, 'qryInput.Direction', 'frmInput', 'cmbDirection'),
  ('qryInput_Map', 3, 'qryInput.BeginMM & "-" & qryInput.EndMM', 'frmInput', 'cmbIncidentLocation'),
  ('qryOutput', 1, 'tblDMRoutes.DMSections', 'frmInput', 'cmbICM_Route'),
  ('qryOutput', 2, 'tblDMRoutes.Direction', 'frmInput', 'cmbDirection'),
  ('qryOutput', 3, 'tblDMRoutes.BeginMM & "-" & tblDMRoutes.EndMM', 'frmInput', 'cmbIncidentLocation'),
  ('qryOutput', 4, 'tblDMRouteDecisions.ExpectedDurationMinutes', 'frmInput', 'cmbExpectedDuration'),
  ('qryOutput', 5, 'tblDMRouteDecisions.TimeOfDay', 'frmInput', 'cmbTimeOfDay'),
  ('qryOutput', 6, 'tblDMRouteDecisions.LanesClosed', 'frmInput', 'cmbLanesClosed'),
  ('qryOutput', 7, 'tblDMRouteDecisions.QueueThresholdMet', 'frmInput', 'cmbThersholdMetQues'),
  ('qryOutput', 8, 'tblDMRouteDecisions.DayOfWeek', 'frmInput', 'cmbDayOfWeek'),
  ('qryOutput_Map', 1, 'tblDMRoutes.DMSections', 'frmInput', 'cmbICM_Route'),
  ('qryOutput_Map', 2, 'tblDMRoutes.Direction', 'frmInput', 'cmbDirection'),
  ('qryOutput_Map', 3, 'tblDMRoutes.BeginMM & "-" & tblDMRoutes.EndMM', 'frmInput', 'cmbIncidentLocation'),
  ('qryOutput_Map', 4, 'tblDMRouteDecisions.ExpectedDurationMinutes', 'frmInput', 'cmbExpectedDuration'),
  ('qryOutput_Map', 5, 'tblDMRouteDecisions.TimeOfDay', 'frmInput', 'cmbTimeOfDay'),
  ('qryOutput_Map', 6, 'tblDMRouteDecisions.LanesClosed', 'frmInput', 'cmbLanesClosed'),
  ('qryOutput_Map', 7, 'tblDMRouteDecisions.QueueThresholdMet', 'frmInput', 'cmbThersholdMetQues'),
  ('qryOutput_Map', 8, 'tblDMRouteDecisions.DayOfWeek', 'frmInput', 'cmbDayOfWeek');


-- Which tables does a form depend on? Follows its record source through queries, the forms embedded in it, and its cascade lists.
CREATE VIEW vwFormDataDependency AS
WITH RECURSIVE
  form_tree(Root, Form) AS (
    SELECT FormName, FormName FROM ui_Form
    UNION SELECT t.Root, e.HostedForm FROM form_tree t JOIN ui_Embed e ON e.ParentForm = t.Form),
  obj_tree(Root, Obj) AS (
    SELECT t.Root, f.RecordSource FROM form_tree t JOIN ui_Form f ON f.FormName = t.Form WHERE f.RecordSource IS NOT NULL
    UNION SELECT t.Root, c.ListObject FROM form_tree t JOIN ui_Cascade c ON c.TargetForm = t.Form WHERE c.ListObject IS NOT NULL
    UNION SELECT o.Root, s.SourceObject FROM obj_tree o JOIN ui_QuerySource s ON s.QueryName = o.Obj)
SELECT DISTINCT o.Root AS FormName, o.Obj AS TableName
FROM obj_tree o JOIN ui_DataObject d ON d.ObjectName = o.Obj AND d.Kind = 'table';

-- Which form must be open for a query to run? Follows queries that read other queries (qrySign reads qryOutput, which reads frmInput).
CREATE VIEW vwQueryNeedsOpenForm AS
WITH RECURSIVE q(Root, Q) AS (
    SELECT ObjectName, ObjectName FROM ui_DataObject WHERE Kind = 'query'
    UNION SELECT q.Root, s.SourceObject FROM q JOIN ui_QuerySource s ON s.QueryName = q.Q)
SELECT DISTINCT q.Root AS QueryName, p.FormName
FROM q JOIN ui_QueryParam p ON p.QueryName = q.Q;

-- Where does each logged field come from? One hop: the log control, its field, the control it copies, and that control's own source.
CREATE VIEW vwLogFieldLineage AS
SELECT c.ControlSource AS LogField, d.Expression, d.FromForm, d.FromControl, d.FromSubformField,
       s.ControlSource AS SourceControlSource
FROM ui_Control c
JOIN ui_ControlDefault d ON d.FormName = c.FormName AND d.ControlName = c.ControlName
LEFT JOIN ui_Control s ON s.FormName = d.FromForm AND s.ControlName = d.FromControl
WHERE c.FormName = 'frmLog';
