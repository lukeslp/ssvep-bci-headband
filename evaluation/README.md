# Recorded EEG replay

**Experimental planning.** This analysis uses all ten participants and all 1,800 trials in the Nakanishi 12-target frequency–phase dataset. Sample order and class order follow the authors' README. The last three of eight recorded channels are labeled O1, Oz and O2 in the MOABB loader. [Study](https://doi.org/10.1371/journal.pone.0140703) · [Pinned dataset](https://github.com/mnakanishi/12JFPM_SSVEP/tree/2d4e281a430b4676f75c9270db839e963f172da5) · [Channel mapping](https://github.com/NeuroTechX/moabb/blob/develop/moabb/datasets/ssvep_nakanishi.py)

The replay calls the same decoder and selection gate as the browser. It substitutes four frequencies available in the recording, 9.25, 10.75, 12.25 and 13.75 Hz. The simulator uses 8, 9.5, 11.5 and 13 Hz. Each EEG epoch contains 1,114 samples at 256 Hz with stimulus onset at zero-based index 38. Analysis starts 38 samples after onset, scores 320-sample windows every 41 samples, and stops at the first command or the last window ending within four seconds of onset. The gate resets between trials. It uses fixed defaults without participant training.

## Outcomes

| Participant | Correct / 60 | Incorrect / 60 | Unanswered / 60 | Other frequency triggered a command / 120 |
| --- | ---: | ---: | ---: | ---: |
| 1 | 5 | 0 | 55 | 8 |
| 2 | 3 | 3 | 54 | 8 |
| 3 | 21 | 1 | 38 | 10 |
| 4 | 52 | 0 | 8 | 7 |
| 5 | 50 | 1 | 9 | 22 |
| 6 | 49 | 0 | 11 | 7 |
| 7 | 33 | 0 | 27 | 1 |
| 8 | 60 | 0 | 0 | 4 |
| 9 | 50 | 0 | 10 | 13 |
| 10 | 49 | 0 | 11 | 7 |
| **Total** | **372** | **5** | **223** | **87** |

The first-window winner matched the cue on 446/600 intended trials (74.3%), counting nine quality failures as unsuccessful. The gate accepted 377 commands during the intended trials and 372 of these matched the cue (98.7%). Counting every intended trial gives 62.0% correct. The median correct decision consumed 1.80 seconds of signal after onset. This time excludes gaze shifts, device and display latency, and corrections.

The 1,200 other-frequency trials involved deliberate attention to a different flashing stimulus on the same 12-target display. They measure frequency confusion. Continuous idle recordings, a physical headband and repeated sessions would be needed to estimate unsolicited commands per hour and day-to-day communication access.

## Reproduction

From the repository root, with Python 3.10+, SciPy and Node.js 18+:

```sh
git clone https://github.com/mnakanishi/12JFPM_SSVEP.git recordings
git -C recordings checkout --detach 2d4e281a430b4676f75c9270db839e963f172da5
python3 -m pip install scipy
python3 evaluation/benchmark.py recordings/data replay.csv
cmp evaluation/trials.csv replay.csv
```

The CSV has one row per anonymized participant, cue and repetition. A blank accepted frequency means abstention. A blank first-window frequency means insufficient channel quality. Selection time is in milliseconds from the recorded stimulus onset. The only included data are derived decisions. The authors distribute the original recordings under their own terms.
