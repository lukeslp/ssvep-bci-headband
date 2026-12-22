# B. SSVEP decoding: algorithms, records, few-channel evidence, datasets, async control, stimulus coding, code

Research date: 2026-11-28. Target system: ordinary screen, headband with 3 to 8 dry occipital electrodes, zero or very short calibration.

## How to read this document

- **Evidence tags.** [FT] = I read the full text (PDF or HTML). [AB] = abstract only (via Europe PMC, arXiv or publisher page). [2nd] = number taken from a later paper that cites the original; not checked against the original.
- **ITR is not comparable across papers unless the timing is the same.** ITR (bits/min) = (60/T)·[log2 N + P log2 P + (1−P) log2((1−P)/(N−1))], where T is the time per selection. Most Tsinghua/UCSD papers add a 0.5 s gaze-shift time to T. Some recent papers leave it out, which inflates ITR (for example, Zhu 2021 reports 499.5 bits/min at 0.2 s for FBTRCA, and Shi 2024 reports "ITR*" in bits per second with gaze shift excluded). I flag this where I saw it.
- **"Offline" usually means leave-one-block-out simulation** on recorded data with ideal triggers. "Online" means real-time closed loop. Online numbers are typically lower.
- **The standard montage in this literature is 9 channels:** Pz, PO5, PO3, POz, PO4, PO6, O1, Oz, O2. Results quoted without a channel count use those 9 unless stated.
- "None found" means I searched and did not find it, not that it doesn't exist.

---

## 0. Key takeaways

1. **Training-free baseline:** FBCCA (Chen 2015) is still the reference zero-calibration decoder. Adding online unsupervised adaptation (OACCA, Wong 2022; OAECA, Chen 2026) or a recommended "representative" cross-subject model (Shi 2023) raises calibration-free online ITR to about 177–243 bits/min with wet, multi-channel lab EEG.
2. **Calibrated SOTA:** ensemble TRCA (Nakanishi 2018) and TDCA (Liu 2021) remain the workhorses. Deep models (Guney 2022 DNN, SSVEPformer, KDHNet) win mainly when there is pooled multi-subject data, and their advantage over TRCA/TDCA shrinks or reverses on noisy data (BETA).
3. **Few-shot transfer is now very effective:** with roughly 1 trial per target, stCCA, ms-eTRCA, gmsCCA-st, SQ-HAF and KDHNet reach 150–250 bits/min on wet 9-channel data.
4. **Dry and few channels cost a lot.** On the 102-subject wearable dataset (8 channels), dry electrodes lost 13–20 accuracy points against wet, and 36% of subjects were below 50% online accuracy with dry electrodes (8% with wet). Going from 9 to 3 channels cut TRCA ITR on the Benchmark dataset by about 27–40%.
5. **Async false activations:** the best published training-free SSVEP async system reports about 0.6 false alarms/min at rest (STE-MW, 40 targets). A c-VEP speller with p-value stopping and a per-user threshold reached 0.075/min. Near-zero rates in practice come from combining a rejection rule, dynamic stopping, and an explicit "arm" gesture or gated flicker.
6. **Comfort vs performance:** reducing amplitude depth to about 50% at low frequencies kept accuracy (94.6% vs 91.7% online, Ladouce 2022). Higher frequencies are more comfortable but cost accuracy: 30–35 Hz fell to 55.8% online in the same study, and 60 Hz imperceptible systems reach only about 50 bits/min with 4 targets (Ming 2023). Sakurada 2015 kept 88% (vs 93%) at 61–65 Hz with few targets. Burst/textured c-VEP with 8 dry electrodes reached 94–97% online with 88 s of calibration (Dehais 2024).

---

## 1. Algorithms

### 1.1 Training-free (no subject data)

| Method | Reference | Calibration | Reported performance (dataset, window, channels) | Tag |
|---|---|---|---|---|
| **PSDA** (power spectral density at stimulus frequency and harmonics) | Classic baseline. Comparisons: Lin 2006 (CCA beat FFT); Floriano 2018 | None | Floriano 2018 (binary task, 4 s, LED stimuli): Oz 89.8%, behind-ear TP9 76.0%, TP10 78.8% (high band, green-blue). Clearly below CCA at short windows in every comparison I saw. | [FT] |
| **Standard CCA** | Lin Z, Zhang C, Wu W, Gao X. *IEEE TBME* 53(12):2610, 2006. doi:10.1109/TBME.2006.886577 | None (sine-cosine references) | Abstract only says results were higher than an FFT-based method. **Specific numbers from Lin 2006 not retrieved.** Later reference points: Benchmark 9 ch, CCA ITR 101.8 bits/min at 1 s and 27.4 bits/min at 0.5 s (Oikonomou 2022). Wearable dataset, 8 ch: CCA at 1 s gave 68.4% wet and 49.7% dry (Zhu 2021). | [AB], [FT] |
| **FBCCA** | Chen X, Wang Y, Gao S, Jung TP, Gao X. *J Neural Eng* 12:046008, 2015. doi:10.1088/1741-2560/12/4/046008 | None | 40-target speller, 8–15.8 Hz. Offline: 12 subjects. Online: 10 subjects, **151.18 ± 20.34 bits/min** at about 33.3 characters/min. Sub-band design M3 (sub-bands covering multiple harmonics) was best. Weights w(n) = n^−1.25 + 0.25 (as reused by Wang YT 2017). Wearable dataset, 8 ch: FBCCA at 2 s gave 86% wet and 73% dry; max ITR 125.6 bits/min wet (0.8 s) and 72.3 bits/min dry (1.2 s). | [AB], [FT] |
| **FBCCA + dynamic window (FBCCA-DW)** | Chen Y, Yang C, Chen X, Wang Y, Gao X. *J Neural Eng*, 2021. doi:10.1088/1741-2552/ab914e | None | Softmax over FBCCA correlations plus Bayesian risk stopping. 14 subjects, 40-target online; significantly beat fixed-window FBCCA and STE-DW. **Exact ITR not retrieved.** Dataset is downloadable from the Tsinghua site ("FBCCA-DW dataset"). | [AB] |
| **tt-CCA / ott-CCA** (transfer templates from other subjects) | Yuan P, Chen X, Wang Y, Gao X, Gao S. *J Neural Eng* 12:046006, 2015. doi:10.1088/1741-2560/12/4/046006 | None from the target user (needs a source pool recorded with the **same** frequency/phase codes) | +18.78 accuracy points over CCA at 1.5 s; online template updating added +2.99 points. | [AB] |
| **OACCA** (online adaptive CCA, unsupervised) | Wong CM et al. *IEEE TBME* 69(6):2018–2028, 2022. PMID 34882542 (DOI not retrieved) | None; adapts spatial filters from the user's own unlabeled past trials | Simulation (105 subjects): CCA 94.60 → 158.87 bits/min (Benchmark) and 85.80 → 123.91 (BETA). Online: 55.81 → 95.73 bits/min. | [AB] |
| **OAECA** (online adaptive extended CA) | Chen W, Mei J, Xiao X, et al., Ming D. *IEEE JBHI*, 2026. doi:10.1109/JBHI.2025.3644250 | None; recalls and cleans online trials, then updates templates and filters | Online **202.17 bits/min** vs OACCA 177.02 bits/min in the same experiment. | [AB] |
| **Representative-based cold start** | Shi N, Li X, Liu B, Yang C, Wang Y, Gao X. *IEEE TNSRE* 31, 2023. doi:10.1109/TNSRE.2023.3245654 | None; recommends user-independent models from a multi-source pool, then online adaptation | Offline N=55, online N=12. Saved about 160 calibration trials. Window shrank from 2 s to 0.56 ± 0.2 s with accuracy 0.89–0.96. Online **243.49 bits/min**, claimed as the highest fully calibration-free ITR. | [AB] |
| **STE-MW** (asynchronous, training-free) | Yang C, Yan X, Wang Y, Chen Y, Zhang H, Gao X. *J Neural Eng*, 2021. doi:10.1088/1741-2552/ac127f | None | 40 targets, 14 subjects online: 97.2 ± 2.6% accuracy, 106.3 ± 32.0 bits/min, **false alarms 0.607 ± 0.602 /min** over 240 s rest. ALS patients: 92.7%, 43.65 bits/min. | [AB] |

### 1.2 Individually calibrated

| Method | Reference | Calibration in the paper | Reported performance | Tag |
|---|---|---|---|---|
| **Extended CCA (eCCA)**, individual-template CCA | Chen X et al. *PNAS* 112:E6058, 2015. doi:10.1073/pnas.1508080112. Also Nakanishi 2014 *IJNS*, Nakanishi 2015 *PLoS ONE* | Individual templates (offline dataset 6 blocks × 40; online training reported as 12 blocks × 40 by my reading of the PMC text) | PNAS online cued: 91.04 ± 6.73%, **4.45 ± 0.58 bits/s (≈267 bits/min)**. Free spelling 4.50 ± 1.03 bits/s, peak **5.32 bits/s (≈319 bits/min)**. 0.5 s flicker + 0.5 s gaze shift, 9 ch. BETA (9 ch, 3 training blocks): max 155.04 ± 7.94 bits/min (from the TDCA paper). | [FT] |
| **TRCA / ensemble TRCA** | Nakanishi M, Wang Y, Chen X, Wang YT, Gao X, Jung TP. *IEEE TBME* 65(1):104, 2018. doi:10.1109/TBME.2017.2694818 | Individual data per target | Offline (12 subjects, 40 class) beat eCCA. Online: **325.33 ± 38.17 bits/min** cue-guided (20 subjects), 198.67 ± 50.48 free spelling (10 subjects). Benchmark 9 ch, 5 training blocks: eTRCA max 219.67 ± 12.47 bits/min at 0.5 s (accuracy 79.4%). BETA 3 blocks: 148.81 bits/min at 0.4 s (from the TDCA paper). | [AB], [FT] |
| **ms-eCCA / ms-eTRCA** ("msTRCA") | Wong CM et al. *J Neural Eng* 17:016026, 2020. doi:10.1088/1741-2552/ab2373 | Learns from neighbouring stimuli too, so it is more robust with few trials | Benchmark: ms-eCCA+ms-eTRCA was best in that paper. Independent comparison (TDCA paper, Benchmark 9 ch): msTRCA max **222.00 ± 12.68 bits/min**, the best non-TDCA method there. | [AB], [FT] |
| **TRCA-R, scTRCA** | Wong 2020 (TRCA-R), Wong 2020s (scTRCA) | Individual | Both lower than TDCA in Liu 2021's comparison (numbers only in figures). | [FT] |
| **TDCA** | Liu B, Chen X, Shi N, Wang Y, Gao S, Gao X. *IEEE TNSRE* 29:1998, 2021. doi:10.1109/TNSRE.2021.3114340 | Benchmark 5 blocks (6-fold), BETA 3 blocks (4-fold); online 5 blocks × 40 trials | Benchmark 9 ch: **244.34 ± 10.84 bits/min** at 0.5 s (accuracy 85.0% vs eTRCA 79.4%); at 1 s, 96.8% vs 93.6%. With 3 training blocks: 219.7 vs 191.6 (eTRCA). BETA: 174.88 vs 148.81 at 0.4 s. Online (12 subjects, 0.4 s flicker): **251.8 ± 17.9 bits/min**, 82% accuracy, vs eTRCA 207.4 bits/min and 72%. 3-channel (O1/Oz/O2) results exist only in Fig. 4 (not in text). More channels than optimal reduced ITR, especially for eTRCA. | [FT] |
| **Conv-CA** | Li Y, Xiang J, Kesavadas T. *IEEE TNSRE* 28(12), 2020. doi:10.1109/TNSRE.2020.3038718 | Individual (CNN + correlation layer) | Benchmark: significantly beat TRCA-based methods. **Numbers not retrieved.** No public repo found under the name I searched. | [AB] |
| **Guney et al. DNN** | Guney OB, Oblokulov M, Ozkan H. *IEEE TBME* 69(2), 2022. doi:10.1109/TBME.2021.3110440 | Global model trained on all subjects' training blocks, then per-subject fine-tuning (leave-one-block-out: 5 Benchmark / 3 BETA blocks) | 0.4 s, 0.5 s gaze shift. 9 ch: Benchmark 79.89%, **244.45 bits/min**; BETA 67.52%, 188.45 bits/min. 64 ch: 265.23 and 196.59 bits/min. Also tested 3 and 6 channels (figure only). Code: github.com/osmanberke/Deep-SSVEP-BCI. | [FT] |
| **KDHNet** (FB + cascaded TDCA/TRCA + SSVEPformer) | He Z, Wang Z, Wu D. arXiv:2610.33058, Oct 2026 | Intra-subject limited calibration | 1.0 s: 95.42% (12-class, 8 ch), 91.83% (Benchmark), 70.82% (BETA). Averaged over windows, beat the best template method by only +0.9 to +3.1 points. | [AB/HTML] |
| **LS unified framework** (5 new filters) | Wang Z et al. *IEEE TNSRE* 32:2470, 2024. doi:10.1109/TNSRE.2024.3424410 | — | Unifies CCA/TRCA-family filters as least-squares problems; implemented in SSVEPAnalysisToolbox. | [AB] |
| **Chan et al.: template methods on few channels** | Chan WH, Chiang KJ, Nakanishi M, Wang YT, Jung TP. *EMBC* 2018. doi:10.1109/EMBC.2018.8512662 | — | CCA-based templates were **better than TRCA when channels or trials were few**. TRCA overtook CCA only after more than about 14 training trials per class. | [FT] |

### 1.3 Cross-subject, transfer and few-shot

| Method | Reference | Target-user data | Reported performance | Tag |
|---|---|---|---|---|
| **Compact-CNN (EEGNet variant)** | Waytowich N et al. *J Neural Eng*, 2018. doi:10.1088/1741-2552/aae5d8. EEGNet: Lawhern VJ et al. *J Neural Eng*, 2018. doi:10.1088/1741-2552/aace8c | None (cross-subject) | 12-class Nakanishi dataset: about 80% mean cross-subject accuracy (window not in the abstract); beat CCA and Combined-CCA. | [AB] |
| **SSVEPformer / FB-SSVEPformer** | Chen J et al. *Neural Networks* 164:521, 2023. doi:10.1016/j.neunet.2023.04.045 | None (leave-one-subject-out) | Gaze shift 0.5 s included. Nakanishi 12-class, 8 ch, 1.0 s: 84.16% / 88.37%. Benchmark 40-class, 9 ch, 1.0 s: 80.40% / 83.19%; peak ITR 153.68 / 162.28 bits/min at 0.9 s. | [FT] |
| **stCCA** | Wong CM et al. *IEEE TNSRE* 28(10):2123, 2020. doi:10.1109/TNSRE.2020.3019276 | 9 trials (Benchmark) or 3 trials (UCSD 12-class) | **198.18 ± 59.12 bits/min** with 9 trials (Benchmark). 111.04 ± 57.24 with 3 trials (UCSD). Comparable to msCCA/eTRCA needing at least 40 / 12 trials. | [AB] |
| **tlCCA** | Wong CM, Wang Z, Rosa AC, Chen CLP, Jung TP, Hu Y, Wan F. *IEEE T-ASE* 18(2):552, 2021. doi:10.1109/TASE.2021.3054741 | Calibrate on a subset of frequencies, transfer to the rest | Shows spatial filters are shared across frequencies and impulse responses across neighbouring frequencies. **Numbers not retrieved.** | [AB-level] |
| **ALPHA** (cross-device, wet → dry) | Liu B, Chen X, Li X, Wang Y, Gao X, Gao S. *IEEE TBME* 69(2):795, 2022. doi:10.1109/TBME.2021.3105331 | Same subject's wet-headset data as source | 75 subjects, 12 targets, 8 ch. Dry with ALPHA: 72.91 ± 4.87 bits/min (with filter bank), above wet FBCCA at 67.46. **1 ALPHA block ≈ 5 TRCA blocks** (54.96 vs 52.54 bits/min). 4 wet blocks via ALPHA ≈ 9 dry blocks of TRCA. | [FT] |
| **SFDA** (source-free domain adaptation of the Guney DNN) | Guney OB, Kucukahmetler D, Ozkan H. *J Neural Eng* 22(5), 2025. arXiv:2305.17403 | Unlabeled target data only | **201.15 bits/min** Benchmark, 145.02 BETA. | [AB] |
| **CIR-TT-SSVEPformer** | Yu H et al. *J Neural Eng*, 2026. doi:10.1088/1741-2552/aec593 | None (strict leave-one-participant-out) | 1.2 s: 91.56%, 86.30%, 92.69% on two public datasets and one self-collected dataset. | [AB] |
| **SQ-HAF** (few-shot) | Lin H, He Q, Zhu Y, Si J, Wang F. *Sensors* 26(18):5830, 2026. doi:10.3390/s26185830. Code: github.com/foamzzz/SQHAF | 1 trial per class | 9 ch, 1.0 s (ITR appears to exclude gaze shift): Benchmark 81.57%, BETA 65.56%. Same protocol baselines: TtCCA 67.44% / 49.07%; eTRCA 55.54% / 40.50%; TDCA 58.08% / 44.46%; EEG-Conformer 35.81% / 27.99%. | [FT/HTML] |
| **KDHNet inter-subject** | arXiv:2610.33058 (2026) | 1 trial per class + LST alignment | 1.0 s accuracy, Benchmark: KDHNet 74.44%, SSVEPformer 71.16%, FBCCA 58.51%, TRCA 57.44%, TDCA 56.92%. BETA: **TRCA 46.29% best**, KDHNet 43.31%, FBCCA 39.47%, SSVEPformer 37.67%. | [HTML] |
| **gmsCCA-st + DFPM** (120 targets) | Ke Y, Wang Z, Liu S, Ming D. *IEEE JBHI*, 2025. doi:10.1109/JBHI.2025.3638253 | 1 trial per target (about 3 min) | Offline peak 326.49 ± 55.13 bits/min. Online cued **251.47 ± 25.47 bits/min** (94.69%); free spelling 176.64 bits/min (91.72%). | [AB] |
| **Self-training DA (FBEA + CSST)** | Wang W, Liu Y, Gao Y, Xu G. arXiv:2601.21203 (ICASSP 2026) | Unlabeled target data | A search snippet reported 203.1 ± 8.03 bits/min at 0.8 s on Benchmark (vs SFDA 194.54). Not verified in full text. | [2nd] |

### 1.4 EEG foundation models

**None found** that show SSVEP gains over template methods. EEG-FM-Bench (arXiv:2508.17742) has no SSVEP task. LaBraM-at-Scale (arXiv:2611.03165) does not mention SSVEP on its abstract page. The only SSVEP-adjacent use I found is c-VEP: Behboodi et al., *IEEE SMC* 2025 (arXiv:2601.06028). Calibration-free accuracy was 68.8% and 71.8% on two datasets, and 20% of subject data (about 43 s) gave 92%. [AB]

### 1.5 Practical reading of the algorithm landscape

- With good wet 9-channel data and 5 or more blocks, the ranking is roughly TDCA ≈ DNN (global + fine-tune) > ms-eTRCA > eTRCA > eCCA > FBCCA > CCA. Calibrated methods reach 220–280 bits/min offline at 0.4–0.5 s.
- With 1 trial per class or none, template-transfer and online-adaptation methods are competitive with deep models. On noisy BETA data, plain TRCA still won (KDHNet table).
- With few channels or few trials, CCA-type templates are more robust than TRCA (Chan 2018). TRCA's per-class filters overfit.

---

## 2. Records (highest reported ITRs)

| Result | Paradigm | Online? | ITR | Calibration | Channels | Source / tag |
|---|---|---|---|---|---|---|
| Broadband white-noise VEP, cued spelling | Broadband WN (not SSVEP) | **Online**, 8 subjects | **366.05 bits/min** average (ITR* 17.01 bits/s with gaze shift excluded). Free spelling 222.68 bits/min. Best subject 24.86 bits/s ITR* at 0.2 s. | 8 calibration blocks | 21 occipital | Shi N et al. *NeuroImage* 289:120548, 2024. doi:10.1016/j.neuroimage.2024.120548 [FT, ar5iv] |
| Same paper, offline | Broadband WN | Offline | ITR* **50 bits/s** (best subject, 97% at 0.1 s, 40 classes, gaze shift excluded). Group ITR* 38 vs 31 bits/s for broadband vs narrowband. Theoretical ceiling about 63 bits/s. | 8 blocks | 62 | same [FT] |
| SSVEP speller with Bayesian dynamic stopping | SSVEP (JFPM 40) | **Online**, cue-guided | **330.4 ± 45.4 bits/min** average, **420.2 bits/min peak** (claimed highest online SSVEP spelling ITR). 87.5% accuracy, mean data length 0.254 s. | Individual (FB-mTRCA templates) | 11 occipital | Tang J et al. *Sensors* 20(15):4186, 2020. doi:10.3390/s20154186 [FT] |
| eTRCA speller | SSVEP (JFPM 40) | **Online**, 20 subjects | **325.33 ± 38.17 bits/min** cue-guided; 198.67 free spelling | Individual | not verified | Nakanishi 2018 [AB] |
| Dynamic stopping, simulated online | SSVEP | Simulated online (offline data) | 353.3 ± 67.1 bits/min average, **460 peak** (own data). Public data: 230.2, peak 304.1. | Individual (eTRCA) | — | Jiang J, Yin E, Wang C, Xu M, Ming D. *J Neural Eng*, 2018. doi:10.1088/1741-2552/aac605 [AB] |
| PNAS high-speed speller | SSVEP (JFPM 40) | Online | 4.45 bits/s (≈267 bits/min) average cued; **5.32 bits/s (≈319 bits/min)** peak | Individual eCCA | 9 | Chen 2015 PNAS [FT] |
| TDCA speller | SSVEP 40 | Online, 12 subjects | 251.8 ± 17.9 bits/min | 5 blocks | 9 | Liu 2021 [FT] |
| 120-target, minimal calibration | DFPM SSVEP | Online | 251.47 bits/min | 1 trial per target (about 3 min) | — | Ke 2025 [AB] |
| Fully calibration-free | SSVEP | Online | **243.49 bits/min** | None (representative model + online adaptation) | — | Shi 2023 [AB] |
| c-VEP "world's fastest" | c-VEP (EEG2Code, random codes) | Online, **1 subject** | 1237 bits/min average **bit-decoding** rate (2122 best run). Not a selection ITR. Simulated 32-target BCI control was only 183 bits/min. | 384 s training | 32 | Nagel S, Spüler M. *PLoS ONE* 14:e0221909, 2019. doi:10.1371/journal.pone.0221909 [FT] |
| c-VEP spelling, high-density cap | c-VEP (30 targets) | Online | 266.40 ± 6.52 bits/min (3° targets); 126.48 at 0.5° | Individual (TDCA) | 66 | Sun Q et al. *Sensors* 24:3521, 2024. doi:10.3390/s24113521 [AB] |
| c-VEP, under 1 min calibration | c-VEP | (not stated) | 250 bits/min peak | Single-target flicker under 1 min + cross-subject transfer | — | Miao Y et al. *Expert Syst Appl* 249:123679, 2024. doi:10.1016/j.eswa.2024.123679; arXiv:2311.11596 [AB] |
| c-VEP, 240 targets | Narrow-band random codes | Online | 213.80 bits/min (76.27%) | Individual (CNN EEG2Code) | — | Dong Y et al. *J Neural Eng*, 2025. doi:10.1088/1741-2552/adbfc1 [AB] |

**Bottom line on records.**
- The SSVEP online spelling record is about 325–330 bits/min average and 420 bits/min peak, set in 2018–2020 with individual calibration, 9–11 wet channels, and a shielded or controlled lab.
- The only higher online visual-BCI number I found is the broadband white-noise paradigm, 366 bits/min (2024).
- I found no 2025–2026 online SSVEP result above these. A scan of 2024–2026 Europe PMC abstracts found a 482 bits/min figure, but it is an offline ultra-short-window classification (Kang 2024 EMBC), not a speller.
- Every record needed individual calibration.

---

## 3. Few-channel and dry-electrode evidence

### 3.1 3 channels vs 9 channels (wet, Benchmark dataset)

Oikonomou VP. *Sensors* 22(20):7715, 2022. doi:10.3390/s22207715 [FT, PMC9607074]. Single-model TRCA and CCA, ITR in bits/min:

| Window | CCA 9 ch | CCA 3 ch (O1, Oz, O2) | TRCA 9 ch | TRCA 3 ch |
|---|---|---|---|---|
| 0.5 s | 27.4 | 26.7 | 271.0 | 162.9 (−40%) |
| 1.0 s | 101.8 | 71.7 (−30%) | 260.1 | 189.6 (−27%) |
| 2.0 s | 116.8 | 93.6 (−20%) | 149.1 | 121.8 (−18%) |
| 4.0 s | 72.6 | 67.2 | 78.2 | 71.4 |

- Liu 2021 (TDCA) evaluated a 3-channel montage, but the values are only in a figure. Its text says the classical 9-channel set was not optimal: 30 channels were best on Benchmark and 21 on BETA.
- Guney 2022 also ran 3, 6 and 9 channels (figures only).
- Chan 2018: with few channels, CCA-template decoding beat TRCA.

### 3.2 Wet vs dry, same subjects

**Zhu F, Jiang L, Dong G, Gao X, Wang Y. "An Open Dataset for Wearable SSVEP-Based BCIs." *Sensors* 21(4):1256, 2021. doi:10.3390/s21041256** [FT, PMC7916479]

Setup: 102 subjects, 12 targets (JFPM 9.25–14.75 Hz, 0.5π phase steps), 8 channels (POz, PO3/4, PO5/6, Oz, O1/O2). Dry multi-pin electrodes vs wet paste, Neuracle wireless amplifier. Impedance: dry 261.7 ± 28.7 kΩ, wet 19.6 ± 1.2 kΩ.

| Measure | Wet | Dry | Delta |
|---|---|---|---|
| Online accuracy (2 s) | 83% | 63% | −20 pts |
| Online ITR | 76.9 bits/min | 51.2 bits/min | −33% |
| FBCCA accuracy, 2 s | 86% | 73% | −13 pts |
| FBCCA max ITR | 125.6 bits/min (0.8 s) | 72.3 bits/min (1.2 s) | −42% |
| FBTRCA accuracy, 2 s (9 training blocks) | 93% | 73% | −20 pts |
| FBTRCA accuracy, 1 s (optimized filter bank) | 88% | 62% | −26 pts |
| CCA accuracy, 1 s | 68.4% | 49.7% | −19 pts |
| Subjects < 50% online accuracy | 8 / 102 | 37 / 102 | |
| Subjects > 90% online accuracy | 56 / 102 | 23 / 102 | |

Electrode transfer (2 s): wet → dry ET-FBTRCA 78%, vs 73% for dry-trained FBTRCA.

Other dry-electrode results:
- **ALPHA** (Liu 2022, 75 subjects, same 8-channel layout): dry impedance 160.1 ± 10.3 kΩ vs wet 21.2 kΩ. Narrow-band SNR 2.26 vs 2.70 dB. Using wet data as a source lifted dry performance above wet FBCCA.
- **Xing X et al., *Sci Rep*, 2018** (doi:10.1038/s41598-018-32283-8) [AB]: lab-made claw dry electrodes, **8 electrodes in a headband**, 12 classes, FB-TRCA. **93.2% at 1 s, 92.35 bits/min**, 11 subjects, no reported discomfort. This is the best dry-headband SSVEP result I found, and it is close to the planned hardware.
- **Dehais F, Cabrera Castillos K, Ladouce S, Clisson P. *J Neural Eng* 21, 2024** (doi:10.1088/1741-2552/ad8ef7) [AB]: c-VEP with **8 dry electrodes**, 24 subjects, 5 classes. Textured Gabor/Ricker bursts reached 93.6% and 96.3% with **88 s of calibration** (plain flicker 65.6%). Online: 97.5% cued, 94.3% asynchronous digicode, mean decoding time 1.68 s.
- Single-channel consumer dry headsets (cited in ALPHA's introduction): NeuroSky, 4 targets, 34.3 bits/min. AR glasses with a single channel: 81.1% at 2 s.

### 3.3 Hairless sites (forehead, behind-ear, neck, face)

**Wang YT, Nakanishi M, Wang Y, Wei CS, Cheng CK, Jung TP. *IEEE TNSRE* 25(1):11–21, 2017. doi:10.1109/TNSRE.2016.2573819** [FT]

- High-density (256-channel) mapping: SNR order was face < neck < behind-ear < occipital. Neck vs behind-ear was not significant.
- 5-class offline (best electrodes per area), behind-ear vs neck accuracy: 64.1% vs 55.8% at 1 s, 79.5% vs 71.4% at 4 s.
- 12-class simulated online (8 channels per area, filter-bank eCCA with individual templates, leave-one-out):

| Window | Occipital accuracy | Behind-ear accuracy |
|---|---|---|
| 1 s | 99.1% | 52.3% |
| 2 s | 99.9% | 73.1% |
| 3 s | 100% | 81.9% |
| 4 s | 100% | 88.1% |

  Best ITR: occipital 105.4 bits/min at 1 s; behind-ear 33.2 bits/min at 4 s, which is about 3× lower.
- Truly online behind-ear system (5 subjects, 4 s windows): **84.08 ± 15.60%, 30.21 ± 10.61 bits/min**.

**Chan et al., EMBC 2018** (same group): behind-ear accuracy 81.4 ± 5.6% at 4 s (5-class). TRCA beat CCA at short windows only when there were enough trials.

**Floriano A, Diez PF, Bastos-Filho TF. *Sensors* 18(2):615, 2018. doi:10.3390/s18020615** [FT]: binary task, 4 s windows, LED stimulation.
- Medium band, green-red stimuli: Oz 92.3% vs TP9/TP10 combined 80.2% (CCA) and 85.3% (TMSI). That is −7 to −12 points.
- High band (30–35 Hz): Oz 89.8–92.2% vs behind-ear 74.3–80.7% (PSDA, CCA, TMSI).

### 3.4 Ear-EEG

- **Wang YT et al., EMBC 2015** (doi:10.1109/EMBC.2015.7318845) [AB]: EarEEG custom earpieces, 4 classes, 4 subjects. Offline 82.71 ± 11.83% at 4 s. Online **87.92 ± 12.10%, 16.60 ± 6.55 bits/min**.
- **Zhao H et al., *J Neural Eng*, 2023** (doi:10.1088/1741-2552/acdf85) [AB]: hydrogel semi-dry ear electrodes. Behind-aural was the best ear location. **37.5 ± 18 bits/min** with 3 s stimuli. It was compared against occipital, but the occipital numbers are not in the abstract.
- **Mouli S et al., *Technologies* 8(4):63, 2020** (doi:10.3390/technologies8040063) [FT]: one in-ear electrode, 5 subjects, 7/9/11/13 Hz. SNR and bandwidth only; **no classification accuracy reported**.
- A 2024 *Artificial Life and Robotics* paper (doi:10.1007/s10015-024-01002-0) [2nd]: 4-input ear-EEG SSVEP, 89.17 ± 3.62%, 10.60 bits/min. Not verified in full text.
- Summary: ear-EEG supports roughly 4-class control at 3–4 s windows, about 10–40 bits/min. That is about one order of magnitude below occipital wet electrodes.

---

## 4. Public datasets to benchmark on

Licenses are as stated by the source. "MOABB" means the dataset loader exists in MOABB and the license comes from MOABB's dataset summary page. Check each original source before redistributing.

| Dataset | Subjects | Targets / codes | Channels, electrodes | Download | License | Notes |
|---|---|---|---|---|---|---|
| **Tsinghua Benchmark** (Wang Y, Chen X, Gao X, Gao S. *IEEE TNSRE* 25(10):1746, 2017. doi:10.1109/TNSRE.2016.2627556) | 35 | 40 (JFPM 8–15.8 Hz) | 64 wet, shielded room | bci.med.tsinghua.edu.cn/download.html (MOABB uses a UCSD mirror because the site returned 403 to tooling) | Tsinghua page states only "Copyright © Tsinghua BCI group". MOABB lists CC-BY-4.0. | 6 blocks × 40 trials, 5 s |
| **BETA** (Liu B, Huang X, Wang Y, Chen X, Gao X. *Front Neurosci* 14:627, 2020. doi:10.3389/fnins.2020.00627) | 70 | 40 | 64 wet, **unshielded** | Tsinghua site (also a "wof" raw version) | MOABB: non-commercial research | 4 blocks, 2–3 s. Harder than Benchmark. |
| **Nakanishi 2015 12-class** (*PLoS ONE* 10:e0140703. doi:10.1371/journal.pone.0140703) | 10 | 12 (JFPM 9.25–14.75 Hz) | 8 occipital | MOABB loader / UCSD | MOABB: "Unknown" | 15 blocks, 4 s |
| **Wearable wet vs dry** (Zhu 2021, above) | **102** | 12 (JFPM) | 8, **dry and wet** headbands | figshare doi:10.6084/m9.figshare.13560281 (974 MB); Tsinghua site | **CC BY 4.0** (figshare) | Closest public match to the target hardware |
| **eldBETA** (Liu B, Wang Y, Gao X, Chen X. *Sci Data*, 2022. doi:10.1038/s41597-022-01372-9) | 100 (elderly) | 9 | 64 | figshare doi:10.6084/m9.figshare.18032669 (18.6 GB) | CC BY 4.0 | 7 blocks |
| **Dong 2023** (Dong Y, Tian S. *Brain Sci Adv*, 2023. doi:10.26599/BSA.2023.9050020) | 59 | 40 | 8, **semi-dry** | MOABB loader | CC BY-NC 4.0 (MOABB) | |
| **Kim 2025 Beta-range** (Kim H, Won K, Ahn M, Jun SC. *Sci Data*, 2025. doi:10.1038/s41597-025-06032-2) | 40 | 40 (14–22 Hz) | 31 central–occipital | MOABB loader | CC BY 4.0 (MOABB) | 6 sessions, low-fatigue stimuli |
| **Han 2024 Fatigue** (*IEEE TNSRE*, 2024. doi:10.1109/TNSRE.2024.3380635) | 24 | 16 low-frequency + 16 high-frequency | 64 | MOABB loader | CC BY 4.0 (MOABB) | Fatigue and dynamic stopping |
| **FBCCA-DW**, **160-target**, **dual-frequency/phase** datasets | 14; 8 + 12; various | 40 / 160 / — | — | Tsinghua download page | Not stated | |
| **MAMEM I / II / III** (Oikonomou et al., arXiv:1602.00904, 2016) | 11 each | 5 | 256 / 256 / 14 (Emotiv) | figshare doi:10.6084/m9.figshare.2068677 (I), 3413851 (III) | CC BY 4.0 | III is a consumer 14-channel headset |
| **Lee 2019 OpenBMI** (*GigaScience* giz002. doi:10.1093/gigascience/giz002) | 54 | 4 | 62 | GigaDB, MOABB | CC0 (MOABB) | 2 sessions |
| **Kalunga 2016** (*Neurocomputing*. doi:10.1016/j.neucom.2016.01.007) | 12 | 4 (3 frequencies + resting class, per MOABB/pyRiemann docs; verify) | 8 | MOABB | CC BY 4.0 | Useful for idle-state work |
| **Lee 2021 Mobile SSVEP** (*Sci Data*. doi:10.1038/s41597-021-01094-4) | 23 | 3 | 32 scalp (+ ear) | MOABB | CC BY 4.0 | Recorded while walking |
| Other MOABB SSVEP sets | — | — | — | MOABB | as listed | Chen2017SingleFlicker, Wang2021Combined, GuttmannFlury2025 (EEG + eye-tracking, CC0), Schrag2026Pediatric (47 children, 16 ch, CC BY 4.0), Gueho2026 |
| **c-VEP: Thielen 2015** | 12 | 36 | 64 | Radboud Data Repository | CC0 | |
| **c-VEP: Thielen 2021** | 30 | 20 | **8** (water-based) | doi:10.34973/9txv-z787 | CC0 | Zero-training study |
| **c-VEP: Castillos 2023 (burst and m-seq, 100% and 40% amplitude)** | 12 | 4 | 28 | MOABB | CC BY 4.0 | doi:10.1016/j.neuroimage.2023.120446 |
| **c-VEP: Martínez-Cagigal 2023 (checkerboard, p-ary)** | 16 | 16 | 16 | MOABB | CC BY-NC-SA 4.0 | |
| **c-VEP: Dehais 2024 textured, 8 dry** | 24 | 5 | **8 dry** | "open-access repositories" per abstract (link not retrieved) | — | Directly relevant to dry headbands |

Large-scale 100+ subject SSVEP sets: Zhu 2021 wearable (102) and eldBETA (100). BETA (70) and Dong 2023 (59) are the next largest. WearBCI (arXiv:2604.09649, SenSys 2026, 36 subjects, CC BY 4.0) covers motion artifacts in wearable EEG. **SSVEP content in WearBCI: none found.**

---

## 5. Asynchronous control, idle detection, and dynamic stopping

### 5.1 Reported false-positive rates

| System | Method | Calibration | False positives | Other | Tag |
|---|---|---|---|---|---|
| Zhang D, Huang B, Wu W, Li S. *IJNS* 25(7), 2015. doi:10.1142/S0129065715500306 | Maximum evoked response (MER) spatial filter + per-state binary classifiers (3 targets) | Individual | Offline FPR 7.4–14.2% of idle epochs. Online simulation: **~0.5 events/min eyes open, ~0.05/min eyes closed**. | 22/24 commands correct | [AB] |
| **STE-MW**, Yang C et al. *J Neural Eng*, 2021 | Multi-window Bayesian "inspection–rejection" (no explicit idle class) | **None** | **0.607 ± 0.602 /min** over 240 s rest | 40 targets, 97.2%, 106.3 bits/min | [AB] |
| Ke Y, Du J, Liu S, Ming D. *IEEE TNSRE* 31:1405, 2023. doi:10.1109/TNSRE.2023.3246359 | TRCA identification, then a frequency-specific control-state classifier bank + dynamic stopping | Individual | FPR **5.21 ± 5.85%** of idle trials | 14 targets, TPR 93.16%, 124.95 bits/min, mean data length 0.59 s | [AB] |
| Nagel S, Spüler M. *Sci Rep* 9:8269, 2019. doi:10.1038/s41598-019-44645-x | c-VEP; p-value threshold over growing windows (0.5–3 s); per-user threshold set from a 2-minute look-away run | Individual (≈ 4 × 32 trials + 2 min) | **0.075 errors/min** (8 of 10 users had zero) | 32 targets, 99.3%, 122.7 bits/min | [FT] |
| Earlier asynchronous work cited by Nagel 2019 | Various | — | 0.49–0.7 errors/min | — | [2nd] |
| Zhou Y, He S, Huang Q, Li Y. *IEEE TBME* 67, 2020. doi:10.1109/TBME.2020.2972747 | SSVEP + synchronized eye blink (EOG) | — | FPR 0.8% | 12 targets, 105.52 bits/min, response time 1.34 s | [AB] |
| Pan J et al. *IEEE TNSRE* 21, 2013. doi:10.1109/TNSRE.2013.2253801 | "Pseudo-keys": the target must beat a power threshold **and** out-power decoy flickers | — | Significant FPR reduction (number not in abstract) | Brain switch | [AB] |
| Dehais 2024 | Burst c-VEP, 8 dry electrodes | 88 s | Not reported | Async digicode 94.3% | [AB] |

### 5.2 Dynamic stopping (variable window)

- **Jiang 2018**: Bayes-based and discriminant-based stopping. ITR +9.78% and +6.7% over fixed windows. [AB]
- **Tang 2020**: Bayesian posterior with adaptive thresholds. Online 330.4 bits/min average, 0.254 s mean window. [FT]
- **Chen 2021 FBCCA-DW**: training-free softmax + risk function. [AB]
- **Yang 2018 STE-DW** (*IJNS*) and **Yang 2021 STE-MW**: training-free. [AB]
- **Ahmadi S, Desain P, Thielen J.** "A Bayesian dynamic stopping method for evoked response BCI." arXiv:2406.11081 (2024). A search listing also shows it in *Front Hum Neurosci* 2024, doi:10.3389/fnhum.2024.1437965 (not opened) [HTML]. Gaussian target and non-target score distributions; a cost ratio ζ trades speed against false positives. Precision up to 0.75 at high ζ, vs < 0.2 for the margin method. Tested on c-VEP only. Implemented in PyntBCI.
- **Han 2024**: fatigue-aware dynamic stopping improved accuracy and ITR under fatigue. [AB]

### 5.3 How the literature keeps false activations low

Evidence-based levers:
1. **Reject when unsure, instead of classifying idle.** Use a softmax/risk threshold or a p-value threshold that must be crossed within a maximum window (STE-MW, EEG2Code). Set the threshold per user from a short "look away / rest" recording (Nagel 2019: 2 min).
2. **Require agreement across growing windows** (multi-window or dynamic stopping). This trades speed for precision explicitly, for example via the ζ cost ratio (Ahmadi 2024).
3. **Pseudo-keys or decoy frequencies**, so random EEG power at one frequency is not enough (Pan 2013).
4. **Gate the flicker:** stimulate only after an explicit arm action (blink or EOG switch, Zhou 2020; eye tracking cut FPR below 10% in a 2021 IEEE study [2nd]). Eyes-closed idle is roughly 10× safer than eyes-open idle (Zhang 2015).
5. **Two-stage selection** (select, then confirm) or an undo action. This is UI design rather than decoding.

---

## 6. Stimulus coding

### 6.1 JFPM and sampled sinusoidal stimulation on a fixed-refresh display

- **JFPM** (Chen 2015 PNAS): 40 targets, 8.0–15.8 Hz in 0.2 Hz steps, phase step 0.35π online (0.5π in the Benchmark dataset), 60 Hz LCD.
- **Sampled sinusoidal stimulation**: luminance for frame *i* is s(f, φ, i) = ½·{1 + sin[2πf·(i/refresh) + φ]}. This lets any frequency below the Nyquist limit be rendered on a 60 Hz screen instead of only divisors of 60. It descends from Manyakov NV et al., *J Neural Eng* 10:036011, 2013 ("sampled sinusoidal stimulation profile", 60 Hz LCD, phase-coded) and Chen X et al., EMBC 2014.
- **Frame-count approximation** (Nakanishi M et al., *PLoS ONE* 9:e99235, 2014. doi:10.1371/journal.pone.0099235) [AB]: on/off flicker at non-divisor frequencies by varying frames per cycle. 8 targets, 95.0 bits/min average, 120 bits/min max. Any frequency up to half the refresh rate is possible.
- **OpenViBE's** stock SSVEP scenario still uses refresh-divisor frequencies only (20/15/12 Hz on 60 Hz).

### 6.2 More targets

- **sJFPM**, 0.1 Hz spacing (Chen X, Liu B, Wang Y, Gao X. *IEEE TNSRE* 30, 2022. doi:10.1109/TNSRE.2022.3208717) [AB]: 120 targets online, 92.47%, **213.23 bits/min**.
- **DFPM**, two frequency–phase tags in a checkerboard (Ke 2025): 120 targets on 23 carriers, online 251.47 bits/min with 1 trial per target.
- **Sequential multi-frequency codes** (Chen Y et al., *J Neural Eng* 18:046094, 2021. doi:10.1088/1741-2552/ac0bfa) [AB]: **160 targets calibration-free** (FBCCA-based), 4 s per selection, 87.16%, 78.84 bits/min.

### 6.3 High-frequency and imperceptible flicker (performance vs comfort)

| Study | Stimulus | Result | Tag |
|---|---|---|---|
| Sakurada T et al. *Clin Neurophysiol*, 2015. doi:10.1016/j.clinph.2014.12.010 | Visible 41–45 Hz vs invisible 61–65 Hz | Accuracy 93.1% vs 88.0%. Visual fatigue (CFF drop −5.7%) only in the visible condition. | [AB] |
| Ladouce S et al. *Sci Rep* 12:8865, 2022. doi:10.1038/s41598-022-12733-0 | 240 Hz LCD. 8–30 Hz vs 32–60 Hz; amplitude depth 100% down to 30%. Wet, 8 ch, TRCA. | Offline: about 70% plateau at 30–38 Hz, sharp drop above 40 Hz. Comfort 8.6/10 at 60 Hz vs 3.3/10 at the lowest frequency. Online T9 (6 subjects, 2 s): **low frequency at 50% depth 94.6%, 38.6 bits/min**; low frequency at 100% depth 91.7%, 35.9; high frequency (30–34.6 Hz) 55.8%, 13.0. | [FT] |
| Ming G, Pei W, Gao X, Wang Y. *J Neural Eng*, 2023. doi:10.1088/1741-2552/acb50e | 60 Hz flicker (imperceptible), individualized space/phase modulation, 4-target phase-coded | Online **52.8 ± 1.9 bits/min** (optimal modulation) vs 42.4 (none) vs 16.8 (worst) | [AB] |
| Fodor MA, Volosyak I. "I-VEP", *IEEE SMC* 2025 (author copy; code github.com/MILANIUSZ/I-VEP) | 60 Hz flicker segments vs static on a 360 Hz monitor, c-VEP-like | >92% **bit-wise** accuracy across 27 participants. Not a selection accuracy. It cites prior 62.8 Hz, 40-target work at 51.6 bits/min. | [FT] |
| BSPC 2024 (S1746809424009261), extended TDCA on high-frequency intermodulation | — | Online 94.37%, 113.47 bits/min | [2nd] |

Takeaway: high-frequency (30 Hz and up) and imperceptible (60 Hz and up) flicker is more comfortable, but published online ITRs are only about 13–55 bits/min with 4–9 targets. Reducing amplitude depth at low frequencies is the cheapest comfort gain, with no measured accuracy loss down to about 50% depth.

### 6.4 Amplitude and contrast reduction in c-VEP

- **Burst c-VEP** (Cabrera Castillos K, Ladouce S, Darmet L, Dehais F. *NeuroImage*, 2023. doi:10.1016/j.neuroimage.2023.120446) [AB]: 2–4 flashes/s, 4 classes, 12 subjects. Full-amplitude burst codes: **90.5% with 17.6 s of calibration, 95.6% with 52.8 s**, vs m-sequence 71.4–85.0%. Mean selection time 1.5 s. 40% amplitude depth was also tested (abstract truncated before those numbers).
- **Textured bursts** (Dehais 2024): 8 dry electrodes, 96.3% (Ricker) with 88 s of calibration. Nearly invisible in peripheral vision.

### 6.5 c-VEP with m-sequences and calibration needs

- **Classic design** (Bin G, Gao X, Wang Y, Li Y, Hong B, Gao S. *J Neural Eng* 8:025015, 2011. doi:10.1088/1741-2560/8/2/025015) [2nd/AB]: 32 targets share one 63-bit m-sequence with 2-frame lags, CCA templates. Online **108 ± 12 bits/min**, max 123. Because targets are circular shifts of one code, one template plus shifts covers all targets. So calibration cost does not grow with target count (also stated in Cabrera Castillos 2023).
- **Review**: Martínez-Cagigal V, Thielen J, et al. *J Neural Eng*, 2021. doi:10.1088/1741-2552/ac38cf [AB]. 70 studies; c-VEP can run "even without calibration"; asynchrony and unsupervised training remain open problems.
- **Zero-training** (Thielen J, Marsman P, Farquhar J, Desain P. *J Neural Eng*, 2021. doi:10.1088/1741-2552/abecef) [AB]: a reconvolution encoding model calibrated from one class or none. Online zero-training: **99.7%, 67.9 bits/min, 8 water-based electrodes, gold codes, about 12 s warm-up** [2nd, via Stawicki & Volosyak 2022].
- **Thielen, Sosulski, Tangermann**, Graz BCI Conf 2024 (arXiv:2403.15521): compares CCA zero-training with unsupervised mean maximization, with cumulative learning. [AB]
- **Under 1 minute of calibration**: Miao 2024, 250 bits/min.
- **Multi-day transfer**: c-VEP inter-session accuracy fell to about 77% vs about 95% intra-session (Stawicki & Volosyak, *Brain Sci* 12:234, 2022) [2nd].
- **Asynchronous c-VEP**: Nagel & Spüler 2019, 0.075 false selections/min.

---

## 7. Open-source implementations

Metadata from the GitHub API on 2026-11-28. "Pushed" is the last push to any branch.

| Project | URL | Language | License | Last push | What is useful for SSVEP |
|---|---|---|---|---|---|
| **MetaBCI** | github.com/TBC-TJU/MetaBCI | Python | **GPL-2.0** | 2026-11-16 | `brainda`: CCA, itCCA, MsCCA, eCCA, ttCCA, MsetCCA(-R), TRCA(-R), SSCOR, **TDCA**, DSP plus dataset loaders. `brainstim`: stimulus presentation. `brainflow` module: online processing. Its `brainflow` module is **not** BrainFlow (brainflow-dev). GPL is copyleft. |
| **MOABB** | github.com/NeuroTechX/moabb | Python | BSD-3-Clause | 2026-11-27 | SSVEP/c-VEP dataset loaders (18 SSVEP + 8 c-VEP) and pipelines `SSVEP_CCA`, `SSVEP_TRCA`, `SSVEP_MsetCCA`, `SSVEP_itCCA`, `SSVEP_eCCA`, `SSVEP_TRCA_R`, `SSVEP_SSCOR`, `SSVEP_TDCA`. Best for reproducible benchmarking. |
| **SSVEP Analysis Toolbox** | github.com/pikipity/SSVEP-Analysis-Toolbox (PyPI `SSVEPAnalysisToolbox` 0.0.5) | Python | **No license file found** (the README's license badge is commented out) | 2024-07-22 | Broadest CA-family coverage: sCCA, FBCCA, eCCA, ms-eCCA, TRCA family, TDCA, LS-framework variants. Loaders for Benchmark, BETA, Nakanishi2015, eldBETA, openBMI, Wearable. **Without a license, legal reuse is unclear.** |
| **BrainFlow** | github.com/brainflow-dev/brainflow | C++ core, bindings for Python, C#, Java, Julia, Rust, MATLAB, TypeScript/Node | MIT (license file) | 2026-11-10 | Device-agnostic acquisition (OpenBCI, Muse, many headbands) and DSP. No SSVEP decoder. |
| **pyRiemann** | github.com/pyRiemann/pyRiemann | Python | BSD-3-Clause | 2026-11-28 | `examples/biosignal-ssvep/plot_classify_ssvep_mdm.py` and `..._pga.py`: covariance/MDM SSVEP classification. Transfer-learning tools (Riemannian alignment). |
| **meegkit** | github.com/nbara/python-meegkit | Python | BSD-3-Clause | 2026-08-21 | TRCA port of Nakanishi's code; CCA; denoising (STAR, ZapLine, DSS, ASR). |
| **TRCA reference code** | github.com/mnakanishi/TRCA-SSVEP | MATLAB | MIT | 2023-12-11 | Original TRCA/eTRCA with filter bank, Benchmark loader. |
| **Wong's MATLAB implementations** | github.com/edwin465/SSVEP-MSCCA-MSTRCA, -TRCA-R, -stCCA, -tlCCA | MATLAB | GPL-3.0 | 2021–2023 | Reference implementations of ms-eCCA/ms-eTRCA, TRCA-R, **stCCA**, **tlCCA** |
| **Deep-SSVEP-BCI** (Guney) | github.com/osmanberke/Deep-SSVEP-BCI | MATLAB | GPL-3.0 | 2023-09-22 | DNN (global + fine-tune) |
| **arl-eegmodels** (EEGNet) | github.com/vlawhern/arl-eegmodels | Python (Keras) | CC0-based terms (GitHub shows NOASSERTION) | 2022-05-02 | EEGNet / Compact-CNN |
| **PyntBCI** | github.com/thijor/pyntbci | Python | BSD-3-Clause | 2026-08-26 | c-VEP/noise-tagging: reconvolution (rCCA), eCCA, zero-training, **Bayesian dynamic stopping** |
| **Timeflux** | github.com/timeflux/timeflux (+ `timeflux_dsp`, `timeflux_ui`, `timeflux_brainflow`, `timeflux_bci`) | Python (+ JS UI) | MIT | core 2024-12-04 | Real-time graph framework with a browser UI. **timeflux/burst** (JavaScript/Python, MIT, 2024-12-11) is a working burst c-VEP app with calibration plus cued, self-paced and keyboard tasks, from the Dehais 2024 group. |
| **EEG-ExPy** (ex eeg-notebooks) | github.com/NeuroTechX/EEG-ExPy | Python | BSD-3-Clause | 2026-11-19 | Consumer-headset SSVEP experiment recipes |
| **OpenViBE** | openvibe.inria.fr (source on Inria GitLab; last commit not checked) | C++ | AGPL/LGPL (not verified here) | — | SSVEP scenario (≥ 0.18): refresh-divisor flicker, CSP + per-frequency classifiers, a "blank" no-command target, 32 × 7 s training trials. No CCA in the stock scenario. |
| **BCI2000** | bci2000.org (official source not on GitHub). github.com/cronelab/bci2000web (MIT, 2024-03) is a WebSocket wrapper. | C++ | — | — | **Stock SSVEP pipeline: none found.** |
| **JS/WebAssembly decoders** | — | — | — | — | **None found** that implement CCA/FBCCA/TRCA. **bci.js** (github.com/pwstegman/bci.js, MIT, last push 2020-06) has Welch PSD, LDA, CSP, ICA but no CCA. **hci-lab-um/web-ssvep-stimuli-generators** (JS, GPL-3.0, 2026-01) provides CSS/WebGL stimuli only. **EdgeSSVEP** (arXiv:2601.01772, 2026): CCA on an ESP32-S3 + ADS1299, 8 channels, online 99.17%, 27.66 bits/min, no code listed. |

---

## 8. Recommendation: staged decoder roadmap (INFERENCE)

Everything in this section is my inference from the evidence above, not a published result. The planned system (3–8 dry occipital electrodes, ordinary screen) sits in the worst corner of the evidence. Dry electrodes cost 13–26 accuracy points. 3 channels cost about 25–40% of ITR. About a third of naive users are below 50% at 2 s with dry electrodes. So the first design goal should be **reliable selection with very few false activations**, not ITR records. Plan for 1–2 s windows, 8–12 targets, and roughly 40–90 bits/min, not 300.

### Stage 0: day one, training-free

- **Stimulus.** JFPM with sampled-sinusoid rendering at 60 Hz. 8–12 targets in the 8–15 Hz band, phases 0.5π apart. **Reuse exactly the Zhu 2021 frequency/phase table (9.25–14.75 Hz, 12 targets)** so that public 102-subject dry data can later serve as a transfer source. Reduce amplitude depth to about 50–60% for comfort (Ladouce 2022 found no accuracy loss).
- **Decoder.** FBCCA (Chen 2015 M3 filter bank, harmonic weights n^−1.25 + 0.25). Use all available channels; O1/Oz/O2 at minimum, PO3/PO4/POz if the headband allows.
- **Stopping and rejection.** Dynamic-window stopping on softmaxed FBCCA scores with a Bayesian risk threshold (FBCCA-DW / STE-MW style). STE-MW is the best training-free async evidence: 0.6 false alarms/min, 40 targets, wet.
- **Unsupervised adaptation.** Online adaptation of spatial filters and templates from the user's own accepted trials (OACCA → OAECA), updating only on high-confidence trials.
- **Safety layer for near-zero false activations.**
  - Flicker only after an explicit arm action (dwell on an "on" key with pseudo-key decoys, or a double blink).
  - Require two consecutive agreeing windows, or a p-value threshold set from a 60–120 s "look away" recording.
  - Use a select-then-confirm step for consequential actions.
  - Measure false activations per minute during rest and reading as a release gate.

### Stage 1: short calibration (1–3 minutes)

- Record **1–2 trials per target** (12 targets × 2 s × 2 ≈ 1 minute), or one single-target calibration if moving to c-VEP.
- Decoders, in order of evidence for low-data regimes:
  - **stCCA** or **ms-eCCA / ms-eTRCA**: robust with few trials.
  - **gmsCCA-st** (Ke 2025): shared filters across targets, worked with 1 trial per target.
  - **TDCA** once 2 or more blocks exist.
  - Avoid plain per-class TRCA with very few trials and channels; CCA-type templates beat it there (Chan 2018).
- If a one-time wet session is possible (for example, in clinic), use **ALPHA** wet → dry alignment. 1 block was worth about 5 TRCA blocks.
- Keep the Stage 0 rejection and stopping layer. Re-fit the threshold per session.

### Stage 2: cross-subject transfer (zero calibration that is better than FBCCA)

- **Source pool.** Zhu 2021 dry and wet (102 subjects, same 8-channel layout if the headband matches), plus independently collected calibration trials.
- **Cold start.** Representative-model recommendation (Shi 2023), then OAECA-style online adaptation.
- **Template transfer.** tt-CCA / CIR-TT (common impulse responses) when the stimulus codes match the pool.
- **Deep option.** Pretrain a Guney-style DNN or SSVEPformer on the pool and adapt with SFDA (unlabeled target data). Expect gains on clean data, and verify they hold on dry data (on BETA, TRCA still won).
- **Evaluation.**
  - Leave-one-subject-out on the Zhu 2021 **dry** subset, with 8 channels and a 3-channel (O1/Oz/O2) ablation.
  - Report online-style ITR with gaze shift included, plus false activations/min on rest segments.
  - Treat a ≥ 10-point accuracy gain over FBCCA at 1 s on dry data as the bar for shipping a learned model.

### Parallel track worth prototyping

Burst or textured c-VEP (Dehais 2024: 8 dry electrodes, 94–97% online with 88 s calibration; Timeflux `burst` app is MIT). It is more comfortable, its calibration does not grow with target count, and it has published asynchronous use. The cost is a short calibration on day one rather than none.

---

## 9. Gaps: searched but not found or not verified

- Lin 2006 CCA numeric results (abstract has none); tlCCA, Conv-CA and FBCCA-DW exact numbers; Nakanishi 2018 online data length and training blocks.
- A per-minute false-positive rate for a calibration-free SSVEP system with dry electrodes: **none found**.
- Any SSVEP study with 3 dry electrodes and online results: **none found** (closest is single-channel consumer headsets, about 34 bits/min with 4 targets).
- An EEG foundation model beating TRCA/TDCA on SSVEP: **none found**.
- A maintained JS/WebAssembly CCA/FBCCA/TRCA decoder: **none found**.
- A BCI2000 stock SSVEP module: **none found**.
- License for the SSVEP Analysis Toolbox: **none stated**. License on the Tsinghua download page: only a copyright notice.
