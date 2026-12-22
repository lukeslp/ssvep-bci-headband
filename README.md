# SSVEP BCI Headband

**Experimental planning for a wearable brain–computer interface for communication and computer control.**

Can someone use a monitor and an EEG headband to select a phrase, spell a word, or operate a computer? A steady-state visual evoked potential (SSVEP) is an electrical response to a repeating visual stimulus. When targets change brightness at different rates, a decoder can look for the attended rhythm in EEG measured over the back of the head.

The proposed design uses eight posterior contacts, a short calibration, and a preview before committing an action. Open questions include how well dry electrodes work after refitting the band, how often a glance causes an unintended action, and how consistently a person can communicate across days.

[Read the interactive report](https://dr.eamer.dev/reports/ssvep/) · [Markdown version](report/ssvep-report.md) · [View the slides](docs/presentation.pdf) · [Read the short research brief](docs/research.pdf)

## Try the simulator

Download the [repository ZIP](https://github.com/lukeslp/ssvep-bci-headband/archive/refs/heads/main.zip), extract it, and open **offline/index.html** in a browser. Choose **Run guided demo** to navigate a model desktop, open an inbox and confirm the phrase “I need water.” The guide uses synthetic EEG and static targets. It records confirmation silently. Manual confirmation can use a browser speech voice.

Click a target or press 1–4 to simulate attention. Each choice passes through the decoder. Escape pauses selection. Open **offline/presentation.html** for slides with speaker notes or **offline/report.html** for the full report with figures and an interactive speed calculator.

## Evidence and limitations

[Xing and colleagues](https://doi.org/10.1038/s41598-018-32283-8) tested a screen and a dry EEG headband with 11 people. After calibration, participants selected among 12 targets with 93.2% mean accuracy using one-second EEG windows. The [Rutgers ChatBCI-Assist project](research/A-landscape.md) explored a related communication task using an EEG cap. Its speller detects a brief P300 response when a row or column lights up. SSVEP selection instead looks for the repeating rhythm of a target.

| Analysis | Result | Interpretation |
| --- | --- | --- |
| [Headband benchmark](bench/results/real-eeg-benchmark.md) | On a 12-target task with 102 participants and one-second windows, the calibrated TDCA decoder averaged 73.5% correct with eight dry contacts and 92.2% with gel. | Both conditions used recordings from the same participants. Calibration and testing occurred in one session. |
| [Four-choice replay](evaluation/README.md) | The simulator’s decoder selected correctly on 372 of 600 intended trials, made five errors and abstained 223 times. | A separate recording set supplied three channels from ten participants. Correct selections ranged from 3 to 60 out of 60 per person. |

The main benchmark covers 307 participants across four public datasets. The four-choice replay uses a different task, frequency set and decision rule. It also triggered 87 commands in 1,200 trials where participants attended to a different flashing target. Measuring accidental commands during ordinary computer use will require continuous recordings with periods of inactivity. The proposed headband and display timing still need bench and participant evaluation.

## Repository guide

| Directory | Contents |
| --- | --- |
| [report](report/ssvep-report.md) | Experimental design, access tasks, display and safety considerations, evaluation criteria and references |
| [research](research/) | Literature notes on visual BCIs, decoding, hardware, clinical access and platform integration |
| [kit](kit/README.md) | JavaScript decoder, streaming filter bank, frequency planning and target layout |
| [bench](bench/README.md) | Python methods, dataset instructions and aggregate EEG results |
| [rig](rig/README.md) | Photodiode timing rig, firmware, display tests and simulation. The optical test page can produce flicker. |
| [web](web/) and [offline](offline/) | Editable and standalone versions of the four-choice simulator and presentation |
| [lab](lab/README.md) | Optional BrainFlow intake and a command-line EEG monitor |
| [evaluation](evaluation/README.md) | Reproducible four-choice replay and trial decisions |

## Build and test

The offline demo requires only a browser. Rebuilding it and the report uses Python 3 and a POSIX shell. The JavaScript tests use Node.js 24. The timing rig tests also use a C compiler. The Python benchmark has [separate requirements](bench/requirements.txt).

```sh
python3 build_offline.py
sh report/build.sh
npm --prefix kit test
npm --prefix rig test
node --test tests/decoder.test.mjs
python3 -m unittest discover -s tests -v
python3 -I bench/test_ssvep.py
```

The optional browser rehearsal runs with Playwright and Chromium using `node tests/browser.cjs`. Set `CHROMIUM_PATH` to select a system Chromium. See the [benchmark guide](bench/README.md) for the original dataset acquisition and processing commands.

## License

The code and documentation use the [MIT license](LICENSE). Third-party publications and EEG recordings retain their original terms. The repository includes aggregate benchmarks and derived trial decisions. The dataset authors distribute the recordings.
