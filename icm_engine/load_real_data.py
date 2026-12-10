"""Load the real ICM rows (data/*.csv, extracted 2026-12-04 from ICM Response Database_Backend.accdb, phone numbers removed) into a
SQLite connection built from one of the four schema files. Standard library only.

  load_access(con, data_dir)   for icm_schema.sql / icm_schema_with_forms.sql (Access names, loaded as they are)
  load_native(con, data_dir)   for icm_schema_sqlite.sql / icm_schema_sqlite_with_forms.sql (headers mapped through access_column_map)

Both return a report. What the native loader does beyond renaming, each stated in the report:
  * '' becomes NULL.
  * Access times ('1899-12-30T05:00:00.000Z') become 'HH:MM', the form the native CHECKs and the engine read.
  * Attachment columns (MapAttach, AttachADR_Map) are left NULL: the CSVs carry only file names and sizes, and the bytes are not in the project
    (data/attachments.tsv lists them).
  * Parents first. The name tables (sign_scenario, signal_action_set, trailblazer_scenario) get every distinct name used by the detail rows
    or the decisions. A decision that names a detour route with no row in tblAltDetourRouteInfo gets a name-only detour_route row, so the
    foreign key holds. Those names are listed under 'name_only_detour_routes'. Access right-joins them, so it shows such a decision with empty details."""
import csv, os, sqlite3

TABLES = ["tblDMRoutes", "tblAltDetourRouteInfo", "tblSignDetails", "tblSignalDetails", "tblCTB", "tblDMRouteDecisions"]
ATTACH = {("tblDMRoutes", "MapAttach"), ("tblAltDetourRouteInfo", "AttachADR_Map")}

def rows(data_dir, table):
    with open(os.path.join(data_dir, table + ".csv"), encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))

def _hhmm(v):
    return v.split("T", 1)[1][:5] if isinstance(v, str) and v.startswith("1899-12-30T") else v

def load_access(con, data_dir):
    rep = {}
    for t in TABLES:
        rs = rows(data_dir, t); have = [r[1] for r in con.execute(f'PRAGMA table_info("{t}")')]
        cs = [c for c in rs[0] if c in have]
        con.executemany(f'INSERT INTO "{t}" ({",".join(chr(34) + c + chr(34) for c in cs)}) VALUES ({",".join("?" * len(cs))})',
                        [[None if (t, c) in ATTACH or r[c] == "" else r[c] for c in cs] for r in rs])
        rep[t] = len(rs)
    con.commit(); return rep

def load_native(con, data_dir):
    cmap = {(a, c): (nt, nc) for a, c, nt, nc in con.execute("select access_table, access_column, native_table, native_column from access_column_map")}
    data = {t: rows(data_dir, t) for t in TABLES}
    dec = data["tblDMRouteDecisions"]
    def names(*pairs):
        return sorted({r[c] for t, c in pairs for r in data[t] if r[c] != ""})
    con.executemany("INSERT OR IGNORE INTO sign_scenario VALUES (?)", [(n,) for n in names(("tblSignDetails", "SignScenario"), ("tblDMRouteDecisions", "SignScenario"))])
    con.executemany("INSERT OR IGNORE INTO signal_action_set VALUES (?)", [(n,) for n in names(("tblSignalDetails", "SigTimingActionSet"), ("tblDMRouteDecisions", "SigTimingActionSet"))])
    con.executemany("INSERT OR IGNORE INTO trailblazer_scenario VALUES (?)", [(n,) for n in names(("tblCTB", "CTBScenario"), ("tblDMRouteDecisions", "CTBScenario"))])
    rep = {}
    for t in TABLES:
        rs = data[t]; cols = list(rs[0]); nt = cmap[(t, cols[0])][0]
        verb = "INSERT OR REPLACE" if t == "tblAltDetourRouteInfo" else "INSERT"      # a real 'None' row would replace the seeded one
        con.executemany(f'{verb} INTO {nt} ({",".join(cmap[(t, c)][1] for c in cols)}) VALUES ({",".join("?" * len(cols))})',
                        [[None if (t, c) in ATTACH or r[c] == "" else _hhmm(r[c]) for c in cols] for r in rs])
        rep[t] = len(rs)
        if t == "tblAltDetourRouteInfo":
            have = {r[0].casefold() for r in con.execute("select detour_route from detour_route")}
            stub = sorted({r["AltDetourRoute"] for r in dec if r["AltDetourRoute"] and r["AltDetourRoute"].casefold() not in have})
            con.executemany("INSERT INTO detour_route (detour_route) VALUES (?)", [(n,) for n in stub])
            rep["name_only_detour_routes"] = stub
    con.commit()
    rep["foreign_key_check"] = con.execute("PRAGMA foreign_key_check").fetchall()
    return rep
