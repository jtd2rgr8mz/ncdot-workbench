import hashlib, os, sys, json
root = sys.argv[1]; files = []
for d, ds, fs in os.walk(root):
    ds[:] = [x for x in ds if x not in ("__pycache__", "evals")]
    for f in fs:
        if f == ".DS_Store": continue
        p = os.path.join(d, f); files.append((os.path.relpath(p, root), hashlib.sha256(open(p, "rb").read()).hexdigest()))
files.sort(); print(len(files), hashlib.sha256(json.dumps(files).encode()).hexdigest()[:12])
