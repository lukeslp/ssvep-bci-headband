# Synthetic benchmark

Generated 2026-11-28 by `npm run bench`. 12 targets at 9.25 to 14.75 Hz (0.5 Hz steps), 250 Hz sampling, 8 trials per target per cell, background of shared and per-channel 1/f noise, a drifting alpha rhythm and 60 Hz line noise. ITR assumes 0.5 s for the gaze shift between selections.

**Synthetic data checks that the code works and shows trends. It does not predict accuracy on real people.**

| Channels | SNR (dB) | Window (s) | CCA | FBCCA | FBCCA ITR (bits/min) |
|---:|---:|---:|---:|---:|---:|
| 3 | -16 | 0.5 | 7.3% | 12.5% | 0.9 |
| 3 | -16 | 1 | 7.3% | 19.8% | 3.7 |
| 3 | -16 | 2 | 5.2% | 20.8% | 2.6 |
| 3 | -12 | 0.5 | 10.4% | 21.9% | 7.5 |
| 3 | -12 | 1 | 18.8% | 55.2% | 41.7 |
| 3 | -12 | 2 | 21.9% | 75.0% | 45.8 |
| 3 | -8 | 0.5 | 22.9% | 72.9% | 108.3 |
| 3 | -8 | 1 | 69.8% | 96.9% | 131.0 |
| 3 | -8 | 2 | 87.5% | 99.0% | 83.2 |
| 8 | -16 | 0.5 | 13.5% | 30.2% | 17.2 |
| 8 | -16 | 1 | 15.6% | 64.6% | 56.9 |
| 8 | -16 | 2 | 21.9% | 87.5% | 62.6 |
| 8 | -12 | 0.5 | 34.4% | 71.9% | 105.3 |
| 8 | -12 | 1 | 65.6% | 99.0% | 138.6 |
| 8 | -12 | 2 | 87.5% | 100.0% | 86.0 |
| 8 | -8 | 0.5 | 70.8% | 100.0% | 215.1 |
| 8 | -8 | 1 | 100.0% | 100.0% | 143.4 |
| 8 | -8 | 2 | 100.0% | 100.0% | 86.0 |

## Idle rejection (3 channels, 1 s, -8 dB)

Thresholds on the best-to-second score ratio, set from 400 background-only epochs, applied to 240 real selections.

| Idle epochs rejected | Ratio threshold | Selections accepted | Accepted selections correct |
|---:|---:|---:|---:|
| 95.0% | 1.459 | 62.9% | 100.0% |
| 99.0% | 1.636 | 39.6% | 100.0% |

A ratio rule alone is not an intent detector: a person who simply looks at a target produces a real SSVEP. See the report's interaction section for the arm, select, confirm design.
