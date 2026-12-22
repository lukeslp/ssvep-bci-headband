# Screen-based SSVEP access

**Experimental planning.** A monitor can present several visual targets at distinct frequencies. When a person looks at one, EEG recorded over the visual cortex can contain a response at its frequency and harmonics. Detecting that response can select a letter, phrase, or desktop command. A practical question is how often a person can make an intended selection after fitting the headband each day and how often an unintended command interrupts another activity.

## What has been demonstrated

| Study | Population and task | Finding |
| --- | --- | --- |
| Xing et al. | Eleven healthy participants, eight dry posterior electrodes, 12 targets | A trained TRCA decoder using a one-second window averaged 93.2% accuracy and 92.35 bits/min. This directly demonstrates a screen-and-headband selector under structured conditions. [Study](https://pmc.ncbi.nlm.nih.gov/articles/PMC6168577/) |
| Peters et al. | Two people with late-stage ALS and visual impairments using Shuffle Speller | SSVEP copy-spelling accuracy averaged 57% and 65% across sessions. The same participants reached 89% and 100% at their best. Setup, calibration and within-person variability matter for everyday communication. [Study](https://doi.org/10.3389/fnhum.2020.595890) |
| Preetha and Sasikala | Ten participants, a single wireless EEG channel, cursor navigation and spoken word output | The authors reported 95.2% target identification and 1.05 s detection time. A complete word can require several navigational selections. [Study](https://doi.org/10.1016/j.compbiomed.2025.110062) |
| Rutgers ChatBCI-Assist | Ten healthy participants using an EEG cap and a screen-based P300 speller | The system used transient responses to highlighted items, adaptive stopping, and local word and phrase suggestions. Its 19.7 characters/min for exact copying and 30.7 characters/min for meaning-equivalent wording describe different communication tasks. [Paper](https://doi.org/10.1109/TBME.2026.3693965) |
| Lesenfants et al. | Gaze-independent two-choice visual BCI with locked-in participants | Two of six participants exceeded chance offline and one of four communicated online. Attention without an eye movement presents a separate technical and clinical challenge. [Study](https://orbi.uliege.be/handle/2268/173062) |

Most high-throughput visual keyboards use overt gaze. Eliminating an eye tracker can change the equipment and setup while still requiring a person to see and attend to individual targets. For people with limited vision or eye movement, auditory or tactile access, switches, partner-assisted scanning, and modified eye gaze provide relevant comparison conditions. [AAC feature matching](https://pubmed.ncbi.nlm.nih.gov/29860376/)

## From a response to a command

Canonical correlation analysis compares multichannel EEG to reference sinusoids. Filter-bank CCA pools results across bands to include information from harmonics. Participant-specific templates and task-related component analysis can exploit repeatable spatial and temporal patterns after calibration. Report the calibration time and evaluate on held-out trials or sessions after refitting the electrodes. [CCA](https://pubmed.ncbi.nlm.nih.gov/17152442/) · [Filter-bank CCA](https://doi.org/10.1088/1741-2560/12/4/046008) · [TRCA](https://pmc.ncbi.nlm.nih.gov/articles/PMC5783827/)

The highest scoring frequency always exists for a usable window. A self-paced interface also needs an idle state. The four-choice simulator checks channel quality, a minimum score and the margin above the runner-up, then requires agreement on consecutive windows. After a command, two low-evidence windows release the selection. Overlapping windows contain correlated evidence. [Asynchronous SSVEP study](https://pmc.ncbi.nlm.nih.gov/articles/PMC11026332/)

## Hardware and display

An occipital montage can start with O1, Oz, and O2. Additional parieto-occipital sensors can improve coverage. Hair, electrode pressure, headrests and repeatable placement determine whether a dry headset remains tolerable and informative. Zhu and colleagues published paired wet and dry recordings from 102 people, providing a direct way to study electrode and participant effects. [Wearable dataset](https://pmc.ncbi.nlm.nih.gov/articles/PMC7916479/)

Monitor refresh rate constrains the waveforms that can be delivered. Display processing, dropped frames, scanout and pixel response can alter timing and contrast. A photodiode on the intended screen can measure the emitted waveform alongside event markers. Visual stimulation also requires assessment of flash frequency, contrast, area, fatigue and photosensitivity in the intended setting. The distributed simulator uses static targets. [Display timing](https://devdocs.psychopy.org/general/timing/index.html) · [Photosensitivity](https://www.epilepsy.com/what-is-epilepsy/seizure-triggers/photosensitivity) · [WCAG flash criterion](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html)

## Control and communication

A four-target palette can navigate a short list, open an item and return. Discrete actions make an incorrect selection observable and reversible. A gaze-plus-EEG variant can use gaze for pointing and EEG for confirmation. Compare it against dwell selection on the same task, including the effort to recover from a false command. [SSVEP pointer study](https://pubmed.ncbi.nlm.nih.gov/21436532/)

Phrase selection can reduce the number of commands needed for common messages. Grouped letters allow novel wording at the cost of additional selections. Communication tasks should retain editing, cancellation and explicit confirmation. Count corrected characters, successful messages, time to express a specified meaning, and the contribution of prediction separately. [BCI communication measures](https://pmc.ncbi.nlm.nih.gov/articles/PMC3662584/)

## Evaluation questions

1. Can the same person complete a useful command within a target time after independently refitting the headband?
2. How long does the interface remain available during ordinary activity, and how many commands occur during each idle hour?
3. For the same communication task, how do message success, preference, error recovery, fatigue and caregiver setup compare with the person's existing access method?

The published-recording replay reproduced here addresses cued classification. Correct responses ranged from 3/60 to 60/60 per participant. A workflow suitable for one person may leave another waiting through most of a session. [Replay protocol and outcomes](../evaluation/README.md)
