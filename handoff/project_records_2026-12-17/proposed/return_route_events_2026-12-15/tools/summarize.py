#!/usr/bin/env python3
"""Builds results.csv from the stored run (data/run_2026-12-15.json) of NCDOT's Return Route Tool and Identify Route
Milepost Using Point Tool on the 27 DriveNC events of the 15 Dec Identify test (../identify_route_milepost_events_2026-12-15).

For each event it recomputes, offline, from the stored geometry:
  1. the event pin's distance to every part of the named route that Return Route returned for the event's county
     (State Plane 2264 feet, planar), and the LRS measure (M) where the pin projects onto each part;
  2. which part to use: among parts within 200 ft, the one whose snapped Identify answer has the event's direction
     (or a two-way BD piece); otherwise the nearest part;
  3. the official RouteID and milepost from Identify Route Milepost run on that snapped point, and whether its milepost
     equals the Return Route M at that point;
  4. for interstates, the signed milepost from NCDOT's mile-marker signs (signed_milepost.py of 14 Dec, rules L75)
     against the event's own mile marker;
and sets it beside the 15 Dec Identify-only answer for the same pin.
  python3 -I tools/summarize.py            (writes results.csv beside data/)
"""
import csv, json, math, os, subprocess, sys
H = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
R = json.load(open(os.path.join(H, 'data/run_2026-12-15.json')))
L92 = list(csv.DictReader(open(os.path.join(H, '..', 'identify_route_milepost_events_2026-12-15', 'results.csv'))))
SIGNED = os.path.join(H, '..', 'interstate_route_segments_2026-12-14', 'tools', 'signed_milepost.py')
ON_ROAD_FT = 100    # Identify Route Milepost's own search radius is 90-110 ft (L92); a pin farther than this from the
                    # named road is not on it, so it is reported, not snapped silently
CARRIAGEWAY_FT = 200  # parts this close to the pin are both carriageways of one road and are each identified
SEG_DIR = {'NB': 'N', 'SB': 'S', 'EB': 'E', 'WB': 'W', 'CW': 'Inner', 'CC': 'Outer'}

def near_on_path(path, x, y):
    best = None
    for a, b in zip(path, path[1:]):
        dx, dy = b[0] - a[0], b[1] - a[1]; l2 = dx * dx + dy * dy
        t = 0 if not l2 else max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2))
        px, py = a[0] + t * dx, a[1] + t * dy; d = math.hypot(x - px, y - py)
        if best is None or d < best[0]:
            best = (d, px, py, a[2] + t * (b[2] - a[2]))
    return best

def route_of(rid):
    cls = {'1': 'I', '2': 'US', '3': 'NC', '4': 'SR', '5': 'NS', '8': 'RMP'}.get(rid[0], rid[0])
    return f'{cls}-{int(rid[3:8])}'

def signed(rid, m):
    out = subprocess.run([sys.executable, '-I', SIGNED, rid, str(m)], capture_output=True, text=True).stdout.split()
    return None if len(out) < 3 or out[2] == 'None' else float(out[2])

rows = []
for ev, pin, old in zip(R['events'], R['pins'], L92):
    n, county, cls, num = ev; _, x, y, old_rid, old_m = pin
    assert int(old['n']) == n and old['tool RouteID'] == old_rid
    job = R['return_route']['|'.join([county, cls, str(num)])]
    f = job['res']['value']['features'][0]
    parts = []
    for i, path in enumerate(f['geometry']['paths']):
        d, px, py, m = near_on_path(path, x, y)
        parts.append({'i': i, 'd': d, 'm': m, 'snap': R['snapped_identify'].get(f'{n}:{i}')})
    parts.sort(key=lambda p: p['d'])
    want = old['event direction (text)']
    close = [p for p in parts if p['d'] <= CARRIAGEWAY_FT and p['snap'] and p['snap'].get('a')]
    pick = next((p for p in close if want and SEG_DIR.get(p['snap']['a']['Direction']) == want), None) \
        or next((p for p in close if p['snap']['a']['Direction'] == 'BD'), None) or parts[0]
    a = (pick['snap'] or {}).get('a') or {}
    on_road = parts[0]['d'] <= ON_ROAD_FT
    rid = a.get('RouteID', ''); mp = a.get('Milepost')
    s_mp = signed(rid, mp) if rid.startswith('1') and on_road else None
    ev_mm = float(old['event MM']) if old['event MM'] else None
    if not on_road: verdict = f'pin is {parts[0]["d"]:,.0f} ft from {f["attributes"]["RouteName"].strip()} in {county}: not placed'
    elif old['road matches'] == 'yes' and old['direction matches'] != 'no': verdict = 'same as Identify alone'
    else: verdict = 'corrected: Identify alone gave ' + (old['tool route'] + ' ' + old['segment Direction'])
    rows.append({
        'n': n, 'DriveNC Id': old['DriveNC Id'], 'event road': old['event road'], 'event direction (text)': want,
        'county': county, 'event MM': old['event MM'], 'Return Route request': f'{cls} {num} Normal Route',
        'parts returned': len(f['geometry']['paths']), 'Shape_Length ft': round(f['attributes']['Shape_Length']),
        'pin to named route ft': round(parts[0]['d'], 1), 'other carriageway ft': round(parts[1]['d'], 1) if len(parts) > 1 and parts[1]['d'] <= CARRIAGEWAY_FT else '',
        'part used': pick['i'], 'part distance ft': round(pick['d'], 1), 'Return Route M at snap': round(pick['m'], 3),
        'Identify on snap RouteID': rid, 'route': route_of(rid) if rid else '', 'Direction': a.get('Direction', ''),
        'Identify milepost': round(mp, 3) if mp is not None else '', 'offset of snap ft': round(a.get('Distance', 0), 2) if a else '',
        'M equals milepost': '' if mp is None else ('yes' if abs(mp - pick['m']) < 0.0005 else f'no ({mp - pick["m"]:+.3f})'),
        'Identify alone (15 Dec)': f'{old["tool route"]} {old["segment Direction"]} {old["tool LRS measure"]}',
        'signed MP from signs': '' if s_mp is None else s_mp, 'signed - event MM': '' if s_mp is None or ev_mm is None else round(s_mp - ev_mm, 2),
        'verdict': verdict})
out = os.path.join(H, 'results.csv')
with open(out, 'w', newline='') as fh:
    w = csv.DictWriter(fh, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
print(f'{len(rows)} rows -> {out}')
for r in rows: print(r['n'], r['event road'], r['pin to named route ft'], r['route'], r['Direction'], r['Identify milepost'], r['M equals milepost'], r['signed MP from signs'], r['event MM'], '|', r['verdict'])
