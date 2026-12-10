"""Tests for icm_matrix.py. Fixtures are INVENTED (route 'T1', labels, windows) - they exercise rules, not real data.
The expected values come from reading the original VBA; none were produced by running the Access file."""
import datetime as dt, unittest
from icm_matrix import *

SEG = Segment("S1","T1","EB","10","14","Is the queue past mile 8?")
SEG2 = Segment("S2","T1","EB","14","18")
def D(**k):
    b=dict(DecisionMatrixId="S1",LanesClosed="1",LanesOpen="2",ExpectedDurationMinutes=">0.5-2< hours",
           QueueThresholdMet="No",TimeOfDay="Overnight",DayOfWeek="Weekday",AltDetourRoute="ROUTE A",
           SignScenario="SIGN1",SigTimingActionSet="Heavy Plan",CTBScenario="CTB1",BasisOfDecision="fixture")
    b.update(k); return b
M = Matrix([SEG,SEG2],[D(), D(TimeOfDay="AM Peak",AltDetourRoute="None"), D(TimeOfDay="PM Peak",SignScenario="MISSING")],
    alt_routes=[{"AltDetourRoute":"ROUTE A","TurnByTurn":"fixture","CCTV":"cam"}],
    signs=[{"SignScenario":"SIGN1","SignID":"A"},{"SignScenario":"SIGN1","SignID":"B"}],
    signals=[{"SigTimingActionSet":"Heavy Plan","Special Signal Notes":"note"}],
    ctb=[{"CTBScenario":"CTB1","CTB":"x"}])
t=lambda hhmm,dur: time_of_day(parse_hhmm(hhmm),dur,SEG)

class T(unittest.TestCase):
    def test_duration(self):
        self.assertEqual([duration_minutes(x) for x in ("<0.5 hour",">0.5-2< hours","anything else")],[30,90,120])
    def test_time_of_day(self):
        for hhmm,dur,exp in [("07:00",30,"AM Peak"),("04:00",90,"AM Peak"),   # starts before AM peak, overlaps it
                             ("02:00",30,"Overnight"),("12:00",30,"Off Peak Day"),("14:00",90,"PM Peak"),
                             ("09:30",30,"AM Peak"),("09:31",30,"Off Peak Day"),("19:30",30,"PM Peak"),
                             ("19:31",30,"Off Peak Evening"),("22:00",30,"Off Peak Evening"),
                             ("22:01",30,"Overnight"),("23:30",120,"Overnight"),("21:30",120,"Off Peak Evening")]:
            self.assertEqual(t(hhmm,dur),exp,(hhmm,dur))
    def test_day(self):
        self.assertEqual(day_type(dt.date(2026,11,3)),"Weekday")
        self.assertEqual(day_type(dt.date(2026,11,7)),"Weekend")
        self.assertEqual(day_type(dt.date(2026,11,3),True),"Weekend")
    def test_recheck(self):
        self.assertEqual(recheck_events(90,4),[(30,"update_request"),(60,"update_request"),(90,"surpassed"),(120,"surpassed")])
    def test_cascade(self):
        self.assertEqual(M.routes(),["T1"]); self.assertEqual(M.directions("T1"),["EB"])
        self.assertEqual(M.segment_labels("T1","EB"),["10-14","14-18"])
        self.assertEqual(M.lanes_closed_options(SEG),["1"]); self.assertEqual(M.lanes_open(SEG,"1"),"2")
        self.assertEqual(M.threshold_options(SEG,"1",">0.5-2< hours"),["No"])
    def test_resolve_response(self):
        r=M.resolve("T1","EB","10-14","1",">0.5-2< hours","No",dt.datetime(2026,11,3,2,0))
        self.assertEqual(r["status"],"response"); self.assertEqual(r["TimeOfDay"],"Overnight")
        self.assertEqual(len(r["signs"]),2); self.assertEqual(r["special_signal_notes"],["note"])
    def test_none_means_no_response(self):
        r=M.resolve("T1","EB","10-14","1",">0.5-2< hours","No",dt.datetime(2026,11,3,7,0))
        self.assertEqual(r["status"],"no_icm_response")
    def test_missing_detail_keeps_decision(self):
        r=M.resolve("T1","EB","10-14","1",">0.5-2< hours","No",dt.datetime(2026,11,3,16,0))
        self.assertEqual(r["status"],"response"); self.assertEqual(r["signs"],[])
    def test_no_match(self):
        self.assertEqual(M.resolve("T1","EB","10-14","1",">0.5-2< hours","No",dt.datetime(2026,11,3,12,0))["status"],"no_matching_decision")
        self.assertEqual(M.resolve("T1","EB","99-99","1","x","No",dt.datetime(2026,11,3,12,0))["status"],"no_segment")
    def test_find_segment_shared_boundary(self):
        self.assertEqual([s.label for s in M.find_segment("T1","EB",14)],["10-14","14-18"])  # both shown, not resolved
        self.assertEqual([s.label for s in M.find_segment("T1","EB",12)],["10-14"])
        self.assertEqual(M.find_segment("T1","WB",12),[])
    def test_find_segment_refuses_lrs(self):
        # 2026-11-05: an LRS measure compared with signed-marker ranges would pick a plausible but wrong segment. It is refused, not compared.
        with self.assertRaises(ValueError): M.find_segment("T1","EB",12.28,mm_system="lrs")
        self.assertEqual([s.label for s in M.find_segment("T1","EB",12,mm_system="signed")],["10-14"])
unittest.main(verbosity=0)
