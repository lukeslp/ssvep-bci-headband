"""Electrode-site search on the 64-channel wet-cap sets: FBCCA at 1 s for every subset of 1 to 4 of
ten headband-reachable sites, and TDCA for four named sets. Writes results/sites_<dataset>/S#.json."""
import os
for v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "VECLIB_MAXIMUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[v] = "1"
import glob, itertools, json, sys
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import datasets as D
import ssvep as S
from run_thu import FS, START, NB, cv, folds_lobo

SITES = ["POz", "PO3", "PO4", "PO5", "PO6", "PO7", "PO8", "O1", "Oz", "O2"]
# Calibrated TDCA only for the report's core set and the best sets found on the wearable headband data
TDCA_SETS = {"POz+O1+Oz+O2", "POz+PO3+PO4+Oz", "POz+PO4+PO5+PO6", "POz+PO5+PO6+O2"}
HERE = os.path.dirname(os.path.abspath(__file__))

REFERENCES = {  # as recorded (vertex, Cz), linked mastoids (the report's design), forehead (the wearable dataset)
    "vertex": None, "mastoids": ["M1", "M2"], "forehead": ["Fpz"]}


def run(args):
    path, dataset = args
    sid = os.path.basename(path)[:-4]
    op = os.path.join(HERE, "results", "sites_" + dataset, sid + ".json")
    if os.path.exists(op):
        return sid + " cached"
    ep0 = D.load_derived(path)
    out = {}
    for rname, rch in REFERENCES.items():
        ep = ep0
        if rch:
            ref = ep0.x[:, [ep0.ch.index(c) for c in rch]].mean(1, keepdims=True)
            ep = D.Epochs(ep0.x - ref, ep0.y, ep0.block, ep0.ch, ep0.freqs, ep0.phases, ep0.fs, ep0.onset, ep0.max_window_s)
        out[rname] = sites_for(ep)
    json.dump(out, open(op, "w"))
    return sid + " ok"


def sites_for(ep):
    xb = S.filter_bank(S.notch(ep.x, FS), FS, NB)
    nblk = int(ep.block.max()) + 1
    res = {}
    for k in (1, 2, 3, 4):
        for combo in itertools.combinations(SITES, k):
            idx = [ep.ch.index(c) for c in combo]
            win = xb[:, :, idx, START:START + FS]
            key = "+".join(combo)
            res[key] = {"fbcca": float((S.fbcca_scores(win, ep.freqs, ep.phases, FS).argmax(1) == ep.y).mean()),
                        "tdca": cv(xb, ep, idx, FS, "tdca", folds_lobo(nblk)) if key in TDCA_SETS else None}
    return res

if __name__ == "__main__":
    ds = sys.argv[1]
    os.makedirs(os.path.join(HERE, "results", "sites_" + ds), exist_ok=True)
    with ProcessPoolExecutor(16) as ex:
        paths = sorted(glob.glob(os.path.join(D.ROOT, "derived-ref", ds, "S*.npz")), key=lambda p: int(os.path.basename(p)[1:-4]))
        for m in ex.map(run, [(p, ds) for p in paths]):
            print(m, flush=True)
