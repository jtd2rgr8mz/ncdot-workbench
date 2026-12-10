"""Checks the two SQLite-native schema files against the Access-named ones and against the engine.
icm_schema_sqlite.sql             = the decision-matrix tables with native names and types ("without forms").
icm_schema_sqlite_with_forms.sql  = the same statements plus the forms layer ("with forms"), regrouped so both files run in one order.
What passing means: both load with foreign keys enforced; no Access-style identifier is left; every Access table and column
maps to a native one through the file's own map tables; the forms layer, mapped back to Access names through those maps,
equals the Access-named layer row for row; and on invented fixtures the native response_detail view agrees with the engine.
What it does not mean: that any of this matches how Access behaves, or that other databases accept the files. Only SQLite was run.
Since 2026-12-04 the real backend's rows are loaded into both files by test_icm_real_data.py, so fit to the real data is checked there."""
import datetime as dt, re, sqlite3, unittest
from pathlib import Path
from icm_matrix import Matrix, Segment

HERE = Path(__file__).parent
OLD_A, OLD_B = (HERE / "icm_schema.sql").read_text(), (HERE / "icm_schema_with_forms.sql").read_text()
NEW_A, NEW_B = (HERE / "icm_schema_sqlite.sql").read_text(), (HERE / "icm_schema_sqlite_with_forms.sql").read_text()

def load(text):
    c = sqlite3.connect(":memory:"); c.executescript(text); c.execute("PRAGMA foreign_keys=ON"); return c
def cols(c, t): return [r[1] for r in c.execute(f'PRAGMA table_info("{t}")')]
def names(c, kind): return {r[0] for r in c.execute("select name from sqlite_master where type=? and name not like 'sqlite_%'", (kind,))}

LAYER_PAIRS = {"ui_DataObject": "data_object", "ui_Form": "form", "ui_Control": "form_control", "ui_ControlDefault": "control_default",
               "ui_Embed": "form_embed", "ui_Cascade": "cascade_step", "ui_CascadeFilter": "cascade_filter", "ui_Navigation": "form_navigation",
               "ui_QuerySource": "query_source", "ui_QueryParam": "query_param"}
MATRIX_NATIVE = {"route_segment", "decision", "detour_route", "sign_detail", "signal_detail", "trailblazer"}
PARENTS = {"sign_scenario", "signal_action_set", "trailblazer_scenario"}   # added: one row per scenario / action-set name, so those references can be foreign keys

def statements(text):
    """SQL statements with comment-only lines removed, in file order."""
    out, buf = [], ""
    for line in text.splitlines(True):
        if not buf and (not line.strip() or line.lstrip().startswith("--")): continue
        buf += line
        if sqlite3.complete_statement(buf): out.append(buf.strip()); buf = ""
    assert not buf.strip()
    return out

def group_of(stmt):
    w = stmt.split()
    return {"PRAGMA": 1, "INSERT": 4}.get(w[0]) or {"TABLE": 2, "INDEX": 3, "VIEW": 5}[w[1]]

class RunOrder(unittest.TestCase):
    def test_groups_run_in_order(self):
        for text in (NEW_A, NEW_B):
            g = [group_of(s) for s in statements(text)]
            self.assertEqual(g, sorted(g))            # setting, tables, indexes, data, views
            self.assertEqual(set(g), {1, 2, 3, 4, 5})
    def test_tables_follow_their_references(self):
        for text in (NEW_A, NEW_B):
            made = set()
            for s in statements(text):
                m = re.match(r"CREATE TABLE (\w+)", s)
                if m:
                    for ref in re.findall(r"REFERENCES (\w+)", s): self.assertIn(ref, made, f"{m.group(1)} before {ref}")
                    made.add(m.group(1))
    def test_loads_with_foreign_keys_on_and_clean(self):
        for text in (NEW_A, NEW_B):
            con = sqlite3.connect(":memory:"); con.executescript(text)
            self.assertEqual(con.execute("PRAGMA foreign_keys").fetchone()[0], 1)
            self.assertEqual(con.execute("PRAGMA foreign_key_check").fetchall(), []); con.close()

class Connected(unittest.TestCase):
    def test_every_matrix_table_is_joined_to_the_decision_table_by_a_foreign_key(self):
        c = load(NEW_A); graph = {t: set() for t in MATRIX_NATIVE | PARENTS}
        for t in graph:
            for r in c.execute(f"PRAGMA foreign_key_list({t})"):
                if r[2] in graph: graph[t].add(r[2]); graph[r[2]].add(t)
        seen, todo = set(), ["decision"]
        while todo:
            t = todo.pop()
            if t not in seen: seen.add(t); todo += graph[t]
        self.assertEqual(seen, set(graph))
        self.assertEqual({(t, r[3], r[2]) for t in ("decision", "sign_detail", "signal_detail", "trailblazer") for r in c.execute(f"PRAGMA foreign_key_list({t})")},
                         {("decision", "segment_id", "route_segment"), ("decision", "detour_route", "detour_route"), ("decision", "trailblazer_scenario", "trailblazer_scenario"),
                          ("trailblazer", "trailblazer_scenario", "trailblazer_scenario"),
                          ("decision", "sign_scenario", "sign_scenario"), ("decision", "signal_action_set", "signal_action_set"),
                          ("sign_detail", "sign_scenario", "sign_scenario"), ("signal_detail", "signal_action_set", "signal_action_set")})

class SplitRunner(unittest.TestCase):
    """Some SQL tools cut a script at every semicolon. Run that way, each file must still build exactly the same database."""
    def test_naive_semicolon_split_builds_the_same_database(self):
        for text in (NEW_A, NEW_B):
            whole, split = sqlite3.connect(":memory:"), sqlite3.connect(":memory:")
            whole.executescript(text)
            for chunk in text.split(";"):
                if chunk.strip(): split.execute(chunk)          # any syntax error raises here
            q = "select type, name, sql from sqlite_master order by type, name"
            self.assertEqual(whole.execute(q).fetchall(), split.execute(q).fetchall())
            for (t,) in whole.execute("select name from sqlite_master where type='table'").fetchall():
                rows = lambda c: sorted(map(repr, c.execute(f"select * from {t}").fetchall()))
                self.assertEqual(rows(whole), rows(split), t)

class LineJoiningRunner(unittest.TestCase):
    """Other tools drop whole-line comments, cut at every semicolon and join each statement's lines into one. A comment left inside a statement
    then swallows the rest of it (the first version failed this way: no such table: main.sign_detail). No statement may contain a comment."""
    def test_no_comment_inside_any_statement(self):
        for text in (NEW_A, NEW_B):
            for s in statements(text): self.assertNotIn("--", s.replace("'--'", ""), s[:60])
    def test_joined_lines_build_the_same_database(self):
        for text in (NEW_A, NEW_B):
            whole, joined = sqlite3.connect(":memory:"), sqlite3.connect(":memory:")
            whole.executescript(text)
            for chunk in text.split(";"):
                one = " ".join(l for l in chunk.split("\n") if not l.lstrip().startswith("--")).strip()
                if one: joined.execute(one)
            q = "select type, name, sql from sqlite_master order by type, name"
            norm = lambda c: sorted((a, b, " ".join((s or "").split())) for a, b, s in c.execute(q))   # joining lines only changes whitespace
            self.assertEqual(norm(whole), norm(joined))

class Matrix_(unittest.TestCase):
    @classmethod
    def setUpClass(cls): cls.a, cls.b, cls.old = load(NEW_A), load(NEW_B), load(OLD_A)

    def test_tables_and_view(self):
        self.assertEqual(names(self.a, "table"), MATRIX_NATIVE | PARENTS | {"access_table_map", "access_column_map", "db_table", "db_column"})
        self.assertEqual(names(self.a, "view"), {"response_detail"})

    def test_every_table_is_strict(self):
        for row in self.a.execute("PRAGMA table_list"):
            if row[0] == "main" and row[2] == "table" and not row[1].startswith("sqlite_"): self.assertEqual(row[5], 1, row[1])

    def test_no_access_style_identifiers_remain(self):
        for c in (self.a, self.b):
            idents = names(c, "table") | names(c, "view") | names(c, "index")
            for t in names(c, "table"): idents |= set(cols(c, t))
            bad = [i for i in idents if not re.fullmatch(r"[a-z][a-z0-9_]*", i) or re.match(r"(tbl|vw|ui_|qry|frm|sfrm)", i)]
            self.assertEqual(bad, [])

    def test_every_access_column_maps_to_a_native_column(self):
        m = {(t, c): (nt, nc) for t, c, nt, nc in self.a.execute("select access_table, access_column, native_table, native_column from access_column_map")}
        tm = dict(self.a.execute("select access_table, native_table from access_table_map"))
        for t in names(self.old, "table"):
            for c in cols(self.old, t):
                nt, nc = m[(t, c)]
                self.assertEqual(nt, tm[t]); self.assertIn(nc, cols(self.a, nt), (t, c))

    def test_native_columns_all_have_an_access_name(self):
        mapped = {(nt, nc) for nt, nc in self.a.execute("select native_table, native_column from access_column_map")}
        old_cols = {(t, c) for t in names(self.old, "table") for c in cols(self.old, t)}
        in_native = {(t, c) for t in MATRIX_NATIVE for c in cols(self.a, t)}
        self.assertEqual(in_native, mapped)
        added = {(t, c) for t, c, nt, nc in self.a.execute("select access_table, access_column, native_table, native_column from access_column_map")
                 if (t, c) not in old_cols}
        self.assertEqual(added, set())   # MapAttach, once the one addition, is in icm_schema.sql since 2026-12-04

    def test_constraints(self):
        c = load(NEW_A)
        c.execute("insert into route_segment (segment_id, route, direction, begin_mm, end_mm) values ('S1','T1','EB','10','14')")
        c.execute("insert into sign_scenario values ('MISSING')")
        ok = "insert into decision (segment_id, lanes_closed, duration_bucket, queue_threshold_met, time_of_day, day_type, {x}) values ('S1',1,'d','No','{t}','{d}', {v})"
        c.execute(ok.format(x="sign_scenario", t="Overnight", d="Weekday", v="'MISSING'"))     # a scenario with no sign rows is allowed
        for t, d in [("Midnight", "Weekday"), ("Overnight", "Monday")]:
            with self.assertRaises(sqlite3.IntegrityError): c.execute(ok.format(x="sign_scenario", t=t, d=d, v="NULL"))
        c.execute(ok.format(x="sign_scenario", t="overnight", d="weekday", v="'MISSING'"))   # a repeated eight-way key is accepted: the backend has 20 (2026-12-04)
        for col in ("sign_scenario", "signal_action_set", "detour_route", "trailblazer_scenario"):   # each detail reference must name an existing parent row
            with self.assertRaises(sqlite3.IntegrityError, msg=col): c.execute(ok.format(x=col, t="Off Peak Day", d="Weekend", v="'NOT THERE'"))
        c.execute(ok.format(x="detour_route", t="Off Peak Day", d="Weekend", v="'None'"))   # the seeded None row stands for no ICM response
        with self.assertRaises(sqlite3.IntegrityError): c.execute("insert into sign_detail (sign_scenario) values ('NOT THERE')")
        with self.assertRaises(sqlite3.IntegrityError): c.execute("insert into signal_detail (signal_action_set) values ('NOT THERE')")
        with self.assertRaises(sqlite3.IntegrityError):
            c.execute("insert into decision (segment_id, lanes_closed, duration_bucket, queue_threshold_met, time_of_day, day_type) values ('NOPE',1,'d','No','AM Peak','Weekday')")
        with self.assertRaises(sqlite3.IntegrityError):
            c.execute("insert into decision (segment_id, lanes_closed, duration_bucket, queue_threshold_met, time_of_day, day_type) values ('S1','abc','d','No','AM Peak','Weekday')")
        with self.assertRaises(sqlite3.IntegrityError):
            c.execute("insert into route_segment (segment_id, route, direction, begin_mm, end_mm, am_peak_start) values ('S2','T1','EB','1','2','5:00 AM')")
        c.execute("insert into route_segment (segment_id, route, direction, begin_mm, end_mm, am_peak_start) values ('S3','T1','EB','2','3','05:00')")

class EngineAgreement(unittest.TestCase):
    """Invented fixtures (route 'T1', labels, windows), the same shape as test_icm_matrix.py's. Rows are written with ACCESS field
    names and loaded through the file's own map, which is also how an export of the real backend would be loaded."""
    SEGS = [dict(DecisionMatrixId="S1", DMSections="T1", Direction="EB", BeginMM="10", EndMM="14", QueueThresholdQuestion="Is the queue past mile 8?"),
            dict(DecisionMatrixId="S2", DMSections="T1", Direction="EB", BeginMM="14", EndMM="18")]
    def D(**k):
        b = dict(DecisionMatrixId="S1", LanesClosed="1", LanesOpen="2", ExpectedDurationMinutes=">0.5-2< hours", QueueThresholdMet="No",
                 TimeOfDay="Overnight", DayOfWeek="Weekday", AltDetourRoute="ROUTE A", SignScenario="SIGN1", SigTimingActionSet="Heavy Plan",
                 CTBScenario="CTB1", BasisOfDecision="fixture"); b.update(k); return b
    DECS = [D(), D(TimeOfDay="AM Peak", AltDetourRoute="None"), D(TimeOfDay="PM Peak", SignScenario="MISSING")]
    ALT = [dict(AltDetourRoute="ROUTE A", TurnByTurn="fixture", CCTV="cam")]
    SIGNS = [dict(SignScenario="SIGN1", SignID="A"), dict(SignScenario="SIGN1", SignID="B")]
    SIGNALS = [dict(SigTimingActionSet="Heavy Plan", **{"Special Signal Notes": "note"})]
    CTB = [dict(CTBScenario="CTB1", CTB="x")]

    @classmethod
    def setUpClass(cls):
        cls.c = load(NEW_A)
        m = {}
        for t, ac, nt, nc in cls.c.execute("select access_table, access_column, native_table, native_column from access_column_map"):
            m[(t, ac)] = (nt, nc)
        # Parents first (the load order in the file header). The two name tables come from the distinct names in the sign, signal and decision rows.
        cls.c.executemany("insert or ignore into sign_scenario values (?)", {(r["SignScenario"],) for r in cls.SIGNS + cls.DECS})
        cls.c.executemany("insert or ignore into signal_action_set values (?)", {(r["SigTimingActionSet"],) for r in cls.SIGNALS + cls.DECS})
        cls.c.executemany("insert or ignore into trailblazer_scenario values (?)", {(r["CTBScenario"],) for r in cls.CTB + cls.DECS})
        for table, data in [("tblDMRoutes", cls.SEGS), ("tblAltDetourRouteInfo", cls.ALT), ("tblCTB", cls.CTB),
                            ("tblSignDetails", cls.SIGNS), ("tblSignalDetails", cls.SIGNALS), ("tblDMRouteDecisions", cls.DECS)]:
            for r in data:
                nt = m[(table, next(iter(r)))][0]
                cls.c.execute(f"insert into {nt} ({', '.join(m[(table, k)][1] for k in r)}) values ({', '.join('?' * len(r))})", list(r.values()))
        segs = [Segment("S1", "T1", "EB", "10", "14", "Is the queue past mile 8?"), Segment("S2", "T1", "EB", "14", "18")]
        cls.eng = Matrix(segs, cls.DECS, alt_routes=cls.ALT, signs=cls.SIGNS, signals=cls.SIGNALS, ctb=cls.CTB)

    def native(self, tod, **over):
        p = dict(route="T1", direction="EB", incident_location="10-14", duration_bucket=">0.5-2< hours", time_of_day=tod, lanes_closed=1,
                 queue_threshold_met="No", day_type="Weekday"); p.update(over)
        self.c.row_factory = sqlite3.Row
        return self.c.execute("select * from response_detail where route=:route and direction=:direction and incident_location=:incident_location "
                              "and duration_bucket=:duration_bucket and time_of_day=:time_of_day and lanes_closed=:lanes_closed "
                              "and queue_threshold_met=:queue_threshold_met and day_type=:day_type", p).fetchall()
    def engine(self, hour):
        return self.eng.resolve("T1", "EB", "10-14", "1", ">0.5-2< hours", "No", dt.datetime(2026, 11, 3, hour, 0))

    def test_response_with_two_signs(self):
        rows, r = self.native("Overnight"), self.engine(2)
        self.assertEqual(r["status"], "response")
        self.assertEqual(len(rows), len(r["signs"]) * len(r["signals"]))
        self.assertEqual({row["detour_route"] for row in rows}, {"ROUTE A"})
        self.assertEqual({row["sign_id"] for row in rows}, {"A", "B"})
    def test_none_means_no_response_in_both(self):
        rows, r = self.native("AM Peak"), self.engine(7)
        self.assertEqual(r["status"], "no_icm_response"); self.assertEqual({row["detour_route"] for row in rows}, {"None"})
    def test_missing_detail_keeps_the_decision_in_both(self):
        rows, r = self.native("PM Peak"), self.engine(16)
        self.assertEqual(r["status"], "response"); self.assertEqual(r["signs"], [])
        self.assertEqual(len(rows), 1); self.assertIsNone(rows[0]["sign_id"])
    def test_no_match_in_both(self):
        self.assertEqual(self.engine(12)["status"], "no_matching_decision"); self.assertEqual(self.native("Off Peak Day"), [])
    def test_matching_ignores_case_as_access_does(self):
        self.assertEqual([tuple(r) for r in self.native("overnight", route="t1", direction="eb")], [tuple(r) for r in self.native("Overnight")])
        self.assertNotEqual(self.native("overnight"), [])

class Registry(unittest.TestCase):
    """The db_table / db_column registry and the keys that use it (added to close the gaps the ER diagrams showed)."""
    @classmethod
    def setUpClass(cls): cls.a, cls.b = load(NEW_A), load(NEW_B)
    def real(self, c, tables): return {(t, x) for t in tables for x in cols(c, t)}
    def test_registry_equals_the_real_data_tables_and_columns(self):
        for c, tables in ((self.a, MATRIX_NATIVE | PARENTS), (self.b, MATRIX_NATIVE | PARENTS | {"response_log", "operator_name"})):
            self.assertEqual({r[0] for r in c.execute("select native_table from db_table")}, tables)
            self.assertEqual(set(c.execute("select native_table, native_column from db_column")), self.real(c, tables))
    def test_every_map_row_points_at_the_registry_and_agrees_with_the_table_map(self):
        for c in (self.a, self.b):
            fks = {(r[2], r[3], r[4]) for t in ("access_table_map", "access_column_map") for r in c.execute(f"PRAGMA foreign_key_list({t})")}
            self.assertIn(("db_table", "native_table", "native_table"), fks)
            self.assertIn(("db_column", "native_table", "native_table"), fks); self.assertIn(("access_table_map", "access_table", "access_table"), fks)
    def test_only_the_added_parents_have_no_access_name(self):
        for c in (self.a, self.b):
            unmapped = {r[0] for r in c.execute("select native_table from db_table except select native_table from access_table_map")}
            self.assertEqual(unmapped, PARENTS)
    def test_bad_registry_references_are_rejected(self):
        c = load(NEW_A)
        bad = ["insert into access_table_map values ('tblX','no_such_table')",
               "insert into access_column_map (access_table, access_column, native_table, native_column) values ('tblDMRoutes','X','route_segment','no_such_column')",
               "insert into access_column_map (access_table, access_column, native_table, native_column) values ('tblDMRoutes','Y','decision','segment_id')",   # real column, but of another table than the table map says
               "insert into db_column values ('no_such_table','x')"]
        for q in bad:
            with self.assertRaises(sqlite3.IntegrityError, msg=q): c.execute(q)
    def test_data_object_and_cascade_keys(self):
        c = load(NEW_B)
        bad = ["insert into data_object (name, kind, db_table) values ('ghost','table','ghost')",           # table not in the registry
               "insert into data_object (name, kind, db_table) values ('qryZ','query','decision')",         # a query cannot carry a table
               "insert into data_object (name, kind) values ('decision2','table')",                         # a table object must name its table
               "insert into data_object (name, kind, db_table) values ('other','table','decision')"]        # name and table must agree
        for q in bad:
            with self.assertRaises(sqlite3.IntegrityError, msg=q): c.execute(q)
        base = ("insert into cascade_step (cascade_id, seq, trigger_form, trigger_event, kind, list_object, list_field{x}) values ('CX', 999, 'frmInput', 'AfterUpdate', 'list', 'route_segment', {v})")
        c.execute(base.format(x="", v="'route'"))                                                                 # a real column is accepted
        for q in (base.format(x="", v="'no_such_column'").replace("'CX'", "'CY'").replace("999", "998"),
                  base.format(x=", list_field2", v="'route', 'no_such_column'").replace("'CX'", "'CZ'").replace("999", "997")):
            with self.assertRaises(sqlite3.IntegrityError, msg=q): c.execute(q)

class WithForms(unittest.TestCase):
    @classmethod
    def setUpClass(cls): cls.b, cls.old, cls.a = load(NEW_B), load(OLD_B), load(NEW_A)

    def test_contains_matrix_statements_in_same_order(self):
        a, b = statements(NEW_A), statements(NEW_B)
        it = iter(b)
        self.assertTrue(all(any(x == y for y in it) for x in a), "matrix statements missing or reordered in the with-forms file")
        for t in names(self.a, "table"): self.assertEqual(cols(self.a, t), cols(self.b, t), t)
    def test_adds_what_it_says(self):
        self.assertEqual(names(self.b, "table") - names(self.a, "table"), set(LAYER_PAIRS.values()) | {"response_log", "operator_name"})
        self.assertEqual(names(self.b, "view") - {"response_detail"}, {"form_data_dependency", "query_needs_open_form", "log_field_lineage"})
        self.assertEqual(self.b.execute("select count(*) from form").fetchone()[0], 15)
    def test_foreign_keys_hold(self): self.assertEqual(self.b.execute("PRAGMA foreign_key_check").fetchall(), [])
    def test_maps_cover_every_table_and_column_including_the_log(self):
        mapped = {(nt, nc) for nt, nc in self.b.execute("select native_table, native_column from access_column_map")}
        for t in MATRIX_NATIVE | {"response_log", "operator_name"}:
            self.assertEqual({(t, c) for c in cols(self.b, t)}, {m for m in mapped if m[0] == t}, t)
        self.assertEqual(len(cols(self.b, "response_log")), 29)

    def reverse(self):
        """Native layer rows, written back with Access names using only the file's own maps (and the ui_ renames), as a dict by old table."""
        tmap = {n: a for a, n in self.b.execute("select access_table, native_table from access_table_map")}
        cmap = {(nt, nc): ac for ac, nt, nc in self.b.execute("select access_column, native_table, native_column from access_column_map")}
        tbl = lambda v: tmap.get(v, v) if v is not None else None
        form_rs = dict(self.b.execute("select name, record_source from form"))
        cascade_obj = dict(self.b.execute("select cascade_id, list_object from cascade_step"))
        out = {}
        for old, new in LAYER_PAIRS.items():
            cur = self.b.execute(f"select * from {new} order by rowid"); names_ = [d[0] for d in cur.description]; rows = []
            for r in cur:
                d = dict(zip(names_, r))
                if new == "data_object": d["name"] = tbl(d["name"]); d.pop("db_table")   # db_table is the added key, the Access layer has no such column
                if new == "form": d["record_source"] = tbl(d["record_source"])
                if new == "form_control" and form_rs.get(d["form"]) in tmap and d["control_source"]:
                    d["control_source"] = cmap.get((form_rs[d["form"]], d["control_source"]), d["control_source"])
                if new == "cascade_step":
                    lo = d["list_object"]; d["list_object"] = tbl(lo)
                    for k in ("list_field", "list_field2"): d[k] = cmap.get((lo, d[k]), d[k]) if d[k] else None
                if new == "cascade_filter":
                    lo = cascade_obj[d["cascade_id"]]; d["filter_field"] = cmap.get((lo, d["filter_field"]), d["filter_field"])
                if new == "query_source": d["source_object"] = tbl(d["source_object"])
                if new == "query_param":
                    e = re.sub(r"\b([a-z_]+)\.([a-z_0-9]+)\b", lambda m: f"{tbl(m.group(1))}.{cmap.get((m.group(1), m.group(2)), m.group(2))}" if m.group(1) in tmap else m.group(0), d["data_expr"])
                    d["data_expr"] = e.replace(" || '-' || ", ' & "-" & ')
                rows.append(tuple(d.values()))
            out[old] = rows
        return out

    def test_forms_layer_equals_the_access_named_layer_row_for_row(self):
        back = self.reverse()
        for old in LAYER_PAIRS:
            # only prose can mention a layer table by its old name; those mentions are expected to read as the new name
            fwd = lambda v: re.sub(r"\bui_\w+", lambda m: LAYER_PAIRS[m.group(0)], v) if isinstance(v, str) else v
            want = [tuple(fwd(v) for v in r) for r in self.old.execute(f"select * from {old} order by rowid")]
            self.assertEqual(back[old], want, old)

    def test_views_agree_with_the_access_named_views(self):
        tmap = {n: a for a, n in self.b.execute("select access_table, native_table from access_table_map")}
        new = {(f, tmap[t]) for f, t in self.b.execute("select form_name, table_name from form_data_dependency")}
        self.assertEqual(new, set(self.old.execute("select FormName, TableName from vwFormDataDependency").fetchall()))
        self.assertEqual(set(self.b.execute("select * from query_needs_open_form").fetchall()),
                         set(self.old.execute("select * from vwQueryNeedsOpenForm").fetchall()))
        cmap = {(nt, nc): ac for ac, nt, nc in self.b.execute("select access_column, native_table, native_column from access_column_map")}
        form_rs = dict(self.b.execute("select name, record_source from form"))
        new = {(cmap[("response_log", r[0])],) + r[1:5] + (cmap.get((form_rs.get(r[2]), r[5]), r[5]),)
               for r in self.b.execute("select * from log_field_lineage")}
        self.assertEqual(new, set(self.old.execute("select * from vwLogFieldLineage").fetchall()))

    def test_bindings_to_tables_name_real_columns(self):
        bad = [(f, n, s) for f, n, s, t in self.b.execute(
            "select c.form, c.name, c.control_source, f.record_source from form_control c join form f on f.name=c.form "
            "join data_object d on d.name=f.record_source and d.kind='table' where c.control_source is not null")
            if s not in cols(self.b, t)]
        self.assertEqual(bad, [])
    def test_cascade_lists_and_filters_name_real_columns(self):
        bad = []
        for cid, obj, f1, f2 in self.b.execute("select cascade_id, list_object, list_field, list_field2 from cascade_step where list_object is not null"):
            have = cols(self.b, obj)
            bad += [(cid, obj, f) for f in (f1, f2) if f and f not in have]
            bad += [(cid, obj, ff) for (ff,) in self.b.execute("select filter_field from cascade_filter where cascade_id=?", (cid,)) if ff not in have]
        self.assertEqual(bad, [])
    def test_each_cascade_step_reads_only_earlier_choices(self):
        filled, varset, bad = set(), set(), []
        for cid, seq, trig, tctl, tvar in self.b.execute("select cascade_id, seq, trigger_control, target_control, target_variable from cascade_step order by seq"):
            for fc, fv in self.b.execute("select from_control, from_variable from cascade_filter where cascade_id=?", (cid,)):
                if fc and fc != trig and fc not in filled: bad.append((cid, fc))
                if fv and fv not in varset: bad.append((cid, fv))
            if tctl: filled.add(tctl)
            if tvar: varset.add(tvar)
        self.assertEqual(bad, [])
    def test_query_parameters_name_real_columns(self):
        bad = [(q, t, c) for q, e in self.b.execute("select query_name, data_expr from query_param")
               for t, c in re.findall(r"\b([a-z_]+)\.([a-z_0-9]+)\b", e) if t in names(self.b, "table") and c not in cols(self.b, t)]
        self.assertEqual(bad, [])
    def test_every_working_form_can_be_reached(self):
        reached = {r[0] for r in self.b.execute("select to_form from form_navigation where to_form is not null union select hosted_form from form_embed")}
        self.assertEqual({r[0] for r in self.b.execute("select name from form where role not in ('start','test','unreferenced')")} - reached, set())
    def test_output_form_reaches_all_six_matrix_tables_input_form_five(self):
        t = lambda f: {r[0] for r in self.b.execute("select table_name from form_data_dependency where form_name=?", (f,))}
        self.assertEqual(t("frmOutput"), MATRIX_NATIVE); self.assertEqual(t("frmInput"), MATRIX_NATIVE - {"trailblazer"})
        self.assertEqual(t("frmLog"), {"response_log"})

if __name__ == "__main__":
    unittest.main()
