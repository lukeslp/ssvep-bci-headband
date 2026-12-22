"""Does a zero-phase 3 to 100 Hz band-pass applied before release change these results?

BETA's authors band-passed their epochs from 3 to 100 Hz with a zero-phase FIR (EEGLAB's
eegfilt) before publishing them, so BETA cannot be made fully causal here. The Benchmark and
eldBETA epochs were released without a band-pass. This script applies a filter of the same kind
(a linear-phase FIR one second long, run forward and backward, so zero-phase) to those two sets
and reruns the matched five-frequency comparison from run_age.py, so the effect of that
pre-filter can be measured instead of argued.

Two differences from BETA remain. Its authors filtered the continuous recording at 1000 Hz,
while this filters 6 s epochs at 250 Hz, so the first and last second carry edge effects BETA
does not have. And eegfilt designs its filter by least squares; that design is ill-conditioned
at 250 Hz (a gain of about 100,000 in the 100 to 115 Hz transition band), so this uses a
Hamming-window design of the same length, which is flat within 1% from 6 to 95 Hz.

Writes results/prefilter-check.json. Usage: ../.venv/bin/python -I check_prefilter.py
"""
import os
for v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "VECLIB_MAXIMUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[v] = "1"
import json, sys
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from scipy import signal
import datasets as D
import ssvep as S
from run_thu import FS, START, NB, NDELAY, SUBSETS, acc, folds_cal
from run_age import COMMON, WINDOWS

HERE = os.path.dirname(os.path.abspath(__file__))
LO, HI = 3.0, 100.0


def eegfilt_like(x, fs):
    ntaps = int(fs) + 1  # one second, as eegfilt's order of 3 * fs / 3 gives
    ntaps += 1 - ntaps % 2
    b = signal.firwin(ntaps, [LO, HI], pass_zero=False, fs=fs)
    return signal.filtfilt(b, [1.0], x, axis=-1)


def one(args):
    path, dataset = args
    ep = D.load_derived(path)
    cls = [int(np.argmin(np.abs(ep.freqs - f))) for f in COMMON]
    keep = np.isin(ep.y, cls)
    y = np.array([cls.index(int(v)) for v in ep.y[keep]])
    block = ep.block[keep]
    freqs, phases = ep.freqs[cls], ep.phases[cls]
    nblk = int(block.max()) + 1
    idx = [ep.ch.index(c) for c in SUBSETS["LAB9"]]
    out = {"dataset": dataset}
    for name, x in (("as_released", ep.x[keep]), ("prefiltered", eegfilt_like(ep.x[keep].astype(float), FS))):
        xb = S.filter_bank(S.notch(x, FS), FS, NB)
        res = {}
        for w in WINDOWS:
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
            res[str(w)] = {"fbcca": fb, "tdca3": hits / total}
        out[name] = res
    return out


if __name__ == "__main__":
    jobs = [(p, ds) for ds in ("benchmark", "eldbeta") for p in D.derived_subjects(ds)]
    with ProcessPoolExecutor(max(1, (os.cpu_count() or 2) - 2)) as ex:
        rows = list(ex.map(one, jobs))
    rng = np.random.default_rng(1)
    res = {"filter": {"low_hz": LO, "high_hz": HI, "kind": "Hamming-window FIR, 1 s long, forward and backward"}}
    for ds in ("benchmark", "eldbeta"):
        R = [r for r in rows if r["dataset"] == ds]
        res[ds] = {"n": len(R)}
        for m in ("fbcca", "tdca3"):
            for w in (str(x) for x in WINDOWS):
                a = np.array([r["as_released"][w][m] for r in R])
                b = np.array([r["prefiltered"][w][m] for r in R])
                d = b - a
                boot = [d[rng.integers(0, len(d), len(d))].mean() for _ in range(5000)]
                res[ds][f"{m}/{w}"] = {"as_released": float(a.mean()), "prefiltered": float(b.mean()), "diff": float(d.mean()),
                                       "ci": [float(np.percentile(boot, 2.5)), float(np.percentile(boot, 97.5))]}
                print(f"{ds:10} {m:6} {w} s  as released {100 * a.mean():5.1f}  prefiltered {100 * b.mean():5.1f}  diff {100 * d.mean():+5.2f} "
                      f"({100 * res[ds][f'{m}/{w}']['ci'][0]:+.2f} to {100 * res[ds][f'{m}/{w}']['ci'][1]:+.2f})")
    json.dump(res, open(os.path.join(HERE, "results", "prefilter-check.json"), "w"), indent=1)
