"""Check the eldBETA loader against the paper's own classification results (Liu 2022, Sci Data).

The paper analysed offline: nine channels (Pz, PO3 to PO6, POz, O1, Oz, O2), windows starting
0.14 s after onset, leave-one-block-out for trained methods. It reports, at 1 s, TDCA 92.5% and
ensemble TRCA 86.8%; at 5 s, FBCCA 91.7% and CCA 85.4%. This script runs the same setup with
zero-phase filtering (the offline convention) so the comparison is like for like; the main
bench, which filters causally, is what the report uses.

It also checks the labels against the data: the group-average Oz response for each target should
peak at that target's labeled frequency.

Writes results/eldbeta-validation.json. Usage: ../.venv/bin/python -I check_eldbeta_paper.py
"""
import os
for v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "VECLIB_MAXIMUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[v] = "1"
import json, sys
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import datasets as D
import ssvep as S
from run_thu import FS, START, NB, SUBSETS, acc, cv, folds_lobo

HERE = os.path.dirname(os.path.abspath(__file__))
PAPER = {"tdca_1s": 0.925, "etrca_1s": 0.868, "fbcca_5s": 0.917, "cca_5s": 0.854}


def class_means(path):
    """Each class's average Oz epoch for one person (5 s from the latency-shifted onset), for the label check."""
    ep = D.load_derived(path)
    oz = ep.ch.index("Oz")
    x = ep.x[:, oz, START:START + 5 * FS]
    return np.stack([x[ep.y == c].mean(0) for c in range(len(ep.freqs))]), ep.freqs


def label_check(paths):
    """Do the labels match the data? Average every person's Oz response per class and find the spectral peak."""
    acc, freqs = None, None
    for p in paths:
        m, freqs = class_means(p)
        acc = m if acc is None else acc + m
    acc /= len(paths)
    nfft = 1 << 15
    f = np.fft.rfftfreq(nfft, 1 / FS)
    band = (f >= 6.0) & (f <= 14.0)
    rows = []
    for c, lab in enumerate(freqs):
        spec = np.abs(np.fft.rfft((acc[c] - acc[c].mean()) * np.hanning(acc.shape[1]), nfft))
        peak = float(f[band][np.argmax(spec[band])])
        rows.append({"label_hz": float(lab), "peak_hz": round(peak, 3), "match": bool(abs(peak - lab) < 0.1)})
    return rows


def one(path):
    ep = D.load_derived(path)
    idx = [ep.ch.index(c) for c in SUBSETS["LAB9"]]
    nblk = int(ep.block.max()) + 1
    out = {}
    for mode, causal in (("zerophase", False), ("causal", True)):
        xb = S.filter_bank(S.notch(ep.x, FS, causal=causal), FS, NB, causal=causal)
        w1 = xb[:, :, idx, START:START + FS]
        w5 = xb[:, :, idx, START:START + 5 * FS]
        out[mode] = {
            "fbcca_1s": acc(S.fbcca_scores(w1, ep.freqs, ep.phases, FS), ep.y),
            "fbcca_5s": acc(S.fbcca_scores(w5, ep.freqs, ep.phases, FS), ep.y),
            "cca_5s": acc(S.cca_scores(w5[0], ep.freqs, ep.phases, FS), ep.y),
            "etrca_1s": cv(xb, ep, idx, FS, "etrca", folds_lobo(nblk)),
            "tdca_1s": cv(xb, ep, idx, FS, "tdca", folds_lobo(nblk)),
        }
    return out


if __name__ == "__main__":
    paths = D.derived_subjects("eldbeta")
    with ProcessPoolExecutor(max(1, (os.cpu_count() or 2) - 2)) as ex:
        rows = list(ex.map(one, paths))
    res = {"n": len(rows), "paper": PAPER}
    res["label_check"] = label_check(paths)
    print("labels matching their spectral peak:", sum(r["match"] for r in res["label_check"]), "of", len(res["label_check"]))
    for mode in ("zerophase", "causal"):
        res[mode] = {k: float(np.mean([r[mode][k] for r in rows])) for k in rows[0][mode]}
    json.dump(res, open(os.path.join(HERE, "results", "eldbeta-validation.json"), "w"), indent=1)
    for k, v in PAPER.items():
        print(f"{k:10} paper {100 * v:5.1f}   zero-phase {100 * res['zerophase'][k]:5.1f}   causal {100 * res['causal'][k]:5.1f}")
