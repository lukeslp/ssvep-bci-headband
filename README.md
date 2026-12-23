# SSVEP BCI Headband

**When eye tracking fails, could an EEG headband help someone spell a message?**

[Read the full design study](report/ssvep-report.md) · [Interactive report and calculator](https://dr.eamer.dev/reports/ssvep/) · [Research brief (PDF)](docs/research.pdf) · [Slides (PDF)](docs/presentation.pdf)

Imagine typing “I’d like some wat” and looking up at **water**. You might want to finish the word. You might also be checking what the other suggestions say. A communication device needs to leave room for both.

![Static twelve-target speller showing “I'd like some wat” with water selected. Predictions sit above grouped letters, Space, Undo and Speak.](docs/figures/speller.png)

*The proposed communication screen. Selecting “water” completes the word. Speaking the message is a separate choice. All illustrations on this page are static.*

This is a design study for a wearable brain–computer interface (BCI) for augmentative and alternative communication (AAC). It brings together a literature review, an analysis of public EEG recordings from **307 people across four datasets**, and a proposed design for typing, speech and computer control. The physical headband and the full communication workflow have yet to be tested.

## Why another way to spell?

In a [study of 32 people](https://doi.org/10.3390/brainsci7040035), seven couldn’t spell reliably with an eye tracker and eight couldn’t spell reliably with a visual BCI. **Only one person struggled with both.** Among the 18 who could use every system, the eye tracker was faster, averaging 19 characters per minute against nine with the BCI.

Six of the seven people who struggled with the eye tracker could use the BCI in that experiment. The proposed headband also relies on gaze. Instead of following the eyes with a camera, it would measure the brain’s electrical response to the screen.

## How a screen choice shows up in EEG

Each target changes brightness at a different rate. When someone looks at a target, electrical activity over the back of the head follows that rhythm. This response is called a **steady-state visual evoked potential**, or SSVEP.

![Illustrated EEG spectrum with a narrow peak at 12 Hz and smaller peaks at 24 and 36 Hz above the background rhythm.](docs/figures/spectrum.png)

*An illustrative spectrum for a 12 Hz target. The decoder can use the peaks at twice and three times the target frequency as additional evidence.*

In the speller above, “water” is assigned 10.25 Hz and “watching” 13.75 Hz. The decoder compares those rhythms with the electroencephalogram (EEG) recorded by the headband. If the leading scores are too close, it can wait. When a choice is clear enough to preview, the flicker stops so the person can read the result and cancel a mistake. The message bar stays still throughout.

That pause matters because **attention alone can’t establish intent**. The [interaction design](report/ssvep-report.md#interaction-design) separates waking the system, making a choice and confirming a consequential action. Predictions can save keystrokes, but the person can always spell an unusual word or name.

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

For someone trying to finish a sentence, waiting and repeating a choice cost time too. The [interactive calculator](https://dr.eamer.dev/reports/ssvep/#calc) lets you vary accuracy, the number of targets, time per choice and time to shift gaze. Its typing speeds are estimates. The [methods and limitations](report/ssvep-report.md#methods-and-limitations) explain what the recordings can establish.

## From a speller to a computer

A mail window might contain dozens of small controls. The same set of visual rhythms could serve them all by splitting a choice into two steps.

![Mail example. Choosing region A in the toolbar opens a second view with enlarged Reply, Reply all, Forward and Back targets.](docs/figures/hints.png)

*First choose the toolbar region, then choose Reply. Only the small badges would flicker. The underlying message and buttons would stay readable.*

The proposed software would get the names and actions of controls from the operating system’s accessibility tree. It would freeze the mapping during a selection. If a new message shifted the toolbar before the choice was complete, the software would discard that choice. A selection that began on **Reply** should never land on **Reply all**.

## What remains open

- **Everyday use.** Can someone refit the band tomorrow and still communicate? The [development plan](report/ssvep-report.md#development-plan) includes setup time, corrected characters per minute, unintended actions during reading and comparison with the person’s existing access method.
- **Display timing.** A browser can log a frame the monitor never shows. The [photodiode rig](rig/README.md) is designed to compare the frame log with light measured at the screen. Its software has been tested in simulation. Physical measurements are pending.
- **Comfort and safety.** The [safety discussion](report/ssvep-report.md#safety) covers visual fatigue, photosensitivity, independent review and an alternative that uses switch scanning without flicker. The proposed stimulus settings still need evaluation.

## Read further

The [full report](report/ssvep-report.md) includes the [hardware design](report/ssvep-report.md#hardware), [decoder roadmap](report/ssvep-report.md#decoder-roadmap), [related work](report/ssvep-report.md#related-work-and-market) and [references](report/ssvep-report.md#references). The [research notes](research/) go deeper into the source studies, hardware options and access methods.

For an offline copy with all figures and the calculator, [download the repository](https://github.com/lukeslp/ssvep-bci-headband/archive/refs/heads/main.zip), extract it and open **offline/report.html** in a browser.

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
