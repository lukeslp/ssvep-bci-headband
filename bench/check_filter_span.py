"""How much does the filtering span matter? FBCCA at 1 s on the wearable set with three spans:
whole epoch (offline convention here: past and future samples), 0.5 s of history and no future samples
(what a live decoder has), and the bare window. Writes results/filter-span.json."""
import os
for v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "VECLIB_MAXIMUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[v] = "1"
import json, sys
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import datasets as D
import ssvep as S

START, N, FS = 160, 250, 250
SPANS = {"whole_epoch": (0, 710), "history_0.5s": (START - 125, START + N), "bare_window": (START, START + N),
         "causal_stream": (0, START + N)}  # causal filters running from the epoch start (0.64 s before the window)
from scipy import signal


def causal_bank(x, fs, n_bands):
    """Causal notch and filter bank with steady-state initial conditions, as a running live filter would behave."""
    for f in (50.0, 100.0):
        b, a = signal.iirnotch(f, 35.0, fs)
        zi = signal.lfilter_zi(b, a)[None, None, :] * x[..., :1]
        x, _ = signal.lfilter(b, a, x, axis=-1, zi=zi)
    out = np.empty((n_bands,) + x.shape, dtype=np.float32)
    for m in range(n_bands):
        sos = S.subband_sos(m, fs)
        zi = np.broadcast_to(signal.sosfilt_zi(sos)[:, None, None, :], (sos.shape[0],) + x.shape[:-1] + (2,)) * x[..., :1][None]
        out[m], _ = signal.sosfilt(sos, x, axis=-1, zi=zi)
    return out
SETS = {"ALL8": D.ZHU_CH, "CORE4": ["O1", "Oz", "O2", "POz"]}

def one(path):
    out = {}
    for el in ("dry", "wet"):
        ep = D.load_zhu(path, el)
        for span, (a, b) in SPANS.items():
            seg = ep.x[:, :, a:b]
            seg = seg - seg[..., :1] if span == "causal_stream" else seg - seg.mean(-1, keepdims=True)
            xb = causal_bank(seg, FS, 5) if span == "causal_stream" else S.filter_bank(S.notch(seg, FS, causal=False), FS, 5, causal=False)
            w = xb[..., START - a:START - a + N]
            for name, chans in SETS.items():
                idx = [D.ZHU_CH.index(c) for c in chans]
                sc = S.fbcca_scores(w[:, :, idx], D.ZHU_FREQS, D.ZHU_PHASES, FS)
                out[f"{el}/{span}/{name}"] = float((sc.argmax(1) == ep.y).mean())
    return out

if __name__ == "__main__":
    with ProcessPoolExecutor(6) as ex:
        rs = list(ex.map(one, D.zhu_subjects()))
    agg = {k: float(np.mean([r[k] for r in rs])) for k in rs[0]}
    json.dump({"mean": agg, "per_subject": rs}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "results", "filter-span.json"), "w"))
    for k, v in sorted(agg.items()):
        print(f"{k:32s} {100 * v:5.1f}")
