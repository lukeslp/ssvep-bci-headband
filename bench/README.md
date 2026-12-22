# Real-EEG bench

Offline benchmark of SSVEP decoders on four public datasets (307 people), restricted to the electrode sites a headband can reach. This is Phase 0.2 of the report's build plan. Results: `results/real-eeg-benchmark.md` (tables) and `results/summary.json` (most of the report's numbers; the filter-span and kit numbers are in `results/filter-span.json` and `results/kit-real-eeg.jsonl`).

## Run it

The recorded environment uses Python 3.13 and the versions in `requirements.txt`. JavaScript cross-checks use Node.js 24. With those dependencies already installed, `.venv/bin/python -I bench/test_ssvep.py -v` runs on synthetic signals without recordings or network access. Environment setup and the `data/fetch-*.sh` commands below need network access.

```bash
# From the repository root:
uv venv --python 3.13 .venv && uv pip install --python .venv/bin/python -r bench/requirements.txt   # once; pins the versions behind the committed results
.venv/bin/python -I bench/test_ssvep.py -v          # 8 tests, includes a cross-check against the JS kit's CCA and a causality check
data/fetch-zhu.sh                                    # 106 files, ~970 MB, MD5-checked (figshare 13560281, CC BY 4.0)
data/fetch-thu.sh benchmark && data/fetch-thu.sh beta   # ~3.7 GB + ~5.3 GB, size-checked
data/fetch-eldbeta.sh                                # 18.6 GB transferred, MD5-checked; keeps the 2.8 GB of epoch files (figshare 18032669, CC BY 4.0)
cd bench
../.venv/bin/python -I convert.py benchmark && ../.venv/bin/python -I convert.py beta            # 13 posterior channels, float32
../.venv/bin/python -I convert.py benchmark --with-refs && ../.venv/bin/python -I convert.py beta --with-refs   # adds M1, M2, Fpz
../.venv/bin/python -I convert.py eldbeta && ../.venv/bin/python -I convert.py eldbeta --with-refs
../.venv/bin/python -I run_zhu.py            # wearable set: ~130 s per person per worker (16 workers: ~15 min)
../.venv/bin/python -I run_zhu_supp.py       # calibration curve at 1.5 s
../.venv/bin/python -I run_zhu_sets.py       # named four-electrode sets
../.venv/bin/python -I run_zhu_chrono.py     # calibrate on the first blocks, test on later ones
../.venv/bin/python -I run_thu.py benchmark && ../.venv/bin/python -I run_thu.py beta && ../.venv/bin/python -I run_thu.py eldbeta
../.venv/bin/python -I sites_thu.py benchmark && ../.venv/bin/python -I sites_thu.py beta && ../.venv/bin/python -I sites_thu.py eldbeta   # site search, three references (benchmark ~30 min, beta ~35, eldbeta a few)
../.venv/bin/python -I run_age.py            # older against younger adults on the five shared frequencies
../.venv/bin/python -I check_eldbeta_paper.py && ../.venv/bin/python -I cohort_ages.py   # eldBETA against its paper; ages from the data
../.venv/bin/python -I check_prefilter.py   # does a BETA-style zero-phase pre-filter change the matched comparison? (it does not)
../.venv/bin/python -I site_rank_intervals.py   # uncertainty on the electrode-set ranks and set differences
../.venv/bin/python -I summarize.py          # writes results/real-eeg-benchmark.md and results/summary.json
../.venv/bin/python -I check_filter_span.py   # FBCCA under four filtering spans (zero-phase spans are explicit)
../.venv/bin/python -I gen_report_parts.py   # writes report/parts/fig-recordings.html from summary.json
```

Each runner caches one JSON per person under `results/<run>/`, so an interrupted run resumes. These disposable caches and execution logs are ignored by Git. The repository keeps aggregate tables and summaries, including the labeled historical zero-phase comparison, in `results/`. Regenerate the participant caches before rerunning `summarize.py` or analyses that read them.

## Files

| File | What it does |
|---|---|
| `ssvep.py` | Filter bank (Chebyshev I, Nakanishi's sub-bands), CCA, FBCCA, TRCA and ensemble TRCA, TDCA (Liu 2021), Wolpaw ITR |
| `datasets.py` | Loaders returning one layout: trials x channels x samples, labels, blocks, frequencies, phases |
| `convert.py` | Extracts each archive into its own empty directory, keeps 13 posterior channels (plus M1, M2, Fpz with `--with-refs`), deletes the extracted `.mat` |
| `run_*.py`, `sites_thu.py` | The analyses; see the docstrings. `run_age.py` compares older and younger adults on a matched task |
| `check_eldbeta_paper.py`, `cohort_ages.py` | eldBETA against its paper's own results; participant ages read from each dataset |
| `check_prefilter.py` | Applies a zero-phase 3 to 100 Hz pre-filter, as BETA's authors did, to the two sets released without one and reruns the matched comparison |
| `site_rank_intervals.py` | Bootstrap intervals on the O-row set's rank and on the difference between the recommended four sites and the O-row four, in every dataset |
| `summarize.py` | Means, standard errors, paired bootstrap intervals, split-half checks, abstain analysis |
| `export_for_kit.py` | Raw windows for the JavaScript kit (`kit/bench/real-eeg.js`) |
| `check_filter_span.py` | FBCCA under four filtering spans: whole trial, running causal filter, history plus window, bare window |
| `gen_report_parts.py`, `gen_headmap.py` | The report's recordings figure and electrode map |

## Choices that matter

- **Windows start 0.14 s after stimulus onset** in all four datasets.
- **Filters run causally.** Each epoch is filtered from its first sample, 0.64 s before the window, with steady-state initial conditions, as a live decoder's running filter would be; windows are cut afterwards, so nothing recorded after a window can reach it. `SSVEP_FILTER=zerophase` reproduces the earlier analysis, which filtered whole epochs with zero-phase (forward-backward) filters. That analysis's summaries are kept in `results/zerophase-2026-11-29/`, so the comparisons below can be checked. An audit on 2026-11-29 showed that this let samples after each window shape it. On the wearable set's eight dry channels with about five minutes of calibration, moving to causal filtering cost TDCA 3.8 points at 1 s and 4.3 at 1.5 s (59 to 47 of 102 people at 90% or better at 1.5 s; the archived summary says 58 because it counted without the tolerance described below), and ensemble TRCA 4.8 and 6.4. At 2 s both gained (TDCA 79.3 to 80.7%, ensemble TRCA 54.3 to 60.2%), and gel results barely moved. `check_filter_span.py` still compares four filtering spans for FBCCA on the wearable set (1 s, eight channels): dry 51.7% whole epoch, 48.1% causal (the same number the main bench now gives), 44.9% zero-phase over 0.5 s of history plus the window, 42.3% filtering the bare window; gel 72.2, 70.5, 70.3 and 67.8%. The kit's `StreamingFilterBank` on the same windows: dry 46.1%, gel 69.9%, four dry channels 31.1%, against 39.3%, 65.2% and 19.4% when the kit filters each bare window.
- **Windows up to 2 s are valid.** The earlier claim that a response to the flicker stopping spoils the last 0.2 s of a 2 s window was wrong: the 2 s window (samples 160 to 660) ends at the latency-shifted stimulus offset, and the drop came from the zero-phase filters smearing activity from after the window into its end. The gate forecast uses 1.5 s because shorter windows mean faster selections; 2 s is in every table.
- **Counting people at 90%.** Trained-decoder accuracies are means over folds, so 108 of 120 can be stored as 0.8999999999999998. `summarize.py` counts with a tolerance far below one trial.
- **TRCA filters are scaled so w'Qw = 1**, as `eigs(S, Q)` does in Nakanishi's reference code; the ensemble concatenates filters, so their relative scale matters. TDCA uses unit-length eigenvectors (numpy's default); scaling to w'Sw w = 1 scored 4 to 5 points lower on dry contacts in a 24-person check run by hand on 2026-11-29, which was not saved as a result file.
- **The wearable dataset's electrode labels are reversed in its readme.** The readme says index 1 is wet and 2 is dry; in the data, the first index averages 262 kOhm in `Impedance.mat` and scores about 20 points lower, matching the paper's dry figures. `datasets.py` uses dry = first index.
- **Fixed filter-bank weights** (Chen 2015: a = 1.25, b = 0.25, 5 sub-bands). The wearable paper tuned its weights per electrode type on the same data, so it reports slightly higher FBCCA and TRCA figures.
- **TDCA:** delays of 0 to 4 samples (real future samples during training, zero padding at test), 8 components, sine-cosine projection with 5 harmonics.
- **Line noise:** a 50 Hz and 100 Hz notch on all four datasets (recorded in China), causal like the other filters unless `SSVEP_FILTER=zerophase`.
- **BETA arrives pre-filtered.** Its authors band-passed the released epochs from 3 to 100 Hz with a zero-phase filter, so BETA cannot be made fully causal here. That filter is flat across the bands the decoders use, and the effect is measured, not assumed: `check_prefilter.py` applies the same kind of filter to the Benchmark and eldBETA epochs, and no accuracy in the nine-channel matched comparison moves by more than 0.1 point (`results/prefilter-check.json`). For reference, eldBETA's paper says its epochs were not filtered, and the Benchmark's readme mentions only the amplifier's 50 Hz notch.

## Checks against published numbers (wearable set, all 8 channels, causal filtering)

| Measure | Window | Dry here | Dry paper | Wet here | Wet paper |
|---|---|---|---|---|---|
| CCA, 5 harmonics | 1 s | 46.5 | 49.7 | 67.4 | 68.4 |
| FBCCA | 1 s | 48.1 | 53.0 | 70.5 | 73.0 |
| FBCCA | 2 s | 69.1 | 73.0 | 85.5 | 86.0 |
| Filter-bank TRCA, 3 bands | 1 s | 48.5 | 62.0 | 84.4 | 88.0 |
| Filter-bank TRCA, 3 bands | 2 s | 56.1 | 73.0 | 90.0 | 93.0 |

The paper's analysis was offline. With the earlier whole-epoch zero-phase filtering, CCA and FBCCA at 1 s came within 1.3 points of it (FBCCA 51.7 and 72.2). Causal filtering costs most on dry contacts and short windows, and TRCA, which rewards anything repeated across trials, loses most. TDCA, which the report's conclusions use, exceeds every figure the paper gives at the same window length (dry 73.5 and 80.7% at 1 and 2 s; wet 92.2 and 95.7%).

## eldBETA against its paper (nine channels, leave-one-block-out)

| Measure | Paper | Zero-phase here | Causal here |
|---|---|---|---|
| TDCA, 1 s | 92.5 | 92.4 | 92.0 |
| Ensemble TRCA, 1 s | 86.8 | 87.2 | 87.0 |
| FBCCA, 5 s | 91.7 | 91.3 | 91.3 |
| CCA, 5 s | 85.4 | 85.4 | 85.4 |

The group-average Oz spectrum peaks within 0.02 Hz of the labeled frequency for all nine targets (`label_check` in `results/eldbeta-validation.json`). Ages in the files run 51 to 81 (four people are 51; the paper says 52 to 81), mean 63.2, matching the dataset's own participants table.

## Electrode sets, with uncertainty (`site_rank_intervals.py`)

POz+PO3+PO4+Oz minus O1+Oz+O2+POz at 1 s, paired over people, 95% bootstrap interval:

| Recording | FBCCA | Calibrated TDCA |
|---|---|---|
| Headband, dry (102) | +6.9 (+4.8 to +9.1) | +6.9 (+4.8 to +9.0) |
| Headband, wet (102) | +16.2 (+13.4 to +19.4) | +12.2 (+9.7 to +14.9) |
| Benchmark, mastoid reference (35) | +3.4 (-0.4 to +7.6) | +6.4 (+3.0 to +10.6) |
| BETA, mastoid reference (70) | +0.3 (-2.4 to +3.4) | +4.8 (+2.7 to +7.2) |
| eldBETA, mastoid reference (100) | -2.3 (-4.3 to -0.3) | +0.7 (-0.8 to +2.2) |

Forehead-referenced results are within a point of these. Ranks are far less certain than differences: the O-row set's rank among 210 four-site sets has a 95% interval of 18th to 114th on the Benchmark (mastoids), 38th to 115th on BETA and 3rd to 37th on eldBETA. Rely on the differences, not the ranks.

## Older against younger adults (`run_age.py`)

The comparison uses the five frequencies all three cap sets share (8, 9, 10, 11 and 12 Hz), nine channels, and TDCA trained on three blocks in every set. Each block is tested in turn, so a person contributes 30, 20 or 35 test trials in the Benchmark, BETA and eldBETA.

- **At 1 s:** FBCCA scores 84.6% (Benchmark), 73.9% (BETA) and 70.9% (eldBETA); TDCA scores 96.6%, 88.8% and 88.3%.
- **Differences with TDCA:** eldBETA minus BETA is -0.4 points (95% interval -5.2 to +4.2); eldBETA minus the Benchmark is -8.2 (-12.5 to -3.8).
- **Age inside eldBETA:** accuracy does not fall with age (Spearman +0.04 to +0.12, none significant).
- **Reading the intervals:** each is per comparison, with no correction for making many of them. An interval that spans zero rules out only a large gap, here about 5 points.
- **The scale matters.** The Benchmark group is near the ceiling with TDCA, which compresses its gap in points: 88.3% against 96.6% is still about three times the errors. On a log-odds scale the trained gap to the Benchmark (1.3) is larger than the untrained one (0.8). So training narrows the age gap in accuracy points, in both comparisons, but not on every scale.

What the recordings cannot match:

- **Room:** the Benchmark and eldBETA were recorded in shielded rooms, BETA outside one.
- **Experience:** nobody in BETA was new to SSVEP; the Benchmark has 8 experienced people of 35; eldBETA's paper does not say. Inside the Benchmark the experienced people scored about 3 points above the new ones, not a reliable difference (permutation p from 0.2 to 0.8). Against the Benchmark's 27 new people alone, the older group's gap with TDCA at 1 s is 7.5 points instead of 8.2, so experience explains little of it.
- **Targets on screen:** the younger groups saw 40 flicker at once, the older group 9. Whether fewer flickers help is not settled: one study found SSVEP amplitude unchanged across the numbers of stimuli it tested (Wang et al. 2020, doi:10.3390/brainsci10090616, abstract).
- **Position:** by target index, the five shared frequencies are the first five keys of the Benchmark's top row, scattered keys on BETA's keyboard layout, and the four corners and center of eldBETA's 3 x 3 grid.

## Limits

Volunteers in labs (first-time users on the wearable set; the older adults wore gel caps); calibration and test in one session (the chronological check trains on the first blocks only, which is closer to real use but still one sitting); a 60 Hz LCD; four-channel results are subsets of an eight-channel recording. None of the datasets has long idle periods, so false activations at rest are not measured here. No dataset has older adults on dry contacts.

## License

The code is available under the [MIT license](../LICENSE). The filter-bank design follows Nakanishi's MIT-licensed TRCA-SSVEP reference code, as attributed in `ssvep.py`. Dataset licenses apply separately; see the source notes in [research/B-decoding.md](../research/B-decoding.md).
