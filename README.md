# SSVEP BCI Headband

**An eight-channel EEG headband and a software development kit for adding hands-free selection to existing applications.**

[Hardware design](report/ssvep-report.md#hardware) · [Developer kit](kit/README.md) · [Full design study](report/ssvep-report.md) · [Interactive report](https://dr.eamer.dev/reports/ssvep/)

A music player already knows how to pause a track. What would it take to select Pause by looking at it? The player supplies the controls. The headband measures the brain’s response to a visual rhythm. The software proposes a control, and the player decides whether the choice is still valid.

![Proposed signal path from the screen through visual response, EEG headband, amplifier, decoder and selection logic back to the host. A photodiode checks display timing.](docs/figures/chain.png)

**What exists today.** The repository contains a [JavaScript reference kit](kit/README.md), [display timing tools](rig/README.md) and an [analysis of public EEG recordings](bench/results/real-eeg-benchmark.md) from 307 people across four datasets. The headband is a design proposal. Physical timing measurements, cross-day testing and a production SDK are still ahead.

## How an app uses a selection

The app registers stable IDs, labels and positions. The kit can group nearby controls, assign target codes and hold the mapping steady during a selection. A stale result must never activate a different control after the screen changes.

```sh
node kit/examples/controls.js
```

The [example](kit/examples/controls.js) simulates a media player changing tracks while a selection is pending. It needs no dependencies, hardware or flashing display. The [SDK design](report/ssvep-report.md#the-sdk-and-the-host-application) describes the remaining work between a simulated choice and a live input device.

## How the headband detects a target

Each target changes brightness at a different rate. Electrical activity over the visual cortex can follow that rhythm. This response is called a **steady-state visual evoked potential** (SSVEP).

![Illustrative EEG spectrum with peaks at 12, 24 and 36 Hz.](docs/figures/spectrum.png)

For a 12 Hz target, the decoder can also look for peaks at 24 and 36 Hz. A close contest between targets can lead to no selection. Even a strong signal cannot establish whether a person intended to act, so the host can offer preview, confirmation and cancellation.

## What the recordings changed

A dry band would avoid applying gel each time someone wants to communicate. How much signal would that convenience cost? In the [wearable benchmark](bench/results/real-eeg-benchmark.md), the same 102 people wore an eight-channel headband with dry pins and with gel. Each trial had 12 possible targets.

![Mean one-second accuracy with eight dry contacts rose from 48% without calibration to 58% after about two minutes and 73% after five. With gel the corresponding results were 70%, 85% and 92%.](docs/figures/recordings.png)

*One-second EEG windows. Each row uses the same participants. Circles show the training-free decoder. Triangles and squares show a decoder trained on three and nine examples per target.*

### How many people reached 90% accuracy?

An average can hide the difference between a system that works well for some people and one that works consistently for most. Give the decoder **1.5 seconds** of EEG per choice and about five minutes of calibration. How many people reach at least 90% accuracy?

| Contacts used by the calibrated TDCA decoder | People reaching 90% |
| --- | ---: |
| Four dry contacts at O1, Oz, O2 and POz | 20 of 102 |
| Eight dry contacts | 47 of 102 |
| Eight gel contacts | 83 of 102 |

Including all eight dry channels in the analysis more than doubled the number who reached that threshold. Even then, fewer than half did. The proposed pilot would compare dry and semi-dry contacts against gel, then repeat the task after refitting the band on another day. These recordings cover calibration and testing within a single session.

### Where the contacts go

![Top view of the headband. Eight electrodes sit across the back of the head. The four highlighted sites are POz, PO3, PO4 and Oz. Reference and bias contacts sit on the forehead.](docs/figures/head.png)

Which four channels we kept also mattered. With four dry channels, one-second windows and about five minutes of calibration, replacing O1 and O2 with PO3 and PO4 raised average accuracy from 51% to 58%. Both layouts kept POz and Oz. The advantage varied across datasets, so the design keeps all eight sites. [See the placement analysis](report/ssvep-report.md#where-the-contacts-go).

### What does a more cautious decoder cost?

A decoder can improve its accuracy by staying silent on difficult trials. With eight dry channels, a confidence threshold tuned on one group held at 95% accuracy on accepted choices in the other group. But the median participant got a decision on just 56% of attempts. For 19 of 102 people, fewer than one in four attempts cleared the threshold.

Repeated attempts cost time even if the accepted choices are accurate. The [methods and limitations](report/ssvep-report.md#methods-and-limitations) explain which outcomes the recordings can establish.

## Reaching existing desktop controls

A mail window might contain dozens of small controls. The same set of visual rhythms could serve them all by splitting a choice into two steps.

![Mail example. Choosing region A in the toolbar opens a second view with enlarged Reply, Reply all, Forward and Back targets.](docs/figures/hints.png)

*First choose the toolbar region, then choose Reply. Only the small badges would flicker. The underlying message and buttons would stay readable.*

The proposed software would get the names and actions of controls from the operating system’s accessibility tree. It would freeze the mapping during a selection. If a new message shifted the toolbar before the choice was complete, the software would discard that choice. A selection that began on **Reply** should never land on **Reply all**.

## What remains open

- **Everyday use.** Can someone refit the band tomorrow and still communicate? The [development plan](report/ssvep-report.md#development-plan) includes setup time, corrected characters per minute, unintended actions during reading and comparison with the person’s existing access method.
- **Display timing.** A browser can log a frame the monitor never shows. The [photodiode rig](rig/README.md) is designed to compare the frame log with light measured at the screen. Its software has been tested in simulation. Physical measurements are pending.
- **Comfort and safety.** The [safety discussion](report/ssvep-report.md#safety) covers visual fatigue, photosensitivity, independent review and an alternative that uses switch scanning without flicker. The proposed stimulus settings still need evaluation.

## Read further

[Research brief (PDF)](docs/research.pdf) · [Four-choice experiment slides (PDF)](docs/presentation.pdf)

The [full report](report/ssvep-report.md) includes the [hardware design](report/ssvep-report.md#hardware), [decoder roadmap](report/ssvep-report.md#decoder-roadmap), [related work](report/ssvep-report.md#related-work-and-market) and [references](report/ssvep-report.md#references). The [research notes](research/) go deeper into the source studies, hardware options and access methods.

For an offline copy with all figures and the calculator, [download the repository](https://github.com/lukeslp/ssvep-bci-headband/archive/refs/heads/main.zip), extract it and open **offline/report.html** in a browser.

## Repository guide

| Directory | Contents |
| --- | --- |
| [report](report/ssvep-report.md) | Experimental design, access tasks, display and safety considerations, evaluation criteria and references |
| [research](research/) | Literature notes on visual BCIs, decoding, hardware, clinical access and platform integration |
| [kit](kit/README.md) | Selection API, JavaScript decoder, streaming filter bank, frequency planning and target layout |
| [bench](bench/README.md) | Python methods, dataset instructions and aggregate EEG results |
| [rig](rig/README.md) | Photodiode timing rig, firmware, display tests and simulation. The optical test page can produce flicker. |
| [web](web/) and [offline](offline/) | Editable and standalone versions of the four-choice simulator and presentation |
| [lab](lab/README.md) | Optional BrainFlow intake and a command-line EEG monitor |
| [evaluation](evaluation/README.md) | Reproducible four-choice replay and trial decisions |

<details>
<summary>Try the optional four-choice simulator</summary>

Download the [repository ZIP](https://github.com/lukeslp/ssvep-bci-headband/archive/refs/heads/main.zip), extract it, and open **offline/index.html** in a browser. Choose **Run guided demo** to navigate a model desktop, open an inbox and confirm the phrase “I need water.” The guide uses synthetic EEG and static targets. It records confirmation silently. Manual confirmation can use a browser speech voice.

Click a target or press 1–4 to simulate attention. Each choice passes through the decoder. Escape pauses selection. Open **offline/presentation.html** for slides with speaker notes or **offline/report.html** for the full report with figures and an interactive speed calculator.

The [recorded EEG replay](evaluation/README.md) examines this decoder separately. On 600 intended trials it made 372 correct choices, made five errors and abstained 223 times. It also triggered 87 commands in 1,200 trials directed at other flashing targets. Measuring accidental actions during ordinary reading requires a different test with continuous idle periods.

</details>

<details>
<summary>Build and test the software</summary>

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

</details>

## License

The code and documentation use the [MIT license](LICENSE). Third-party publications and EEG recordings retain their original terms. The repository includes aggregate benchmarks and derived trial decisions. The dataset authors distribute the recordings.
