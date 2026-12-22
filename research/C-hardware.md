# C. Hardware: low-cost SSVEP headband EEG and stimulus display

Research date: 2026-11-28. All prices are "seen 2026-11-28" unless another date is given.

**Evidence labels used throughout**

- **[V]** I fetched the primary page (vendor, datasheet, paper, repo) on 2026-11-28 and read the value there.
- **[S]** Search-snippet only, or a secondary page summarised by search. **Unverified.**
- **[BK]** Background knowledge, not re-checked this session. Treat as unverified.
- **INFERENCE** My own reasoning or arithmetic, not a sourced fact.

**Process notes.** The web-search budget for this session ran out near the end (200 calls, shared across agents), so a few late items (a cheap 144 Hz monitor price, some vendor prices) could not be checked. Shopify stores (shop.openbci.com, store.brainbit.com, store.cedrus.com) returned HTTP 429 to every fetch, so their prices are [S]. DigiKey US and analog.com blocked or timed out; DigiKey UK pages worked and are used for AFE prices (GBP).

---

## 0. Key findings

1. **AFE choice is settled. Supply is the problem.** The TI ADS1299 family is still the default EEG front end in 2025-26 designs. Its noise (0.14 µVrms at 250 SPS, gain 24) is far below what dry electrodes add. The 8-channel ADS1299, though, showed **0 stock at DigiKey UK, with new stock expected Apr-Jun 2027 and a 26-week lead time**. TI.com also showed both packages out of stock. The 4-channel ADS1299-4 (2,387 in stock) and the ADS1298 (1,519 in stock) were available. [V]
2. **New TI part, not better for EEG.** TI released the AFE1598 family (datasheet 4 Dec 2025, 8 ch, 0.37 mW/ch, EEG listed as an application). Its noise is 4.7 µVpp in 150 Hz at gain 4, with gain capped at 9. That is noisier than the ADS1299's 1 µVpp in 70 Hz at gain 24. [V]
3. **Electrodes, not silicon, limit SSVEP accuracy.** The largest dry-vs-wet SSVEP study (102 subjects, 8 occipital channels) found online accuracy of 0.63 dry vs 0.83 wet. Dry impedance was 262 kΩ vs 20 kΩ wet, and only 20.6% of subjects rated the dry electrodes comfortable. A careful claw-electrode headband (11 subjects) reached 93.2% dry vs 97.4% wet. [V]
4. **Off-the-shelf pilot with true occipital coverage and raw data:** the g.tec Unicorn Hybrid Black, $1,518, 8 ch including PO7/Oz/PO8, dry or gel, with LSL, BrainFlow and full data access. Cheaper ADS1299 options: PiEEG IronBCI ($420) with an 8-ch dry cap ($370), or OpenBCI Cyton ($1,249 [S]) with the headband kit ($349.99 [S]). [V unless marked]
5. **Display.** Use a fixed refresh rate of at least 120 Hz with VRR off. OLED gives near-square luminance steps (about 1 ms average transitions); a tested 144 Hz LCD averaged 7.7 ms. Verify every setup with a photodiode recorded on the EEG clock. Safari limits requestAnimationFrame to about 60 fps by default on ProMotion displays. [V/S as marked below]

---

## 1. Analog front ends

### 1.1 Comparison table

| Part | Ch | ADC | Input-referred noise | CMRR | Data rate | Power | Price (qty 1) | Availability | Source |
|---|---|---|---|---|---|---|---|---|---|
| **TI ADS1299** | 8 | 24-bit ΔΣ, PGA 1-24 | 1 µVpp (70 Hz BW); datasheet table at G=24: **0.14 µVrms / 0.98 µVpp at 250 SPS**, 0.20 µVrms / 1.39 µVpp at 500 SPS | -110 dB | 250 SPS-16 kSPS | 39 mW typ / 42 max (about 5 mW/ch) | £66.19 (ADS1299IPAGR cut tape), £74.98 (tray) at DigiKey UK | **DigiKey UK: 0 in stock**; 1,495 expected 3 Jun 2027 (reel), 160 expected 29 Apr 2027 (tray); 26-week lead time. TI.com: "Out of stock" for both orderables | [V] [TI product page](https://www.ti.com/product/ADS1299), [datasheet SBAS499C](https://www.ti.com/lit/ds/symlink/ads1299.pdf), [DigiKey UK reel](https://www.digikey.co.uk/en/products/detail/texas-instruments/ADS1299IPAGR/3536905), [DigiKey UK tray](https://www.digikey.co.uk/en/products/detail/texas-instruments/ADS1299IPAG/3675170), [TI part page](https://www.ti.com/product/ADS1299/part-details/ADS1299IPAGR) |
| **TI ADS1299-6** | 6 | same | same family spec | -110 dB | same | 30 / 33 mW | £39.12 at 1,500-reel only (DigiKey UK) | "Available to order", no stock shown; 26 weeks | [V] [DigiKey UK](https://www.digikey.co.uk/en/products/detail/texas-instruments/ADS1299-6PAGR/7312752); datasheet |
| **TI ADS1299-4** | 4 | same | 1 µVpp (70 Hz BW) | -110 dB | same | 22 / 24 mW | **£33.62** (1), £25.25 (100) | **2,387 in stock** at DigiKey UK; 26-week lead time | [V] [TI](https://www.ti.com/product/ADS1299-4), [DigiKey UK](https://www.digikey.co.uk/en/products/detail/texas-instruments/ADS1299-4PAGR/6590685) |
| **TI ADS1298** | 8 | 24-bit, ECG-oriented | 4 µVpp (150 Hz BW, G=6) | -115 dB | 250 SPS-32 kSPS | 14.1 mW (DigiKey title) [S] | **£40.80** (1), £31.00 (100) | **1,519 in stock** at DigiKey UK | [V] [TI](https://www.ti.com/product/ADS1298), [DigiKey UK](https://www.digikey.co.uk/en/products/detail/texas-instruments/ADS1298IPAGR/2596718) |
| **TI AFE1598 / AFE159RP8** (new, datasheet 4 Dec 2025) | 8 | 24-bit, PGA 1.25-9 | 4.7 µVpp in 150 Hz at G=4 | -140 dB | 125 SPS-128 kSPS | **0.37 mW/ch** | not listed | ACTIVE | [V] [AFE1598](https://www.ti.com/product/AFE1598), [AFE159RP8](https://www.ti.com/product/AFE159RP8) |
| **Intan RHD2216** | 16 bipolar | 16-bit | 2.4 µVrms typ (family) | n/a | up to 30 kS/s/ch | n/a | $286 packaged, $216 die (qty 1-24) | sold by Intan; RHD USB board discontinued Feb 2022 | [V] [RHD2000](https://intantech.com/products_RHD2000.html), [pricing](https://intantech.com/pricing.html?tabSelect=RHDChips) |
| Intan RHD2132 / RHD2164 | 32 / 64 unipolar | 16-bit | 2.4 µVrms | n/a | 30 kS/s | n/a | $430 / $534 packaged | RHD2164 BGA "out of stock indefinitely" | [V] same |
| Intan RHS2116 (stim+record) | 16 | 16-bit | n/a | n/a | n/a | n/a | $392 packaged | n/a | [V] same |
| **ADI AD7771** (used in FreeEEG32, IronBCI-32) | 8 | 24-bit, PGA 1/2/4/8 | 107 dB dynamic range (32 kSPS); FreeEEG32 beta reports 0.2 µVrms shorted at 512 SPS [S] | n/a | up to 128 kSPS | n/a | ADI 1ku list from $12.49 | "Recommended for new designs" | [S] ADI page via search; [OSH Park FreeEEG32](https://oshpark.com/shared_projects/8ZOTQkSD) [S] |
| ADI MAX30003 | 1 (ECG) | 15.5 ENOB | 5 µVpp | >100 dB | n/a | ultra-low | n/a | n/a | [S] [Mouser](https://www.mouser.in/new/analog-devices/maxim-max30003-afe/) |
| ADI ADAS1000 | 5-electrode ECG | n/a | not found | n/a | n/a | n/a | n/a | n/a | [S] [ADI EEG page](https://www.analog.com/ru/applications/markets/healthcare-pavilion-home/vital-signs-measurement/eeg-measurement.html) |
| Microchip MCP3912 + AD8237 INA (OpenBCI Ganglion) | 4 | 24-bit | not stated | n/a | n/a | 14-15 mA board | n/a | n/a | [V] [Ganglion specs](https://docs.openbci.com/Ganglion/GanglionSpecs/) |
| ST ST1VAFE3BX (2024) | 1 vAFE + IMU | 12-bit | not found in sources | n/a | up to 3200 Hz | ultra-low | n/a | n/a | [S] [ST](https://www.st.com/en/mems-and-sensors/st1vafe3bx.html), [CNX](https://www.cnx-software.com/2024/11/01/stmicro-low-power-st1vafe3bx-ai-biosensor-integrates-biopotential-signal-monitoring-and-motion-tracking/) |
| TI ADS131M08 + INA350 front end (HardwareX 2024 "EEG Glasses") | 8 | 24-bit | 10 µVpp (system) | 95 dB at 50/60 Hz | 250 Hz used | 60 mA peak | about $100 whole device | design files on OSF | [V] [Kancaoğlu & Kuntalp 2024, PMC11647867](https://pmc.ncbi.nlm.nih.gov/articles/PMC11647867/) |
| Injoinic (英集芯) IPA1299 | 8 | 24-bit | "low noise", no figure | n/a | n/a | n/a | n/a | company says mass-produced and shipping (investor reply 2026-01-06); no independent data | [V] [163.com](https://www.163.com/dy/article/KIJSQE800550WHYR.html) |

**Other price snippets for the ADS1299 [S]:** LCSC reference price from about $30.49 (ADS1299IPAGR) and $29.40 (ADS1299-4); an aggregator shows DigiKey US at $53.84 with 1,367 in stock (snapshot date unknown); a DigiKey Brazil listing shows 1,516 ADS1299IPAG in stock; broker Sierra IC lists quote-only stock. These conflict with the DigiKey UK and TI.com zero-stock readings, so **confirm live stock before committing a layout**.

### 1.2 ADS1299 details that matter for this design ([V] datasheet SBAS499C, Jan 2017)

- Input bias current 300 pA. Minimum DC input impedance 1 GΩ with lead-off sources off, and typically 500 MΩ with them on.
- Lead-off excitation: DC or AC (7.8 / 31.2 Hz) at **6 nA, 24 nA, 6 µA or 24 µA** (±20%).
- Built-in bias (right-leg) drive amplifier and SRB1 pin for a common reference (referential montage).
- ADS1299-4, -6 and -8 can be **daisy-chained**, so two ADS1299-4 give 8 channels.
- TI says no buffer is needed between electrodes and the ADS1299 for wet electrodes. It also says "the value of R_Filt has a minimum set by technical standards for medical electronics", meaning series resistors are required for patient protection.
- Analog supply 4.75-5.25 V (or ±2.5 V); digital 1.8-3.6 V.

**INFERENCE: noise is not the bottleneck.** SSVEP amplitudes at Oz are a few µV. Nakanishi 2014 reports 2.9-3.4 µV at 12 Hz. The ADS1299 at 250 SPS adds 0.14 µVrms. Dry-contact noise, motion artifact and mains pickup through mismatched electrode impedance are 10-100x larger. The ADS1298 at higher gain, or an AFE1598, would likely still work for SSVEP, which is narrow-band and averaged over 1-4 s windows. The ADS1299 family stays the safer default because it is the reference part for OpenBCI, PiEEG and Cerelog, so firmware and BrainFlow code can be reused. A TI forum answer says the ADS1298 is noisier for EEG unless a low-noise INA is added in front [S] ([e2e China](https://e2echina.ti.com/support/data-converters/f/data-converters-forum/1073594/ads1299)).

---

## 2. Electrodes

### 2.1 Vendors and products

| Product | Type | Design and specs | Impedance claim | Price | Status | Source |
|---|---|---|---|---|---|---|
| **g.tec g.SAHARA Hybrid** | **Active** dry/gel hybrid | Conductive polymer, **8 pins × 7 mm**, "integrated amplifier inside every electrode", centre hole for gel | none given; vendor says accuracy is "comparable to conventional gel-based" (no numbers) | electrode price not listed. Systems: g.Nautilus RESEARCH 8 ch $7,591.85; PRO 8 ch $9,279.78 | active | [V] [g.tec](https://www.gtec.at/product/g-sahara-hybrid/). A g.tec slide copy says "golden alloy" [S], which conflicts with the "polymer" wording. |
| **OpenBCI dry comb (Ag-AgCl)** | Passive dry | 5 mm prongs for longer hair; about 10 uses before the coating may degrade | none | pack of 30: $44.99-$49.99 [S] | sold | [V] [docs](https://docs.openbci.com/AddOns/Electrodes/ElectrodesLanding/); price [S] [shop](https://shop.openbci.com/products/5-mm-spike-electrode-pack-of-30) |
| OpenBCI EEG headband kit | Passive dry | Ear-clips, dry comb snap and flat snap Ag/AgCl, strap; comb electrodes can sit at PO7/PO8, O1/O2, Oz | none | $349.99 [S] | sold | [V] [docs](https://docs.openbci.com/AddOns/Headwear/HeadBand); price [S] |
| OpenBCI EEG polymer electrodes | Passive dry conductive polymer | "experimental", 8 electrodes + velcro strap | none | n/a | n/a | [V] docs above |
| OpenBCI ThinkPulse (Conscious Labs) | Active dry | — | — | was $499.98-$699.98 (8 ch) [S] | **discontinued** | [S] [docs](https://docs.openbci.com/Deprecated/DeprecatedThinkPulse/) |
| IDUN Dryode | Passive dry polymer | — | 3.2-5.2 kΩ (old listing) [S] | $129.99 to $244.99 [S] | **discontinued** | [S] [docs](https://docs.openbci.com/Deprecated/DeprecatedDryode/) |
| **CGX (Cognionics) Quick-20r v2 / Quick-32r** | Active dry (Flex / Drypad sensors) | 21 EEG + 2 ExG; LED impedance check at each sensor | none | reseller bundles with NeuroGuide $22,000-$27,700 [S] | now sold via Brain Products | [S] [CGX](https://www.cgxsystems.com/quick-20r-v2), [Applied Neuroscience](https://appliedneuroscience.com/product/cgx-quick-20r-premium/) |
| **Wearable Sensing DSI-7** | Dry, shielded | Spring-loaded sensors in Faraday-cage shielding; common-mode follower reference; 47 GΩ input impedance at 1 Hz; CMRR >120 dB; 300 Hz (600 optional); 16-bit | not stated | **quote only; none found** | active | [V] [Wearable Sensing](https://wearablesensing.com/dsi-7/) |
| Neuroelectrics Drytrode (Enobio) | Dry | 10 contact points over 1.3 cm², Ag/AgCl coating, 50 h life (third-party listing) | Neuroelectrics says CMRR (115 dB) is a better quality measure than input impedance | none found | active | [S] [serinth listing](https://serinth.gr/medical/neurology/neuroelectrics-drytrode), [Neuroelectrics FAQ](https://www.neuroelectrics.com/wiki/index.php/MediaWiki:Neuroelectrics_Frequently_Asked_Questions_(FAQs)) |
| **Florida Research Instruments (FRI)** multi-pin dry | Passive dry | Used in the 102-subject SSVEP dataset (below) and in the OpenBCI Ultracortex Mark 3 | 261.67 ± 28.74 kΩ on the occipital scalp in Zhu 2021 [V] | eBay packs (FRI-2140-1I, -1B); prices none verified | n/a | [V] [Zhu 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC7916479/); [S] Ultracortex/eBay |
| Greentek (Wuhan) | Wet, semi-dry saline cap ("Gelfree S3") | — | — | 32-ch cap $449 [S]; comb electrode price **none found** | n/a | [S] [MedicalExpo](https://medicalexpo.com/prod/wuhan-greentek/product-118176-1004901.html), [Alibaba](https://greenteksensor.en.alibaba.com/product/62256722901-807374183/CE_certified_Semi_Dry_Gelfree_S3_EEG_Electrode_Cap_Saline_based_electrode_cap_for_direct_use_with_BrainMaster_EEG_Amplifiers.html) |
| Neurosity Crown sensors | Dry, flexible Ag/AgCl | — | — | (headset only) | — | [V] [tech specs](https://neurosity.co/tech-specs) |
| DIY brass rods (HardwareX 2024) | Passive dry | 1.5 mm brass | **1-2 MΩ**; the authors say this is "unsuitable for clinical use" | about $0 | — | [V] [PMC11647867](https://pmc.ncbi.nlm.nih.gov/articles/PMC11647867/) |
| PiEEG dry cap kit | Dry | 8 ch | — | $370 | sold | [V] [PiEEG store](https://pieeg.com/store) |

### 2.2 Semi-dry, saline and hydrogel

- **Definition:** semi-dry electrodes use "a small amount of water-based electrolyte such as saline" [S] ([PMC9855417](https://pmc.ncbi.nlm.nih.gov/articles/PMC9855417)).
- Hygroscopic sponge electrodes in a helmet: about 118 kΩ; 91.11% average accuracy over 21 subjects in an SSVEP task [S] ([Sensors 2019, 19(8):1867](https://www.mdpi.com/1424-8220/19/8/1867)).
- RGO/polyurethane semi-dry electrode: skin-contact impedance <5.6 kΩ, correlation >0.9 with wet, and SSVEP accuracy/ITR "comparable to wet" [S] ([RSC Advances 2024](https://pubs.rsc.org/en/content/articlehtml/2024/ra/d4ra05560h); fetch blocked).
- Pre-gelled electrode in a 40-target SSVEP BCI: about 43 kΩ vs 8 kΩ wet [S] (IEEE TNSRE 2022, via [DOAJ](https://doaj.org/article/2783aadf5d144ef6bea042f75cd61645)).
- Injectable hydrogel ("AIRTrode"): 17.53 kΩ on hairy scalp for more than 8 h [S] ([PMC11376683](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11376683/)). Semidry hydrogel kept low impedance for 10 h in a BCI [S] ([PMC8933689](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8933689/)).
- Typical figures: 150-200 kΩ dry vs 5-10 kΩ after gel. Wet impedance rose from 5 to 15 kΩ within 5 h. Dry foam stayed roughly constant over 5 h [V] ([Lopez-Gordo et al. 2014, Sensors 14:12847](https://pmc.ncbi.nlm.nih.gov/articles/PMC4168519/)).
- **No study tracking SSVEP performance over several days with semi-dry or hydrogel electrodes was found.**

### 2.3 Active vs passive, and why buffering matters for dry contact

- An active electrode "converts a high impedance source into a low impedance output", so signal quality depends much less on skin impedance [V] (Lopez-Gordo 2014, above).
- Active electrodes amplify or buffer µV signals before they drive the cable. Their low output impedance cuts cable-motion artifacts, "thus enabling the use of high-impedance dry electrodes" [V] ([Xu et al. 2017, IEEE RBME 10:187, TU Delft record](https://repository.tudelft.nl/record/uuid:678fa285-e3cf-4308-a210-5af4dabbfae3)).
- Dry electrode impedance is "100 to 1000 times higher than conventional electrodes" (e.g. 10 MΩ vs 10 kΩ). ADI suggests MAX40023/MAX40024 buffers, <32 nV/√Hz [S] ([ADI design note](https://www.analog.com/en/resources/design-notes/highimpedance-and-lownoise-op-amps-enable-dry-electrodes-in-medical-systems.html); fetch timed out).
- Mathewson et al. 2017 (Psychophysiology 54:74) compared passive wet, active wet and active dry. Active electrodes tolerated moderate impedance better on the same amplifier; dry active electrodes were noisier and needed more trials [S] (abstract via search).
- **INFERENCE: the mechanism, in numbers.** A differential amplifier turns common-mode mains voltage into differential error in proportion to the electrode impedance mismatch ΔZ divided by the amplifier's common-mode input impedance Z_cm. With the ADS1299's ≥1 GΩ DC input impedance (lower at 50/60 Hz because of input capacitance), dry contacts at 200 kΩ-1 MΩ with ΔZ around 500 kΩ give a ratio near 5×10⁻⁴ (about -66 dB). That turns 10 mV of body mains pickup into about 5 µV of differential error, the same size as the SSVEP. A buffer at each electrode presents a very high input impedance at the skin and drives the cable from a low impedance. This attacks both the mismatch conversion and the cable triboelectric and capacitive pickup. The bias (driven right leg) output lowers the common-mode voltage itself. For a dry occipital headband: use active buffers, or at least a short-lead, shielded design with bias drive, and expect to need it.
- Candidate buffer op-amp: TI OPA376: 10 pA max input bias, 7.5 nV/√Hz at 1 kHz, 0.8 µVpp (0.1-10 Hz), 760 µA/ch, 2.2-5.5 V [V] ([TI](https://www.ti.com/product/OPA376)). Price about $0.57-$1.10 [S] (LCSC/Arrow/Octopart snippets).

### 2.4 Evidence: dry vs wet for SSVEP

| Study | N | Electrodes / positions | Impedance | Result | Label |
|---|---|---|---|---|---|
| **Xing et al. 2018**, Sci Rep 8:14708 | 11 | Claw-shaped TPU, Ag ink + Ag/AgCl tips, 8 fingers × 6 mm, elastic headband; PO5, PO3, POz, PO4, PO6, O1, Oz, O2; hydrogel ref/ground on forehead; Neuroscan amplifier; 60 Hz monitor, 12 targets at 9.25-14.75 Hz, sampled sinusoids | dry 38.6 ± 9.5 kΩ vs wet 8.3 ± 1.7 kΩ at 10 Hz | TRCA, 1 s: **dry 93.2% / 92.35 bits/min vs wet 97.35% / 101.28 bits/min**; dry with CCA 74.8%; SNR 12.83 vs 14.1 dB | [V] [PMC6168577](https://pmc.ncbi.nlm.nih.gov/articles/PMC6168577/) |
| **Zhu et al. 2021**, Sensors 21:1256 (open dataset) | **102** | FRI multi-pin dry vs wet paste; POz, PO3, PO4, PO5, PO6, Oz, O1, O2; Neuracle NeuSen W wireless; 60 Hz Dell LCD, 12 targets, JFPM | dry 261.67 ± 28.74 kΩ vs wet 19.63 ± 1.20 kΩ | Online, 2 s: **0.63 dry vs 0.83 wet**; ITR 51.2 vs 76.9 bits/min. Offline FBTRCA, 2 s: 0.73 vs 0.93. SSVEP amplitude and SNR were comparable; accuracy was significantly lower. Comfort 20.6% dry vs 83.3% wet | [V] [PMC7916479](https://pmc.ncbi.nlm.nih.gov/articles/PMC7916479/) |
| Biosensors 2026, 16(9):467 | ? | Dry prototype vs wet systems | ? | SSVEP accuracy 80.08 ± 7.1% dry vs 81.10 ± 6.5% wet | [S] [DOI](https://doi.org/10.3390/bios16090467) (fetch 403) |
| Springer 2013, "Dry and water-based EEG electrodes in SSVEP-based BCI" | ? | dry vs water vs gel | ? | 0.63 / 0.88 / 0.96 | [S] [link](https://link.springer.com/chapter/10.1007/978-3-642-38256-7_2) |
| Sensors 2022 multi-centre study, gel vs dry multipin caps | multi-site | — | dry higher | channel reliability 81% dry; 62% less prep time | [S] [PubMed 36298430](https://pubmed.ncbi.nlm.nih.gov/36298430/) |
| Scientific Data 2023 dataset | 35 | g.SAHARA dry + g.USBamp, multi-frequency SSVEP | ? | accuracy not seen | [S] [s41597-023-02841-5](https://www.nature.com/articles/s41597-023-02841-5.pdf) |

**INFERENCE.** A well-made dry occipital headband costs about 4-20 percentage points of accuracy against wet. User-to-user variance is large. Comfort is the main reason users reject dry pins. Semi-dry saline or hydrogel looks like the best trade-off for a headband through hair, at the price of consumables or rewetting.

---

## 3. Open hardware designs and off-the-shelf headsets

### 3.1 Open or semi-open boards

| Design | AFE / MCU / link | Ch / rate | Licence (exact) | Price | Status / safety | Source |
|---|---|---|---|---|---|---|
| **OpenBCI Cyton** | ADS1299; PIC32MX250F128B; RFduino radio to USB dongle | 8 (16 with Daisy); default 250 Hz over the radio, 32-byte packets; Daisy alternates packets (about 125 Hz effective) | Hardware repo `LICENSE.md`: "**Creative Commons Share-alike 4.0 International**" (the README still says CC SA 3.0). Docs page: "All information provided here is licensed under the MIT License." Firmware library: MIT [S] | **$1,249** [S] (also quoted in Neurosity's Mar-2026 guide [V]); Cyton+Daisy $2,499 [S] | "3-6V DC Battery ONLY" | [V] [specs](https://docs.openbci.com/Cyton/CytonSpecs/), [data format](https://docs.openbci.com/Cyton/CytonDataFormat/), [V3 repo](https://github.com/OpenBCI/V3_Hardware_Design_Files), [LICENSE](https://raw.githubusercontent.com/OpenBCI/V3_Hardware_Design_Files/master/LICENSE.md), [HW dev page](https://docs.openbci.com/ForDevelopers/HardwareDevelopment/) |
| **OpenBCI Ganglion** | MCP3912 + AD8237; Simblee BLE | 4; 0.1788 µV/bit | `LICENSE.md`: CC BY-SA 4.0; KiCad files | **$624.99** [S] (Neurosity guide [V]) | "3.3V to 12V DC battery ONLY" | [V] [specs](https://docs.openbci.com/Ganglion/GanglionSpecs/), [LICENSE](https://raw.githubusercontent.com/OpenBCI/Ganglion_Hardware_Design_Files/master/LICENSE.md) |
| **HackEEG** | ADS1299 shield on an Arduino Due (DMA) | up to 32 (4 shields); 16 kSPS | **CERN OHL v1.2** | none found | deprecated; moved to [starcat-io/hackeeg-shield](https://github.com/starcat-io/hackeeg-shield) | [V] [repo](https://github.com/adamfeuer/hackeeg-shield) |
| **FreeEEG32** | 4× AD7771, Cortex-M7 | 32 | "entirely open source" [S] | $199 at launch (2021) [S] | **wound down Jan 2024** [S]; BrainFlow `FREEEEG32_BOARD` [V] | [S] [Crowd Supply](https://crowdsupply.com/neuroidss/freeeeg32) |
| **PiEEG-8** | ADS1299 shield for Raspberry Pi 4/5 over SPI | 8; 250 SPS default | Software and SDK MIT; hardware under a separate `license.txt` (not read) | $350 | "no isolation… must run from a 5 V power bank… Never use a wall charger or a mains-powered monitor or computer" | [V] [GitHub](https://github.com/pieeg-club/PiEEG), [store](https://pieeg.com/store) |
| **PiEEG IronBCI** | ADS1299; BLE 5 | 8; 250 SPS over BT | not stated on page | **$420** | "Don't wear or record while charging. Remove the electrodes before plugging in the USB cable"; not a medical device | [V] [IronBCI](https://pieeg.com/ironbci/) |
| PiEEG IronBCI-32 | 4× AD7771 + STM32H7 | 32 | — | $480 | BrainFlow `IRONBCI_32_BOARD` [V] | [V] store |
| PiEEG Octopus 16 | XIAO ESP32-S3, wireless | 16 | — | $250 | Octopus Headband (16-48 ch) "coming soon" | [V] store |
| PiEEG other | ardEEG $350 (Arduino UNO R4), MicroBCI $325 (STM32WB55), JNEEG $350 (Jetson), EasyEXG $39 (1 ch) | — | site says "MIT open-source" platform-wide | as listed | — | [V] store / [home](https://pieeg.com/) |
| **Cerelog ESP-EEG** | ADS1299 + ESP32-WROOM-DA; USB-C; WiFi beta; BT "hardware ready" | 8 + bias; 250 SPS | **Composite**: firmware/software MIT; hardware schematics **CC BY-NC-SA 4.0**; "PCB Layout Files… are proprietary and are NOT included" | $349.99 sale vs $649.99 list (Aug 2026 snapshot) [S] | "NON-ISOLATED DEVICE: BATTERY OPERATION REQUIRED"; BrainFlow via a fork; LSL | [V] [GitHub](https://github.com/Cerelog-ESP-EEG/ESP-EEG), [LICENSE](https://raw.githubusercontent.com/Cerelog-ESP-EEG/ESP-EEG/main/LICENSE), [Autodidacts review, Jan 2026](https://www.autodidacts.io/cerelog-esp-eeg-affordable-openbci-like-board) |
| HardwareX "EEG Glasses" (2024) | ADS131M08 + INA350; STM32L433; BLE module | 8; 250 Hz | Spec table says GPL 2.0; KiCad GPLv3; enclosure MIT (inconsistent) | about $100 | brass dry electrodes 1-2 MΩ; "does not meet IFCN standards" | [V] [PMC11647867](https://pmc.ncbi.nlm.nih.gov/articles/PMC11647867/), [OSF](https://doi.org/10.17605/OSF.IO/UN5YA), [firmware](https://github.com/muratkanc/EEGArticleFirmware8Ch.git) |

**Open headband designs:** the OpenBCI EEG headband kit (strap plus snap electrodes; positions are configurable and include PO7/PO8, O1/O2, Oz) [V]; the Xing 2018 claw-electrode headband (described in the paper, files not seen) [V]; the PiEEG Octopus Headband (announced, no price) [V]. **I found no open-source occipital SSVEP headband with published design files and a dry-electrode validation.**

### 3.2 Off-the-shelf research headsets for a pilot

| Headset | Ch / positions | Electrodes | Rate / res | Raw data / SDK | BrainFlow | Price | Source |
|---|---|---|---|---|---|---|---|
| **g.tec Unicorn Hybrid Black** | 8: **Fz, C3, Cz, C4, Pz, PO7, Oz, PO8**; ref/ground on mastoids [S] | Hybrid dry/gel | 250 Hz, 24-bit; BT; >3 h; >1 GΩ input | "full access to EEG data"; Python, C, C#, .NET, Android, Unity, Simulink; LSL, UDP | `UNICORN_BOARD` [V] | **$1,518**; gel 250 ml $41 | [V] [g.tec](https://www.gtec.at/product/unicorn-hybrid-black/); positions [S] via [MathWorks/g.tec](https://in.mathworks.com/products/connections/product_detail/unicorn-bi.html) |
| **OpenBCI Cyton + EEG headband kit** | 8, user-placed (Oz/PO7/PO8/O1/O2 possible) | Dry comb/flat Ag/AgCl + ear-clips | 250 Hz over the radio | Open firmware, GUI, LSL | `CYTON_BOARD` [V] | $1,249 + $349.99 [S] | above |
| OpenBCI Ganglion + headband | 4 | as above | — | open | `GANGLION_NATIVE_BOARD` [V] | $624.99 + $349.99 [S] | above |
| **PiEEG IronBCI + 8-ch dry cap kit** | 8, cap-defined | Dry | 250 SPS, BLE 5 | open software | not listed for 8-ch IronBCI (only `IRONBCI_32_BOARD`, `PIEEG_BOARD`) [V] | $420 + $370 = **$790** | [V] store |
| **BrainBit headband** | 4: **O1, O2, T3, T4** [S] | Dry | 250 Hz, 0-100 Hz raw [S] | free SDK (Windows/macOS/Linux, Android, iOS, Unity, React Native, Python) [V]; raw 4-ch stream [S] | `BRAINBIT_BOARD` [V] | **$499** [V home page]; short-pin version $399 [S]; store showed sold out [S] | [V] [brainbit.com](https://brainbit.com/); [S] [store](https://store.brainbit.com/products/brainbit-sdk) |
| **Neurosity Crown** | 8: CP3, C3, F5, **PO3, PO4**, F6, C4, CP4; ref/bias T7/T8 | Flexible dry Ag/AgCl | 256 Hz; 0.25 µVrms noise floor; BLE 4.2 + WiFi | JS SDK and Python SDK (beta), BrainFlow and LSL [V]; Neurosity says embedded LSL is experimental [S] | `CROWN_BOARD` [V] | **$1,499** (Neurosity guide dated Mar 2026) [V] | [V] [tech specs](https://neurosity.co/tech-specs), [FAQ](https://neurosity.co/faq), [guide](https://neurosity.co/guides/neurosity-crown-vs-openbci) |
| **Wearable Sensing DSI-7** | 7 + 2 ear-clips; positions set at order | Dry, shielded | 300/600 Hz, 16-bit | free C API, raw and filtered, LSL, TCP | not listed | **none found (quote only)** | [V] above |
| CGX Quick-20r v2 | 21 + 2 | Active dry | — | — | — | bundles $22,000+ [S] | above |

**INFERENCE.** For SSVEP, the Crown lacks O1/Oz/O2 (it has PO3/PO4 only) and BrainBit has only O1/O2. Unicorn (PO7, Oz, PO8) and an OpenBCI or PiEEG board with user-placed occipital electrodes are the better pilot choices.

**Timing caveat for OpenBCI:** Knierim, Bleichner & Reali (Sensors 2023, 23:4559) found the Cyton+Daisy close to a research amplifier on noise but worse on temporal precision. Fixing the Bluetooth dongle buffer settings and adding a timestamp correction algorithm brought it close to the benchmark [S] ([MDPI](https://mdpi.com/1424-8220/23/9/4559)). **INFERENCE:** this likely concerns the FTDI USB latency setting on the dongle.

---

## 4. Wireless and MCU

### 4.1 Candidate radios

| Option | Notes | Price | Source |
|---|---|---|---|
| **Nordic nRF52840** | BLE 5, 2M PHY, data length extension (DLE) up to 251 B; Nordic quotes about 1,365 kbps maximum on 2M PHY | Seeed XIAO nRF52840 **$9.90** (has LiPo charging; page says BLE 5.0 in one place and 5.4 in another) | [S] [Nordic DevZone throughput demo](https://devzone.nordicsemi.com/blogs/1078/throughput-and-long-range-demo/); [V] [Seeed](https://www.seeedstudio.com/Seeed-XIAO-BLE-nRF52840-p-5201.html) |
| Nordic nRF5340 | Dual-core, BLE 5.x; max TX power 3 dBm (vs 8 dBm on nRF52840) [S] | Raytac MDBT53 module about $7 / €6 (DigiKey) [S] | [S] [DigiKey](https://www.digikey.es/en/products/detail/raytac/MDBT53-P1M/16603007) |
| Nordic nRF54L15 | Newer: RX 3.4 mA, TX 4.8 mA at 0 dBm, vs 6.4 / 6.4 mA for nRF52840 (Nordic's own figures) [S] | n/a | [S] [Nordic blog](https://devzone.nordicsemi.com/nordic/nordic-blog/b/blog/posts/next-level-nrf54l-series-cutting-power-consumption-even-further) |
| **Espressif ESP32-S3** | BLE 5 plus WiFi. A forum user measured 102.5 KB/s on 2M PHY after disabling logging, and 68.6 KB/s on 1M | Seeed XIAO ESP32-S3 **$7.49** | [S] [esp32.com](https://esp32.com/viewtopic.php?p=134134); [V] [Seeed](https://www.seeedstudio.com/XIAO-ESP32S3-p-5627.html) |

### 4.2 Throughput needed (INFERENCE, arithmetic)

- 8 ch × 3 B = 24 B per sample frame.
  - 250 Hz → 6,000 B/s = **48 kbit/s**.
  - 500 Hz → 12,000 B/s = **96 kbit/s**.
- Adding a sample counter, status bytes and packet overhead (about 10-20%) gives roughly 55-115 kbit/s. That is under 10% of the nRF52840's quoted peak and well inside the ESP32-S3 forum figures.
- **Packet budget matters more than raw rate.** Without DLE (20-byte notification payload), 500 Hz needs 600 notifications/s. At Apple's minimum 15 ms connection interval that is 9 packets per connection event, which is marginal on some hosts. With DLE and an ATT MTU of 247, ten frames fit in one 244-byte notification: 50 notifications/s, or 1 per event at a 15 ms interval. **Require DLE + MTU 247, 2M PHY where the host supports it, and an on-device sample counter.**
- Apple's connection-parameter rules (QA1931, last updated 2017-09-26): "Interval Min ≥ 15 ms (multiples of 15 ms)", "Interval Min + 15 ms ≤ Interval Max", "Slave Latency ≤ 30", "2 seconds ≤ connSupervisionTimeout ≤ 6 seconds" [V] ([Apple QA1931](https://developer.apple.com/library/archive/qa/qa1931/_index.html)). The Bluetooth Core minimum was 7.5 ms before v6.2, which adds intervals down to 375 µs [S] ([Novel Bits](https://novelbits.io/ble-shorter-connection-intervals-hands-on-nrf54l15/)).

### 4.3 Latency and timing

- **INFERENCE:** buffering 10 samples at 500 Hz (20 ms) plus a 15-30 ms connection interval plus host stack time gives roughly 30-80 ms end-to-end, with jitter on the order of one connection interval.
- A community note quotes about 40 ms (±20 ms) for Muse through muse-io (Krigolson) [S] ([muse-lsl gist](https://gist.github.com/jdpigeon/51a2a0075c2656b1462052d8f70772ba)).
- **INFERENCE: what matters for SSVEP.**
  - Frequency-only decoding (CCA against sine references) tolerates constant latency.
  - TRCA and joint frequency-phase coding (JFPM) need epochs aligned to stimulus onset. At 15 Hz, 1 ms of misalignment is 5.4° of phase.
  - So use a device sample counter (to rebuild a jitter-free sample clock) plus a hardware stimulus marker (a photodiode into an EEG channel). Do not rely on host receive timestamps.
- **Lab Streaming Layer.** LSL timestamps samples with the sender's clock and records clock offsets. "LSL does not change your data's timestamps by default." XDF importers fit the offsets and dejitter offline. LSL cannot synchronise non-LSL clocks without a shared hardware pulse [V] ([LSL docs](https://labstreaminglayer.readthedocs.io/info/time_synchronization.html)). Kothe et al. 2025 (Imaging Neuroscience 3, doi:10.1162/IMAG.a.136) warn about "input device throughput delays that LSL cannot itself measure or correct" [S]/abstract [V] ([PMC10888901](https://pmc.ncbi.nlm.nih.gov/articles/PMC10888901/)).
- **BrainFlow** supported boards include OpenBCI (Cyton, Ganglion, Daisy, WiFi, Galea), NeuroMD BrainBit and Callibri, g.tec `UNICORN_BOARD`, Neurosity Notion 1/2 and Crown, FreeEEG32/128, Muse (S, S Athena, 2, 2016), ANT Neuro, Enophone, BrainAlive, Mentalab Explore 4/8, EmotiBit, PiEEG, NeuroPawn Knight, BioListener, IronBCI-32 and Shimmer3. There is no Cerelog or Emotiv section [V] ([BrainFlow docs](https://brainflow.readthedocs.io/en/stable/SupportedBoards.html)). A custom board can stream into BrainFlow or straight to LSL via pylsl (INFERENCE).

---

## 5. Safety and standards for a battery-powered EEG wearable

**Status note.** I did not read the standards themselves (they are paywalled). The items below come from secondary sources and are labelled.

- **IEC 60601-1 leakage limits** (Ed. 3, as tabulated by Delta Electronics) [V-secondary] ([Delta](https://psu.deltaww.com/en/industry-know-how/leakage-current-considerations-for-medical-power-supplies)):

  | Leakage | Type B / BF, normal | Type B / BF, single fault | Type CF, normal | Type CF, single fault |
  |---|---|---|---|---|
  | Patient leakage | 100 µA | 500 µA | 10 µA | 50 µA |
  | Touch current | 100 µA | 500 µA | 100 µA | 500 µA |
  | Earth leakage | 500 µA | 1 mA | 500 µA | 1 mA |

  An MDDI article (snippet) says BF patient leakage must not exceed "100 µA ac and 10 µA dc in normal condition" [S] ([MDDI](https://www.mddionline.com/testing/leakage-current-testing-for-patient-monitoring-devices)).
- **EEG particular standard:** IEC 80601-2-26:2019 replaces IEC 60601-2-26:2012. A consolidated edition with Amendment 1 (2024) exists, and ISO lists the 2019 text as reviewed and confirmed in 2024. Scope covers professional, EMS and home healthcare use [S] ([IEC webstore](https://webstore.iec.ch/publication/92074), [ISO](https://www.iso.org/standard/77773.html)). The older 2002 edition summary says EEG equipment must provide **Type BF and/or CF applied parts** [S] ([iTeh](https://standards.iteh.ai/catalog/standards/iec/ea0eab3b-0159-4058-b372-32a6f0dc2706/iec-60601-2-26-2002)).
- **Isolation in practice: battery only during use.**
  - PiEEG: "no isolation… must run from a 5 V power bank… Never use a wall charger or a mains-powered monitor or computer" [V].
  - Cerelog: "NON-ISOLATED DEVICE: BATTERY OPERATION REQUIRED" [V].
  - IronBCI: "Don't wear or record while charging. Remove the electrodes before plugging in the USB cable" [V].
  - OpenBCI boards: "battery ONLY" [V].
  - USB isolators such as the ADuM3160 (2,500 Vrms; ready-made boards $8-$24) are cheap [S]. ADI says its own ADuM4160 eval board is "not recommended for performing safety related testing" [S] ([ADI ADuM3160](https://www.analog.com/en/products/adum3160.html)). So a generic USB isolator is a bench convenience, not a medical isolation barrier.
- **AFE-level protection:** series resistors are needed on every input (ADS1299 datasheet: "minimum set by technical standards for medical electronics") [V].
  - **INFERENCE:** avoid the 6 µA and 24 µA **DC** lead-off settings for continuous use. 24 µA DC is above the 10 µA DC normal-condition figure quoted above. Prefer 6/24 nA DC or AC lead-off.
  - The HardwareX design states a "safe current" of 40 µA [V], without justification.
- **Biocompatibility.** ISO 10993-1 sixth edition (Nov 2025) is restructured around ISO 14971, covers reasonably foreseeable misuse, and is only partly recognised by FDA [S] ([TÜV Nord](https://www.tuev-nord.de/en/knowledge/standards-in-focus/revision-of-iso-10993-1-why-the-2025-update-matters-for-mdr-alignment/), [Exponent, June 2026](https://www.exponent.com/article/fda-recognizes-updated-iso-10993-1-standard-medical-device-biocompatibility)). For surface devices on intact skin, FDA lists **cytotoxicity, sensitization, and irritation or intracutaneous reactivity** at all contact durations. These may not need testing if the device is made from common materials listed in FDA's Attachment G [V] ([FDA](https://www.fda.gov/medical-devices/biocompatibility-assessment-resource-center/biocompatibility-evaluation-endpoints-device-category)). Matching test parts: ISO 10993-5 (cytotoxicity), -10 (sensitization), -23 (irritation) [BK].
- **Also likely relevant, not checked this session [BK]:**
  - IEC 60601-1-11 (home healthcare).
  - IEC 62133-2 (Li-ion cells).
  - Radio rules (FCC Part 15 / RED) and Bluetooth SIG qualification.
  - For non-medical research use, ethics/IRB approval. "Not a medical device" disclaimers do not remove electrical risk.
  - Neurosity markets the Crown as "a general wellness product" [V].

**INFERENCE: design rules for the prototype.**
1. Run only from the internal LiPo while electrodes are on. Make charging and wearing mutually exclusive: the charge port is inaccessible when worn, or charging cuts the AFE supply.
2. No wired data connection to mains equipment while worn; wireless only.
3. Series current-limit resistors on all electrode and bias lines, and a current-limited bias drive.
4. AC or nA-level lead-off only.
5. Ag/AgCl, gold, or established medical silicone/TPU at skin contact, with a materials file.
6. Treat the device as research-only, under an ethics protocol.

---

## 6. Display and stimulus side

### 6.1 Refresh rate and available frequencies (INFERENCE, computed as f = R/n for whole-frame on/off cycles)

| Refresh | Integer-frame frequencies (Hz), 6-30 Hz | Count in the 8-15.5 Hz band |
|---|---|---|
| 60 Hz | 30, 20, 15, 12, 10, 8.57, 7.5, 6.67, 6 | 4 |
| 120 Hz | 30, 24, 20, 17.14, 15, 13.33, 12, 10.91, 10, 9.23, 8.57, 8 | 8 |
| 144 Hz | 28.8, 24, 20.57, 18, 16, 14.4, 13.09, 12, 11.08, 10.29, 9.6, 9, 8.47, 8 | 9 |
| 240 Hz | 30, 26.67, 24, 21.82, 20, 18.46, 17.14, 16, 15, 14.12, 13.33, 12.63, 12, 11.43, 10.91, 10.43, 10, 9.6, 9.23, 8.89, 8.57, 8.28, 8 | 15 |

- **Sampled sinusoidal / approximation methods remove the integer-frame limit.** Nakanishi et al. 2014 (PLoS ONE 9:e99235): "Any frequency (lower than half of the refresh rate) can be approximated" by varying frames per period. Their 8-target online BCI on a 75 Hz LCD reached 91.0 ± 9.0% and 95.0 ± 20.9 bits/min. At 12 Hz, amplitude and SNR were higher on 120 Hz than on 75 Hz (3.37 vs 2.89 µV) [V] ([PMC4053390](https://pmc.ncbi.nlm.nih.gov/articles/PMC4053390/)). Both dry-electrode studies above used **60 Hz** monitors with sampled sinusoids [V].
- **INFERENCE: why refresh rate still matters.** Higher refresh rates reduce sampling quantisation of sinusoidal luminance and make a single dropped frame a smaller phase error. That suggests 120-144 Hz as a practical minimum and 240 Hz if affordable.
- Han et al. 2022 (Front. Neurosci. 15:757679) found motion-SSVEP amplitude rose from 60 to 120 to 240 Hz and advised at least 120 Hz [S] ([PMC8777290](https://pmc.ncbi.nlm.nih.gov/articles/PMC8777290)).

### 6.2 LCD vs OLED response and persistence

- **Abu Haila, Kunst, Khanh & Wallis 2025, J Vision 25(2):11** [V] ([PMC11875038](https://pmc.ncbi.nlm.nih.gov/articles/PMC11875038/)):
  - **ASUS PG27AQDM (WOLED, 240 Hz):** average transition 0.95 ms, worst 3 ms (under one 4.16 ms frame), "sharp square" waveform. Green channel dropped from about 171 to 140 cd/m² at large fill factors and high drive (a brightness-limiting effect).
  - **Samsung QD-OLED TV (144 Hz):** average 1.96 ms, but **21 ms** worst case for transitions into gray 255.
  - **LG 27GN950 LCD (144 Hz):** **7.68 ms** average, gradual rise and fall, so full luminance is reached "only briefly within a frame".
- Dimigen & Stein 2024 (bioRxiv 10.1101/2024.09.13.612866), same ASUS monitor: transitions about 0.3 ms; automatic brightness limiting (ABL) preventable with settings [S] (fetch rate-limited).
- Dimigen et al. 2026 (J Neurosci Methods 428:110660): a consumer **480 Hz OLED** gave "accurate frame timing with few dropped frames" by photodiode, with 60/64 Hz sinusoidal flicker tagging [V] ([RUG record](https://research.rug.nl/en/publications/rapid-invisible-frequency-tagging-rift-with-a-consumer-monitor-a--2/)). A snippet says disabling display stream compression (DSC) was essential [S]; the fetched page does not mention DSC.
- **LED vs LCD for SSVEP:** Xie et al. 2016 (Comput Intell Neurosci 2016:6410718) found LED 0.938 vs LCD 0.853 accuracy, with LCD frequencies limited to under half the refresh rate [V] ([PMC5156793](https://pmc.ncbi.nlm.nih.gov/articles/PMC5156793/)). An open-source LED SSVEP stimulator exists [S] ([PMC10819381](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10819381/)).
- **No head-to-head OLED vs LCD SSVEP accuracy study was found.**
- **INFERENCE: effect on the flicker waveform.**
  - An LCD's slow, asymmetric rise and fall (plus any overdrive overshoot) low-pass-filters the luminance waveform. That shrinks the fundamental at higher frequencies and adds frequency-dependent phase lag, which matters for JFPM phase codes.
  - Backlight PWM dimming or strobing ("ULMB", black-frame insertion) superimposes extra modulation at the refresh or PWM rate.
  - OLED is nearly square per frame. Use a mid-gray background, keep stimulus area and brightness away from ABL thresholds, and turn off burn-in protection and ABL-type features where possible.
  - I found no measurement of OLED PWM or refresh-synchronous dimming in these sources.

### 6.3 Variable refresh rate breaks frame-locked timing

- **Psychtoolbox:** VRR "Currently only Linux is supported"; AMD FreeSync recommended; NVIDIA "Not recommended! May or may not work ok". VRR displays "may flicker if ISI's are changed too rapidly". On NVIDIA you must "disable 'G-Sync' mode whenever you want to use conventional fixed refresh rate presentation again" [V] ([VRRSupport.m](https://raw.githubusercontent.com/Psychtoolbox-3/Psychtoolbox-3/beta/Psychtoolbox/PsychDocumentation/VRRSupport.m)).
- **PsychoPy:** monitors are mostly fixed-rate and stimuli are frame-quantised. G-Sync/FreeSync "support isn't built in to the library". "Test the timing of your own experimental stimuli on your own hardware" [V] ([PsychoPy timing](https://psychopy.org/general/timing/millisecondPrecision.html)). Forum advice is to disable G-Sync and fix the refresh rate [S] ([discourse](https://discourse.psychopy.org/t/how-to-cope-with-frame-loss/21572)).
- **INFERENCE.** With VRR active (G-Sync, FreeSync, Adaptive-Sync, or ProMotion on Apple displays), each frame lasts as long as the app takes to submit it. Any render hiccup becomes a longer frame instead of a dropped one, so a frame-counted 12 Hz flicker turns into a jittery, slightly lower frequency. **Disable VRR and set a fixed refresh rate** (on macOS, pick a fixed rate instead of ProMotion). Then verify with a photodiode.

### 6.4 Browser timing (requestAnimationFrame, Canvas, WebGPU)

- Garaizar & Reips 2019 (Behav Res Methods): GPU-accelerated browsers showed no frame loss with CSS animations. requestAnimationFrame showed frame loss "in some, but not all" tests [S] ([Springer](https://link.springer.com/article/10.3758/s13428-019-01321-2)).
- Bridges et al. 2020 timing mega-study (PeerJ 8:e9414): lab packages (PsychoPy, Psychtoolbox, Presentation, E-Prime) reached sub-ms mean precision. Online packages were more variable, and audio-visual sync was weakest [S] ([PeerJ](https://peerj.com/articles/9414)).
- **Safari:** on iOS, the display link goes above 60 fps only if "Prefer Page Rendering Updates near 60fps" is disabled, and it is enabled by default. A GitHub report says requestAnimationFrame may stay at 60 Hz even with the flag off [S] ([WebKit bug 272226](https://bugs.webkit.org/show_bug.cgi?id=272226), [whatwg issue 5025](https://github.com/whatwg/html/issues/5025)).
- Browsers throttle requestAnimationFrame in background tabs and in power-saving modes [S] ([web.dev](https://web.dev/articles/speed-rendering)).
- **WebGPU** (web.dev, 25 Nov 2025) [V] ([web.dev](https://web.dev/blog/webgpu-supported-major-browsers)):
  - Chrome and Edge: Windows, macOS and ChromeOS since version 113 (listed as 144); Android since Chrome 121.
  - Firefox 141: Windows; Firefox 145: macOS Tahoe on ARM64.
  - Safari 26: macOS, iOS, iPadOS and visionOS 26.
  - Linux is still in progress.
- **INFERENCE.** WebGPU or WebGL changes how fast you can draw, not when frames reach the screen. Browser stimulus timing is still bounded by the compositor and vsync. Use a fullscreen Chromium window on a fixed-rate display. Count frames using the requestAnimationFrame timestamp, check frame-interval statistics online, and validate by photodiode. Treat Safari and VRR laptops as unsupported unless measured.

### 6.5 Native options

- **PsychoPy / Psychtoolbox:** best documented timing (see Bridges 2020).
- **Unity:**
  - CLET (Front. Hum. Neurosci. 2023) measured about 122 ms ± 9 ms photodiode latency for a Unity paradigm on an LED screen and a head-mounted display [S] ([PMC10546026](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10546026/)).
  - "Gotta Go Fast" (arXiv 2306.02637) measured Unity and Unreal input/output latency with photodiodes and found different frame behaviour between the two engines [S].
  - Unity is supported by the Unicorn SDK and BrainBit SDK [V].

### 6.6 Photodiode timing verification

| Option | Parts | Cost | Source |
|---|---|---|---|
| **DIY photodiode into the EEG amplifier (recommended, INFERENCE)** | BPW34 photodiode (or OPT101 TIA) taped over a corner patch that flickers with the stimulus; output into a spare ADS1299 channel, aux input or MCU ADC sampled on the AFE's data-ready signal, so it shares the EEG clock | BPW34 breakout $2.69 (Mouser, SparkFun PRT-09541) [S]; OPT101 price **none found** | [S] Mouser snippet |
| DIY standalone logger | Photodiode + amplifier + low-pass on an Arduino-class board (HardwareX 2025 open design) | low; exact cost not seen | [S] [DOAJ](https://doaj.org/article/77ca9cb5451c47bfa503298ff1914015) |
| Arduino Mega stimulus-onset device | Photodiode on screen; max 4 µs input-to-output delay | low | [S] [Front. Neuroinform. 2020](https://www.frontiersin.org/articles/10.3389/fninf.2020.00002) |
| Photoresistor (cheapest, too slow for onsets) | LDR + MCU | <$5 | [S] [OpenBCI community](https://openbci.com/community/measuring-stimulus-timing-with-a-photoresistor/) |
| Teensy 4.0 as a fast logger | — | PJRC page lists no price (SparkFun now makes Teensy); reseller snippets $19.95-$43 AUD [S] | [V] [PJRC](https://www.pjrc.com/store/teensy40.html) |
| Cedrus StimTracker | Trigger box + light sensor | from **$1,295**; light sensor **$39** [S] (older figures: Duo $1,994, Quad $2,494) | [S] [Cedrus](https://store.cedrus.com/products/stimtracker) |
| Brain Products Photo Sensor + StimTrak | — | price **none found**; Brain Products suggests a 30-frame test (0.5 s at 60 Hz) [S] | [S] [Brain Products](https://pressrelease.brainproducts.com/timing-verification/) |
| Black Box ToolKit | — | price **none found** (used in Bridges 2020) | — |

**INFERENCE: protocol.** For each display, OS and browser combination:
1. Record the photodiode trace and EEG together for 60 s per stimulus frequency.
2. Check that the dominant photodiode frequency matches the target to within 0.01 Hz.
3. Measure frame-duration histograms: there should be no long frames.
4. Measure onset latency from the software event to the photodiode edge (a constant offset you correct for).
5. Measure the phase stability of the fundamental.
6. Repeat after OS or driver updates.

---

## 7. Rough bills of materials (prices seen 2026-11-28 unless dated otherwise)

### 7a. Pilot from off-the-shelf parts

| Item | Option | Unit price | Source |
|---|---|---|---|
| EEG headset (choose one) | **g.tec Unicorn Hybrid Black** (8 ch incl. PO7/Oz/PO8) | $1,518 | [V] g.tec |
| | Unicorn EEG gel 250 ml | $41 | [V] g.tec |
| | *or* OpenBCI Cyton + EEG headband kit | $1,249 + $349.99 = $1,598.99 | [S] |
| | *or* PiEEG IronBCI + 8-ch dry cap kit | $420 + $370 = $790 | [V] PiEEG store |
| | *or* BrainBit (O1/O2/T3/T4 only) | $499 ($399 short pins [S]) | [V] brainbit.com |
| Spare dry comb electrodes | OpenBCI 5 mm comb, pack of 30 | $44.99-$49.99 | [S] |
| Display | ASUS ROG Swift PG27AQDM 240 Hz OLED (measured in two vision-science papers) | ASUS US store $749; a deal at $549 (deal date unknown) | [S] [ASUS](https://rog.asus.com/us/monitors/27-to-31-5-inches/rog-swift-oled-pg27aqdm/wtb) |
| | *or* a fast 144 Hz IPS LCD with VRR that can be switched off | **not checked** (search budget exhausted) | — |
| Photodiode rig | BPW34 breakout + XIAO/Teensy-class MCU + cable | about $3 + $8-$24 | [S]/[V] |
| | *or* Cedrus StimTracker + light sensor | $1,295 + $39 | [S] |
| Consumables | Saline, alcohol wipes, abrasive gel | not priced | — |

**Pilot totals (INFERENCE):** Unicorn + 240 Hz OLED + DIY photodiode ≈ **$2,350**. IronBCI kit + OLED + DIY photodiode ≈ **$1,600**. Using an existing 60-144 Hz monitor with VRR off saves $550-$750.

### 7b. Custom 8-channel dry (or semi-dry) headband prototype, per unit at prototype quantities

| Block | Part | Qty | Unit price | Line | Source |
|---|---|---|---|---|---|
| AFE (choose one) | ADS1299IPAGR (8 ch) | 1 | £66.19 (≈$84, INFERENCE FX) | ≈$84 | [V] DigiKey UK, **0 stock, ETA Jun 2027** |
| | *or* 2× ADS1299-4PAGR, daisy-chained | 2 | £33.62 | £67.24 (≈$85) | [V] DigiKey UK, 2,387 in stock |
| | *or* ADS1298IPAGR (noisier) | 1 | £40.80 | ≈$52 | [V] DigiKey UK |
| MCU/radio | Seeed XIAO nRF52840 (for bring-up) | 1 | $9.90 | $9.90 | [V] Seeed |
| | *or* Raytac MDBT53 (nRF5340) module for the final board | 1 | ≈$7 / €6 | ≈$7 | [S] DigiKey |
| Active electrode buffers | OPA376 (one per electrode + ref) | 10 | ≈$0.57-$1.10 | ≈$10 | [S] LCSC/Arrow |
| Electrodes | OpenBCI dry comb Ag/AgCl, pack of 30 (spares included) | 1 pack | $44.99-$49.99 | ≈$47 | [S] |
| | *or* semi-dry: felt/sponge inserts + saline | — | not priced | — | — |
| Reference/ground | Ear-clip or mastoid Ag/AgCl | 2 | price not found (included in the OpenBCI headband kit) | — | — |
| Battery | Adafruit 3.7 V 500 mAh LiPo | 1 | $7.95 | $7.95 | [V] [Adafruit](https://www.adafruit.com/product/1578) |
| Power | 5 V boost + low-noise LDOs, 3.3 V LDO, protection, passives, connectors | lot | not sourced; estimate $10-$20 | ≈$15 | INFERENCE |
| PCB + assembly | JLCPCB: Economic PCBA setup $8.18; Standard $25.56 (one side) / $51.12 (both); $0.0016/joint (official page, "updated Oct 22, 2026" per snippet) | per order | 5 boards ≈ $60-$150 per order excl. parts | ≈$12-$30/board | [S] [JLCPCB](https://jlcpcb.com/help/article/pcb-assembly-price) |
| Headband | Elastic strap + 3D-printed electrode carriers + shielded flex leads | 1 | estimate $10-$20 | ≈$15 | INFERENCE |
| Bench-only USB isolator | ADuM3160 board (not medical-grade) | 1 | $8-$24 | ≈$15 | [S] |
| Photodiode channel | BPW34 + resistor into a spare ADS1299 input | 1 | $2.69 | $2.69 | [S] |

**Prototype total (INFERENCE):** about **$200-$260 per unit** in parts at qty 1-5 (excluding tools, enclosure iterations and the display). The AFE (~$85) and electrodes (~$47) dominate. Moving from the XIAO dev board to a module board saves a little; the ADS1299 cost does not fall much below £22-£25 even at 100-1,500 units.

**Battery life (INFERENCE):** ADS1299 39 mW + 8-10 buffers at 0.76 mA × 3.3 V (≈25 mW) + radio averaging about 10-20 mW + about 85% converter efficiency ≈ 90-100 mW. A 500 mAh × 3.7 V (1.85 Wh) cell gives about 17-20 h; a 200 mAh cell about 7 h.

---

## 8. Not found or not verified (do not treat as facts)

- DSI-7 price (quote only); g.SAHARA per-electrode price; Neuroelectrics Drytrode official metal and pin specs; FRI and Greentek comb electrode prices; Black Box ToolKit and Brain Products Photo Sensor prices; OPT101 price; nRF5340 radio current in mA.
- A head-to-head OLED vs LCD SSVEP accuracy study; multi-day SSVEP performance with semi-dry or hydrogel electrodes; a dry-electrode impedance tolerance spec from Wearable Sensing.
- A price for a cheap fixed-refresh 144 Hz monitor (not checked, search budget exhausted).
- OpenBCI, BrainBit and Cedrus store prices are search snippets: the stores returned HTTP 429 to every fetch.
- The IEC 60601-1 / 80601-2-26 clause texts were not read (paywalled); limits above come from secondary tables.

---

## 9. Recommendation (INFERENCE)

1. **Pilot now with off-the-shelf hardware, choosing for occipital coverage and raw access.** The Unicorn Hybrid Black ($1,518) has PO7/Oz/PO8 and works dry or with gel, so it can measure the dry-vs-gel penalty within participants using one device. It has LSL, BrainFlow and Unity support. Pilot systems that share an AFE and firmware lineage with the proposed custom build include OpenBCI Cyton + headband (≈$1,600 [S]) or PiEEG IronBCI + dry cap ($790 [V]) with electrodes moved to O1/Oz/O2/PO7/PO8. Skip the Crown and BrainBit for SSVEP work beyond a feasibility check.
2. **Custom headband:**
   - Keep the ADS1299 family. Lay out for **2× ADS1299-4 (daisy-chain)** or a single ADS1299, so whichever is in stock can be fitted. Or build a 4-channel O1/Oz/O2/POz board on one ADS1299-4 first: SSVEP works well with 3-8 occipital channels.
   - nRF52840 (or nRF54L15 for lower power), BLE with DLE and MTU 247, 2M PHY, a 500 Hz sample counter, and a host bridge to LSL/BrainFlow.
   - **Active buffered** comb electrodes with pins of at least 5-7 mm for occipital hair. Prototype a **semi-dry saline felt/sponge** variant in parallel: the 102-subject data show both a performance and a comfort penalty for dry pins.
   - Battery-only operation with a charge/wear interlock, series current limiting, and nA-level or AC lead-off.
3. **Stimulus:**
   - Fixed-refresh display at 120 Hz or more with VRR off. A 240 Hz OLED is preferred for square luminance steps; keep it away from ABL thresholds.
   - Use integer-frame frequencies or sampled sinusoids.
   - Run PsychoPy or Psychtoolbox for the lab baseline. A fullscreen Chromium page with requestAnimationFrame and WebGL/WebGPU is acceptable only after photodiode verification on that exact machine. Avoid Safari defaults and ProMotion/VRR laptops.
   - **Route a photodiode into a spare EEG channel in every session.** It gives stimulus timing on the EEG clock and removes the BLE/LSL latency question for phase-sensitive decoders such as TRCA and JFPM.
