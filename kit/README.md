# SSVEP kit

Reference pieces for a screen-and-headband SSVEP interface, written in plain JavaScript with no dependencies so the same files run in Node for testing and in a browser or Web Worker in the live system.

| File | What it does |
| --- | --- |
| `src/decoder.js` | Training-free decoding: CCA and filter-bank CCA (FBCCA, Chen et al. 2015 defaults), zero-phase Butterworth filters and line-noise notches, a `history` option, `StreamingFilterBank` (causal filters with running state for a live stream, and `reset()` after a gap) with `fbccaScoresFiltered`, a best-to-runner-up margin rule, and the Wolpaw ITR formula. |
| `src/stimulus.js` | Joint frequency-phase plans (JFPM), sampled sinusoidal luminance for any frequency below half the refresh rate, and a plan checker that flags octave overlap, crowded frequencies and the 15 to 25 Hz photosensitive band. |
| `src/hints.js` | Flicker-hint layout: give real on-screen controls flicker codes so that neighbors get distant frequencies, and split into a group stage when there are more controls than codes. |
| `src/synth.js` | Synthetic SSVEP epochs (1/f background, drifting alpha, line noise) for testing the pipeline. |
| `test/kit.test.js` | Fourteen checks, including CCA against the closed-form Pearson case, filter gain, the spectrum of a sampled 8.2 Hz flicker on a 60 Hz screen, hint coverage, filter history under drift, chunked streaming matching one pass, and the streaming filter surviving an empty first chunk and a reset. |
| `bench/synthetic.js` | CCA vs FBCCA across window length, channel count and SNR, plus an idle-rejection trade-off. Writes `results/synthetic-benchmark.md`. |
| `bench/real-eeg.js` | The kit's FBCCA on real recordings from the public wearable dataset, exported by `../bench/export_for_kit.py`; zero-phase or `causal` streaming mode. |

Use Node.js 24. From this `kit/` directory:

```bash
npm test
```

```bash
npm run bench
```

## What this proves and what it doesn't

The tests show the math is implemented correctly. The synthetic benchmark shows expected trends (FBCCA over CCA, more channels and longer windows help, a margin rule trades acceptance for safety). On real recordings (102 people, one headband worn with gel and with dry pins, 12 targets, 1 s windows, eight channels), the kit's FBCCA scored 39% dry and 65% wet when it filtered each bare window, and 46% dry and 70% wet with `StreamingFilterBank`. The Python bench in `../bench` has the full analysis. Real users with ALS, across days, are still untested.

## Known limits

- `fbccaScores` filters zero-phase on the buffer it is given, so the newest samples sit at a filter edge. On real dry recordings that cost about 7 points against `StreamingFilterBank`; use the streaming path in a live loop.
- FBCCA uses sine-cosine references and is blind to phase. Phase codes in a JFPM plan only help once a calibrated, template-based decoder (TRCA or TDCA) is added.
- The margin rule is a guard, not an intent detector. Looking at a target produces a real response whether or not the person means to select it.

## License

The code is available under the [MIT license](../LICENSE).
