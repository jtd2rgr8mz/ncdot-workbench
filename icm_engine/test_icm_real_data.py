"""Checks the engine and the four schema files against the real ICM rows in data/ (adopted 2026-12-04 from
ICM Response Database_Backend.accdb, sha256 15ae596485f7..., phone numbers removed, operator log and names not copied).
What passing means: the data is the extracted data byte for byte and holds no phone number; every row loads into all four schemas
with foreign keys clean; for a spread of real decisions the engine and the native response_detail view give the same route,
signs and signals; and the facts recorded about the data (coverage, defects) still hold. Run: python3 test_icm_real_data.py"""
import csv, datetime as dt, hashlib, re, sqlite3, unittest
from pathlib import Path
import icm_matrix as E
from load_real_data import load_access, load_native

HERE = Path(__file__).parent; DATA = HERE / "data"
M = E.load_dir(str(DATA))

def schema(name):
    c = sqlite3.connect(":memory:"); c.executescript((HERE / name).read_text()); c.execute("PRAGMA foreign_keys=ON"); return c

class Data(unittest.TestCase):
    def test_checksums(self):
        for line in (DATA / "SHA256SUMS").read_text().splitlines():
            h, n = line.split(None, 1)
            if n.strip() != "SHA256SUMS": self.assertEqual(hashlib.sha256((DATA / n.strip()).read_bytes()).hexdigest(), h, n)
    def test_no_phone_numbers_and_no_personal_tables(self):
        pat = re.compile(r"\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}")
        for f in DATA.glob("*.csv"): self.assertIsNone(pat.search(f.read_text(encoding="utf-8")), f.name)
        self.assertFalse((DATA / "tblLog.csv").exists() or (DATA / "tblName.csv").exists())
    def test_counts(self):
        self.assertEqual((len(M.segments), len(M.decisions), len(M.alt), sum(map(len, M.signs.values())),
                          sum(map(len, M.signals.values())), sum(map(len, M.ctb.values()))), (101, 14009, 256, 3539, 6850, 222))

class NumberingJump(unittest.TestCase):
    """[2026-12-04, L42] DMI26E1-31 / DMI26W31-1 run exit 1B to exit 31; I-26 MM 2-30 lie elsewhere."""
    def test_i26_jump(self):
        for d, seg in (("EB", "DMI26E1-31"), ("WB", "DMI26W31-1")):
            self.assertEqual([s.DecisionMatrixId for s in M.find_segment("I-26", d, 1)], [seg])
            self.assertEqual([s.DecisionMatrixId for s in M.find_segment("I-26", d, 1.5)], [seg])
            for mm in (2, 5, 18, 26, 30, 30.9):
                self.assertEqual(M.find_segment("I-26", d, mm), [], mm)
            self.assertIn(seg, [s.DecisionMatrixId for s in M.find_segment("I-26", d, 31)])
    def test_no_other_segment_spans_a_long_range(self):
        long = sorted(s.DecisionMatrixId for s in M.segments if abs(float(s.EndMM) - float(s.BeginMM)) > 9)
        self.assertEqual(long, ["DMI26E1-31", "DMI26W31-1"])

class Schemas(unittest.TestCase):
    def test_every_row_loads_into_the_access_named_files(self):
        for f in ("icm_schema.sql", "icm_schema_with_forms.sql"):
            c = schema(f); load_access(c, DATA)
            self.assertEqual(c.execute("select count(*) from tblDMRouteDecisions").fetchone()[0], 14009, f)
            self.assertEqual(c.execute("select count(*) from tblCTB").fetchone()[0], 222, f)
            self.assertEqual(c.execute("PRAGMA foreign_key_check").fetchall(), [], f)
            c.close()
    def test_every_row_loads_into_the_native_files(self):
        for f in ("icm_schema_sqlite.sql", "icm_schema_sqlite_with_forms.sql"):
            c = schema(f); rep = load_native(c, DATA)
            self.assertEqual(rep["foreign_key_check"], [], f)
            self.assertEqual(rep["name_only_detour_routes"], ["I95N17-20Pine/13-22", "I95N22-33MA"], f)
            for t, n in (("route_segment", 101), ("decision", 14009), ("sign_detail", 3539), ("signal_detail", 6850), ("trailblazer", 222)):
                self.assertEqual(c.execute(f"select count(*) from {t}").fetchone()[0], n, (f, t))
            self.assertEqual(c.execute("select am_peak_start from route_segment where segment_id='DMI40E306-309'").fetchone()[0], "05:00")
            c.close()

class EngineAgreesWithView(unittest.TestCase):
    """For every 61st real decision (230 of 14,009), the engine with that decision's time of day and day type, and the native view for
    that decision, give the same alternate route, sign IDs and signal IDs. 'None'/'none' must be no response in the engine."""
    @classmethod
    def setUpClass(cls):
        cls.c = schema("icm_schema_sqlite.sql"); load_native(cls.c, DATA)
    @classmethod
    def tearDownClass(cls):
        cls.c.close()
    def test_sample(self):
        segs = {s.DecisionMatrixId: s for s in M.segments}; tod, day = E.time_of_day, E.day_type; checked = 0
        try:
            for d in M.decisions[::61]:
                s = segs[d["DecisionMatrixId"]]
                E.time_of_day = lambda *a, _t=d["TimeOfDay"]: _t; E.day_type = lambda *a, _d=d["DayOfWeek"]: _d
                r = M.resolve(s.DMSections, s.Direction, s.label, d["LanesClosed"], d["ExpectedDurationMinutes"], d["QueueThresholdMet"], dt.datetime(2026, 12, 1, 12))
                if r["decision"]["ID"] != d["ID"]: continue          # a repeated eight-way key: the engine answers with the first row
                v = self.c.execute("select detour_route, sign_id, signal_id from response_detail where decision_id=?", (int(d["ID"]),)).fetchall()
                self.assertEqual({x[0] for x in v}, {d["AltDetourRoute"]})
                if d["AltDetourRoute"].casefold() == "none":
                    self.assertEqual(r["status"], "no_icm_response")
                else:
                    self.assertEqual(r["status"], "response")
                    self.assertEqual({x[1] for x in v} - {None}, {g.get("SignID") for g in r["signs"]})
                    self.assertEqual({x[2] for x in v} - {None}, {g.get("SignalID") for g in r["signals"]})
                checked += 1
        finally:
            E.time_of_day, E.day_type = tod, day
        self.assertGreater(checked, 200)

class Facts(unittest.TestCase):
    def test_real_lookup_end_to_end(self):
        r = M.resolve("I-40", "EB", "306-309", "1", ">0.5-2< hours", "No", dt.datetime(2026, 12, 1, 2, 0))
        self.assertEqual((r["TimeOfDay"], r["DayOfWeek"]), ("Overnight", "Weekday"))
        self.assertIn(r["status"], ("response", "no_icm_response"))
    def test_labels(self):
        self.assertEqual(M.routes(), ["I-26", "I-40", "I-85", "I-95"])
        self.assertEqual({d["ExpectedDurationMinutes"] for d in M.decisions}, {"<0.5 hour", ">0.5-2< hours", ">2 hours"})
        self.assertEqual({d["QueueThresholdMet"] for d in M.decisions}, {"Yes", "No", "-"})
    def test_record_937_is_not_in_the_matrix(self):
        for mm in (295, 296, 297): self.assertEqual(M.find_segment("I-40", "WB", mm), [])
        self.assertNotIn("I40W297-295", M.alt)
    def test_known_defects_still_there(self):
        self.assertEqual(sum(d["AltDetourRoute"] == "none" for d in M.decisions), 1080)
        self.assertEqual([s.label for s in M.find_segment("I-40", "EB", 312.5)], ["312-313", "312-319"])

if __name__ == "__main__":
    unittest.main()
