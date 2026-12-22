"""Supplement to run_zhu.py: calibration curve at 1.5 s, the window the report's gate forecast
uses (a shorter window means a faster selection). Writes results/zhu_supp/S###.json."""
import os
for v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "VECLIB_MAXIMUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[v] = "1"
import json, sys
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import datasets as D
import ssvep as S
from run_zhu import FS, NB, SUBSETS, CAL_N, cv_trained, calib, lobo

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "results", "zhu_supp")

def run_subject(path):
    sid = os.path.basename(path)[:-4]
    op = os.path.join(OUT, sid + ".json")
    if os.path.exists(op):
        return sid + " cached"
    res = {"subject": sid}
    n = int(1.5 * FS)
    for el in ("dry", "wet"):
        ep = D.load_zhu(path, el)
        xb = S.filter_bank(S.notch(ep.x, FS), FS, NB)
        res[el] = {}
        for name in ("ALL8", "CORE4"):
            idx = [D.ZHU_CH.index(c) for c in SUBSETS[name]]
            folds = {str(nt): calib(nt) for nt in CAL_N}
            folds["9"] = lobo()
            res[el][name] = {k: {m: cv_trained(xb, ep.y, ep.block, idx, n, m, f)[0]
                                 for m in ("etrca", "tdca")} for k, f in folds.items()}
    json.dump(res, open(op, "w"))
    return sid + " ok"

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    with ProcessPoolExecutor(16) as ex:
        for msg in ex.map(run_subject, D.zhu_subjects()):
            print(msg, flush=True)
