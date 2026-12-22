"""Loaders for the three public SSVEP datasets, returning a common layout.

Each loader yields (subject_id, Epochs) with
  x: (trials, channels, samples) float64, raw microvolts
  y: (trials,) target index; block: (trials,) block index
  ch: channel names; freqs, phases (radians); fs; onset (sample index of stimulus onset)
"""
from __future__ import annotations
import glob, os
from dataclasses import dataclass
import numpy as np
import scipy.io as sio

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")

@dataclass
class Epochs:
    x: np.ndarray
    y: np.ndarray
    block: np.ndarray
    ch: list
    freqs: np.ndarray
    phases: np.ndarray
    fs: float
    onset: int
    max_window_s: float

    def pick(self, names):
        idx = [self.ch.index(n) for n in names]
        return Epochs(self.x[:, idx], self.y, self.block, list(names), self.freqs, self.phases,
                      self.fs, self.onset, self.max_window_s)

# --------------------------------------------------------------------------- Zhu 2021 wearable
ZHU_CH = ["POz", "PO3", "PO4", "PO5", "PO6", "Oz", "O1", "O2"]
ZHU_FREQS = np.array([9.25, 11.25, 13.25, 9.75, 11.75, 13.75, 10.25, 12.25, 14.25, 10.75, 12.75, 14.75])
ZHU_PHASES = np.array([0, 0, 0, .5, .5, .5, 1, 1, 1, 1.5, 1.5, 1.5]) * np.pi
ZHU_ELECTRODE = {"dry": 0, "wet": 1}  # dim 3 of data. The readme says 1=wet, 2=dry, but index 0 averages 262 kOhm in Impedance.mat and scores lower (paper: dry 262, wet 20 kOhm)

def zhu_subjects():
    return sorted(glob.glob(os.path.join(ROOT, "zhu2021-wearable", "S[0-9][0-9][0-9].mat")))

def load_zhu(path, electrode):
    d = sio.loadmat(path)["data"]  # (8, 710, 2, 10, 12): ch, time, electrode, block, target
    e = d[:, :, ZHU_ELECTRODE[electrode]]  # (8, 710, 10, 12)
    x = np.transpose(e, (2, 3, 0, 1)).reshape(-1, 8, 710)  # (block*target, ch, time)
    block = np.repeat(np.arange(10), 12)
    y = np.tile(np.arange(12), 10)
    return Epochs(x, y, block, list(ZHU_CH), ZHU_FREQS, ZHU_PHASES, 250.0, 125, 2.0)

def zhu_impedance():
    return sio.loadmat(os.path.join(ROOT, "zhu2021-wearable", "Impedance.mat"))["Impedance"]  # (8,10,2,102)

# --------------------------------------------------------------------------- Tsinghua Benchmark / BETA (derived npz)
DERIVED = os.path.join(ROOT, "derived")

def derived_subjects(name):
    return sorted(glob.glob(os.path.join(DERIVED, name, "S*.npz")), key=lambda p: int(os.path.basename(p)[1:-4]))

def load_derived(path):
    z = np.load(path, allow_pickle=False)
    return Epochs(z["x"].astype(np.float64), z["y"], z["block"], [str(c) for c in z["ch"]], z["freqs"],
                  z["phases"], float(z["fs"]), int(z["onset"]), float(z["max_window_s"]))
