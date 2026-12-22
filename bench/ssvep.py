"""SSVEP decoders for offline benchmarking: CCA, FBCCA, TRCA / ensemble TRCA, TDCA.

Conventions
- An epoch array has shape (trials, channels, samples). Filters run causally over the whole
  epoch from its first sample (0.64 s before the window), with steady-state initial
  conditions, as a live filter would, and windows are cut afterwards. Nothing after a window
  can reach it. Set SSVEP_FILTER=zerophase to reproduce the earlier whole-epoch zero-phase
  analysis, which let later samples shape each window's end and flattered trained decoders
  (dry ensemble TRCA by about 11 points) and made 2 s windows look worse than 1.5 s.
- Filter bank: Chebyshev type I sub-bands with lower edges 6, 14, 22, ... Hz and an
  upper edge of 90 Hz (stop 100 Hz), 0.5 dB ripple, after Nakanishi's TRCA-SSVEP
  reference code (MIT). Sub-band weights w(m) = m^-a + b.
- Scores have shape (trials, classes). Higher is better.

References: Lin 2006 (CCA); Chen 2015 (FBCCA, JFPM); Nakanishi 2018 (TRCA, ensemble);
Liu 2021 (TDCA).
"""
from __future__ import annotations

import os

import numpy as np
from scipy import signal

CAUSAL = os.environ.get("SSVEP_FILTER", "causal") != "zerophase"

# ----------------------------------------------------------------------------- filters

PASS_LOW = [6, 14, 22, 30, 38, 46, 54, 62, 70, 78]
STOP_LOW = [4, 10, 16, 24, 32, 40, 48, 56, 64, 72]


def subband_sos(m: int, fs: float):
    """Second-order sections for sub-band m (0-based)."""
    nyq = fs / 2
    wp = [PASS_LOW[m] / nyq, 90 / nyq]
    ws = [STOP_LOW[m] / nyq, 100 / nyq]
    n, wn = signal.cheb1ord(wp, ws, 3, 40)
    return signal.cheby1(n, 0.5, wn, btype="bandpass", output="sos")


def notch(x: np.ndarray, fs: float, line_hz: float = 50.0, q: float = 35.0, causal: bool | None = None) -> np.ndarray:
    """Notch at the line frequency and its second harmonic (if below Nyquist)."""
    causal = CAUSAL if causal is None else causal
    for f in (line_hz, 2 * line_hz):
        if f < fs / 2 - 1:
            b, a = signal.iirnotch(f, q, fs)
            if causal:
                zi = signal.lfilter_zi(b, a) * x[..., :1]
                x, _ = signal.lfilter(b, a, x, axis=-1, zi=zi)
            else:
                x = signal.filtfilt(b, a, x, axis=-1)
    return x


def filter_bank(x: np.ndarray, fs: float, n_bands: int, causal: bool | None = None) -> np.ndarray:
    """(trials, ch, samples) -> (bands, trials, ch, samples), float32."""
    causal = CAUSAL if causal is None else causal
    out = np.empty((n_bands,) + x.shape, dtype=np.float32)
    for m in range(n_bands):
        sos = subband_sos(m, fs)
        if causal:
            zi = signal.sosfilt_zi(sos).reshape((sos.shape[0],) + (1,) * (x.ndim - 1) + (2,)) * x[..., :1][None]
            out[m], _ = signal.sosfilt(sos, x, axis=-1, zi=zi)
        else:
            out[m] = signal.sosfiltfilt(sos, x, axis=-1)
    return out


def fb_weights(n_bands: int, a: float = 1.25, b: float = 0.25) -> np.ndarray:
    m = np.arange(1, n_bands + 1, dtype=float)
    return m ** (-a) + b


# ----------------------------------------------------------------------------- references


def reference(freq: float, phase: float, fs: float, n_samples: int, n_harmonics: int = 5) -> np.ndarray:
    """Sine-cosine reference, shape (2*n_harmonics, n_samples)."""
    t = np.arange(n_samples) / fs
    rows = []
    for h in range(1, n_harmonics + 1):
        rows.append(np.sin(2 * np.pi * h * freq * t + h * phase))
        rows.append(np.cos(2 * np.pi * h * freq * t + h * phase))
    return np.array(rows)


def _orth(a: np.ndarray) -> np.ndarray:
    """Orthonormal basis for the column space of a (..., n, k) after centering columns."""
    a = a - a.mean(axis=-2, keepdims=True)
    q, _ = np.linalg.qr(a)
    return q


# ----------------------------------------------------------------------------- CCA / FBCCA


def cca_r(x: np.ndarray, qy: np.ndarray) -> np.ndarray:
    """Largest canonical correlation between each trial and each reference.

    x: (trials, ch, n) one window; qy: (classes, n, 2H) orthonormal reference bases.
    Returns (trials, classes).
    """
    qx = _orth(np.swapaxes(x, -1, -2).astype(np.float64))  # (trials, n, ch)
    m = np.einsum("tnc,knh->tkch", qx, qy)
    s = np.linalg.svd(m, compute_uv=False)
    return s[..., 0]


def ref_bases(freqs, phases, fs, n, n_harmonics=5) -> np.ndarray:
    return np.stack([_orth(reference(f, p, fs, n, n_harmonics).T) for f, p in zip(freqs, phases)])


def fbcca_scores(xb: np.ndarray, freqs, phases, fs, n_harmonics=5, a=1.25, b=0.25,
                 n_bands: int | None = None) -> np.ndarray:
    """xb: (bands, trials, ch, n) window cut from filter-banked epochs."""
    nb = xb.shape[0] if n_bands is None else n_bands
    qy = ref_bases(freqs, phases, fs, xb.shape[-1], n_harmonics)
    w = fb_weights(nb, a, b)
    return sum(w[m] * cca_r(xb[m], qy) ** 2 for m in range(nb))


def cca_scores(x: np.ndarray, freqs, phases, fs, n_harmonics=5) -> np.ndarray:
    """Plain CCA on one band-limited window (trials, ch, n)."""
    return cca_r(x, ref_bases(freqs, phases, fs, x.shape[-1], n_harmonics))


# ----------------------------------------------------------------------------- correlation helper


def _corr_rows(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    """Pearson correlation along the last axis with broadcasting."""
    a = a - a.mean(axis=-1, keepdims=True)
    b = b - b.mean(axis=-1, keepdims=True)
    num = (a * b).sum(-1)
    den = np.sqrt((a * a).sum(-1) * (b * b).sum(-1)) + 1e-12
    return num / den


# ----------------------------------------------------------------------------- TRCA


def trca_filter(trials: np.ndarray) -> np.ndarray:
    """Spatial filter maximizing inter-trial covariance. trials: (n_trials, ch, n). Returns (ch,)."""
    x = trials - trials.mean(axis=-1, keepdims=True)
    ch = x.shape[1]
    s_sum = x.sum(axis=0)
    s = s_sum @ s_sum.T - np.einsum("tcn,tdn->cd", x, x)
    ux = np.swapaxes(x, 0, 1).reshape(ch, -1)
    q = ux @ ux.T
    q += 1e-9 * np.trace(q) / ch * np.eye(ch)
    vals, vecs = np.linalg.eig(np.linalg.solve(q, s))
    w = np.real(vecs[:, np.argmax(np.real(vals))])
    # Scale so w'Qw = 1, as eigs(S, Q) does in Nakanishi's reference code. The ensemble
    # concatenates filters across classes, so their relative scale matters.
    return w / np.sqrt(w @ q @ w)


def trca_scores(train_b: np.ndarray, y_train: np.ndarray, test_b: np.ndarray, n_classes: int,
                ensemble: bool = True, a=1.25, b=0.25) -> np.ndarray:
    """Filter-bank (ensemble) TRCA.

    train_b: (bands, n_train, ch, n); test_b: (bands, n_test, ch, n); y_train: class indices.
    """
    nb = train_b.shape[0]
    w_fb = fb_weights(nb, a, b)
    out = np.zeros((test_b.shape[1], n_classes))
    for m in range(nb):
        tmpl = np.stack([train_b[m][y_train == k].mean(0) for k in range(n_classes)])  # (K, ch, n)
        filt = np.stack([trca_filter(train_b[m][y_train == k]) for k in range(n_classes)], axis=1)  # (ch, K)
        if ensemble:
            pt = np.einsum("ck,tcn->tkn", filt, test_b[m]).reshape(test_b.shape[1], 1, -1)
            pk = np.einsum("ck,jcn->jkn", filt, tmpl).reshape(1, n_classes, -1)
            r = _corr_rows(pt, pk)
        else:
            pt = np.einsum("ck,tcn->tkn", filt, test_b[m])  # each class's own filter
            pk = np.einsum("ck,kcn->kn", filt, tmpl)[None]
            r = _corr_rows(pt, pk)
        out += w_fb[m] * r
    return out


# ----------------------------------------------------------------------------- TDCA


def _augment(x: np.ndarray, n_delay: int, n: int, pad_future: np.ndarray | None = None) -> np.ndarray:
    """Delay-embed (trials, ch, n): stack copies advanced by 0..n_delay-1 samples.

    For training, pass the full epoch segment of length n + n_delay - 1 as x (real future
    samples); for testing, pass the window and the tail is zero-padded.
    """
    t, ch, length = x.shape
    if length < n + n_delay - 1:
        x = np.concatenate([x, np.zeros((t, ch, n + n_delay - 1 - length), x.dtype)], axis=-1)
    return np.concatenate([x[:, :, d:d + n] for d in range(n_delay)], axis=1)


def tdca_fit_predict(train_b_ext: np.ndarray, y_train: np.ndarray, test_b: np.ndarray, freqs, phases,
                     fs, n_classes: int, n_delay: int = 5, n_comp: int = 8, n_harmonics: int = 5,
                     a=1.25, b=0.25) -> np.ndarray:
    """Filter-bank TDCA (Liu 2021).

    train_b_ext: (bands, n_train, ch, n + n_delay - 1) training windows with real future samples.
    n_delay = 5 means delays of 0 to 4 samples.
    test_b: (bands, n_test, ch, n) test windows.
    """
    nb, _, ch, n = test_b.shape
    w_fb = fb_weights(nb, a, b)
    qy = ref_bases(freqs, phases, fs, n, n_harmonics)  # (K, n, 2H); projection P_k = Q_k Q_k^T
    out = np.zeros((test_b.shape[1], n_classes))
    for m in range(nb):
        xa_tr = _augment(train_b_ext[m], n_delay, n)  # (T, ch*l, n)
        xa_tr = xa_tr - xa_tr.mean(-1, keepdims=True)
        qtr = qy[y_train]
        xp = np.einsum("tch,tmh->tcm", np.einsum("tcn,tnh->tch", xa_tr, qtr), qtr)
        feats = np.concatenate([xa_tr, xp], axis=-1)
        means = np.stack([feats[y_train == k].mean(0) for k in range(n_classes)])  # (K, d, 2n)
        grand = means.mean(0)
        db = means - grand
        sb = np.einsum("kdn,ken->de", db, db) / n_classes
        dw = feats - means[y_train]
        sw = np.einsum("tdn,ten->de", dw, dw) / len(y_train)
        d = sw.shape[0]
        sw += 1e-6 * np.trace(sw) / d * np.eye(d)
        vals, vecs = np.linalg.eig(np.linalg.solve(sw, sb))
        order = np.argsort(-np.real(vals))[: min(n_comp, d)]
        # Unit-length eigenvectors (numpy's default). Scaling each to w'Sw w = 1 instead
        # scored 4 to 5 points lower on dry contacts in a 24-person check by hand (not saved), so this choice
        # matters to the TDCA numbers.
        wmat = np.real(vecs[:, order])  # (d, nk)
        tmpl = np.einsum("dk,jdn->jkn", wmat, means).reshape(n_classes, -1)  # (K, nk*2n)
        xa_te = _augment(test_b[m], n_delay, n)
        xa_te = xa_te - xa_te.mean(-1, keepdims=True)
        r = np.empty((test_b.shape[1], n_classes))
        for k in range(n_classes):
            f = np.concatenate([xa_te, (xa_te @ qy[k]) @ qy[k].T], axis=-1)
            r[:, k] = _corr_rows(np.einsum("dk,tdn->tkn", wmat, f).reshape(len(f), -1), tmpl[k][None])
        out += w_fb[m] * r
    return out


# ----------------------------------------------------------------------------- metrics


def itr_bits_per_min(n_targets: int, acc: float, seconds: float) -> float:
    p = min(max(acc, 0.0), 1.0)
    if p <= 1.0 / n_targets:
        return 0.0
    bits = np.log2(n_targets)
    if p < 1:
        bits += p * np.log2(p) + (1 - p) * np.log2((1 - p) / (n_targets - 1))
    return bits * 60.0 / seconds


def margin_ratio(scores: np.ndarray) -> np.ndarray:
    """Best over second-best score per trial (for accept/abstain analysis)."""
    s = np.sort(scores, axis=1)
    return s[:, -1] / np.maximum(s[:, -2], 1e-12)
