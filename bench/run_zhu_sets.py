"""Named four-electrode sets on the wearable headband data (chosen from the site search): FBCCA and TDCA at
1 s and 1.5 s, with calibration of 2, 3 and 9 blocks. Writes results/zhu_sets/S###.json.

Selection caveat: these sets were picked by mean accuracy over the same 102 people, so their scores are
slightly optimistic; the split-half check in summarize.py estimates by how much."""
import os
for v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "VECLIB_MAXIMUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[v] = "1"
import json, sys
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import datasets as D
import ssvep as S
from run_zhu import FS, NB, START, cv_trained, calib, lobo

SETS = {"PO-row": ["POz", "PO4", "PO5", "PO6"], "PO-row+O2": ["POz", "PO5", "PO6", "O2"],
        "PO-mid+Oz": ["POz", "PO3", "PO4", "Oz"], "CORE4": ["O1", "Oz", "O2", "POz"]}
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "results", "zhu_sets")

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
            r = {}
            for w in (1.0, 1.5):
                n = int(w * FS)
                win = xb[:, :, idx, START:START + n]
                r[str(w)] = {"fbcca": float((S.fbcca_scores(win, D.ZHU_FREQS, D.ZHU_PHASES, FS).argmax(1) == ep.y).mean())}
                for k, folds in (("2", calib(2)), ("3", calib(3)), ("9", lobo())):
                    r[str(w)]["tdca_" + k] = cv_trained(xb, ep.y, ep.block, idx, n, "tdca", folds)[0]
            res[el][name] = r
    json.dump(res, open(op, "w"))
    return sid + " ok"

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    with ProcessPoolExecutor(16) as ex:
        for m in ex.map(run_subject, D.zhu_subjects()):
            print(m, flush=True)
