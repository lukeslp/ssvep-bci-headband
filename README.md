# SSVEP BCI Headband

**[Read the interactive design report](https://dr.eamer.dev/reports/ssvep/)** · [Markdown](report/ssvep-report.md) · [Research brief (PDF)](docs/research.pdf) · [Slides (PDF)](docs/presentation.pdf)

What if someone can look at a word, but a camera can’t reliably track their eyes? This project explores a second way to select it. Each target on a screen changes brightness at a different rate. An EEG headband picks up the brain’s response to that rhythm, called a steady-state visual evoked potential (SSVEP).

The proposed first product is a communication screen for typing and speech. A person can read the choices at rest, activate selection, preview a word and cancel a mistake before speaking. The hard part is telling a deliberate choice from a glance.

## Why investigate another way to spell?

In a [32-person comparison](https://doi.org/10.3390/brainsci7040035), seven people struggled to spell reliably with eye tracking and eight with SSVEP. Only one struggled with both. Among the 18 who could use every system, eye tracking was faster. The practical question is who gains access to communication when they have another option.

## What the recordings changed

The [benchmark](bench/results/real-eeg-benchmark.md) draws on four public datasets covering 307 people. In the wearable study, the same 102 people used dry and gel contacts. With the TDCA decoder and about five minutes of calibration, how many reached 90% accuracy choosing among 12 targets in a 1.5-second window?

| Contact configuration | People reaching 90% |
| --- | ---: |
| Four dry contacts at O1, Oz, O2 and POz | 20 of 102 |
| Eight dry contacts | 47 of 102 |
| Eight gel contacts | 83 of 102 |

That gap shaped the proposed pilot. Keep eight contacts, compare dry and semi-dry options against gel, then refit the band on a different day. The public recordings measure performance within one session. They leave open whether someone can put the band back on tomorrow and use it to have a conversation.

## Inside the report

- **[Product and access](https://dr.eamer.dev/reports/ssvep/#interaction-design)** follows a selection from waking the screen through preview, confirmation and Undo.
- **[Research and tradeoffs](https://dr.eamer.dev/reports/ssvep/#what-the-public-recordings-show)** compares contact placement, calibration and decoding. The [speed calculator](https://dr.eamer.dev/reports/ssvep/#calc) estimates how errors affect typing.
- **[Engineering handoff](https://dr.eamer.dev/reports/ssvep/#engineering-handoff)** identifies the next bench test, the evidence to retain and the conditions for advancing to a pilot.

The headband is a proposal. The team can reproduce the analysis and run the timing software in simulation today. Physical display measurements and evaluation with people are still ahead. For offline reading, open **offline/report.html** in the [downloaded repository](https://github.com/lukeslp/ssvep-bci-headband/archive/refs/heads/main.zip).

## Optional four-choice simulator

Download the [repository ZIP](https://github.com/lukeslp/ssvep-bci-headband/archive/refs/heads/main.zip), extract it, and open **offline/index.html** in a browser. Choose **Run guided demo** to navigate a model desktop, open an inbox and confirm the phrase “I need water.” The guide uses synthetic EEG and static targets. It records confirmation silently. Manual confirmation can use a browser speech voice.

Click a target or press 1–4 to simulate attention. Each choice passes through the decoder. Escape pauses selection. Open **offline/presentation.html** for slides with speaker notes or **offline/report.html** for the full report with figures and an interactive speed calculator.

The [recorded EEG replay](evaluation/README.md) examines this decoder separately. On 600 intended trials it made 372 correct choices, made five errors and abstained 223 times. It also triggered 87 commands in 1,200 trials directed at other flashing targets. Measuring accidental actions during ordinary reading requires a different test with continuous idle periods.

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
