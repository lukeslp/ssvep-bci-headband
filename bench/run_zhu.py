"""Benchmark the Zhu 2021 wearable headband dataset (102 people, dry and wet, 8 channels, 12 targets).

Writes one JSON per subject to results/zhu/ ; aggregate with summarize.py.
Usage: ../.venv/bin/python -I run_zhu.py [--subjects N] [--workers W]
"""
import os
for v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "VECLIB_MAXIMUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[v] = "1"
import argparse, itertools, json, sys, time
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import datasets as D
import ssvep as S

FS, START, NB, NDELAY = 250, 160, 5, 5  # window starts at onset (125) + 0.14 s latency (35 samples)
WINDOWS = [0.5, 1.0, 1.5, 2.0]
SUBSETS = {
    "ALL8": D.ZHU_CH,
    "CORE4": ["O1", "Oz", "O2", "POz"],
    "ROW3": ["O1", "Oz", "O2"],
    "OZ": ["Oz"],
}
CAL_N = [2, 3, 5]  # training blocks for the calibration curve (9 = leave-one-block-out)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "results", "zhu")


def acc(scores, y):
    return float((scores.argmax(1) == y).mean())


def cv_trained(xb, y, block, idx, n, method, train_sets):
    """Mean accuracy over folds; train_sets is a list of (test_block, [train_blocks])."""
    accs, margins, correct = [], [], []
    for tb, trs in train_sets:
        tr, te = np.isin(block, trs), block == tb
        test = xb[:, te][:, :, idx, START:START + n]
        if method == "etrca":
            sc = S.trca_scores(xb[:, tr][:, :, idx, START:START + n], y[tr], test, 12, ensemble=True)
        elif method == "trca3":  # non-ensemble, 3 sub-bands: closest to the paper's FBTRCA
            sc = S.trca_scores(xb[:3, tr][:, :, idx, START:START + n], y[tr], test[:3], 12, ensemble=False)
        else:
            ext = xb[:, tr][:, :, idx, START:START + n + NDELAY - 1]
            sc = S.tdca_fit_predict(ext, y[tr], test, D.ZHU_FREQS, D.ZHU_PHASES, FS, 12, n_delay=NDELAY)
        accs.append(acc(sc, y[te]))
        srt = np.sort(sc, 1)
        margins.extend((srt[:, -1] - srt[:, -2]).tolist())
        correct.extend((sc.argmax(1) == y[te]).astype(int).tolist())
    return float(np.mean(accs)), margins, correct


def lobo():
    return [(t, [b for b in range(10) if b != t]) for t in range(10)]


def calib(nt):
    return [(t, [(t + 1 + j) % 10 for j in range(nt)]) for t in range(10)]


def run_subject(path):
    sid = os.path.basename(path)[:-4]
    out_path = os.path.join(OUT, sid + ".json")
    if os.path.exists(out_path):
        return sid, "cached"
    t0 = time.time()
    res = {"subject": sid}
    for el in ("dry", "wet"):
        ep = D.load_zhu(path, el)
        x = S.notch(ep.x, FS)
        xb = S.filter_bank(x, FS, NB)
        y, block = ep.y, ep.block
        r = {"main": {}, "calib": {}, "sites": {}, "selective": {}}
        for name, chans in SUBSETS.items():
            idx = [D.ZHU_CH.index(c) for c in chans]
            r["main"][name] = {}
            for w in WINDOWS:
                n = int(w * FS)
                win = xb[:, :, idx, START:START + n]
                fb = S.fbcca_scores(win, D.ZHU_FREQS, D.ZHU_PHASES, FS)
                m = {"cca": acc(S.cca_scores(win[0], D.ZHU_FREQS, D.ZHU_PHASES, FS), y), "fbcca": acc(fb, y)}
                m["etrca"], em, ec = cv_trained(xb, y, block, idx, n, "etrca", lobo())
                m["tdca"], tm, tc = cv_trained(xb, y, block, idx, n, "tdca", lobo())
                if name == "ALL8" and w in (1.0, 2.0):
                    m["trca3"], _, _ = cv_trained(xb, y, block, idx, n, "trca3", lobo())
                r["main"][name][str(w)] = m
                if w == 1.0 and name in ("ALL8", "CORE4"):
                    srt = np.sort(fb, 1)
                    r["selective"][name] = {
                        "fbcca": {"margin": (srt[:, -1] / srt[:, -2]).tolist(),
                                  "correct": (fb.argmax(1) == y).astype(int).tolist()},
                        "etrca": {"margin": em, "correct": ec},
                        "tdca": {"margin": tm, "correct": tc},
                    }
            if name in ("ALL8", "CORE4"):
                r["calib"][name] = {}
                for w in (1.0, 2.0):
                    n = int(w * FS)
                    r["calib"][name][str(w)] = {
                        str(nt): {meth: cv_trained(xb, y, block, idx, n, meth, calib(nt))[0]
                                  for meth in ("etrca", "tdca")} for nt in CAL_N}
        # Which electrode sites matter: every subset of 1 to 4 of the 8 headband sites, 1 s windows.
        n = FS
        for k in (1, 2, 3, 4):
            for combo in itertools.combinations(range(8), k):
                key = "+".join(D.ZHU_CH[i] for i in combo)
                win = xb[:, :, list(combo), START:START + n]
                r["sites"][key] = {
                    "fbcca": acc(S.fbcca_scores(win, D.ZHU_FREQS, D.ZHU_PHASES, FS), y),
                    "etrca": cv_trained(xb, y, block, list(combo), n, "etrca", lobo())[0],
                }
        res[el] = r
    with open(out_path, "w") as f:
        json.dump(res, f)
    return sid, f"{time.time() - t0:.0f}s"


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--subjects", type=int, default=0)
    ap.add_argument("--workers", type=int, default=max(1, (os.cpu_count() or 2) - 2))
    a = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)
    paths = D.zhu_subjects()
    if a.subjects:
        paths = paths[: a.subjects]
    with ProcessPoolExecutor(a.workers) as ex:
        for sid, msg in ex.map(run_subject, paths):
            print(sid, msg, flush=True)
