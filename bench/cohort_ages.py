"""Ages of the people in the three wet-cap datasets, read from the datasets themselves.

Benchmark: thu-benchmark/Sub_info.txt. BETA: suppl_info.age inside each archive's .mat (each
member is extracted into its own new, empty directory and deleted). eldBETA: the age stored in
each derived file. Writes results/cohort-ages.json.
Usage: ../.venv/bin/python -I cohort_ages.py
"""
import glob, json, os, re, shutil, sys, tarfile, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import scipy.io as sio
import datasets as D

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.join(D.ROOT, "tmp-extract")


def stats(a):
    a = np.asarray(a, float)
    return {"n": int(len(a)), "min": float(a.min()), "max": float(a.max()), "mean": float(a.mean()), "sd": float(a.std(ddof=1)),
            "median": float(np.median(a)), "over_50": int((a > 50).sum())}


out = {}
rows = [l.split() for l in open(os.path.join(D.ROOT, "thu-benchmark", "Sub_info.txt"), errors="ignore") if re.match(r"\s*S\d+", l)]
out["benchmark"] = stats([int(r[2]) for r in rows])

ages = []
os.makedirs(WORK, exist_ok=True)
for arc in sorted(glob.glob(os.path.join(D.ROOT, "beta", "S*-S*.tar.gz"))):
    with tarfile.open(arc) as tf:
        for m in tf.getmembers():
            if not (m.isfile() and m.name.endswith(".mat") and "/" not in m.name.strip("./")):
                continue
            tmp = tempfile.mkdtemp(prefix="age-", dir=WORK)
            try:
                tf.extract(m, tmp, filter="data")
                info = sio.loadmat(os.path.join(tmp, m.name), squeeze_me=True, struct_as_record=False)["data"].suppl_info
                ages.append(float(info.age))
            finally:
                shutil.rmtree(tmp)
out["beta"] = stats(ages)

out["eldbeta"] = stats([int(np.load(p)["age"]) for p in D.derived_subjects("eldbeta")])
json.dump(out, open(os.path.join(HERE, "results", "cohort-ages.json"), "w"), indent=1)
print(json.dumps(out, indent=1))
