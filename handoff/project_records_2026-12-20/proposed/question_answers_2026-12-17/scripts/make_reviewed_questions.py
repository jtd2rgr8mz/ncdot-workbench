"""Write workbench/data/reviewed_questions.json: the 36 deciding questions of the 1.9.7 leading courses that Claude
settled on aerial imagery on 15 Dec 2026 (ledger L89), keyed by the road pieces they name (RouteID and measures), so a
graph loaded from any source finds them. Input: proposed/claude_review_2026-12-15/outputs/lead_questions_1.9.7.json.
Usage: python3 make_reviewed_questions.py <knowledge folder>"""
import json, sys, os
K = sys.argv[1]
L = json.load(open(os.path.join(K, "proposed/claude_review_2026-12-15/outputs/lead_questions_1.9.7.json")))
r4 = lambda x: "%.4f" % x
piece = lambda e: e["rid"] + ":" + r4(e["mp0"]) + "-" + r4(e["mp1"])
out = []
for s in L:
    for q in s["qs"]:
        if not q["dq"]:
            continue
        k = q["id"][:2] + "|" + "|".join(piece(e) for e in q["edges"])
        out.append([s["id"], k, "yes", q["text"]])
assert len(out) == 36, len(out)
path = os.path.join(K, "proposed/modular_restructure_2026-11-28/workbench/data/reviewed_questions.json")
with open(path, "w") as f:
    f.write("[\n" + ",\n".join(json.dumps(x) for x in out) + "\n]\n")
print(len(out), "questions ->", path)
