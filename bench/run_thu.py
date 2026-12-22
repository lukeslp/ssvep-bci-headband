"""Benchmark the 64-channel Tsinghua sets restricted to headband-reachable channel subsets, wet
electrodes. Benchmark: 35 young adults, 40 targets, 6 blocks. BETA: 70 young adults, 40 targets,
4 blocks. eldBETA: 100 people aged 51 to 81, 9 targets, 7 blocks.

Usage: ../.venv/bin/python -I run_thu.py benchmark|beta|eldbeta [--workers W]
"""
import os
for v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "VECLIB_MAXIMUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[v] = "1"
import argparse, json, sys, time
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import datasets as D
import ssvep as S

FS, START, NB, NDELAY = 250, 160, 5, 5  # onset at 125 + 0.14 s latency
WINDOWS = [0.5, 1.0, 1.5, 2.0]
SUBSETS = {
    "LAB9": ["Pz", "PO5", "PO3", "POz", "PO4", "PO6", "O1", "Oz", "O2"],  # the usual published montage
    "DEV8": ["O1", "Oz", "O2", "POz", "PO3", "PO4", "PO7", "PO8"],  # the report's development headband
    "CORE4": ["O1", "Oz", "O2", "POz"],
    "ROW3": ["O1", "Oz", "O2"],
    "UNI3": ["PO7", "Oz", "PO8"],  # the three posterior sites on a g.tec Unicorn
    "OZ": ["Oz"],
}
HERE = os.path.dirname(os.path.abspath(__file__))


def acc(sc, y):
    return float((sc.argmax(1) == y).mean())


def folds_lobo(nblk):
    return [(t, [b for b in range(nblk) if b != t]) for t in range(nblk)]


def folds_cal(nblk, nt):
    return [(t, [(t + 1 + j) % nblk for j in range(nt)]) for t in range(nblk)]


def cv(xb, ep, idx, n, method, folds):
    k = len(ep.freqs)
    out = []
    for tb, trs in folds:
        tr, te = np.isin(ep.block, trs), ep.block == tb
        test = xb[:, te][:, :, idx, START:START + n]
        if method == "etrca":
            sc = S.trca_scores(xb[:, tr][:, :, idx, START:START + n], ep.y[tr], test, k)
        else:
            ext = xb[:, tr][:, :, idx, START:START + n + NDELAY - 1]
            sc = S.tdca_fit_predict(ext, ep.y[tr], test, ep.freqs, ep.phases, FS, k, n_delay=NDELAY)
        out.append(acc(sc, ep.y[te]))
    return float(np.mean(out))


def run_subject(args):
    path, dataset = args
    sid = os.path.basename(path)[:-4]
    out_path = os.path.join(HERE, "results", dataset, sid + ".json")
    if os.path.exists(out_path):
        return sid, "cached"
    t0 = time.time()
    ep = D.load_derived(path)
    nblk = int(ep.block.max()) + 1
    xb = S.filter_bank(S.notch(ep.x, FS), FS, NB)
    res = {"subject": sid, "max_window_s": ep.max_window_s, "main": {}, "calib": {}}
    for name, chans in SUBSETS.items():
        idx = [ep.ch.index(c) for c in chans]
        res["main"][name] = {}
        for w in WINDOWS:
            if w > ep.max_window_s + 1e-9:
                continue
            n = int(w * FS)
            win = xb[:, :, idx, START:START + n]
            res["main"][name][str(w)] = {
                "cca": acc(S.cca_scores(win[0], ep.freqs, ep.phases, FS), ep.y),
                "fbcca": acc(S.fbcca_scores(win, ep.freqs, ep.phases, FS), ep.y),
                "etrca": cv(xb, ep, idx, n, "etrca", folds_lobo(nblk)),
                "tdca": cv(xb, ep, idx, n, "tdca", folds_lobo(nblk)),
            }
        if name in ("DEV8", "CORE4"):
            n = FS
            res["calib"][name] = {str(nt): {m: cv(xb, ep, idx, n, m, folds_cal(nblk, nt)) for m in ("etrca", "tdca")}
                                  for nt in ([2, 3] if nblk >= 6 else [2])}
    with open(out_path, "w") as f:
        json.dump(res, f)
    return sid, f"{time.time() - t0:.0f}s"


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("dataset", choices=["benchmark", "beta", "eldbeta"])
    ap.add_argument("--workers", type=int, default=max(1, (os.cpu_count() or 2) - 2))
    ap.add_argument("--subjects", type=int, default=0)
    a = ap.parse_args()
    os.makedirs(os.path.join(HERE, "results", a.dataset), exist_ok=True)
    paths = D.derived_subjects(a.dataset)
    if a.subjects:
        paths = paths[: a.subjects]
    with ProcessPoolExecutor(a.workers) as ex:
        for sid, msg in ex.map(run_subject, [(p, a.dataset) for p in paths]):
            print(sid, msg, flush=True)
