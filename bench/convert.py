"""Convert the Tsinghua Benchmark, BETA and eldBETA downloads into compact per-subject npz files.

Keeps 13 posterior channels as float32. Each Benchmark or BETA archive is extracted into its own
new, empty directory; the extracted .mat is deleted after conversion (the downloaded archive is
kept). eldBETA's epoch files are already extracted by data/fetch-eldbeta.sh and are read in place.
Usage: ../.venv/bin/python -I convert.py benchmark|beta|eldbeta [--workers W] [--with-refs]
"""
import os
for v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "VECLIB_MAXIMUM_THREADS"):
    os.environ[v] = "1"
import argparse, glob, shutil, subprocess, sys, tarfile, tempfile
from concurrent.futures import ProcessPoolExecutor
import numpy as np
import scipy.io as sio

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
KEEP = ["Pz", "PO7", "PO5", "PO3", "POz", "PO4", "PO6", "PO8", "CB1", "O1", "Oz", "O2", "CB2"]
REFS = ["M1", "M2", "Fpz"]  # kept by --with-refs, for re-referencing to mastoids or forehead
OUTDIR = os.environ.get("SSVEP_OUTDIR", "derived")  # workers are spawned, so pass it by environment
WORK = os.path.join(ROOT, "tmp-extract")


def canon(name):
    return {"PZ": "Pz", "POZ": "POz", "OZ": "Oz", "CPZ": "CPz", "FPZ": "Fpz", "FZ": "Fz", "CZ": "Cz"}.get(name.upper(), name)


def bench_one(arc):
    sid = os.path.basename(arc).split(".")[0]
    out = os.path.join(ROOT, OUTDIR, "benchmark", sid + ".npz")
    if os.path.exists(out):
        return sid + " cached"
    loc = [canon(l.split()[3]) for l in open(os.path.join(ROOT, "thu-benchmark", "64-channels.loc")) if l.strip()]
    fp = sio.loadmat(os.path.join(ROOT, "thu-benchmark", "Freq_Phase.mat"))
    freqs, phases = fp["freqs"].ravel(), fp["phases"].ravel()
    tmp = tempfile.mkdtemp(prefix=sid + "-", dir=WORK)
    try:
        sevenzip = shutil.which("7zz") or shutil.which("7z")
        if not sevenzip:
            raise SystemExit("The Tsinghua Benchmark archives need 7-Zip: install it (Homebrew: brew install sevenzip) so that 7zz or 7z is on the PATH.")
        subprocess.run([sevenzip, "x", "-y", "-bso0", "-bsp0", f"-o{tmp}", arc], check=True)
        mats = glob.glob(os.path.join(tmp, "*.mat"))
        d = sio.loadmat(mats[0])["data"]  # (64, 1500, 40, 6): ch, time, target, block
        keep = KEEP + (REFS if OUTDIR != "derived" else [])
        idx = [loc.index(c) for c in keep]
        x = np.transpose(d[idx], (3, 2, 0, 1)).reshape(-1, len(idx), d.shape[1])  # (block*target, ch, time)
        y = np.tile(np.arange(40), 6)
        block = np.repeat(np.arange(6), 40)
        np.savez(out, x=x.astype(np.float32), y=y, block=block, ch=np.array(keep), freqs=freqs, phases=phases,
                 fs=250.0, onset=125, max_window_s=5.0)
    finally:
        shutil.rmtree(tmp)
    return sid + " ok"


def beta_one(arc):
    msgs = []
    with tarfile.open(arc) as tf:
        members = [m for m in tf.getmembers() if m.isfile() and m.name.endswith(".mat") and "/" not in m.name.strip("./")]
        for m in members:
            sid = os.path.basename(m.name)[:-4]
            out = os.path.join(ROOT, OUTDIR, "beta", sid + ".npz")
            if os.path.exists(out):
                msgs.append(sid + " cached")
                continue
            tmp = tempfile.mkdtemp(prefix=sid + "-", dir=WORK)
            try:
                tf.extract(m, tmp, filter="data")
                s = sio.loadmat(os.path.join(tmp, m.name), squeeze_me=True, struct_as_record=False)["data"]
                eeg = s.EEG  # (64, time, 4 blocks, 40 targets)
                info = s.suppl_info
                names = [canon(str(r[-1]).strip()) for r in info.chan]
                keep = KEEP + (REFS if OUTDIR != "derived" else [])
                idx = [names.index(c) for c in keep]
                x = np.transpose(eeg[idx], (2, 3, 0, 1)).reshape(-1, len(idx), eeg.shape[1])
                y = np.tile(np.arange(40), 4)
                block = np.repeat(np.arange(4), 40)
                np.savez(out, x=x.astype(np.float32), y=y, block=block, ch=np.array(keep),
                         freqs=np.asarray(info.freqs, float).ravel(), phases=np.asarray(info.phases, float).ravel(),
                         fs=float(info.srate), onset=125, max_window_s=(eeg.shape[1] / float(info.srate)) - 1.0)
                msgs.append(f"{sid} ok {eeg.shape}")
            finally:
                shutil.rmtree(tmp)
    return "; ".join(msgs)


def eld_one(mat):
    sid = os.path.basename(mat)[:-4]
    out = os.path.join(ROOT, OUTDIR, "eldbeta", sid + ".npz")
    if os.path.exists(out):
        return sid + " cached"
    s = sio.loadmat(mat, squeeze_me=True, struct_as_record=False)["data"]
    eeg = s.EEG.Epoch  # (64, 1500, 9 conditions, 7 blocks): 0.5 s before, 5 s of flicker, 0.5 s after, at 250 Hz
    info = s.Suppl_info
    names = [canon(str(r[-1]).strip()) for r in info.Channel]
    keep = KEEP + (REFS if OUTDIR != "derived" else [])
    idx = [names.index(c) for c in keep]
    nc, nb = eeg.shape[2], eeg.shape[3]
    x = np.transpose(eeg[idx], (3, 2, 0, 1)).reshape(-1, len(idx), eeg.shape[1])  # (block*condition, ch, time)
    np.savez(out, x=x.astype(np.float32), y=np.tile(np.arange(nc), nb), block=np.repeat(np.arange(nb), nc),
             ch=np.array(keep), freqs=np.asarray(info.Frequency, float).ravel(),
             phases=np.asarray(info.Phase, float).ravel(), fs=float(info.Srate), onset=125,
             max_window_s=(eeg.shape[1] / float(info.Srate)) - 1.0, age=int(info.Age), gender=str(info.Gender))
    return f"{sid} ok {eeg.shape}"


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("dataset", choices=["benchmark", "beta", "eldbeta"])
    ap.add_argument("--workers", type=int, default=3)
    ap.add_argument("--with-refs", action="store_true")
    a = ap.parse_args()
    if a.with_refs:
        OUTDIR = os.environ["SSVEP_OUTDIR"] = "derived-ref"
    os.makedirs(WORK, exist_ok=True)
    os.makedirs(os.path.join(ROOT, OUTDIR, a.dataset), exist_ok=True)
    if a.dataset == "benchmark":
        arcs = sorted(glob.glob(os.path.join(ROOT, "thu-benchmark", "S*.mat.7z")), key=lambda p: int(os.path.basename(p)[1:].split(".")[0]))
        fn = bench_one
    elif a.dataset == "beta":
        arcs = sorted(glob.glob(os.path.join(ROOT, "beta", "S*-S*.tar.gz")))
        fn = beta_one
    else:
        arcs = sorted(glob.glob(os.path.join(ROOT, "eldbeta", "epochs", "S*.mat")), key=lambda p: int(os.path.basename(p)[1:-4]))
        fn = eld_one
    with ProcessPoolExecutor(a.workers) as ex:
        for msg in ex.map(fn, arcs):
            print(msg, flush=True)
