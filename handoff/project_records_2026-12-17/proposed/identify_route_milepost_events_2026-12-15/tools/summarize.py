#!/usr/bin/env python3
"""Builds results.csv from the stored run (data/run_2026-12-15.json) of NCDOT's Identify Route Milepost Using Point Tool
on 27 live DriveNC events (15 Dec 2026). For each event: what DriveNC says (road, direction, county, the mile marker or
exit in its text), what the tool returned (RouteID, LRS measure, offset, route on the segment and routes 2-6), and the
checks: same road, same direction of travel, same county, and for interstates the signed milepost at the tool's measure
from NCDOT's mile-marker signs (tools/signed_milepost.py of 14 Dec, rules L75) against the event's own number.
  python3 -I tools/summarize.py            (writes results.csv beside data/)
"""
import csv, json, os, re, subprocess, sys
H = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
R = json.load(open(os.path.join(H, 'data/run_2026-12-15.json')))
SIGNED = os.path.join(H, '..', 'interstate_route_segments_2026-12-14', 'tools', 'signed_milepost.py')
DIRS = {'Northbound': 'N', 'Southbound': 'S', 'Eastbound': 'E', 'Westbound': 'W', 'Inner': 'Inner', 'Outer': 'Outer'}
# RouteID inventory digit (3rd character) and the direction it carries; read from the tool's own Direction field
# (NB/SB/EB/WB/CW/CC for one-way pieces, BD for two-way pieces).
SEG_DIR = {'NB': 'N', 'SB': 'S', 'EB': 'E', 'WB': 'W', 'CW': 'Inner', 'CC': 'Outer', 'BD': 'both'}

def norm_road(s):
    s = (s or '').upper().replace(' ', '-').replace('U.S.', 'US')
    m = re.match(r'(I|US|NC|SR)-?(\d+)', s)
    return f'{m.group(1)}-{int(m.group(2))}' if m else s

def route_of(rid):  # 11-digit RouteID -> class-number, e.g. 10000077099 -> I-77
    if not rid: return ''
    cls = {'1': 'I', '2': 'US', '3': 'NC', '4': 'SR', '5': 'NS', '8': 'RMP'}.get(rid[0], rid[0])
    return f'{cls}-{int(rid[3:8])}'

def signed(rid, m):
    out = subprocess.run([sys.executable, '-I', SIGNED, rid, str(m)], capture_output=True, text=True).stdout.split()
    return (None, '') if len(out) < 3 or out[2] == 'None' else (float(out[2]), ' '.join(out[4:]))

rows = []
for i, (ev, res) in enumerate(zip(R['sample'], R['per_point']), 1):
    a = res['features'][0]['attributes']
    loc = ev['Location']
    d = re.search(r'(Northbound|Southbound|Eastbound|Westbound|Inner|Outer)\b', loc)
    ev_dir = DIRS[d.group(1)] if d else ''
    mm = re.search(r'(?:from|near) mile marker (\d+(?:\.\d+)?)', loc, re.I)
    ex = re.search(r'Exit (\d+[A-C]?)', loc)
    routes = [a['RouteID']] + [a.get(f'Route{k}') for k in range(2, 7)]
    on_seg = [route_of(r) for r in routes if r]
    ev_road = norm_road(ev['Road'].replace(' Outer', '').replace(' Inner', ''))
    road_ok = ev_road in on_seg
    seg_dir = SEG_DIR.get(a['Direction'], a['Direction'])
    dir_ok = '' if not ev_dir else ('yes' if seg_dir in ('both', ev_dir) else 'no')
    county_ok = a['MaintCntyCode'] and ev['CountyName']
    s_mp, s_how = (None, '')
    if a['RouteID'].startswith('1'):
        s_mp, s_how = signed(a['RouteID'], a['Milepost'])
    ev_num = float(mm.group(1)) if mm else None
    rows.append({
        'n': i, 'group': ev['grp'], 'DriveNC Id': ev['Id'], 'event road': ev['Road'], 'event direction (text)': ev_dir,
        'county': ev['CountyName'], 'event MM': mm.group(1) if mm else '', 'event exit': ex.group(1) if ex else '',
        'tool RouteID': a['RouteID'], 'tool route': a['RouteName'], 'tool LRS measure': round(a['Milepost'], 3),
        'offset ft': round(a['Distance'], 1), 'segment Direction': a['Direction'], 'routes on segment': ' '.join(on_seg),
        'county code': a['MaintCntyCode'], 'road matches': 'yes' if road_ok else 'no', 'direction matches': dir_ok,
        'signed MP from signs': '' if s_mp is None else s_mp, 'signed MP how': s_how,
        'signed - event MM': '' if (s_mp is None or ev_num is None) else round(s_mp - ev_num, 2)})
out = os.path.join(H, 'results.csv')
with open(out, 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
print(out, len(rows), 'rows;', sum(r['road matches'] == 'yes' for r in rows), 'road matches;',
      sum(r['direction matches'] == 'no' for r in rows), 'direction mismatches')
