"""Older against younger adults on a matched task: the five stimulus frequencies that all three
wet-cap sets share (8, 9, 10, 11 and 12 Hz), the same channel subsets, windows and decoders.

Benchmark (35 people, ages 17 to 34) and BETA (70 people, mean age 25, one of them over 50)
are the younger groups; eldBETA is 100 people aged 51 to 81. FBCCA needs no calibration. TDCA
is trained on three blocks in every dataset (three looks per target), so the amount of
calibration matches.

What still differs, and cannot be matched from these recordings: the sessions and screens;
the room (Benchmark and eldBETA were recorded in shielded rooms, BETA outside one); experience
(nobody in BETA was new to SSVEP); and the number of targets. The younger groups looked at one
of 40 targets flickering at once, the older group at one of 9. Fewer competing flickers may
favor the older group; one study found SSVEP amplitude unchanged by the number of stimuli
(Wang et al. 2020), so the size of that effect is not known. BETA's epochs were band-passed
before release; check_prefilter.py shows that does not move these results.

Writes results/age/<dataset>/S#.json. Usage: ../.venv/bin/python -I run_age.py [--workers W]
"""
import os
for v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "VECLIB_MAXIMUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[v] = "1"
import argparse, json, sys
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import datasets as D
import ssvep as S
from run_thu import FS, START, NB, NDELAY, SUBSETS, acc, folds_cal

COMMON = [8.0, 9.0, 10.0, 11.0, 12.0]
WINDOWS = [1.0, 1.5, 2.0]
SETS = ("LAB9", "DEV8", "CORE4")
HERE = os.path.dirname(os.path.abspath(__file__))


def run_subject(args):
    path, dataset = args
    sid = os.path.basename(path)[:-4]
    out_path = os.path.join(HERE, "results", "age", dataset, sid + ".json")
    if os.path.exists(out_path):
        return dataset, sid, "cached"
    ep = D.load_derived(path)
    cls = [int(np.argmin(np.abs(ep.freqs - f))) for f in COMMON]
    assert all(abs(ep.freqs[c] - f) < 1e-6 for c, f in zip(cls, COMMON)), (dataset, sid, ep.freqs)
    keep = np.isin(ep.y, cls)
    y = np.array([cls.index(int(v)) for v in ep.y[keep]])
    block = ep.block[keep]
    freqs, phases = ep.freqs[cls], ep.phases[cls]
    nblk = int(block.max()) + 1
    xb = S.filter_bank(S.notch(ep.x[keep], FS), FS, NB)
    res = {"subject": sid, "blocks": nblk, "trials": int(keep.sum()), "main": {}}
    try:
        res["age"] = int(np.load(path)["age"])
    except KeyError:
        res["age"] = None
    for name in SETS:
        idx = [ep.ch.index(c) for c in SUBSETS[name]]
        res["main"][name] = {}
        for w in WINDOWS:
            if w > ep.max_window_s + 1e-9:
                continue
            n = int(w * FS)
            win = xb[:, :, idx, START:START + n]
            fb = acc(S.fbcca_scores(win, freqs, phases, FS), y)
            hits = total = 0
            for tb, trs in folds_cal(nblk, 3):
                tr, te = np.isin(block, trs), block == tb
                ext = xb[:, tr][:, :, idx, START:START + n + NDELAY - 1]
                sc = S.tdca_fit_predict(ext, y[tr], xb[:, te][:, :, idx, START:START + n], freqs, phases, FS, len(COMMON), n_delay=NDELAY)
                hits += int((sc.argmax(1) == y[te]).sum())
                total += int(te.sum())
            res["main"][name][str(w)] = {"fbcca": fb, "tdca3": hits / total}
    with open(out_path, "w") as f:
        json.dump(res, f)
    return dataset, sid, "ok"


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--workers", type=int, default=max(1, (os.cpu_count() or 2) - 2))
    a = ap.parse_args()
    jobs = []
    for ds in ("benchmark", "beta", "eldbeta"):
        os.makedirs(os.path.join(HERE, "results", "age", ds), exist_ok=True)
        jobs += [(p, ds) for p in D.derived_subjects(ds)]
    with ProcessPoolExecutor(a.workers) as ex:
        for ds, sid, msg in ex.map(run_subject, jobs):
            print(ds, sid, msg, flush=True)
