"""Checks the two schema variants against each other and the front-end layer against itself.
icm_schema.sql             = decision-matrix tables only ("without forms").
icm_schema_with_forms.sql  = the same text, unchanged, followed by the forms layer ("with forms").
What passing means: both files load in SQLite with foreign keys enforced, the second adds to the first without altering it,
and the layer is internally consistent (bindings name real columns; each cascade step reads only choices made before it).
What it does not mean: that the layer matches the Access file. That rests on the reading described in the file header.
Only SQLite was run; other databases were not tried."""
import re, sqlite3, unittest
from pathlib import Path

HERE = Path(__file__).parent
A_TEXT = (HERE / "icm_schema.sql").read_text()
B_TEXT = (HERE / "icm_schema_with_forms.sql").read_text()

def load(text):
    c = sqlite3.connect(":memory:")
    c.execute("PRAGMA foreign_keys=ON")
    c.executescript(text)
    return c
def cols(c, table):
    return [r[1] for r in c.execute(f'PRAGMA table_info("{table}")')]
def names(c, kind):
    return {r[0] for r in c.execute("select name from sqlite_master where type=? and name not like 'sqlite_%'", (kind,))}

class Variants(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.a, cls.b = load(A_TEXT), load(B_TEXT)

    def test_without_forms_has_only_the_matrix_tables(self):
        self.assertEqual(names(self.a, "table"), {"tblDMRoutes","tblDMRouteDecisions","tblAltDetourRouteInfo","tblSignDetails","tblSignalDetails","tblCTB"})
        self.assertEqual(names(self.a, "view"), set())

    def test_with_forms_extends_without_forms_unchanged(self):
        self.assertTrue(B_TEXT.startswith(A_TEXT))
        for t in names(self.a, "table"):
            self.assertEqual(cols(self.a, t), cols(self.b, t), t)

    def test_with_forms_adds_what_it_says(self):
        extra = names(self.b, "table") - names(self.a, "table")
        self.assertEqual(extra, {"tblLog","tblName","ui_DataObject","ui_Form","ui_Control","ui_ControlDefault","ui_Embed",
                                 "ui_Cascade","ui_CascadeFilter","ui_Navigation","ui_QuerySource","ui_QueryParam"})
        self.assertEqual(names(self.b, "view"), {"vwFormDataDependency","vwQueryNeedsOpenForm","vwLogFieldLineage"})
        self.assertEqual(self.b.execute("select count(*) from ui_Form").fetchone()[0], 15)

    def test_foreign_keys_hold(self):
        self.assertEqual(self.b.execute("PRAGMA foreign_key_check").fetchall(), [])

    def test_bindings_to_tables_name_real_columns(self):
        bad = []
        for form, ctl, src, table in self.b.execute(
                "select c.FormName, c.ControlName, c.ControlSource, f.RecordSource from ui_Control c join ui_Form f using(FormName) "
                "join ui_DataObject d on d.ObjectName=f.RecordSource and d.Kind='table' where c.ControlSource is not null"):
            if src not in cols(self.b, table): bad.append((form, ctl, src, table))
        self.assertEqual(bad, [])

    def test_cascade_lists_and_filters_name_real_columns(self):
        bad = []
        for cid, obj, f1, f2 in self.b.execute("select CascadeId, ListObject, ListField, ListField2 from ui_Cascade where ListObject is not null"):
            have = cols(self.b, obj)
            for f in (f1, f2):
                if f and f not in have: bad.append((cid, obj, f))
            for (ff,) in self.b.execute("select FilterField from ui_CascadeFilter where CascadeId=?", (cid,)):
                if ff not in have: bad.append((cid, obj, ff))
        self.assertEqual(bad, [])

    def test_each_cascade_step_reads_only_earlier_choices(self):
        # a filter may read the control that triggered the step, or a control filled by a lower-numbered step, or the variable set earlier
        filled, varset, bad = set(), set(), []
        for cid, seq, trig, tctl, tvar in self.b.execute("select CascadeId, Seq, TriggerControl, TargetControl, TargetVariable from ui_Cascade order by Seq"):
            for fc, fv in self.b.execute("select FromControl, FromVariable from ui_CascadeFilter where CascadeId=?", (cid,)):
                if fc and fc != trig and fc not in filled: bad.append((cid, "control", fc))
                if fv and fv not in varset: bad.append((cid, "variable", fv))
            if tctl: filled.add(tctl)
            if tvar: varset.add(tvar)
        self.assertEqual(bad, [])

    def test_query_parameters_name_real_columns(self):
        bad = []
        for qn, expr in self.b.execute("select QueryName, DataExpr from ui_QueryParam"):
            for t, col in re.findall(r"\b(tbl\w+)\.(\w+)", expr):
                if col not in cols(self.b, t): bad.append((qn, t, col))
        self.assertEqual(bad, [])

    def test_every_working_form_can_be_reached(self):
        reached = {r[0] for r in self.b.execute("select ToForm from ui_Navigation where ToForm is not null union select HostedForm from ui_Embed")}
        unreached = {r[0] for r in self.b.execute("select FormName from ui_Form where Role not in ('start','test','unreferenced')")} - reached
        self.assertEqual(unreached, set())

class Views(unittest.TestCase):
    @classmethod
    def setUpClass(cls): cls.b = load(B_TEXT)
    def tables(self, form):
        return {r[0] for r in self.b.execute("select TableName from vwFormDataDependency where FormName=?", (form,))}
    def test_output_form_reaches_all_six_matrix_tables(self):
        self.assertEqual(self.tables("frmOutput"), {"tblDMRoutes","tblDMRouteDecisions","tblAltDetourRouteInfo","tblSignDetails","tblSignalDetails","tblCTB"})
    def test_input_form_does_not_reach_the_trailblazer_table(self):
        self.assertEqual(self.tables("frmInput"), {"tblDMRoutes","tblDMRouteDecisions","tblAltDetourRouteInfo","tblSignDetails","tblSignalDetails"})
    def test_log_forms_reach_only_the_log(self):
        self.assertEqual(self.tables("frmLog"), {"tblLog"}); self.assertEqual(self.tables("frmLogDisplay"), {"tblLog"})
    def test_queries_that_only_read_other_queries_still_need_the_input_form(self):
        need = {r[0] for r in self.b.execute("select QueryName from vwQueryNeedsOpenForm where FormName='frmInput'")}
        self.assertTrue({"qryOutput","qrySign","qrySignal","qrySignalNotes","qryCTB","qryInput_Map","qryOutput_Map"} <= need)
        self.assertNotIn("qryTblDMRoutes", need)
    def test_log_lineage_covers_every_default(self):
        n = self.b.execute("select count(*) from vwLogFieldLineage").fetchone()[0]
        m = self.b.execute("select count(*) from ui_ControlDefault where FormName='frmLog'").fetchone()[0]
        self.assertEqual(n, m)

if __name__ == "__main__":
    unittest.main()
