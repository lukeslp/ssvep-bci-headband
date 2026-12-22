"""Tests for the benchmark decoders. Run: ../.venv/bin/python -I test_ssvep.py -v"""
import json, os, subprocess, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import ssvep as S

FS = 250.0
FREQS = np.array([9.25, 11.25, 13.25, 9.75, 11.75, 13.75, 10.25, 12.25, 14.25, 10.75, 12.75, 14.75])
PHASES = np.array([0, 0, 0, .5, .5, .5, 1, 1, 1, 1.5, 1.5, 1.5]) * np.pi


def synth(n_blocks=6, n_ch=4, seconds=2.6, onset=125, snr_amp=0.5, seed=1):
    """Synthetic epochs: per-target SSVEP (fundamental + 2nd harmonic) mixed into channels, plus noise."""
    rng = np.random.default_rng(seed)
    n = int(seconds * FS)
    t = (np.arange(n) - onset - 35) / FS
    mix = rng.normal(size=(n_ch, 2))
    xs, ys, bs = [], [], []
    for b in range(n_blocks):
        for k, (f, p) in enumerate(zip(FREQS, PHASES)):
            src = np.stack([np.sin(2 * np.pi * f * t + p), 0.5 * np.sin(4 * np.pi * f * t + 2 * p)])
            src[:, t < 0] = 0
            xs.append(snr_amp * mix @ src + rng.normal(size=(n_ch, n)))
            ys.append(k); bs.append(b)
    return np.array(xs), np.array(ys), np.array(bs)


class Decoders(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.x, cls.y, cls.b = synth()
        # Zero-phase here so these tests check the decoders' math. The synthetic response
        # switches on exactly at the window start, and a causal filter's settling there is a
        # property of live filtering, measured on real data in the benchmark itself.
        cls.xb = S.filter_bank(cls.x, FS, 5, causal=False)
        cls.win = cls.xb[..., 160:160 + 250]

    def test_default_filters_are_causal(self):
        x = np.random.default_rng(5).normal(size=(2, 3, 710)) + 40.0
        y = x.copy()
        y[..., 400:] += 50 * np.random.default_rng(6).normal(size=y[..., 400:].shape)
        a = S.filter_bank(S.notch(x, FS), FS, 5)
        b = S.filter_bank(S.notch(y, FS), FS, 5)
        self.assertTrue(S.CAUSAL)
        self.assertEqual(float(np.abs(a[..., :400] - b[..., :400]).max()), 0.0)
        # Zero-phase filtering lets the change leak backward; the reason it is not the default.
        za = S.filter_bank(S.notch(x, FS, causal=False), FS, 5, causal=False)
        zb = S.filter_bank(S.notch(y, FS, causal=False), FS, 5, causal=False)
        self.assertGreater(float(np.abs(za[..., :400] - zb[..., :400]).max()), 1.0)

    def test_cca_is_one_inside_reference_span(self):
        ref = S.reference(10.0, 0.3, FS, 250, 3)
        x = (np.random.default_rng(0).normal(size=(3, 6)) @ ref)[None]
        r = S.cca_r(x, S.ref_bases([10.0], [0.3], FS, 250, 3))
        self.assertAlmostEqual(float(r[0, 0]), 1.0, places=6)

    def test_cca_low_for_noise(self):
        x = np.random.default_rng(3).normal(size=(1, 4, 1000))
        r = S.cca_r(x, S.ref_bases([10.0], [0], FS, 1000, 2))
        self.assertLess(float(r[0, 0]), 0.15)

    def test_fbcca_classifies_synthetic(self):
        acc = (S.fbcca_scores(self.win, FREQS, PHASES, FS).argmax(1) == self.y).mean()
        self.assertGreater(acc, 0.9)

    def test_trca_and_ensemble_classify_synthetic(self):
        tr, te = self.b < 5, self.b == 5
        for ens in (False, True):
            sc = S.trca_scores(self.win[:, tr], self.y[tr], self.win[:, te], 12, ensemble=ens)
            self.assertGreater((sc.argmax(1) == self.y[te]).mean(), 0.9, f"ensemble={ens}")

    def test_tdca_classifies_synthetic(self):
        tr, te = self.b < 5, self.b == 5
        ext = self.xb[:, tr][..., 160:160 + 250 + 4]
        sc = S.tdca_fit_predict(ext, self.y[tr], self.win[:, te], FREQS, PHASES, FS, 12)
        self.assertGreater((sc.argmax(1) == self.y[te]).mean(), 0.9)

    def test_itr_matches_hand_calculation(self):
        self.assertAlmostEqual(S.itr_bits_per_min(40, 1.0, 1.5), np.log2(40) * 40, places=9)
        self.assertEqual(S.itr_bits_per_min(4, 0.25, 1.0), 0.0)

    def test_cca_matches_javascript_kit(self):
        rng = np.random.default_rng(11)
        x = rng.normal(size=(5, 300))
        y = S.reference(11.0, 0.0, FS, 300, 3) + 0.3 * rng.normal(size=(6, 300))
        py = float(S.cca_r(x[None], S._orth(y.T)[None])[0, 0])
        kit = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "kit", "src", "decoder.js")
        js = ("import {canonicalCorrelations} from %s; const d=JSON.parse(process.argv[1]);"
              "console.log(canonicalCorrelations(d.x, d.y)[0]);") % json.dumps(kit)
        out = subprocess.run(["node", "--input-type=module", "-e", js, json.dumps({"x": x.tolist(), "y": y.tolist()})],
                             capture_output=True, text=True, check=True).stdout
        self.assertAlmostEqual(py, float(out), places=6)


if __name__ == "__main__":
    unittest.main()
