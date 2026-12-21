"""ICM decision-matrix engine: a portable restatement of the behavior recovered from
Training_ICM_Response_Database_Frontend_New.accdb (VBA modules frmInput, frmOutput, Table Snapshots and the
queries qryOutput / qryInput). It holds no data. Rows are loaded from CSVs whose headers are the original
Access field names, so a rebuilt backend and the original stay interchangeable.

Provenance of each rule is noted as [VBA:<module>] or [QRY:<query>] (read from source, not run in Access),
[ASSUMED] where the source is silent, or [ADDED] where this module goes beyond the original.
Standard library only.
"""
from __future__ import annotations
import csv, datetime as dt
from dataclasses import dataclass, field

# ---------------------------------------------------------------- signed-number jumps
# [ADDED 2026-12-04, ledger L42] Where a route's signed mile markers jump, a segment whose BeginMM-EndMM range spans the
# jump covers only its two ends, not the numbers in between, which belong to other stretches of the route.
# I-26: going south through Asheville the exits run 3B, 3A, 2, 1C, 1B (the I-240 numbering), then 31B, 31A at I-40
# (Wikipedia, "Interstate 26 in North Carolina", read 2026-12-04). The backend's DMI26E1-31 / DMI26W31-1 run from exit 1B
# to exit 31, while I-26 MM 2-30 are in west Asheville, Weaverville and Madison County. So 2 <= MM < 31 is outside them.
# MM 1 to 2 still matches (exits 1B and 1C; where 1C lies against the segment start is APPROXIMATE). Every other
# backend segment spans 9 miles or less (the longest, I-26 EB 44-53, has exit 49 inside) on a stretch numbered
# without a jump (checked 2026-12-04).
NUMBERING_JUMPS = {"I-26": [(2.0, 31.0)]}   # route -> [(first number skipped, number the route resumes at)]

def in_numbering_jump(route, lo, hi, mm) -> bool:
    """True when mm lies in a jump of route's signed numbers that the range lo-hi spans, so lo-hi does not cover it."""
    return any(lo <= a and hi >= b and a <= mm < b for a, b in NUMBERING_JUMPS.get(route, ()))

# ---------------------------------------------------------------- time helpers
def parse_hhmm(s) -> int:
    """'05:00' -> minutes since midnight. Accepts int minutes.
    [ADDED 2026-12-03] Also accepts an Access time exported as a date-time on Access's zero date, e.g.
    '1899-12-30T05:00:00.000Z' (how the real backend's tblDMRoutes times come out of extract_accdb.mjs): the time part is used."""
    if isinstance(s, int):
        return s
    s = s.strip()
    if "T" in s:
        s = s.split("T", 1)[1]
    h, m = s.split(":")[:2]
    return int(h) * 60 + int(m)

# ---------------------------------------------------------------- rules
def duration_minutes(label: str) -> int:
    """[VBA:frmInput.cmbThersholdMetQues_AfterUpdate] Duration is a bucket label, not a number.
    The label for the third bucket is not in the code (any other value counts as 120)."""
    if label == "<0.5 hour":
        return 30
    if label == ">0.5-2< hours":
        return 90
    return 120

@dataclass
class Segment:
    """One tblDMRoutes row."""
    DecisionMatrixId: str
    DMSections: str          # route, e.g. 'I40'
    Direction: str           # e.g. 'EB'
    BeginMM: str
    EndMM: str
    QueueThresholdQuestion: str = ""
    AmPeakStart: str = "05:00"; AmPeakEnd: str = "09:30"
    PmPeakStart: str = "15:00"; PmPeakEnd: str = "19:30"
    OvernightStart: str = "22:00"
    HeavyTowing: str = ""; LightTowing: str = ""
    Lanes: str = ""; DMSpecialNotes: str = ""
    extra: dict = field(default_factory=dict)

    @property
    def label(self) -> str:                      # [QRY:qryOutput] BeginMM & "-" & EndMM
        return f"{self.BeginMM}-{self.EndMM}"

def time_of_day(start_min: int, duration_min: int, seg: Segment) -> str:
    """[VBA:frmInput.cmbThersholdMetQues_AfterUpdate] Per-segment windows, tested in this order.
    The window is [start, start+duration]; minutes past 1440 stand for 'the next day', which in the original
    (a time-only Date plus DateAdd) also compares greater than any same-day time."""
    am_s, am_e = parse_hhmm(seg.AmPeakStart), parse_hhmm(seg.AmPeakEnd)
    pm_s, pm_e = parse_hhmm(seg.PmPeakStart), parse_hhmm(seg.PmPeakEnd)
    on_s = parse_hhmm(seg.OvernightStart)
    end = start_min + duration_min
    if start_min <= am_e and end >= am_s:        # any overlap with AM peak
        return "AM Peak"
    if start_min <= pm_e and end >= pm_s:        # any overlap with PM peak
        return "PM Peak"
    if am_e < start_min < pm_s:
        return "Off Peak Day"
    if pm_e < start_min <= on_s:
        return "Off Peak Evening"
    return "Overnight"

def day_type(date: dt.date, weekend_override: bool = False) -> str:
    """[VBA:frmInput.Update_Date_Time_DayOfWeek] Sat/Sun or operator override -> Weekend. No holiday logic."""
    return "Weekend" if weekend_override or date.weekday() >= 5 else "Weekday"

def recheck_events(expected_duration_min: int, ticks: int = 6, tick_min: int = 30):
    """[VBA:frmOutput.Form_Timer] Each tick adds 30 min; before the expected duration -> 30-minute update
    request, at/after it -> 'surpassed' (ask whether to rerun). The tick length in the original is a form
    property that was not decoded [ASSUMED 30]."""
    out, elapsed = [], 0
    for _ in range(ticks):
        elapsed += tick_min
        out.append((elapsed, "surpassed" if elapsed >= expected_duration_min else "update_request"))
    return out

# ---------------------------------------------------------------- matrix
DECISION_KEYS = ("LanesClosed", "ExpectedDurationMinutes", "QueueThresholdMet", "TimeOfDay", "DayOfWeek")

class Matrix:
    def __init__(self, segments, decisions, alt_routes=(), signs=(), signals=(), ctb=()):
        self.segments = list(segments)                       # list[Segment]
        self.decisions = [dict(d) for d in decisions]        # tblDMRouteDecisions rows
        self.alt = {r["AltDetourRoute"]: r for r in alt_routes}
        self.signs = {}
        for r in signs:                                      # a scenario can span several signs
            self.signs.setdefault(r["SignScenario"], []).append(r)
        self.signals = {}
        for r in signals:
            self.signals.setdefault(r["SigTimingActionSet"], []).append(r)
        self.ctb = {}                                         # [ADDED 2026-12-03] the real tblCTB holds several rows
        for r in ctb:                                         # per scenario (one per trailblazer), like signs
            self.ctb.setdefault(r["CTBScenario"], []).append(r)

    # --- cascading choices (each choice narrows the next) [VBA:frmInput.*_AfterUpdate]
    def routes(self):
        return _distinct(s.DMSections for s in self.segments)
    def directions(self, route):
        return _distinct(s.Direction for s in self.segments if s.DMSections == route)
    def segment_labels(self, route, direction):
        return _distinct(s.label for s in self.segments if s.DMSections == route and s.Direction == direction)
    def segment(self, route, direction, label):
        m = [s for s in self.segments if (s.DMSections, s.Direction, s.label) == (route, direction, label)]
        return m[0] if m else None                           # original: 'first value, there should be one'
    def _dec(self, seg, **where):
        # [ADDED 2026-12-03] Access compares text case-insensitively and numbers by value. The real data needs both
        # (it stores 'none' beside 'None', and LanesClosed is a Double). _same() does what Access does.
        return [d for d in self.decisions if _same(d["DecisionMatrixId"], seg.DecisionMatrixId)
                and all(_same(d.get(k), v) for k, v in where.items())]
    def lanes_closed_options(self, seg):
        return _distinct(d["LanesClosed"] for d in self._dec(seg))
    def lanes_open(self, seg, lanes_closed):
        r = self._dec(seg, LanesClosed=lanes_closed)
        return r[0]["LanesOpen"] if r else ""
    def duration_options(self, seg, lanes_closed):
        return _distinct(d["ExpectedDurationMinutes"] for d in self._dec(seg, LanesClosed=lanes_closed))
    def threshold_options(self, seg, lanes_closed, duration):
        return _distinct(d["QueueThresholdMet"] for d in self._dec(
            seg, LanesClosed=lanes_closed, ExpectedDurationMinutes=duration))

    # --- [ADDED] locate a segment from a located incident: route + direction + signed mile marker.
    def find_segment(self, route, direction, mm, inclusive=True, mm_system="signed"):
        """The original makes the operator pick a segment from a list. Whether segment ends are inclusive is
        not stated anywhere [ASSUMED inclusive]. Returns every match so a boundary shared by two segments is
        visible rather than silently resolved. Assumes MM values are numeric text.

        Mile-marker system [ADDED 2026-11-05]: NCDOT has two, and a value from one compared with a range in the other
        gives a plausible-looking wrong segment. The signed marker is what is printed on the road and in device names;
        the LRS measure (BeginMp1/EndMp1) restarts at 0 in each county and differs from the signed marker by an amount that
        drifts (measured ~0.7 mi by MM 21 on I-77 SB). The matrix rows are not available, so which system BeginMM/EndMM use
        is ASSUMED signed (they are labels operators read off the road); check that against the real rows when they exist.
        mm_system must be stated: 'signed' (the default) or 'lrs'. 'lrs' is refused rather than compared, because there is
        no valid comparison; convert with locate.py (device anchor) first."""
        if mm_system != "signed":
            raise ValueError("find_segment compares signed mile markers only; got mm_system=%r. Convert an LRS measure to a "
                             "signed marker with locate.py (device anchor) before looking up a segment." % (mm_system,))
        out = []
        for s in self.segments:
            if (s.DMSections, s.Direction) != (route, direction):
                continue
            lo, hi = sorted((float(s.BeginMM), float(s.EndMM)))
            if (lo <= mm <= hi) if inclusive else (lo < mm < hi):
                if not in_numbering_jump(route, lo, hi, mm):
                    out.append(s)
        return out

    # --- the lookup [QRY:qryOutput]: all eight conditions must match
    def resolve(self, route, direction, label, lanes_closed, duration, threshold_met,
                when: dt.datetime, weekend_override=False):
        seg = self.segment(route, direction, label)
        if seg is None:
            return {"status": "no_segment"}
        start = when.hour * 60 + when.minute
        tod = time_of_day(start, duration_minutes(duration), seg)
        day = day_type(when.date(), weekend_override)
        rows = self._dec(seg, LanesClosed=lanes_closed, ExpectedDurationMinutes=duration,
                         QueueThresholdMet=threshold_met, TimeOfDay=tod, DayOfWeek=day)
        base = {"segment": seg, "TimeOfDay": tod, "DayOfWeek": day,
                "queue_question": seg.QueueThresholdQuestion,
                "expected_minutes": duration_minutes(duration),
                "rechecks": recheck_events(duration_minutes(duration))}
        if not rows:
            return {**base, "status": "no_matching_decision"}   # the original shows an empty output
        d = rows[0]
        alt = d.get("AltDetourRoute")
        # [VBA:frmOutput.Form_Open] A route named 'None' means no ICM response.
        if _same(alt, "None"):                           # [ADDED 2026-12-03] the data also stores lowercase none
            return {**base, "status": "no_icm_response", "decision": d,
                    "message": "No ICM response necessary, follow typical Incident Management "
                               "Standard Operating Procedures"}
        # Detail tables are right-joined from the decision: a missing detail does not drop the decision.
        signals = self.signals.get(d.get("SigTimingActionSet"), [])
        # [QRY:qrySignalNotes] notes shown only when present and the set name contains 'heav' or 'mod'.
        name = (d.get("SigTimingActionSet") or "").lower()
        notes = [s["Special Signal Notes"] for s in signals
                 if s.get("Special Signal Notes") and ("heav" in name or "mod" in name)]
        return {**base, "status": "response", "decision": d, "extra_matches": len(rows) - 1,
                "alt_route": self.alt.get(alt), "signs": self.signs.get(d.get("SignScenario"), []),
                "signals": signals, "special_signal_notes": notes,
                "ctb": self.ctb.get(d.get("CTBScenario"), []),
                "heavy_towing": seg.HeavyTowing, "light_towing": seg.LightTowing,
                "basis": d.get("BasisOfDecision")}

def _same(a, b) -> bool:
    """Equality as Access compares: numbers by value ('1' == '1.0'), text without regard to case or outer spaces."""
    a, b = "" if a is None else str(a).strip(), "" if b is None else str(b).strip()
    try:
        return float(a) == float(b)
    except ValueError:
        return a.casefold() == b.casefold()

def _distinct(it):
    seen, out = set(), []
    for x in it:
        if x not in seen:
            seen.add(x); out.append(x)
    return out

# ---------------------------------------------------------------- CSV loading (Access field names as headers)
def _rows(path):
    with open(path, newline="", encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))

def load_dir(path):
    """Expects tblDMRoutes.csv and tblDMRouteDecisions.csv; the others are optional."""
    import os
    def opt(n):
        p = os.path.join(path, n + ".csv")
        return _rows(p) if os.path.exists(p) else []
    segs = []
    seg_fields = set(Segment.__dataclass_fields__) - {"extra"}
    for r in _rows(os.path.join(path, "tblDMRoutes.csv")):
        kw = {k: v for k, v in r.items() if k in seg_fields and v != ""}
        s = Segment(**kw); s.extra = {k: v for k, v in r.items() if k not in seg_fields}
        segs.append(s)
    return Matrix(segs, _rows(os.path.join(path, "tblDMRouteDecisions.csv")),
                  opt("tblAltDetourRouteInfo"), opt("tblSignDetails"), opt("tblSignalDetails"), opt("tblCTB"))
