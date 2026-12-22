# D. Human side: interaction design, user needs, clinical evidence, safety, regulation, platform integration

Research date: 2026-11-28. All sources accessed 2026-11-28.

Scope: an SSVEP (steady-state visual evoked potential) BCI that uses flickering targets on an ordinary screen and a headband EEG, for computer control and AAC by people with ALS, locked-in syndrome (LIS), cerebral palsy (CP) or spinal cord injury (SCI).

## How to read this file

Every claim carries a source tag that says how far I read it:

- **[F]** full text read at source
- **[A]** abstract read at source (PubMed record, with DOI)
- **[P]** primary page read at source (a standard, regulator page, vendor documentation or registry record)
- **[S]** search-result summary only, not read at source. Treat these as leads, not facts.

"Fact" sections report what a source says. Anything I worked out myself is marked **INTERPRETATION** or **INFERENCE**. Where I looked for something and found nothing, I say "none found".

Unit conversions are mine. I use the usual typing-test rule that 5 characters make one word. ITR (information transfer rate) is in bits/min (bpm) or bits/s (bps).

---

## 0. Key findings in brief

1. **Speed.** The fastest non-invasive spellers are 40-target SSVEP keyboards tested with healthy young adults. Free spelling reached 50.8 characters/min (cpm), about 10 wpm (Chen 2015). Patient studies are much slower and far more variable, and most patient studies report accuracy rather than cpm.
2. **What users ask for** has been stable since 2011: at least 90% accuracy, at least 15 to 20 letters/min, setup in about 10 to 30 minutes, very rare false activations in standby, an emergency call function, simple setup, and dry electrodes. Appearance ranked last.
3. **Gaze dependence is the central clinical problem.** Covert-attention (gaze-independent) SSVEP gives roughly 70 to 80% accuracy for binary choices in healthy people. In LIS patients, only 1 of 4 could communicate online with it. The best case for SSVEP over eye tracking is people with residual but impaired gaze (ptosis, nystagmus, poor saccades), shown in a two-person study (Peters 2020).
4. **Safety.** Typical SSVEP frequencies (8 to 15.8 Hz) partially overlap the band that the Epilepsy Foundation reviews call most provocative (15 to 25 Hz in 2005, 15 to 20 Hz in 2022). A standard 40-target keyboard flickers about 38% of the screen at once. That exceeds the 25% combined-area limit in ITU-R BT.1702-3 for flashes above 3 per second with a luminance step of at least 20 cd/m² (INTERPRETATION; the standard was written for broadcast TV).
5. **US regulation.** I found no FDA product code specific to BCI communication devices, and no FDA clearance of a non-invasive BCI for communication. The closest precedent is IpsiHand: an EEG-driven rehabilitation device that got a new Class II regulation (21 CFR 890.5420, code QOL) through De Novo in April 2021. Medicare's speech-generating device (SGD) policy does not mention BCI or EEG.
6. **Platform integration.** Apple's BCI HID protocol (iOS, iPadOS and visionOS 26 and later) lets a BCI send button presses, pointer moves and direct item selections, and receive the Switch Control scan state (current item, number of items). It deliberately withholds the focused item when it is a keyboard key. Windows UI Automation, Android AccessibilityService and AT-SPI all expose actionable-element trees that a hint overlay could tag. I found no published system that drives the OS accessibility tree with SSVEP tags.

---

## 1. Speller and control interface designs, with reported speeds

### 1.1 Facts: designs and performance

| Design | Study | Population | Reported performance | Tag |
|---|---|---|---|---|
| 40-target QWERTY-like speller, joint frequency and phase coding (8.0 to 15.8 Hz in 0.2 Hz steps), 0.5 s flicker + 0.5 s gaze shift | Chen et al. 2015, PNAS, [doi:10.1073/pnas.1508080112](https://doi.org/10.1073/pnas.1508080112) | 12 healthy adults online (ages 22 to 29) | Cued: 60 cpm (fixed 1 s per character), ITR 4.45 ± 0.58 bps. Free spelling: **50.83 ± 11.64 cpm**, ITR 4.50 ± 1.03 bps (range 2.66 to 5.32). 140×140 px targets on a 1920×1080, 60 Hz LCD | [F] |
| Same 40-target layout, TRCA decoder | Nakanishi et al. 2018, IEEE TBME, [doi:10.1109/TBME.2017.2694818](https://doi.org/10.1109/TBME.2017.2694818) | 20 healthy (cued), 10 (free) | ITR 325.33 ± 38.17 bpm cued, 198.67 ± 50.48 bpm free spelling | [A] |
| Benchmark 40-target datasets | Wang et al. 2017, IEEE TNSRE, [doi:10.1109/TNSRE.2016.2627556](https://doi.org/10.1109/TNSRE.2016.2627556); Liu et al. BETA, [arXiv:1911.13045](https://arxiv.org/abs/1911.13045) | 35 and 70 healthy | Datasets only. BETA used a QWERTY-like 40-target layout on a 60 Hz monitor | [A], [F] |
| QWERTY layout with 30 LEDs, one selection per character | Hwang et al. 2012, J Neurosci Methods, [doi:10.1016/j.jneumeth.2012.04.011](https://doi.org/10.1016/j.jneumeth.2012.04.011) | 6 healthy online | 9.39 letters/min, 87.58% success, 40.72 bpm | [A] |
| Hierarchical: decision tree plus an undo command, self-paced, no calibration | Cecotti 2010, IEEE TNSRE, [doi:10.1109/TNSRE.2009.2039594](https://doi.org/10.1109/TNSRE.2009.2039594) | 8 healthy | 92.25%, 37.62 bpm, **5.51 letters/min** | [A] |
| Dynamic and predictive: 8 targets with n-gram word prediction and personalised dynamic time windows | Gembler et al. 2019, PLoS One, [doi:10.1371/journal.pone.0218177](https://doi.org/10.1371/journal.pone.0218177) | 12 healthy | Sentence spelling at 96.3% (SSVEP), ITR about 57 bpm | [A] |
| Dynamic: Shuffle Speller. Letters regroup into 4 boxes after each query using mutual information and a language prior; a letter is committed once its probability exceeds 85% | Peters et al. 2020, Front Hum Neurosci, [doi:10.3389/fnhum.2020.595890](https://doi.org/10.3389/fnhum.2020.595890) | 2 people with late-stage ALS and visual impairments | Accuracy up to 89% and 100% with SSVEP. The cpm figures appear only in a figure | [F] |
| LLM-assisted 40-key SSVEP keyboard (MindChat). GPT-4o offers 5 candidate words and 2 candidate sentences on index keys. Undo, delete and enter keys. 8 to 16 Hz, 1.5 s windows | Wang, Zhong, Huang, Yao, 29 Jul 2025, [arXiv:2507.21435](https://arxiv.org/abs/2507.21435) (preprint) | 10 healthy, BCI-naive | Keystrokes 13.39 vs 35.91 (about 60% fewer); time 98.05 s vs 145.71 s (about 30% less). **These are pseudo-online figures.** No online accuracy, ITR or cpm reported. The abstract says ">62%" and ">32%" while the body says about 60% and 30% | [F] |
| LLM perspective (not an experiment) | Sensors 2025, 25(13):3987 | none | Review of combining non-invasive spellers with LLMs | [S] |
| Hybrid SSVEP + eye tracking: gaze picks a region, SSVEP picks within it | Mannan et al. 2020, Sensors, [doi:10.3390/s20030891](https://doi.org/10.3390/s20030891) | healthy | 48 targets from only 6 frequencies; 90.35% accuracy; 184 bpm cued, 190.7 bpm free; less reported fatigue and annoyance | [A] |
| Hybrid: eye tracker picks one of 3×3 blocks, then SSVEP | Lin et al. 2019, IEEE EMBC, [doi:10.1109/EMBC.2019.8857408](https://doi.org/10.1109/EMBC.2019.8857408) | healthy | 40 classes, 92.1%, 180.8 bpm | [A] |
| Hybrid used for error prevention: a webcam eye tracker vetoes SSVEP decisions that disagree with gaze side | Lee et al. 2013, IEEE EMBC, [doi:10.1109/EMBC.2013.6609982](https://doi.org/10.1109/EMBC.2013.6609982) | 10 healthy | On average 16.6 typing errors prevented over 68 characters | [A] |
| Hybrid SSVEP + eye tracking in VR | Larsen et al. 2024, Front Hum Neurosci, [doi:10.3389/fnhum.2024.1347974](https://doi.org/10.3389/fnhum.2024.1347974) | proof of concept | EEG to eye-tracker offset 36 ms, jitter 5.76 ms | [A] |
| P300 + SSVEP: SSVEP added to the row/column P300 grid | Yin et al. 2013, J Neural Eng, [doi:10.1088/1741-2560/10/2/026012](https://doi.org/10.1088/1741-2560/10/2/026012) | 12 healthy | 93.85%, 56.44 bpm, single trial | [A] |
| P300 + SSVEP: each signal gives one coordinate | Yin et al. 2014, IEEE TBME, [doi:10.1109/TBME.2013.2281976](https://doi.org/10.1109/TBME.2013.2281976) | 14 healthy | Practical ITR 53.06 bpm, including breaks and error correction | [A] |
| P300 + SSVEP score fusion, 64 items | Yin et al. 2015, IEEE TNSRE, [doi:10.1109/TNSRE.2015.2403270](https://doi.org/10.1109/TNSRE.2015.2403270) | 13 healthy | 95.18% mean; 12 of 13 above 90% | [A] |
| P300 + SSVEP QWERTY | Katyal & Singla 2021, Med Biol Eng Comput, [doi:10.1007/s11517-020-02310-w](https://doi.org/10.1007/s11517-020-02310-w) | 20 healthy | 96.42%, 131.0 bpm free spelling | [A] |
| P300 + SSVEP row/column with frequency coding | Bai et al. 2023, Front Neurosci, [doi:10.3389/fnins.2023.1133933](https://doi.org/10.3389/fnins.2023.1133933) | 10 healthy | 94.29%, 28.64 bpm online | [A] |
| P300 + SSVEP-blocking | Xu et al. 2013, J Neural Eng, [doi:10.1088/1741-2560/10/2/026001](https://doi.org/10.1088/1741-2560/10/2/026001) | 12 healthy (offline) | Feature study | [A] |
| SSVEP cursor: "Think Pointer", 4 flickering checkerboard strips at the screen edges | Trejo et al. 2006, IEEE TNSRE, [doi:10.1109/TNSRE.2006.875578](https://doi.org/10.1109/TNSRE.2006.875578) | healthy | 2D cursor control demonstrated | [A] |
| Hybrid ERD (imagined movement) + SSVEP for simultaneous 2D cursor | Allison et al. 2012, J Neurosci Methods, [doi:10.1016/j.jneumeth.2012.06.022](https://doi.org/10.1016/j.jneumeth.2012.06.022) | 10 healthy | Only 2 of 10 reached very good performance | [A] |
| Asynchronous 40-target SSVEP (no separate idle-state classifier) | Yang et al. 2021, J Neural Eng, [doi:10.1088/1741-2552/ac127f](https://doi.org/10.1088/1741-2552/ac127f) | 14 healthy | 97.2%, 106.3 bpm; **false alarms 0.607 ± 0.602 per minute** at rest | [A] |
| SSVEP in optical see-through AR | Ke et al. 2020, J Neural Eng, [doi:10.1088/1741-2552/ab4dc6](https://doi.org/10.1088/1741-2552/ab4dc6) | healthy | 8 classes, 65.0 bpm online; AR performed worse than a screen | [A] |
| AR SSVEP, HoloLens 2, dual-frequency coding | Han, Ke, Ming 2026, IEEE JBHI, [doi:10.1109/JBHI.2026.3734494](https://doi.org/10.1109/JBHI.2026.3734494) | healthy | 16 targets, 99.79 bpm offline; 89.32% online | [A] |
| AR SSVEP vs room brightness | Zhang et al. 2023, IEEE TNSRE, [doi:10.1109/TNSRE.2023.3260842](https://doi.org/10.1109/TNSRE.2023.3260842) | healthy | Accuracy (FBCCA) fell from 89.35% at 0 lux to 62.53% at 1200 lux | [A] |
| AR SSVEP with stimulus colour adapted to the background | Kim et al. 2025, IEEE TNSRE, [doi:10.1109/TNSRE.2025.3530421](https://doi.org/10.1109/TNSRE.2025.3530421) | 17 healthy | 95.0% at 3.5 s; little loss outdoors | [A] |
| AR home control with an EOG eye-blink switch, tested with older adults | Park et al. 2023, IEEE TNSRE, [doi:10.1109/TNSRE.2022.3228124](https://doi.org/10.1109/TNSRE.2022.3228124) | 13 people over 65 | All 13 completed the tasks; SUS above 70 | [A] |
| Flicker labels on real web links | Vella (University of Malta thesis); Camilleri et al. CHIRA 2020 (browser-rendered SSVEP stimuli) | n/a | Thesis prototype with 4 commands; the paper tests the timing accuracy of CSS and WebGL flicker | [S] |

**Error correction designs (facts).** Several approaches appear in the literature:

- An explicit undo command (Cecotti 2010 [A]; MindChat [F]).
- Gaze-consistency veto (Lee 2013 [A]).
- Confidence thresholds and dynamic stopping that reject uncertain selections (Gembler 2019 [A]).
- Automatic deletion when an error-related potential (ErrP) is detected. This has been shown for P300 spellers, including in people with severe motor impairment: Spüler et al. 2012, [doi:10.1016/j.clinph.2011.11.082](https://doi.org/10.1016/j.clinph.2011.11.082) [A]. Cruz et al. 2018, [doi:10.1109/TNSRE.2017.2755018](https://doi.org/10.1109/TNSRE.2017.2755018) [A], improved accuracy by about 5 percentage points to 89.9%. Zeyl et al. 2016, [doi:10.1109/TNSRE.2015.2461495](https://doi.org/10.1109/TNSRE.2015.2461495) [A], found the gain came mainly from P300 confidence, not the single-trial ErrP.
- For SSVEP spellers specifically, I found no online ErrP correction study in my searches.

**Comparators (facts).**

- Home P300 BCI used by people with ALS: about 2.9 selections/min, 73% copy-spelling accuracy (Wolpaw 2018 [F]).
- Intracortical speech BCI used at home by one man with ALS: 56 wpm average over nearly 2 years, more than 3,800 hours of use (Card et al. 2026, Nat Med, [doi:10.1038/s41591-026-04414-6](https://doi.org/10.1038/s41591-026-04414-6)) [A].

### 1.2 Interpretation

- The headline 40-target results come from young healthy adults with full gaze control, gel electrodes and short cued trials. Chen's 50.8 cpm is about 10 wpm. Turning ITR into usable cpm requires counting corrections, and few SSVEP papers report corrected cpm.
- Hybrid eye tracking + SSVEP is the strongest documented way to keep accuracy high while flickering fewer targets at once. The same reduction in flickering area also helps comfort and seizure safety (see section 4).
- LLM assistance cuts the number of selections. The only SSVEP evidence is a pseudo-online preprint with healthy users.

---

## 2. User needs, and BCI use in the home

### 2.1 Facts: surveys and focus groups

**Huggins, Wren & Gruis 2011 (ALS).** Amyotroph Lateral Scler, [doi:10.3109/17482968.2011.572978](https://doi.org/10.3109/17482968.2011.572978) [F]. Telephone survey of 61 people with ALS; caregivers relayed answers for 48%.

| Item | Result |
|---|---|
| Accuracy | At least 90% would satisfy 84% of respondents |
| Speed | At least 15 to 19 letters/min would satisfy 72% |
| Standby false exits | No more than one every 2 to 4 hours would satisfy 84% |
| Setup time | Median acceptable 21 to 30 min (satisfies 74%) |
| Training | 2 to 5 sessions satisfies 95% |
| Electrodes | Electrode cap acceptable to 84%; dry cap to 82%; outpatient implant to 72% |
| Design priorities (median, 1 to 10) | Accuracy 10, simplicity of setup 9.5, functions and standby reliability 9. Appearance was "least important" |

The paper does not discuss caregiver burden.

**Huggins et al. 2015 (SCI).** Arch Phys Med Rehabil, [doi:10.1016/j.apmr.2014.05.028](https://doi.org/10.1016/j.apmr.2014.05.028) [A]. Forty people with SCI.

- Emergency communication was the top task.
- Most important features: the functions offered and simplicity of setup.
- Wanted 90% accuracy, standby errors no more than once per 4 hours, and more than 20 letters/min.
- Dry electrodes were preferred over gel or implants.
- Median acceptable setup time: 10 to 20 min.

**Japan.**

- Kageyama et al. 2014, [doi:10.3109/21678421.2014.951943](https://doi.org/10.3109/21678421.2014.951943) [A]: 37 severely affected patients. 15 of the 17 who used AAC devices (88.2%) were not satisfied with them.
- Kageyama et al. 2020, J Neurol, [doi:10.1007/s00415-020-09903-3](https://doi.org/10.1007/s00415-020-09903-3) [A]: 780 respondents. About 80% had stress or trouble communicating, and 77% were interested in BCIs. Over 98% of those with a tracheostomy expected support for conversation and emergency alarms.
- Nakamura et al. 2024, Ann Med, [doi:10.1080/07853890.2024.2386516](https://doi.org/10.1080/07853890.2024.2386516) [A]: 460 respondents. 49% intended to use a BCI. Median anxiety about caregiver burden was 7 out of 10, and about the totally locked-in state 9 out of 10.

**LIS (Netherlands).** Branco et al. 2021, Neurorehabil Neural Repair, [doi:10.1177/1545968321989331](https://doi.org/10.1177/1545968321989331) [A]. Twenty-eight people with LIS.

- Most wanted: direct and indirect communication, computer use, and environmental control.
- **Active control strategies were preferred over reactive ones.** SSVEP is a reactive paradigm.
- People wanted to hear about assistive technology at the moment they need it.

**Qualitative studies.**

- Peters et al. 2015, Virtual Users' Forum, [doi:10.1016/j.apmr.2014.03.037](https://doi.org/10.1016/j.apmr.2014.03.037) [A]. Concerns: reliability (accuracy and speed), utility (applications, real-time interaction), ease of use (portability, setup), and support (technical support, caregiver training).
- Liberati et al. 2015, [doi:10.1016/j.apergo.2015.03.012](https://doi.org/10.1016/j.apergo.2015.03.012) [A]. Themes: a system customisable across disease stages, and keeping a sense of agency.
- Blain-Moraes et al. 2012, [doi:10.1080/00140139.2012.661082](https://doi.org/10.1080/00140139.2012.661082) [A]. With people with ALS and their caregivers, relational factors (with the body, the technology and other people) mattered more than personal ones.
- Geronimo et al. 2015, [doi:10.3109/21678421.2014.969275](https://doi.org/10.3109/21678421.2014.969275) [A]. Behavioural impairment went with lower receptivity to BCI. Trying the device changed opinions in line with how well people thought they performed.
- Myong et al. 2026, high cervical SCI, [doi:10.5535/arm.260018](https://doi.org/10.5535/arm.260018) [A]. Participants wanted digital independence: messaging, online banking, internet, and smart-home control.

### 2.2 Facts: home use

**Sellers, Vaughan & Wolpaw 2010.** [doi:10.3109/17482961003777470](https://doi.org/10.3109/17482961003777470) [A]. One man with ALS used a P300 BCI at home for more than 2.5 years at 83% accuracy. Caregivers placed the cap, added gel and switched the system on. Recalibration was done remotely.

**Wolpaw et al. 2018 (Wadsworth home P300 study).** Neurology, [doi:10.1212/WNL.0000000000005812](https://doi.org/10.1212/WNL.0000000000005812) [F]. Forty-two patients consented and 27 received a home system.

- **Who could not use it:** 9 people, mainly because of impaired vision.
- **Attrition:** 12 left because of death or rapid progression, 6 because of decreased interest. Fourteen used the BCI independently.
- **Caregiver ("system assistant") time per session:** 13 ± 6 min to set up, 15 ± 9 min to remove and clean, 4 ± 6 min on other tasks. About 30 min in total.
- **Training:** about 4 sessions over 3.8 weeks. Losing a system assistant caused 1 withdrawal, and limited assistant availability reduced use.
- **Performance:** home accuracy 73% (versus 86% at initial evaluation), 2.9 selections/min.
- **Use:** 1.3 h per day on 26% of possible days. 62% of BCI time was communication.
- **Support:** 134 support requests, of which 16% stopped use. System availability was 0.98.
- **Burden and benefit:** patient-rated benefit fell from 5.6 to 4.9 out of 7. Patient burden and caregiver benefit and burden did not change. Seven of the 8 people still in the study at the end kept the BCI.
- **Authors' recommendations:** dry electrodes, telemetry and portability. BCIs suit people who are severely disabled but in stable health.

**Holz et al. 2015.** [doi:10.1016/j.apmr.2014.03.035](https://doi.org/10.1016/j.apmr.2014.03.035) [A]. A woman with ALS in the locked-in state used P300 Brain Painting independently for more than 14 months (about 200 sessions). Dissatisfaction came mostly from technical problems early on and from varying control. She preferred it even though an eye tracker was available.

**BackHome system.** Miralles et al. 2015, [doi:10.1155/2015/623896](https://doi.org/10.1155/2015/623896) [A]. Designed for use by non-expert caregivers, with telemonitoring and remote support.

### 2.3 Interpretation

- The requirements are concrete and consistent across studies:
  - at least 90% accuracy
  - 15 to 20+ letters/min
  - setup at or under about 20 to 30 minutes, done by a caregiver
  - no more than one false activation in standby every 2 to 4 hours (that is, less than about 0.008 per minute)
  - an emergency call function
- Yang 2021's asynchronous false-alarm rate of 0.6 per minute is about 70 times too high for the standby requirement.
- Aesthetics matters less than accuracy and setup. Caregiver time and remote support are what decided home use in the Wadsworth study.

---

## 3. Clinical evidence for SSVEP in ALS and LIS

### 3.1 Facts

**Gaze-dependent SSVEP in patients.**

- Combaz et al. 2013, [doi:10.1371/journal.pone.0073691](https://doi.org/10.1371/journal.pone.0073691) [A]. Seven people with incomplete LIS. All 7 reached at least 70% with the SSVEP speller, versus 3 with the P3 speller. SSVEP also had lower workload and higher satisfaction.
- Hwang et al. 2017, [doi:10.1111/psyp.12793](https://doi.org/10.1111/psyp.12793) [A]. Five LIS patients, 4 classes at 6, 6.66, 7.5 and 10 Hz. Mean accuracy 76.99%, stable across days.
- Hsu et al. 2016, [doi:10.1109/TNSRE.2015.2496184](https://doi.org/10.1109/TNSRE.2015.2496184) [A]. Frontal (forehead) SSVEP, 2 commands. In ALS: 81.2%, 1.51 bpm. Four of 7 ALS patients could not complete the task. Young controls reached 14.42 bpm.
- Lim et al. 2017, [doi:10.1111/psyp.12916](https://doi.org/10.1111/psyp.12916) [A]. SSVEP emergency-call "brain switch" with a chromatic stimulus. All 3 severe ALS patients called a guardian in about 6.56 s, and it still worked 4 weeks later without recalibration.
- Wang et al. 2025, Quant Imaging Med Surg, [doi:10.21037/qims-24-1643](https://doi.org/10.21037/qims-24-1643) [A]. Twelve ALS patients on a 40-target speller. Performance varied; accuracy rose with longer stimulation. The authors say protocols designed for healthy people did not suit ALS patients.
- Shi et al. 2020 (Tsinghua), Chinese SSVEP speller case report in one ALS patient, J Neurorestoratology, doi:10.26599/JNR.2020.9040003 [S]. The source page failed to load, so I have no speed figures.

**Gaze-independent (covert attention) SSVEP.**

- Kelly et al. 2005, [doi:10.1109/TBME.2005.851510](https://doi.org/10.1109/TBME.2005.851510) [A]. Six of 11 healthy users reached at least 75% on binary choices in at least one session; the best user exceeded 90%.
- Zhang et al. 2010, [doi:10.1088/1741-2560/7/1/016010](https://doi.org/10.1088/1741-2560/7/1/016010) [A]. Non-spatial covert attention to superimposed surfaces gave 72.6 ± 16.1% online. Eight of 18 improved with training.
- Lesenfants et al. 2014, [doi:10.1088/1741-2560/11/3/035002](https://doi.org/10.1088/1741-2560/11/3/035002) [A]. Healthy users: 85% offline, 74 ± 13% online. **LIS: 2 of 6 above chance offline; 1 of 4 could communicate online.**
- Xu et al. 2016, N2pc + SSVEP, [doi:10.1088/1741-2560/13/6/066003](https://doi.org/10.1088/1741-2560/13/6/066003) [A]. 72.9% with 0.4 s of data; about 80% with 2 s.
- Egan et al. 2017, [doi:10.1088/1741-2552/aa6bb2](https://doi.org/10.1088/1741-2552/aa6bb2) [A]. Adding P3 to SSVEP and alpha features raised accuracy by 9 points.
- **Eyes closed:** Lim et al. 2013, [doi:10.1088/1741-2560/10/2/026021](https://doi.org/10.1088/1741-2560/10/2/026021) [A]. LED glasses flicker through closed eyelids. Healthy users: 10.83 bpm. One ALS patient: 80%.

**Comparison with eye-gaze AAC.**

- Peters et al. 2020 [F]. Two men with late-stage ALS (ALSFRS-R 0) and visual or oculomotor impairments: ptosis, reduced pursuit and saccade accuracy, exotropia, cataracts, double vision.
  - Participant 1 typed no correct characters with commercial eye-tracking software, reached up to 50% with modified eye tracking, and up to 89% with SSVEP.
  - Participant 2 reached up to 63% with eye tracking and up to 100% with SSVEP.
  - Both preferred SSVEP for accuracy, comfort and feeling of control. Both reported mild discomfort from the LEDs.
  - Variability was high. The authors suggest a hybrid eye-tracking + SSVEP system.
- Pasqualotto et al. 2015, [doi:10.1177/1545968315575611](https://doi.org/10.1177/1545968315575611) [A]. A **P300** BCI against an eye tracker in motor-impaired users: the eye tracker had higher ITR and usability and lower workload. The authors recommend benchmarking visual BCIs against eye tracking.
- Käthner et al. 2015, [doi:10.1186/s12984-015-0071-z](https://doi.org/10.1186/s12984-015-0071-z) [A]. One man with ALS in LIS. He rated the (auditory) BCI easiest because it needs no precise eye movements, but also most tiring. He would adopt it only once his eye control was gone.

### 3.2 Interpretation

- The evidence for SSVEP in ALS and LIS is small-sample (1 to 12 patients per study), short-term, and mostly measures accuracy. I found no SSVEP home-use study comparable to Wolpaw 2018.
- **Who benefits from SSVEP over eye tracking:** people who can keep their eyes open and roughly fixate a large target, but whose eye tracking fails because of ptosis, nystagmus, poor saccades, glasses or calibration drift.
- **Who does not:** people with good gaze, where eye trackers usually win; and people in a completely locked-in state with no eye opening, where only eyes-closed or covert designs apply and these give about 70 to 80% binary accuracy in healthy users.
- A hybrid system can fall back from gaze to SSVEP as eye control declines. This matches what participants asked for in Peters 2020 and Liberati 2015.

---

## 4. Safety: photosensitive epilepsy and visual fatigue

### 4.1 Facts: risk parameters

**Fisher et al. 2005, Epilepsy Foundation of America review.** Epilepsia, [doi:10.1111/j.1528-1167.2005.31405.x](https://doi.org/10.1111/j.1528-1167.2005.31405.x) [A].

- Photosensitivity (an abnormal EEG response to light) occurs in about 0.3 to 3% of people.
- Seizures from light stimuli: about 1 in 10,000 people, or 1 in 4,000 aged 5 to 24.
- **"Frequencies of 15-25 Hz are most provocative, but the range is 1-65 Hz."** Red is also a factor.
- In the Pokémon incident, only 24% of the children who had a seizure had ever had one before.

**Harding et al. 2005, expert consensus.** [doi:10.1111/j.1528-1167.2005.31305.x](https://doi.org/10.1111/j.1528-1167.2005.31305.x) [A]. A flash is a potential hazard when all of these hold:

- luminance at least 20 cd/m²
- frequency at least 3 Hz
- solid visual angle at least 0.006 sr (about 10% of the central visual field, or 25% of the screen at typical distances)

Transitions to or from saturated red are a risk. Patterns become risky with more than 5 light-dark stripe pairs.

**Fisher et al. 2022, Epilepsy Foundation updated review.** Epilepsia, [doi:10.1111/epi.17175](https://doi.org/10.1111/epi.17175) [A].

- Up to 1 in 4,000 people are affected.
- Risk: flashes brighter than 20 cd/m² **at 3 to 60 Hz (particularly 15 to 20 Hz)**, covering at least 10 to 25% of the visual field; red flashes; oscillating stripes.
- VR and 3D appear benign unless the content contains flashes.
- Prevention includes covering one eye, sitting at least 2 m from screens, and reducing contrast.

### 4.2 Facts: standards and guidance

**ITU-R BT.1702-3 (11/2023).** [ITU PDF](https://www.itu.int/dms_pubrec/itu-r/rec/bt/R-REC-BT.1702-3-202311-I!!PDF-E.pdf) [F].

- A harmful flash is a pair of opposing luminance changes of at least 20 cd/m² when the darker image is below 160 cd/m². Above 160 cd/m², the threshold is a Michelson contrast above 1/17 (HDR only).
- A saturated-red transition is harmful at any luminance.
- A sequence is "not permitted" when the combined area of concurrent flashes exceeds 25% of the screen **and** there are more than 3 flashes in any second.
- Flashes whose leading edges are at least 334 ms apart (60 Hz environment) are acceptable.
- Sequences lasting more than 5 s may be a risk even when they comply.
- Patterns: more than 5 stripe pairs over more than 25% of the screen (moving) or more than 40% (stationary).

**WCAG 2.2 SC 2.3.1, Three Flashes or Below Threshold (Level A).** [W3C Understanding page](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html), updated 17 Sep 2025 [P].

- No more than 3 flashes per second, unless below the general and red flash thresholds.
- General flash: opposing changes of at least 10% of maximum relative luminance, with the darker state below 0.80.
- Area limit: 0.006 sr within any 10° field, estimated as 341×256 px at 1024×768.
- WCAG 2.2 defines saturated red as R/(R+G+B) ≥ 0.8.
- The page says nothing about frequencies above 50 Hz.

**Ofcom.** Broadcasting Code Rule 2.12 requires broadcasters to keep photosensitive-epilepsy risk low. The technical guidance note (legacy ITC version revised 2001/2002) uses the "more than 3 flashes per second" rule and a 20 cd/m² threshold [S]. Ofcom pages returned 403, so I did not read them at source.

**Epilepsy Foundation consumer page** (epilepsy.com): returned 403, not read.

### 4.3 Facts: how SSVEP studies screen participants

- The **BETA** dataset (70 people aged 9 to 64) required no history of epileptic seizures or other neuropsychiatric disorders, no ADHD, and no brain injury or implants [F].
- **Studies that report no photosensitivity screening:** Chen 2015 (states only normal or corrected vision) [F]; Ladouce 2022 (excluded neurological antecedents and psychoactive medication) [F]; Peters 2020 [F].
- **Reported seizures during SSVEP-BCI use:** none found. A case report of a convulsive seizure during ERG flicker recording says its own PubMed search found no prior reports for ERG or VEP ([PMC5921440](https://pmc.ncbi.nlm.nih.gov/articles/PMC5921440/)) [S].

### 4.4 Facts: visual fatigue measures and mitigation

**Measures.**

- Azadi Moghadam & Maleki 2023, systematic review and meta-analysis, Front Hum Neurosci, [doi:10.3389/fnhum.2023.1248474](https://doi.org/10.3389/fnhum.2023.1248474) [F].
  - Fatigue raises alpha, theta and (α+θ)/β.
  - Fatigue lowers SSVEP SNR and amplitude.
  - Heterogeneity was very high (I² above 98%).
  - The common questionnaires are NASA-TLX and the Chalder Fatigue Scale.
  - Lower fatigue was reported with varied or "attractive" stimuli, zoom motion, checkerboard or grating cues, green rather than grey or blue, smaller cues, and in some studies higher frequency.
- Cao et al. 2014, [doi:10.1186/1475-925X-13-28](https://doi.org/10.1186/1475-925X-13-28) [A]: EEG spectral indices track fatigue in real time.

**Mitigation by frequency and contrast.** Ladouce et al. 2022, Sci Rep, [doi:10.1038/s41598-022-12733-0](https://doi.org/10.1038/s41598-022-12733-0) [F].

- Comfort at 60 Hz was 8.6 out of 10, versus 3.3 at 8 Hz.
- High frequencies were less accurate: about 70% plateau at 30 to 38 Hz in 12 classes, falling past about 40 Hz.
- Online T9 speller results:

| Condition | Accuracy | ITR |
|---|---|---|
| Low frequency, full amplitude | 91.7% | 35.9 bpm |
| Low frequency, reduced amplitude depth | 94.6% | 38.6 bpm |
| High frequency | 55.8% | 13.0 bpm |

- Reduced amplitude was more comfortable at no accuracy cost.
- The paper is internally inconsistent about whether the reduction was 40%, 50% or 60%.

**Mitigation by stimulus design.**

- **Amplitude-modulated stimuli** (carrier above 40 Hz): accuracy equal to low-frequency SSVEP, with less fatigue and less perceived flicker. Chang et al. 2014, [doi:10.1016/j.clinph.2013.11.016](https://doi.org/10.1016/j.clinph.2013.11.016) [A].
- **"Imperceptible" 60 Hz flicker:** four-target online BCI at 52.8 ± 1.9 bpm with individualised spatial coding. Ming et al. 2023, [doi:10.1088/1741-2552/acb50e](https://doi.org/10.1088/1741-2552/acb50e) [A]. Hu et al. 2023, [doi:10.1088/1741-2552/ace8bd](https://doi.org/10.1088/1741-2552/ace8bd) [A]: 87.5% online with 3 s windows.
- **Peripheral ultra-low (2 to 3.3 Hz) or high (34 to 35.3 Hz) flicker:** 12 targets, 89.03% at 66.74 bpm (low) and 93.55% at 51.88 bpm (high). Pang et al. 2025, [doi:10.1088/1741-2552/addf82](https://doi.org/10.1088/1741-2552/addf82) [A].
- **Duty cycle:** a 2025 LED preprint (n = 10, 7 to 10 Hz) found that *higher* duty cycles (85 to 95%) reduced strain ([arXiv:2508.02359](https://arxiv.org/abs/2508.02359)) [S]. **This contradicts the premise that a small duty cycle is gentler.** I found no peer-reviewed study tying duty cycle to seizure risk.
- **Hybrid eye tracking:** cuts the number of simultaneous flickers (6 frequencies for 48 targets) and reported fatigue (Mannan 2020) [A].
- **Rest breaks** between blocks are standard practice (Chen 2015 [F]; BETA [F]).

### 4.5 Interpretation

- A 40-target keyboard of 140×140 px tiles on a 1920×1080 screen flickers 40 × 19,600 = 784,000 px, about **37.8% of the screen**, at 8 to 15.8 Hz with black/white modulation. That exceeds the ITU 25% combined-area rule and is in the most provocative frequency band.
  - Caveat: the guidelines were written for broadcast and web content. Whether flicker at many different frequencies counts as "concurrent flashes" is not addressed. I am treating it conservatively as if it does.
- **Low contrast alone does not get under the thresholds at useful accuracy.** On a display with about 250 cd/m² white, a 50% amplitude depth still swings well over 20 cd/m². Ladouce found low-frequency accuracy fell below 50% depth.
- **High frequency (at least 40 Hz)** moves stimuli out of the most provocative band but not out of the 1 to 65 Hz range Fisher reports. It needs a 120 Hz or faster display; a 60 Hz panel tops out at 30 Hz square-wave flicker.
- **Screening by history cannot be the only control.** About three quarters of the Pokémon seizures were first seizures.

---

## 5. US regulation and reimbursement, and the EU in brief

### 5.1 Facts: FDA classification candidates

**21 CFR 890.3710, Powered communication system.** Product code **ILQ**, Class II, **510(k)-exempt** subject to §890.9 (Cornell LII [P]; FDA classification database [P]). It covers battery- or AC-powered devices that send or receive information for people who cannot use standard communication because of physical impairment.

**21 CFR 890.9, limits on exemptions** [P]. A 510(k) is still required when the device has a different intended use, or when a modified device uses a **"different fundamental scientific technology"** from legally marketed devices of the same type.

**21 CFR 882.1400, Electroencephalograph.** Class II, "performance standards" [P]. I did not verify a product code.

**BCI precedent: Neurolutions IpsiHand.** De Novo DEN200046, granted 23 Apr 2021. It created **21 CFR 890.5420, "EEG-driven upper extremity powered exerciser"**: product code **QOL**, Class II, prescription only, Physical Medicine panel (FDA classification database [P]). Additional claims from search results, not read at source: dry-electrode EEG headset; company cites HCPCS **E0738** and Breakthrough designation [S].

**BCI-specific product codes for communication:** none found.

**FDA clearance of a non-invasive BCI for communication:** none found.

### 5.2 Facts: Breakthrough designations

- Neuralink (implanted) received Breakthrough designation for speech restoration [S].

### 5.3 Facts: FDA guidance

- **"Implanted Brain-Computer Interface (BCI) Devices for Patients with Paralysis or Amputation: Non-clinical Testing and Clinical Considerations"**, final, 20 May 2021. Covers implanted devices only. An FDA webinar transcript says non-implanted BCIs are out of scope and recommends the Q-Submission (pre-submission) route ([FR notice](https://www.govinfo.gov/content/pkg/FR-2021-05-20/pdf/2021-10622.pdf); [webinar transcript](https://fda.gov/media/159568/download)) [S]. The FDA guidance page URL I tried returned 404.
- Newer FDA BCI guidance (2022 to 2026), including anything on non-invasive BCI: none found.
- FDA's June 2023 premarket software guidance recommends Enhanced Documentation for implanted BCIs [S].

### 5.4 Facts: Medicare speech-generating devices

**LCD L33739, Speech Generating Devices** [P]. Revision R8, effective 1 Oct 2024; the version dated 23 Oct 2025 is current.

- Seven coverage criteria, including a formal speech-language pathologist (SLP) evaluation and an SLP with no financial tie to the supplier.
- "Speech generation" includes written-text (email, SMS) and phone messaging.
- **"Eye tracking, gaze interaction, and electromyographic sensor accessories"** are covered with demonstrated medical need.
- Alternative input devices are covered when a person cannot use standard input.
- No mention of BCI or EEG.

**Policy article A52469** [P]. Revision R11, effective 1 Oct 2024.

| Code | Description |
|---|---|
| E2510 | Synthesized speech with multiple message-formulation and access methods |
| E2511 | SGD software for a general computing device |
| E2513 | EMG sensor accessory that "utilizes bioelectric signals to generate synthesized speech", only with E2510 |
| E2599 | Accessories, including ocular tracking, head-control mouse and alternative input devices (switches, joysticks) |

The article also says:

- Hardware or software not needed for speech, email, text or phone, such as documents, games or video calls, is **not covered**.
- General computing devices are not durable medical equipment (DME) and are coded A9270.
- No mention of BCI or EEG.

**BCI-specific HCPCS code or Medicare coverage decision:** none found. Context from search results only:

- CMS's Fall 2026 ICD-10-PCS cycle includes a topic on *inserting* a BCI device (a procedure code; Neuralink presented) [S].
- Health Affairs Forefront commentary on Medicare and BCIs, about 18 Mar 2026, by an author who advises BCI companies [S].

### 5.5 Facts: EU MDR

**MDCG 2019-11 Rev.1 (Oct 2019; Rev.1 June 2025)** [F].

- It reproduces the MDR definition of a medical device, which includes "compensation for, an injury or disability".
- Rule 11: software that informs diagnostic or therapeutic decisions is Class IIa or higher; software that monitors physiological processes is IIa; **"All other software is classified as class I."**
- Rule 13: "if no other rule applies, all other active devices are class I."

### 5.6 Interpretation

- **US pathway.** An SSVEP access device for AAC fits the identification in 890.3710 (ILQ, exempt). But EEG-driven selection is plausibly a "different fundamental scientific technology", which would void the exemption under 890.9(b). With no EEG-AAC predicate, a De Novo is likely. IpsiHand shows FDA will create a new Class II type with special controls for an EEG-driven function. The EEG front end alone sits near 882.1400.
  - Practical step: a Q-Submission early, as FDA recommends for non-implanted BCIs.
  - A consumer "general wellness" positioning would not fit an AAC claim. I did not verify FDA's wellness guidance for this point.
- **Medicare.** As a dedicated SGD access method, SSVEP could be billed as an E2599 alternative-input accessory with E2510, with SLP documentation. E2513's wording ("bioelectric signals") describes EEG too, but the code is defined as an EMG sensor, so using it for EEG would need payer confirmation or a new code through the HCPCS application cycle. Computer-control functions beyond speech, text and phone would not be covered under the SGD benefit.
- **EU.** A pure access or communication device with no diagnostic claim probably falls in Class I under Rules 11(c) and 13 (self-certified). A claim to detect command-following or to monitor brain state would push it to IIa or higher. A notified body would need to confirm.

---

## 6. Accessibility platform integration and hint-overlay prior art

### 6.1 Facts

**Apple BCI HID protocol.** [Apple developer reference](https://developer.apple.com/documentation/accessibility/brain-computer-interface-hid-reference-for-connecting-to-apple-platforms) [P]. Availability: iOS, iPadOS and visionOS 26.0 and later. Announced in Apple Newsroom on 13 May 2025 as "a new protocol to support Switch Control for Brain Computer Interfaces" [P]. Synchron was the first integrator, with an implanted Stentrode [S].

The BCI device identifies itself through a HID descriptor (usage page 0x60, "Brain Control Interface") and exchanges these reports:

| Report | Direction | Content |
|---|---|---|
| ID 1, signal quality | input | Button ID plus neural-activity strength (0 to 255). iOS shows an animated overlay on the Switch Control cursor |
| ID 2, buttons | input | 32 buttons. Defaults: 0 select, 1 next, 2 previous, 3 menu. Mappable to Select, MoveToNext/Previous, Home, Escape, Scroll, Dictation and others |
| ID 3, pointer | input | 1D gliding cursor, 2D pointer or 3D visionOS picker; relative or absolute |
| ID 4, item selection | input | `itemIndex` 0 to 255: jump focus straight to an item |
| ID 4, scan information | output (host to BCI) | `selectedItem`, `numberOfItems`, scan-cycle `seed`, discrete or continuous control type, UI scanning latency |

- The descriptor supports two-way communication, so the device can switch decoding models depending on context.
- **Privacy note:** "The host computing device doesn't send information about the focused item if it's a keyboard key."

**iOS Switch Control.** Apple iPhone User Guide [P].

- Item scanning "sequentially highlights items or groups of items" and is the default. The user picks a group, then an item within it.
- Point scanning (Gliding Cursor) uses two-stage crosshair bands.
- Scanning can be automatic, manual, or single-switch step scanning.
- A Scanner menu offers tap, scroll and other actions.

**macOS Voice Control** (Mac User Guide, macOS 27) [P].

- "Show numbers" or "Show names" puts a label next to each item; the user says the number.
- "Show grid" or "Show window grid" overlays a numbered grid with drill-down to finer grids.
- The page does not describe how numbers are assigned to items.

**Vimium** (official README) [P]. `f` opens a link in the current tab and `F` in a new tab, using link-hint labels.

- The Vimium-C wiki describes alphabetic hints and a "filtered hints" mode with digit labels [S].

**Rango** (browser extension for Talon voice control) [S]. Puts letter hints at the top-left of page elements for voice clicking, with an explicit mode for unlabeled elements. I did not verify Talon's own mouse grid.

**Windows UI Automation** (Microsoft Learn, updated 14 Jul 2025) [P]. "Provides programmatic access to most UI elements on the desktop", so assistive technologies can "manipulate the UI by means other than standard input." InvokePattern is for single-action controls (legacy .NET docs) [S].

**Android AccessibilityService** (developer reference) [P].

- Services "should only be used to assist users with disabilities".
- They can retrieve window content as trees of AccessibilityWindowInfo and AccessibilityNodeInfo via `getWindows()` and `getRootInActiveWindow()`.
- `dispatchGesture()` sends touch gestures. Global actions include Back, Home and Recents.
- Node data can be stale because content changes at any time.

**AT-SPI2 (libatspi 2.52)** API index [P]. Accessible base interface, Role and StateType enums, Component interface for on-screen extents, Action interface, event listeners over D-Bus. The index gives no method detail.

**Flicker tags on real UI or AR.**

- NextMind (EEG headband with visual "tags" on UI elements) was acquired by Snap on 23 Mar 2022 and its developer kit was discontinued [S]. Its NeuroTag mechanism is unverified.
- **A system that reads an OS accessibility tree (UIA, AX, AccessibilityService, AT-SPI) and assigns SSVEP frequencies to real controls:** none found.

### 6.2 Interpretation

- Apple's protocol fits SSVEP well. Read `numberOfItems` from the scan report, flicker up to N tags (in a dedicated overlay, or in a companion display, because a third-party app cannot draw over other iOS apps), then send `itemIndex`.
- The keyboard privacy rule means text entry on iOS needs the BCI's own speller, or the system keyboard used through scanning without item identities.
- On desktops (UIA, AX, AT-SPI) and Android, an overlay can enumerate actionable elements and their bounding boxes and tag them directly, as Vimium and Voice Control do. Voice Control's grid and Switch Control's point scanning are the fallback for apps with poor accessibility trees.

---

## 7. Gaps: none found or unverified

**None found:**

- An SSVEP home-use study with ALS or LIS users comparable to Wolpaw 2018.
- Online ErrP correction in an SSVEP speller.
- Peer-reviewed evidence linking duty cycle to seizure risk.
- A reported seizure during SSVEP-BCI use.
- A BCI-specific FDA product code or communication clearance.
- FDA guidance on non-invasive BCI.
- A Medicare policy mentioning BCI or EEG.
- An SSVEP overlay system driven by an OS accessibility tree.
- Peer-reviewed LLM + SSVEP online cpm data.

**Unverified (search summaries only):** Ofcom guidance text, the Epilepsy Foundation web page, FDA webinar scope wording, IpsiHand's HCPCS E0738, Shi 2020 speeds, and the NextMind tag mechanism.

---

## 8. Recommendations (all INFERENCE)

### 8.1 Interaction design

1. **Flicker few targets at a time.** Design for 4 to 12 simultaneous tags, with hierarchy, prediction or paging, instead of an always-on 40-key board. Where the user still has usable gaze, use a hybrid: an eye tracker or coarse region picks the area, then SSVEP confirms. This is the best-documented way to keep accuracy while cutting flicker area and fatigue (Mannan 2020; Lin 2019; Lee 2013). It also degrades gracefully as gaze declines (Peters 2020).
2. **Tag real controls through accessibility APIs.**
   - Enumerate actionable elements via UIA, AX, AccessibilityService or AT-SPI.
   - Rank them by likelihood (focus, recency, a language model).
   - Give the top N small flicker tags placed beside each control, Vimium/Voice Control style.
   - Fall back to a drill-down grid or point scan for inaccessible apps.
   - On Apple devices, implement the BCI HID profile (scan report in, `itemIndex` out, signal quality to the user).
3. **Use a language model, but never let it act on its own.** Show word and sentence predictions in fixed, stable slots (MindChat cut keystrokes by about 60% pseudo-online). The user must select each suggestion. Never auto-send, which protects agency (Liberati 2015).
4. **Make errors cheap and actions safe.**
   - Keep undo one selection away at all times.
   - Use confidence thresholds and dynamic stopping, and abstain on uncertain trials.
   - Require a second confirmation for irreversible actions such as send, delete or purchase.
   - Target no more than one false activation per 2 to 4 hours in standby (Huggins 2011), with an explicit idle state. Current asynchronous detectors (0.6 per minute) are far from this.
5. **Provide an always-available emergency call.** A single large brain switch, separate from the speller (Lim 2017; emergency communication was the top SCI priority).
6. **Design setup for a caregiver.** Aim for 10 to 20 minutes with dry electrodes; give live per-electrode signal-quality feedback; provide remote recalibration and support. Measure caregiver minutes per session; Wolpaw 2018 recorded about 30.
7. **Offer gaze-independent modes, with honest expectations.** Covert-attention or eyes-closed binary yes/no as a last-resort channel. Expect about 70 to 80% accuracy in healthy users and less in LIS.
8. **Report what users care about.** Corrected cpm, false activations per hour, setup minutes and sessions per week, not just ITR. Compare against the person's current eye-gaze AAC (Pasqualotto 2015).
9. **Respect the preference for active control.** Many LIS respondents preferred active over reactive strategies (Branco 2021). Present SSVEP as one option within a multimodal system (eye gaze, switch, EMG), not a replacement.

### 8.2 Safety protocol

1. **Screening.** Plan clinical review of the proposed participant criteria and any history of photosensitivity, seizures or difficulty maintaining fixation.
2. **Engineering limits, because history screening misses first seizures.**
   - Prefer ≥30 to 40 Hz flicker on ≥120 Hz displays, amplitude-modulated stimuli or reduced amplitude depth.
   - Do not use high-contrast flicker at 15 to 25 Hz over large areas.
   - Never use saturated red (R/(R+G+B) ≥ 0.8) or red/blue alternation.
   - Keep the combined concurrently flickering area at or below 25% of the screen, and below 0.006 sr in any 10° field where luminance steps exceed 20 cd/m².
   - Avoid striped tag textures (more than 5 pairs).
   - Enforce all of this in a stimulus validator that checks frequency, luminance step, area and colour before any frame is drawn.
3. **Dose and supervision.**
   - First sessions supervised by a trained person.
   - Short blocks with enforced rest; no continuous flicker longer than needed (ITU flags sequences over 5 s).
   - Flicker only while the user is in a control state.
   - A one-action "stop all flicker" available to the user (brain switch or blink) and to the caregiver.
4. **Viewing conditions.** Maximise viewing distance; offer monocular viewing as an option for at-risk users (Fisher 2022). Maintain moderate room lighting while keeping SSVEP contrast in mind (AR accuracy falls in bright light).
5. **Stop rules and monitoring.** Stop immediately and seek review for any myoclonic jerk, altered awareness, visual aura, headache or nausea. Track fatigue during sessions with a 0 to 10 visual-discomfort rating plus objective indices (rising alpha and (α+θ)/β, falling SSVEP SNR) and prompt rests.
6. **Documentation.** Treat photosensitive seizure and visual fatigue as hazards in the risk file. Record any adverse event: none have been published for SSVEP-BCI, so the data would be new.

---

## Source list (by section; tags as above)

**Section 1.** Chen 2015 [F] · Nakanishi 2018 [A] · Wang 2017 [A] · BETA (Liu 2020) [F] · Hwang 2012 [A] · Cecotti 2010 [A] · Gembler 2019 [A] · Peters 2020 [F] · MindChat arXiv 2507.21435 [F] · Mannan 2020 [A] · Lin 2019 [A] · Lee 2013 [A] · Larsen 2024 [A] · Yin 2013/2014/2015 [A] · Katyal 2021 [A] · Bai 2023 [A] · Xu 2013 [A] · Trejo 2006 [A] · Allison 2012 [A] · Yang 2021 [A] · Ke 2020 [A] · Han 2026 [A] · Zhang 2023 [A] · Kim 2025 [A] · Park 2023 [A] · Spüler 2012 [A] · Cruz 2018 [A] · Zeyl 2016 [A] · Card 2026 [A] · Vella thesis and Camilleri 2020 [S] · Sensors 2025 perspective [S]

**Section 2.** Huggins 2011 [F] · Huggins 2015 [A] · Kageyama 2014/2020 [A] · Nakamura 2024 [A] · Branco 2021 [A] · Peters 2015 [A] · Liberati 2015 [A] · Blain-Moraes 2012 [A] · Geronimo 2015 [A] · Myong 2026 [A] · Sellers 2010 [A] · Wolpaw 2018 [F] · Holz 2015 [A] · Miralles 2015 [A]

**Section 3.** Combaz 2013 [A] · Hwang 2017 [A] · Hsu 2016 [A] · Lim 2017 [A] · Wang 2025 [A] · Shi 2020 [S] · Kelly 2005 [A] · Zhang 2010 [A] · Lesenfants 2014 [A] · Xu 2016 [A] · Egan 2017 [A] · Lim 2013 [A] · Pasqualotto 2015 [A] · Käthner 2015 [A]

**Section 4.** Fisher 2005 [A] · Harding 2005 [A] · Fisher 2022 [A] · ITU-R BT.1702-3 [F] · WCAG 2.2 Understanding 2.3.1 [P] · Ofcom [S] · Azadi Moghadam 2023 [F] · Cao 2014 [A] · Ladouce 2022 [F] · Chang 2014 [A] · Ming 2023 [A] · Hu 2023 [A] · Pang 2025 [A] · arXiv 2508.02359 [S] · ERG seizure case PMC5921440 [S]

**Section 5.** 21 CFR 890.3710, 890.9, 882.1400 (Cornell LII) [P] · FDA classification database ILQ and QOL [P] · IpsiHand reimbursement and history [S] · FDA 2021 implanted BCI guidance and webinar [S] · CMS LCD L33739 [P] · CMS article A52469 [P] · CMS ICD-10-PCS 2026 and Health Affairs 2026 [S] · MDCG 2019-11 Rev.1 [F]

**Section 6.** Apple BCI HID reference [P] · Apple Newsroom 13 May 2025 [P] · Synchron coverage [S] · Apple iPhone User Guide, Switch Control [P] · Apple Mac User Guide, Voice Control [P] · Vimium README [P] · Vimium-C wiki [S] · Rango [S] · Microsoft UI Automation [P] · InvokePattern docs [S] · Android AccessibilityService reference [P] · AT-SPI2 index [P] · NextMind/Snap [S]
