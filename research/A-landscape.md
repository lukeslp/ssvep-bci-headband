# A. Landscape: non-invasive SSVEP and visual-evoked BCIs for computer control and AAC

Research date: 2026-11-28. Every claim below has a source URL, the source's publication date, and a provenance tag:

- **[READ]**: I fetched the page and read the claim at the source.
- **[API]**: I pulled the record from a structured registry API (ClinicalTrials.gov v2, Crossref, Semantic Scholar, PubMed E-utilities). This counts as reading the primary record.
- **[SNIPPET]**: I saw the claim only in a search-result summary. I did not open the page. Treat these as leads to check.

"None found" means I searched and found nothing. It is not proof that nothing exists.

Each section separates **Facts** from **Interpretation** (mine).

---

## 1. Rutgers ChatBCI-Assist and related wearable interfaces

The Rutgers announcement of November 20, 2026 describes ChatBCI-Assist, an EEG cap with a P300 row-and-column speller and a local language model. The communication design is relevant to frequency-tagged interfaces.

### Facts: the Rutgers ChatBCI-Assist release

| Item | Value | Source / date / provenance |
|---|---|---|
| Release | "How Rutgers Engineers Made a Noninvasive Brain-Computer Communication System" | https://www.rutgers.edu/news/how-rutgers-engineers-made-noninvasive-brain-computer-communication-system, dated 2026-11-20 [READ] |
| Lab | Integrated Systems and NeuroImaging Laboratory, Dept. of Electrical and Computer Engineering, Rutgers School of Engineering | same [READ] |
| PI | Laleh Najafizadeh (Professor, ECE) | same [READ] |
| Team | Jiazhen Hong (first author, recent PhD), Weinan Wang (postdoc, co-lead), Pradyumna Rao (grad student). Clinical collaborator: Shan Chen (ALS clinic director, not an author) | same [READ] |
| Paradigm | **P300.** "Its rows and columns flash rapidly", and the system detects the P300 response to the row or column holding the target. **Not SSVEP.** | same [READ] |
| Sensor | "noninvasive EEG cap." The release does not mention a headband. It does not give electrode count, placement, or whether electrodes are wet or dry. | same [READ] |
| LLM | Local (not cloud) LLM, adjusted using ALS-relevant communication examples. Model name not given in the release. | same [READ] |
| Speed (release) | About 2x baseline in copy spelling and about 3x in "semantic spelling." No figures in the release. | same [READ] |
| Users tested | Healthy participants only. ALS testing is "in the planning stages." | same [READ] |
| Open source | Not stated. A provisional patent was filed ("System and Methods for Intent-driven Human-Machine Communication Systems"). | same [READ] |
| Paper | Hong J, Rao P, Wang W, Najafizadeh L. "ChatBCI-Assist: An Intent-Based P300 Speller With A Locally Deployed LLM and Adaptive Stopping Strategy Enabling Record Online Spelling Performance." *IEEE Trans. Biomed. Eng.* 73(8):2876-2888, Aug 2026. **DOI 10.1109/TBME.2026.3693965**. IEEE Xplore doc 11520887. PubMed 42139128. Early-access date 2026-05-15. | Crossref https://api.crossref.org/works/10.1109/tbme.2026.3693965 [API]; Semantic Scholar [API] |
| Paper results (abstract) | Estimated ITR **105.2 bits/min**, character-level mutual information rate 52.9 bits/min, **19.7 CPM** copy-spelling, **30.7 CPM** semantic spelling, "semantic ITR" 147.1 bits/min. LLM fine-tuned with LoRA on an ALS communication corpus. Adaptive stopping. | Semantic Scholar abstract for DOI above [API] |
| Electrode count/placement (paper) | Not in the abstract. The full text is paywalled (closed access) and I did not read it. | — |

The precursor work tells us what hardware the group uses:

- **ChatBCI** preprint, arXiv 2411.15395, submitted 2024-11-23 [READ] (https://arxiv.org/html/2411.15395v1). It used a 32-channel Brain Products EEG system at 250 Hz and analyzed 16 channels (Fz, Cz, Pz, Oz, P3, P4, P7, P8, FC1, FC2, CP1, CP2, C3, C4, O1, O2). It ran a P300 speller on a 5x8 grid with GPT-3.5-turbo through the OpenAI API, and had 7 healthy participants. Task 1 ITR was 20.09 bits/min, against 6.72 bits/min for letter-by-letter spelling. No code repository is linked.
- The peer-reviewed version is "ChatBCI, a P300 speller BCI with context-driven word prediction leveraging large language models, from concept to evaluation," *Scientific Reports* 16, 2026-02-16, DOI 10.1038/s41598-025-25660-7 (Crossref [API]).

### Related university projects

| Institution | What | Date | Paradigm / sensor | Source / provenance |
|---|---|---|---|---|
| **Georgia Tech** (Hong Yeo) with Korean partners | Micro-sensor placed between hair follicles. Used to control AR video calls. | PNAS 122(15), 2025-04-07, DOI 10.1073/pnas.2419304122 | Classifies which visual stimulus the user attends to (SSVEP per the paper title and coverage). Conductive-polymer microneedles, wireless. 6 participants. 96.4% accuracy (news). Recording held up for up to 12 h. | https://news.research.gatech.edu/2025/04/07/new-wearable-brain-computer-interface [READ]. Standing/walking/running accuracy of 99.2/97.5/92.5% [SNIPPET, physicsworld / search summary] |
| Georgia Tech (Yeo) | Flexible wireless scalp electronics plus a CNN classifying SSVEP from the occipital lobe with 2 channels | *Nature Machine Intelligence* 2019 (DOI 10.1038/s42256-019-0091-7 per URL) | SSVEP, dry flexible electrodes | [SNIPPET] |
| Georgia Tech (Yeo) | Patent: VR SSVEP speller with 33 stimulus classes and microneedle scalp sensors | US 12,236,014 B2, granted 2025-02-25 | SSVEP in VR | https://patents.google.com/patent/US12236014 [SNIPPET] |
| UT Austin (José del R. Millán) | "Universal" BCI cap with transfer-learned decoder, used to play games | PNAS Nexus, 2024-02 (news 2024-03/04) | **Motor imagery, not SSVEP.** EEG cap. | https://sites.utexas.edu/jdrmillan/2024/04/06/universal-brain-computer-interface-lets-people-play-games-with-just-their-thoughts [SNIPPET] |
| UCSD SCCN (Yijun Wang, Tzyy-Ping Jung, et al.) | Headband with occipital sensors placing phone calls via SSVEP (2010); EEG headband plus tablet flicker keypad (2013) | 2010, 2013 | SSVEP, headband | https://sccn.ucsd.edu/~yute/publications/LNAI10.pdf; https://sccn.ucsd.edu/download/yijun/pdfs/EMBC13b.pdf [SNIPPET] |
| Tsinghua (Xiaorong Gao group) | Broadband white-noise visual BCI, 50 bps theoretical | NeuroImage 2024-04-01 | Visual BCI (see Section 5) | PubMed 38382863 [API] |
| Zhejiang University | MindChat: SSVEP speller with GPT-4o predictions | arXiv 2025-07-29 | SSVEP plus LLM | https://arxiv.org/abs/2507.21435 [READ] |
| University of Florida | EEG "handwriting" communication on an edge device | 2026-06 | Not visual-evoked | https://iot.institute.ufl.edu/2026/06/handwriting-eeg-communication/ [SNIPPET] |
| UTS (Sydney) | EdgeSSVEP: embedded 8-ch ADS1299 plus ESP32-S3 platform with on-device CCA | arXiv 2601.01772, 2026-01 | SSVEP, embedded | https://arxiv.org/html/2601.01772v2 [SNIPPET] |

### Interpretation

- ChatBCI-Assist matters for AAC whatever the paradigm, because its LLM layer (local, LoRA, intent-based) carries over to SSVEP. It also claims the highest online P300 spelling rate (about 105 bits/min estimated ITR, 19.7 to 30.7 CPM).

---

## 2. Apple's BCI Human Interface Device (BCI HID) protocol

### Facts

- **Announcement**: Apple Newsroom, **2025-05-13**. "iOS, iPadOS, and visionOS will add a new protocol to support Switch Control for Brain Computer Interfaces (BCIs)." The release does not name Synchron. Source: https://www.apple.com/newsroom/2025/05/apple-unveils-powerful-accessibility-features-coming-later-this-year/ [READ]
- **Developer spec**: "Brain-computer interface HID reference for connecting to Apple platforms." Source: https://developer.apple.com/documentation/accessibility/brain-computer-interface-hid-reference-for-connecting-to-apple-platforms (page footer © 2026) [READ, full text]
  - **Availability metadata: iOS 26.0+, iPadOS 26.0+, visionOS 26.0+.** macOS is **not listed**.
  - Audience: "manufacturers of third-party brain-computer interface hardware devices who want to build in firmware support."
  - Scope explicitly covers non-invasive devices. A BCI hardware device is "a proprietary controller component for hardware that maintains a direct connection to an **implanted or external brain wave sensor array** or other similar technology."
  - Purpose: the device identifies itself through a HID descriptor so it works "without requiring specialized drivers." It drives "on-device assistive technology features like **Switch Control and AssistiveTouch**." The manufacturer decides how to decode signals into commands.
  - Descriptor: Usage Page **0x60 ("Brain Control Interface")**, application collection, with these reports:
    - **Report 1, input, signal quality**: button ID plus neural-activity strength scaled 0-255. iOS draws it as an animated overlay on the focused Switch Control element.
    - **Report 2, input, 32 buttons** (HID Button page). Defaults: button 0 = select, 1 = next, 2 = previous, 3 = menu. The iOS action list includes Select, MoveToNextItem, MoveToPreviousItem, Activate, Start/StopSequentialNavigation, Home, AppSwitcher, Notifications, Assistant, Volume, Dictation, Escape, Scroll Up/Down/Left/Right, and others.
    - **Report 3, input, pointer**: signed 8-bit x/y/z. Sending x only gives a 1D Switch Control gliding cursor. x and y give a 2D pointer (head-tracking equivalent). x, y and z give the visionOS 3D spatial point picker. Relative (default) or absolute positioning; absolute applies to 1D/2D only. The value -128 is a sentinel meaning "axis absent."
    - **Report 4, input, item selection**: `itemIndex` 0-255, which tells Switch Control to select a specific item.
    - **Report 4, output, scan information** (host to device, 6 bytes): selected item, number of items, scan-cycle seed, item control type (discrete or continuous), and UI scanning latency. The host withholds focused-item information on keyboard keys for privacy.
  - Example code uses `IOHIDUserDevice*` calls. **The page does not name a transport** (USB or Bluetooth) and does **not mention MFi certification or entitlements**.
- **Synchron**: on 2025-05-13 it announced it would be the first to integrate natively (BusinessWire). On **2025-08-04** it showed a COMMAND-study participant with ALS controlling an iPad through Switch Control and BCI HID, with the iPad sending screen context back to the decoder (BusinessWire). [SNIPPET] UploadVR's 2025-05-13 article says visionOS support starts with Synchron and is activated through Switch Control (https://www.uploadvr.com/apple-vision-pro-getting-bci-brain-computer-interface-support/) [READ].
- **Non-invasive devices shipping with BCI HID**: **none found** as of 2026-11-28. Searches turned up only Synchron (endovascular).
- **USB-IF registration of a BCI usage page**: **none found.** I could not confirm whether 0x60 is formally assigned in the USB-IF HID Usage Tables or exists only in Apple's descriptor [SNIPPET search of usb.org HID review requests].

**Windows and Android equivalents**

- **Android**: Switch Access accepts "external switches" that send keystrokes over USB or Bluetooth, external keyboards, device buttons, and camera switches. **The page does not mention BCIs.** Source: https://support.google.com/accessibility/android/answer/6122836 [READ]. No Android BCI-specific protocol found.
- **Windows**: **No Windows BCI-specific input protocol found.** Windows accepts generic HID keyboard, mouse, and joystick devices. Intel's open-source ACAT is a Windows scanning tool, but it is older work and not a 2025-2026 development [SNIPPET].

### Interpretation: how a non-invasive SSVEP device could use BCI HID

- An SSVEP or c-VEP decoder, whether in headset firmware or on a companion microcontroller acting as a HID peripheral, could enumerate with Apple's descriptor and then:
  1. Send **button reports** (select/next/previous) so a few SSVEP targets drive Switch Control scanning. This is the simplest path, and 2-4 reliable targets are enough.
  2. Use the **output scan-information report**, which says how many items are in the current scan group, together with the **item-selection report** to jump straight to an item. That avoids slow serial scanning if the device can show one flicker target per item. On Vision Pro this would need app-level or overlay stimuli, because the OS does not render flicker tags on system UI.
  3. Send the **signal-quality report** so iOS shows the user live confidence feedback.
- Practical blockers I could not resolve: no stated transport, no stated certification requirement, no macOS support, and Windows or Android equivalents only through generic HID keyboard or switch emulation.
- The spec's explicit "external brain wave sensor array" wording means Apple did not restrict this to implants.

---

## 3. Products: electrode placement over visual cortex, price, and status

SSVEP and c-VEP signals are strongest over occipital and parieto-occipital sites (O1/Oz/O2, PO3/POz/PO4, PO7/PO8). The "Occipital?" column shows whether the default montage covers them.

| Product | Company | Channels and sites | Occipital? | Price (source date) | Status (as of source) | Provenance |
|---|---|---|---|---|---|---|
| **NextMind Dev Kit** | NextMind / Snap | 8 dry comb electrodes on back of head (some sources say 9) | **Yes** | $399 (2020) | Snap acquired NextMind on 2022-03-23; standalone dev kit ended | TechCrunch 2022-03-23 https://techcrunch.com/2022/03/23/snap-buys-mind-controlled-headband-maker-nextmind [SNIPPET]; Network World [SNIPPET] |
| **OpenBCI Cyton** (8 ch) / **Cyton+Daisy** (16 ch) | OpenBCI | User-placed (cap, Ultracortex, or headband) | Configurable | $1,249 / $2,499 | Listed on shop | shop.openbci.com [SNIPPET; shop returned HTTP 429 when fetched] |
| **OpenBCI Ganglion** (4 ch) | OpenBCI | User-placed | Configurable | $624.99 | Listed | same [SNIPPET] |
| **OpenBCI EEG Headband Kit** | OpenBCI | 8-ch dry headband for Cyton, Ganglion, or Daisy; electrodes can be placed occipitally | Configurable | $349.99 (reseller notes a +$70 increase) | Listed | https://shop.openbci.com/products/openbci-eeg-headband-kit [SNIPPET] |
| **Ultracortex Mark IV** | OpenBCI | 3D-printed, up to 16 sites including occipital | Yes (configurable) | $899.99 "sold out" or "from $499.99" (conflicting) | Unclear | [SNIPPET] |
| **Galea** / **Galea Neon** | OpenBCI (+ Varjo; + Pupil Labs Neon) | EEG + EMG + EDA + PPG + eye tracking in an HMD strap | Varies by build | Not public | Beta shipped Aug 2024 (Wikipedia); Galea Neon with Pupil Labs announced 2025-10-01 | https://pupil-labs.com/blog/openbci-and-pupil-labs-announce-launch-of-wireless-all-in-one-brain-body-and-eye-tracking-headset [SNIPPET] |
| **Unicorn Hybrid Black** | g.tec | 8 ch: Fz, C3, Cz, C4, Pz, **PO7, Oz, PO8**. Hybrid dry/gel. 250 Hz. | **Yes** | **$1,518** headset. Unicorn Speller Hybrid Black $461; Python API $614; Simulink $769 | Buyable | g.tec page https://www.gtec.at/product/unicorn-hybrid-black/ (© 2026) [READ for price and specs]. Site list from MathWorks https://in.mathworks.com/products/connections/product_detail/unicorn-bi.html [SNIPPET] |
| Unicorn **c-VEP / SSVEP apps** | g.tec | Unicorn page lists SSVEP as a supported paradigm. g.tec's BCI system page lists "code-based BCI." | — | — | **No c-VEP app confirmed for Unicorn.** Unicorn Speller is P300. | [READ] g.tec Unicorn page; [SNIPPET] gtec.at/product/bci-system |
| **mindBEAGLE PRO** | g.tec | 16 ch g.Nautilus PRO. Auditory, vibrotactile (VT2/3/7), motor imagery, resting EEG. **No SSVEP.** | N/A | Quote | For DoC/LIS assessment and yes/no communication. CE claim appears only as image alt text. | https://www.gtec.at/product/mindbeagle/ (© 2026, brochure 2025-04-10) [READ] |
| **DSI-7** | Wearable Sensing | F3, F4, C3, C4, Pz, P3, P4, linked ears. Dry. 300 Hz. | **No** | Quote | Listed | medical-xprt listing [SNIPPET] |
| **DSI-VR300** | Wearable Sensing | 7 dry: FCz, Pz, P3, P4, **PO7, PO8, Oz**. Fits Meta Quest 2/3 and HTC Vive Pro. Positioned "optimized for" P300. | **Yes** | Quote | Listed | https://wearablesensing.com/dsi-vr300/ [READ] |
| **DSI-VRVEP** | Wearable Sensing | FCz, **POz, PO3, PO4, O1, O2, Oz** (SSVEP-oriented) | **Yes** | Quote | Variant noted on VR300 page | same [READ] |
| **BrainBit Headband** | BrainBit | 4 dry: T3, T4, **O1, O2**. Free SDK (Java/Kotlin/Swift/C++/C#/Python/Unity). | **Yes** | $499 (short-pin $399); Headband Pro 8 ch $1,199 | One listing "sold out" | https://store.brainbit.com/products/brainbit-sdk [SNIPPET] |
| **Neurosity Crown** | Neurosity | 8 dry Ag/AgCl: CP3, C3, F5, **PO3, PO4**, F6, C4, CP4. Ref/bias T7/T8. 256 Hz. | **Partial** (PO3/PO4 only) | ~$1,499 (Neurosity guides, Feb-Mar 2026) | Selling | https://neurosity.co/tech-specs [READ for sites]; price [SNIPPET] |
| **Emotiv EPOC X** | Emotiv | 14 saline: AF3, F7, F3, FC5, T7, P7, **O1, O2**, P8, T8, FC6, F4, F8, AF4. CMS/DRL at P3/P4. 128/256 Hz. | **Yes** (O1/O2) | $999 or $1,199 (conflicting Emotiv pages) | Selling | https://www.emotiv.com/products/epoc-x [READ: 14 ch, saline]; sites from Emotiv gitbook [SNIPPET] |
| **Emotiv Insight** | Emotiv | 5 ch (frontal, temporal, parieto-occipital per Emotiv) | Partial (Pz) | $499 | Selling | [SNIPPET] |
| **Muse 2 / S Gen 2 / S Athena** | Interaxon | TP9, AF7, AF8, TP10 (ref FPz). Athena adds fNIRS/optical. | **No** | Not checked | Selling | choosemuse.com spec [SNIPPET; page returned HTTP 429] |
| **IDUN Guardian 4** | IDUN Technologies | 2 in-ear-canal channels, "Dryode Duo" dry eartips, 9-axis IMU | **No** | CHF 999 presale (CHF 1,299 after). Classifiers CHF 29/mo. Offline unlock CHF 399. | Page says CE/FCC and shipping "Q2 2026" (page may be stale as of 2026-11) | https://iduntechnologies.com/ [READ] |
| **Neurable MW75 Neuro / LT / Neurable One** | Neurable (+ Master & Dynamic) | EEG in ear pads (Neurable One: 12 sensors per secondary report) | **No** | $699 (2024), LT $499 (2025-09) | $35M Series A on 2025-12-19 (total $65M); OEM licensing model announced 2026-04-28 | BusinessWire 2024-09-24, 2025-12-19, 2026-04-28 [SNIPPET] |
| **MindAffect** | MindAffect (NL, Radboud spin-out) | c-VEP / noise-tagging origin | — | — | Now focused on hearing diagnostics ("Aurora"). No current c-VEP AAC product found. | TNW 2024-04-30 [SNIPPET] |
| **Prometheus BCI** | Inclusive Brains (FR) | Runs on Emotiv EPOC X. Mental commands, multimodal (Timeflux). | — | — | Paris 2024 demo; no visual-evoked use found | Emotiv blog [SNIPPET] |

**Research and open-source projects for visual control**
- In-ear SSVEP feasibility, 5 participants: arXiv 2509.15449, 2025-09 [SNIPPET].
- EdgeSSVEP embedded platform (UTS): arXiv 2601.01772, 2026-01 [SNIPPET].
- Radboud/Donders "Dareplane" open-source platform, shown as a c-VEP speller demo at NeurIPS 2025 (ANT cap and amplifier). Source: https://neurips.cc/virtual/2025/130015 [READ]

### Interpretation

- The off-the-shelf headsets that cover the visual cortex well are g.tec Unicorn (PO7/Oz/PO8), Wearable Sensing DSI-VR300 and DSI-VRVEP, BrainBit (O1/O2), Emotiv EPOC X (O1/O2), and any OpenBCI setup with occipital placement. The Neurosity Crown has only PO3/PO4. Muse, IDUN, and Neurable have **no occipital coverage** and are poor fits for SSVEP.
- Snap acquired NextMind in 2022. Current device selection depends on posterior electrode coverage and access to raw data.

---

## 4. Notable 2024-2026 research milestones (non-invasive visual BCIs)

### Facts

**Speed and ITR**

| Result | Venue / date | Key numbers | Provenance |
|---|---|---|---|
| Broadband white-noise (1-30 Hz) visual BCI, Tsinghua (Shi N, ..., Gao X) | *NeuroImage* 289:120548, 2024-04-01, DOI 10.1016/j.neuroimage.2024.120548 | **Peak theoretical ITR 50 bps** (bits per *second*), above the prior 16 bps record. Beats SSVEP by about 7 bps. Information-theory ceiling estimated at about 63 bps for white noise. Offline theoretical figure; online validation included. | PubMed 38382863 [API metadata]; numbers [SNIPPET] (arXiv 2308.13232) |
| 120-target SSVEP with dual-frequency and phase modulation, Tianjin (Ke Y, ..., Ming D) | *IEEE JBHI*, online 2025-11-27, DOI 10.1109/JBHI.2025.3638253 | Offline peak **326.49 bits/min** with 1 calibration trial per target. Online cue-guided **251.47 bits/min at 94.69%**. Free spelling 176.64 bits/min. | PubMed 41308097 [API metadata]; numbers [SNIPPET] |
| Calibration-free online adaptation (OAECA), Chen W et al. | *IEEE JBHI*, 2026-07 issue (DOI 10.1109/JBHI.2025.3644250) | Online mean **202.17 bits/min** with no calibration, against 177.02 for OACCA | PubMed 41396750 [API metadata]; numbers [SNIPPET] |
| Text-sequence stimulation SSVEP | *Cyborg and Bionic Systems* (DOI 10.34133/cbsystems.0612, date not confirmed) | Online mean 235.12 bits/min, best 266.10 | [SNIPPET] |
| Wearable SSVEP in real-life settings, Li X et al. | *J. Biomed. Eng.* (Chinese), 2025-06-25, DOI 10.7507/1001-5515.202310069 | About 94% accuracy, 40 targets, 10 healthy subjects | PubMed 40566767 [API metadata]; numbers [SNIPPET] |
| Older reference point: EEG2Code plus deep learning (Nagel & Spüler) | PLoS One 2019 | ">1200 bit/min" claim (c-VEP-style random stimulation). Methodology differs; not comparable to online spelling ITR. | [SNIPPET] |

**c-VEP vs SSVEP and flicker comfort**

| Result | Venue / date | Key numbers | Provenance |
|---|---|---|---|
| Code-modulated **motion** VEP (c-MVEP), flicker-free. Scheppink, Herpers, Thielen, Volosyak. | *Frontiers in Neuroergonomics* 7:1884144, 2026 (arXiv 2605.15801, v1 2026-05-15) | 4-target online comparison. c-VEP **97.81% / 1.15 s**; SSVEP **93.42% / 1.94 s**; c-MVEP 85.67% / 2.61 s; SSMVEP 64.91% / 4.18 s | https://arxiv.org/abs/2605.15801 [READ abstract] |
| Imperceptible VEP (I-VEP), Fodor & Volosyak (Hochschule Rhein-Waal) | IEEE SMC 2025 | High-frequency flicker above flicker-fusion threshold alternated with static periods. Discomfort rated at 37.5-180 Hz. | https://bci-lab.hochschule-rhein-waal.de/en/fodor_icvep_bci_smc_2025_authorcopy.pdf [SNIPPET] |
| c-VEP opacity / comfort tuning | *Biomed. Signal Process. Control*, 2025-04 | Black 100% / white 50% opacity gave 99.38% accuracy with lower fatigue | [SNIPPET] |
| c-VEP research-topic editorial | *Front. Hum. Neurosci.*, 2025-02 | Frames c-VEP as the next-generation candidate | https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11882595/ [SNIPPET] |
| Covert-attention hybrid c-VEP (Thielen et al.) | *Frontiers*, 2026 | Aims to remove the need for eye fixation (gaze-independent) | https://www.frontiersin.org/journals/neuroergonomics/articles/10.3389/fnrgo.2026.1953221/full [SNIPPET] |
| Color-coded (isoluminant) SSVEP, Ju et al. | *J. Neural Eng.*, 2026-06 | Adds a color dimension to raise the number of targets and ITR | PubMed 42190715 [SNIPPET] |
| Grating high-frequency motion stimulus (looks static) | arXiv 2312.15682 (Dec 2023) | Evoked responses "within acceptable margins" | [SNIPPET] |

**AR / VR SSVEP**

| Result | Venue / date | Key numbers | Provenance |
|---|---|---|---|
| Georgia Tech micro-sensors between hair follicles, AR video calls | PNAS 2025-04-07 | 96.4% accuracy; recording up to 12 h; 6 subjects | [READ] (see Section 1) |
| HoloLens 2 frame-rate deviation compensation for XR-SSVEP | MDPI, 2026-01 | Accuracy gains up to 300% relative when fps deviates; 30-subject HoloLens 2 dataset | [SNIPPET] |
| Binocularly coded SSVEP dataset recorded in an AR headset | *Scientific Data* 2025 (s41597-025-05696-0) | Open dataset | https://www.nature.com/articles/s41597-025-05696-0 [SNIPPET] |
| Binocular-encoded SSVEP for VR | *IEEE JBHI* 2025, DOI 10.1109/jbhi.2025.3626332 | — | [SNIPPET] |
| SSVEP in mixed vs virtual reality across depths | PMC12982325 (2026) | — | [SNIPPET] |

**LLM-assisted spellers**

| Result | Venue / date | Key numbers | Provenance |
|---|---|---|---|
| **ChatBCI-Assist** (Rutgers): P300 plus local LoRA LLM plus adaptive stopping | *IEEE TBME* 2026-08 (early access 2026-05-15) | ITR 105.2 bits/min (est.); 19.7 / 30.7 CPM | [API] (see Section 1) |
| ChatBCI (Rutgers): P300 plus GPT-3.5 | *Sci. Rep.* 2026-02-16; arXiv 2024-11-23 | 62% shorter task time; 53-81% keystroke savings | [READ] arXiv; [API] Crossref |
| **MindChat** (Zhejiang University): **SSVEP** speller plus GPT-4o word and sentence prediction | arXiv 2507.21435, 2025-07-29 | >62% fewer keystrokes, >32% less time vs a standard speller | https://arxiv.org/abs/2507.21435 [READ]; SSVEP decoding confirmed in paper text [READ] |
| SSVEP speller plus data augmentation plus character LM | arXiv 2412.20052, 2024-12 | — | [SNIPPET] |
| P300 plus GPT-2 / LLM cross-subject spellers | arXiv 2405.13329, 2410.15161 (2024); bioRxiv 2025-10-28 | About 40% gain from multi-word prediction | [SNIPPET] |

### Interpretation

- **Speed**: laboratory SSVEP online spelling is now about 200-250+ bits/min. That holds with minimal calibration (Ke 2025, 120 targets) and with none (Chen 2025/26). Theoretical ceilings for broadband or white-noise stimulation are much higher (50 bps, about 3,000 bits/min, offline).
- **c-VEP vs SSVEP**: in the one head-to-head I read (Scheppink et al. 2026, 4 targets), c-VEP was both more accurate and faster than SSVEP. Flicker-free variants (c-MVEP, I-VEP, gratings) trade accuracy for comfort. No commercial c-VEP AAC product was found.
- **LLMs** are now a standard layer on top of visual spellers. Keystroke savings of about 60-80% are reported across P300 and SSVEP. Running the model locally (ChatBCI-Assist) addresses privacy and latency for AAC.
- **AR**: there is real momentum (Georgia Tech PNAS 2025, XR datasets). Display frame-rate stability is a known failure mode, as the HoloLens 2 compensation paper shows.

---

## Gaps and things I could not verify

- Electrode count and placement for ChatBCI-Assist (paper paywalled).
- Whether Apple's 0x60 "Brain Control Interface" usage page is registered with USB-IF. The transport and certification requirements for BCI HID.
- Current OpenBCI and Muse prices (shops rate-limited with HTTP 429; figures come from search snippets).
- Whether g.tec ships a c-VEP application for the Unicorn.
- Galea pricing.
