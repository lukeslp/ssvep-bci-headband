"""Chronological calibration check on the wearable headband data: TDCA trained on the first N blocks
and tested only on later blocks, as calibration happens before use. Writes results/zhu_chrono/S###.json."""
import os
for v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "VECLIB_MAXIMUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[v] = "1"
import json, sys
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import datasets as D
import ssvep as S
from run_zhu import FS, NB, START, NDELAY

SETS = {"ALL8": D.ZHU_CH, "CORE4": ["O1", "Oz", "O2", "POz"], "PO-row": ["POz", "PO4", "PO5", "PO6"],
        "PO-mid+Oz": ["POz", "PO3", "PO4", "Oz"]}
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "results", "zhu_chrono")

def run_subject(path):
    sid = os.path.basename(path)[:-4]
    op = os.path.join(OUT, sid + ".json")
    if os.path.exists(op):
        return sid + " cached"
    res = {"subject": sid}
    for el in ("dry", "wet"):
        ep = D.load_zhu(path, el)
        xb = S.filter_bank(S.notch(ep.x, FS), FS, NB)
        res[el] = {}
        for name, chans in SETS.items():
            idx = [D.ZHU_CH.index(c) for c in chans]
            res[el][name] = {}
            for w in (1.0, 1.5):
                n = int(w * FS)
                for nt in (3, 5):
                    tr, te = ep.block < nt, ep.block >= nt
                    ext = xb[:, tr][:, :, idx, START:START + n + NDELAY - 1]
                    test = xb[:, te][:, :, idx, START:START + n]
                    sc = S.tdca_fit_predict(ext, ep.y[tr], test, D.ZHU_FREQS, D.ZHU_PHASES, FS, 12, n_delay=NDELAY)
                    res[el][name][f"{w}/{nt}"] = float((sc.argmax(1) == ep.y[te]).mean())
    json.dump(res, open(op, "w"))
    return sid + " ok"

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    with ProcessPoolExecutor(16) as ex:
        for m in ex.map(run_subject, D.zhu_subjects()):
            print(m, flush=True)
