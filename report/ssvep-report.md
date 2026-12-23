# SSVEP BCI Headband

**Product design, research findings and engineering plan**

Luke Steuber · December 2026 · Experimental planning

## Summary

A person reading a communication board looks at “I need water.” How can the computer tell whether they want to say it or are still reading? An EEG headband could identify the target by measuring the brain’s response to its flicker. That response, a steady-state visual evoked potential (SSVEP), reveals attention. The person still needs control over whether the device speaks.

This design starts with people who can direct their gaze but have trouble using a camera eye tracker. The first application is a twelve-target speller for augmentative and alternative communication (AAC). Computer control and a custom headband come later, if the communication screen proves useful.

**The central tradeoff is setup time versus reliable access.** In a [public headband dataset](#what-the-public-recordings-show), 47 of 102 people reached 90% accuracy with eight dry contacts, compared with 83 of the same people using gel. Both results used 1.5-second windows and about five minutes of calibration within one session. The proposed pilot asks whether someone else can fit the band in under ten minutes and whether it still works the next day.

**Current status.** The analysis covers 307 people across four public datasets. The display timing software has passed simulated tests. The next engineering decision depends on light measured from a physical display. The proposed hardware and communication workflow still need evaluation. The figures here use static targets.

## Contents

- **Product** · [Design rationale](#design-rationale) · [Who it’s for](#who-its-for) · [How SSVEP works](#how-ssvep-works) · [The product](#the-product) · [Interaction design](#interaction-design) · [Safety](#safety)
- **Research** · [Expected performance](#how-well-it-should-work) · [Public recordings](#what-the-public-recordings-show) · [Methods and limitations](#methods-and-limitations) · [References](#references)
- **Engineering** · [Handoff](#engineering-handoff) · [Hardware](#hardware) · [Software](#software) · [Development plan](#development-plan) · [Open risks](#open-risks)
- **Context** · [Related work and market](#related-work-and-market) · [Regulation and reimbursement](#regulation-and-reimbursement)

## Design rationale

Steady-state visual evoked potentials (SSVEP) are a strong, fast EEG signal for picking one item out of several. Each target on a screen flickers at its own rate, and the visual cortex follows the rate of the one the person is looking at. Lab spellers with gel caps have passed 300 bits per minute. Getting it to work at home is harder. A caregiver has to be able to put the band on in a few minutes, and its dry contacts have to read through hair. The interface also can't act every time someone's eyes land on a target. Those two problems, signal through hair and telling a choice from a glance, are harder than the decoding.

In use, the person sees twelve keys on a screen, each flickering at its own rate: letter groups, predicted words, Space, Undo and Speak. They look at the one they want, the flicker stops, and the choice is shown before it runs. Nothing flickers while they're reading or talking.

It's meant for people who can still aim their eyes but whose camera eye tracking fails, which happens with drooping eyelids, impaired eye movement, involuntary head movement or bright rooms. In one comparison of 32 people, 7 couldn't spell reliably with an eye tracker and 8 couldn't with SSVEP, but only one failed with both. The proposed design prioritizes augmentative and alternative communication (AAC), with two to five minutes of calibration and a mode that needs none for the first session, followed by desktop control.

The proposed hardware is a soft band with eight dry contacts over the back of the head, and the software is one application that runs entirely on the person's computer. Besides the speller, targets can appear as small flickering badges beside the controls of other applications, or on an LED switch bar for phones and tablets. Flicker can trigger seizures in photosensitive people, so the software caps how much of the screen flickers and for how long, and a switch-scanning mode with no flicker is always available.

In public recordings of 102 first-time users of an eight-channel headband, dry contacts reached 73% accuracy on 12 targets with 1 s windows after about five minutes of calibration, roughly 60 bits per minute once gaze shifts are counted. With gel, the same people reached 92%, about 90 bits per minute. With a grouped speller and prediction, that comes to roughly 9 corrected characters a minute on dry contacts and 16 with gel, by the calculator further down. People with ALS have said 15 to 19 letters a minute would satisfy most of them.

### Main design decisions

- The band carries eight contacts, centered on a point at the back of the head called POz. After five minutes of calibration, four dry contacts in the usual row (O1, Oz, O2 and POz) got 20 of 102 people to 90% accuracy at 1.5 s, and eight got 47. Semi-dry contacts are tested alongside dry ones from the first pilot.
- The first session would start with a decoder that needs no calibration. After that, two to five minutes of calibration trains a decoder for the person (TDCA), which added 10 to 25 points on dry contacts. Ensemble TRCA, the usual choice after calibration, did worse than no calibration with that little data.
- A deliberate confirmation step should separate a command from a passing glance. The proposed interface includes a preview, Undo and an idle state. The evaluation counts unintended actions per hour.
- Proposed stimulus limits include short bursts, reduced modulation depth and a restricted display area. These settings require independent photosensitivity review and photodiode verification.
- Verify signal quality and display timing before testing the live interface. The plan has six phases, each with a pass condition. Pilot parts cost about $1,600 to $2,400, and parts for the custom band about $200 to $220 per unit.

## Who it's for

SSVEP depends on gaze. The response is strongest when a target falls on the center of vision, so this is for people who can still open their eyes and roughly fixate, and who need another way to communicate or use a computer. That includes many people with ALS, brainstem stroke or incomplete locked-in syndrome.

### Where eye tracking fails

Camera eye tracking is the established alternative, and where it works it's faster. Stawicki et al. 2017 compared 30-target spellers in 32 people tested without their glasses. The 18 who could use every system averaged 19 characters a minute (90 bits) with a low-cost eye tracker and 9 (36 bits) with an eight-electrode gel SSVEP speller.

The same study shows that the two fail for different people. Seven of the 32 couldn't spell reliably with the eye tracker (they didn't finish, or stayed under 70%) and eight couldn't with SSVEP, but only one failed with both. A hybrid, with gaze picking a block of four letters and SSVEP picking the letter, failed for three.

So SSVEP is most useful where eye tracking breaks down: drooping eyelids or impaired eye movement, involuntary head movement, bright rooms, or a calibration that never holds. In Peters et al. 2020, two people with late-stage ALS, ptosis and impaired eye movement reached up to 89% and 100% with SSVEP. One of them typed no correct characters with commercial eye-gaze software, and both preferred SSVEP. In Combaz et al. 2013, all seven people with incomplete locked-in syndrome reached at least 70% with SSVEP, against three with a P300 speller. These samples are small. They're enough to justify a study, not to make a clinical claim.

### What people ask for

Huggins et al. 2011 asked 61 people with ALS what a BCI would have to do, and later work added people with spinal cord injury and long-term home use. Their answers inform the proposed targets.

| Need | What people reported | Target |
|---|---|---|
| Accuracy | At least 90% would satisfy 84% of respondents with ALS (Huggins 2011) | 90% or better at 1.5 s or less on 12 targets, for two thirds of users, after no more than five minutes of calibration |
| Speed | 15 to 19 letters a minute would satisfy 72% (Huggins 2011) | At least 15 corrected characters a minute with prediction |
| False activations | No more than one false exit from standby every two to four hours (Huggins 2011) | No more than one false committed action in 6 hours of mixed use, then one in 12 |
| Setup | A median acceptable setup of 21 to 30 minutes for people with ALS (Huggins 2011); 10 to 20 minutes, with dry electrodes preferred, for people with spinal cord injury (Huggins 2015); about 30 minutes of caregiver setup and cleanup per session in the largest home BCI study (Wolpaw et al. 2018) | Under 10 minutes, by a caregiver who didn't design the band |
| Priorities | Emergency communication first (Huggins 2015); appearance last (Huggins 2011) | Communication before computer control, with urgent phrases one selection away |
| Lasting use | In Wolpaw et al. 2018, a home study of a P300 system, 7 of the 8 people still enrolled at the end chose to keep it | Voluntary daily use as the clinical study's main outcome |

### Who it isn't for

- People whose eye tracking works. Gaze beats EEG spellers when it's reliable (Pasqualotto et al. 2015; Stawicki et al. 2017), so for them the band is at most a way to confirm a choice.
- People who can't open their eyes or fixate. SSVEP without gaze is weak: in one study only one of four people with locked-in syndrome communicated online using covert attention alone (Lesenfants et al. 2014).
- People with significant visual impairment. In the largest home BCI study, 9 of 42 people couldn't use the system, mostly because of impaired vision (Wolpaw et al. 2018).
- People with photosensitive epilepsy, unless a clinician decides otherwise. The no-flicker mode is for them.

## How SSVEP works

A person looking at a flickering light can produce EEG oscillations at its frequency and whole-number multiples. Different frequencies tag several choices on the same screen. Electrodes over the back of the head measure the response, and the decoder estimates which target best matches the observed signal.

<!--FIG-SPECTRUM-->

It depends on gaze. The response is strongest when the target lands on the fovea, and attending to a target without moving the eyes (covert attention) gives a much weaker signal. That suits people who can still aim their eyes, including many whose camera eye tracking is unreliable.

It doesn't depend on intent. Looking at a flickering target produces the response whether or not the person means to pick it, so a design that treats "looked at" as "chose" will make selections nobody wanted. That's the main interaction problem, and most of the interface below exists to handle it.

The stimulus matters as much as the electrodes. Frequency accuracy, contrast, size and the spacing between targets all change the signal, so the display has to be measured rather than trusted.

### Coding the targets

Frequency coding gives each target its own rate, usually 8 to 15 Hz. Joint frequency-phase modulation (JFPM) adds a phase offset so neighboring frequencies separate faster; the 40-target speller in Chen et al. 2015 used 8.0 to 15.8 Hz in 0.2 Hz steps, with phase steps of 0.35π. A fixed-refresh screen can show any frequency below half its refresh rate by sampling a sinusoid frame by frame, so a 60 Hz monitor can show 8.2 Hz. Code-modulated VEP (c-VEP) drives each target with a pseudo-random sequence instead of a sine. It was faster in some head-to-head studies, but it needs calibration.

## The product

There are three parts: a headband, one application on the person's computer, and the targets they look at.

The headband is a soft band with eight dry contacts over the back of the head, centered on POz, with reference and bias on the forehead. For people whose skin or hair defeats dry contacts, a semi-dry insert of saline felt goes in instead. The band runs on its battery while it's worn, sends samples over Bluetooth Low Energy, and keeps clear of where a wheelchair headrest sits.

The application reads the headband, draws the targets, decodes the EEG and turns a decision into speech, text or an operating-system action. EEG, messages and the prediction model never leave the computer. That protects privacy, and it means the system keeps working without a network.

Targets can appear in three places:

- **A communication screen.** A full-screen application with a twelve-target speller, phrases and settings. The system controls it end to end, so it has the best timing and is the easiest to make safe. It comes first.
- **Flicker hints.** A transparent, always-on-top layer puts small flickering badges beside real controls in other applications, found through the operating system's accessibility tree. It reaches the most on a desktop computer, and its timing is the hardest, because the compositor sits between the application and the screen.
- **An LED switch bar.** Two to four LEDs driven at exact frequencies by a microcontroller. The decoder reports the one the person is looking at as a switch press, so the bar works with phones, tablets and anything else that takes switches, including Apple devices through the BCI HID profile. LED timing is exact and the flickering area is tiny.

### Setting it up

A caregiver puts on the band while a live display shows the quality of each contact. The goal is under ten minutes. The first session uses a training-free decoder, so the person can start right away, at lower accuracy. Calibration takes two to five minutes: the person looks at each of the twelve targets three times (about two minutes) or nine times (about five), and the system trains a decoder for them. Afterward the setup screen shows each contact's quality and how often the decoder is confident enough to commit for this person.

Day to day, nothing flickers while the person reads or talks. A small wake target, or a switch they can still work with a cheek, finger or brow movement, arms the system. Switch scanning with no flicker is always available, for bad days, for photosensitivity concerns, and for anyone the system doesn't suit. Looking away for a few seconds, or pressing a caregiver button, stops all flicker immediately.

<!--FIG-CHAIN-->

## Interaction design

Reading the signal isn't the hardest problem. Looking produces the signal whether or not the person means it, so every decoder output is treated as a proposal, never a command.

<!--FIG-STATES-->

A small wake target or a residual switch arms the system. Targets flicker only while the person is choosing, and the decoder is allowed to say it isn't sure. When it settles on a choice, the flicker stops and the choice is shown before it runs. An ordinary choice goes through after a short preview unless the person looks at Cancel. Consequential ones, like sending, deleting, buying something or speaking to a stranger, need an explicit Confirm. Undo stays on screen after every action.

The public recordings put numbers on "not sure." With eight dry channels and TDCA, the analysis set a margin threshold for 95% correct on half the people, and it held at 95% on the other half. For the median person the decoder committed to 56% of selections and waited for more data on the rest. The spread is wide. About one person in five (19 of 102) committed to fewer than a quarter of selections, and with four dry channels almost nothing cleared a 99% bar. That's why each person's commit rate sits on the setup screen, next to contact quality.

The number that matters is false committed actions per hour, counted in sessions that mix real use with reading, conversation and video. People with ALS asked for no more than one false exit from standby every two to four hours (Huggins et al. 2011). Showing that with 95% confidence takes 6 to 12 event-free hours of mixed use, because zero events in T hours bounds the rate at about 3/T, and showing one in ten hours takes 30. For comparison, a self-paced SSVEP study reported about 0.6 false alarms per minute at rest, which is 36 an hour. Only the interaction layer can close a gap of roughly a hundredfold. A confidence gate on its own can't: in synthetic tests, a gate tuned to reject 99% of epochs where no target was being looked at let through only 39.6% of real selections.

### The speller comes first

The first application is a dedicated communication screen, not general computer control. Twelve targets is a good first size. It's enough to spell efficiently in two steps and few enough to keep accuracy up with dry contacts.

<!--FIG-SPELLER-->

Prediction starts with a local n-gram model trained on the person's own past messages. A small local language model gets added only if it measurably speeds things up. Predictions are always offered as choices, never taken as actions, and they never override weak EEG evidence. There's always a way to spell unusual words and names. This is where speech-language pathology does better than a generic speller: vocabulary organization, core words, message banking, and phrase-level output for the moments when spelling is too slow.

ChatBCI-Assist's semantic mode, where a model expands a few chosen words into a sentence the person approves, gave the biggest speed gain in its paper. It also shifts authorship toward the model. Here the expansion is always shown before it's used, editing it takes one step, and the person can turn it off.

Stimulus bursts are short and the message bar never flickers, so the person can read what they've written between selections without setting anything off.

### Flicker hints for the whole computer

<!--FIG-HINTS-->

For general computer use, the system reads the operating system's accessibility tree (UI Automation on Windows, AXUIElement on macOS, AT-SPI on Linux), collects the controls that can be acted on, and gives each a small flickering badge beside it, the way keyboard browsing tools label links with letters. When there are more controls than codes, the person picks a region first and then a control inside it, so two looks reach any of 144 controls with twelve codes.

The mapping freezes while a decision is in progress. If the interface changes underneath, the decision is thrown away, and the element is checked again before its action runs. A fixed command palette built from the same tree sits alongside the badges for controls that are tiny, crowded or badly labeled, and applications with incomplete accessibility trees fall back to a coarse screen grid. Only the badges flicker, and they stay small, since stimulus area is the main lever on photosensitive risk.

The closest earlier work is Accessify (AGPL-3.0, archived in 2026), which flashed labels on buttons inside web pages for SSVEP and P300. Extending the idea to native desktop applications through the accessibility tree is new here.

### An LED switch bar for phones and tablets

Two to four small LEDs on a bar along the bottom of a screen, each driven at an exact frequency by a microcontroller, make a switch that works with any device that accepts switches. The headband's decoder reports which LED the person is looking at as a button press. On a computer that's a standard HID keyboard or switch. On iPhone, iPad and Vision Pro it goes through Apple's BCI HID profile, which can also read Switch Control's scan state and select an item by index. The timing is exact, the flickering area is tiny, and nothing has to draw over other apps. It's slower than direct selection, but it reaches everything the operating system's switch access reaches.

## Safety

SSVEP works by flickering light at the person, and the frequencies that give the strongest signal overlap the ones most likely to provoke seizures in photosensitive people. No choice of frequency makes flicker safe for everyone, so the system limits exposure in software and always offers a mode with no flicker.

### What the guidance says

| Source | Hazard conditions |
|---|---|
| Fisher et al. 2005, Epilepsy Foundation review | 15 to 25 Hz is most provocative, within a range of 1 to 65 Hz; red is a factor. Light-induced seizures affect about 1 in 4,000 people aged 5 to 24. |
| Harding et al. 2005, consensus | A hazard when a flash is at least 20 cd/m², at least 3 Hz and at least 0.006 sr (about a quarter of a screen at typical viewing distance); saturated-red transitions; more than five stripe pairs. |
| Fisher et al. 2022, update | Flashes over 20 cd/m² at 3 to 60 Hz, especially 15 to 20 Hz, over 10 to 25% of the visual field. Covering one eye and sitting farther away reduce risk. |
| ITU-R BT.1702-3 (2023), broadcast | Not permitted: more than 3 flashes per second over more than 25% of the screen, with luminance steps of 20 cd/m² or more. Saturated red is harmful at any luminance. Sequences over 5 s may be risky even when compliant. |
| WCAG 2.2, success criterion 2.3.1 | No more than 3 flashes per second unless the flashing area stays under 0.006 sr in any 10° field (about 341 by 256 px at 1024 by 768). |

Two things follow for this design. A classic 40-key flicker keyboard with 140 px tiles on a 1080p screen flickers about 38% of the screen at 8 to 15.8 Hz, which is over the broadcast area rule. The guidance was written for broadcast and web content and doesn't say whether many targets at different frequencies count as concurrent flashes, so the design conservatively counts them together. And screening by history can't be the only control. In the 1997 Pokémon incident, about three quarters of the children who had a seizure had never had one before. No published SSVEP BCI study reviewed for this report describes a seizure during use, but the samples are small and usually screened.

### Comfort and fatigue

Lowering the contrast is the cheapest trade. In the one online test, six people with gel EEG used a low-frequency keypad at reduced modulation depth (the paper gives both 50% and 60% of full) and scored 94.6% against 91.7% at full depth, a difference that wasn't significant, while rating it more comfortable (Ladouce et al. 2022). In the same study's offline test, low-frequency accuracy fell only below half depth. Six people isn't much, so the pilot repeats it, and the timing rig grades flicker at the depth people will actually see.

High frequencies are comfortable but weak. The same study rated 60 Hz flicker 8.6 out of 10 for comfort against 3.3 at 8 Hz, but its high-frequency speller reached only 55.8%. Amplitude-modulated and "imperceptible" stimuli recover some accuracy at lower speed (Chang et al. 2014; Ming et al. 2023, 52.8 bits per minute with four targets).

With a short calibration, the best published dry-contact result isn't SSVEP at all. In Dehais et al. 2024, 24 people wore an eight-contact dry headset, at six of this design's eight sites, and looked at one of five targets flashing a short burst code. Plain flashing discs scored 65.6%. The same code drawn as small textured patches scored 93.6% and 96.3% with 88 s of calibration data, and comfort ratings rose from 3.7 out of 10 to 8.0 and 7.3. Twelve more people then reached 94 to 98% online at about 1.6 s per selection, with the stimuli running in a web browser. On gel, an earlier burst code kept 94.2% accuracy when dimmed to 40% depth, offline (Cabrera Castillos et al. 2023). That's one lab and five targets so far, so the pilot compares burst codes with SSVEP in the same people.

Fewer simultaneous flickers help too: region-first selection and hybrid gaze designs cut both the number of flickering targets and the reported fatigue. Fatigue raises alpha and theta power and lowers the SSVEP signal-to-noise ratio, though studies vary widely, and a 0 to 10 discomfort rating after each block costs nothing.

### Safety protocol

- No one looks at prototype flicker until that display path has passed the timing rig's checks of frequency, missed frames and delivered depth, at the depth people will see, and a qualified reviewer has signed off the stimulus budget.
- The stimulus budget is enforced before any frame is drawn. Total flickering area stays at or under 25% of the screen (flicker hints and the LED bar sit far below that). Modulation is sinusoidal and at reduced depth by default. Saturated red is rejected, meaning any color with R/(R+G+B) of 0.8 or more. Flicker bursts last at most 5 s and are followed by a still screen. There are no stripe patterns.
- The person chooses between two stimulus profiles: a low-frequency one (8 to 14 Hz, reduced depth) for accuracy, and a comfort one (30 Hz and above, on a display of 120 Hz or faster) that trades speed for less visible flicker.
- The proposed protocol includes photosensitivity screening, short supervised blocks, rest periods and immediate stop controls.
- The participant and caregiver each need an accessible stop control. Display behavior during signal loss requires a separate test.
- Each block gets a discomfort rating and an EEG fatigue index, and an adverse-event log is reviewed after every session.

## How well it should work

Headline SSVEP numbers come from gel caps with nine or more channels, healthy young adults, a shielded lab and individual calibration. Each of those changes for a headband at home, and the published evidence puts a cost on each change.

<!--FIG-EVIDENCE-->

| What changes | Evidence | Effect |
|---|---|---|
| Dry instead of wet contacts | Zhu et al. 2021, *Sensors*: 102 people, 8 occipital channels, 12 targets, 2 s, both electrode types | Online accuracy fell from 83% to 63%. People above 90% fell from 56 to 23 of 102, and people below 50% rose from 8 to 37. Training-free FBCCA at 2 s fell from 86% to 73%. |
| Calibration with a dry headband | Xing et al. 2018, *Scientific Reports*: 8 claw-shaped dry electrodes in a headband, 11 people, 12 targets | 93.2% dry against 97.4% wet with filter-bank TRCA at 1 s; 92 bits per minute. The best published dry-headband result. |
| Three channels instead of nine | Oikonomou 2022, *Sensors*, Tsinghua Benchmark (wet) | At 1 s, TRCA fell from 260 to 190 bits per minute (27% less) and CCA from 102 to 72 (30% less). The loss shrinks with longer windows. |
| A hairless site instead of the back of the head | Wang et al. 2017, *IEEE TNSRE*, 12 targets | Behind the ear, 52.3% against 99.1% over the occiput at 1 s, and 88.1% against 100% at 4 s. Neck and face sites were worse. The band has to reach the back of the head. |
| Four dry channels instead of eight | Reanalysis of the Zhu 2021 recordings, same 102 people, 12 targets (see [the next section](#what-the-public-recordings-show)) | TDCA at 1 s fell from 73% to 51% and FBCCA from 48% to 33%. People at 90% with TDCA at 1.5 s fell from 47 to 20 of 102. With gel in a shielded lab (Tsinghua Benchmark, 40 targets), a similar cut cost 6 to 7 points with TDCA. |
| Few calibration trials | Chan et al. 2018, EMBC | CCA-style templates beat TRCA until about 14 training trials per target, so the right decoder depends on how much calibration data there is. |

A realistic target for a dry headband with a short setup is 8 to 12 targets, 1 to 2 s windows and roughly 40 to 90 bits per minute. With a grouped speller and prediction, the top of that range reaches the 15 letters a minute people with ALS asked for, and the bottom doesn't. On the public recordings, eight dry channels after five minutes of calibration came to about 60 bits per minute, counting 1 s to look and 1 s to shift gaze. Gel came to about 90. Four dry channels, or eight with no calibration, came to about 30. The calculator shows how accuracy, target count and timing trade off.

<!--CALC-->

## What the public recordings show

The analysis evaluated five decoders on four public datasets covering 307 people. Zhu et al. recorded 102 first-time users wearing the same eight-channel headband with gel and dry pins. The remaining datasets used 64-channel wet caps. The analysis selected sites a headband could reach in the Tsinghua Benchmark (35 people), BETA (70) and eldBETA (100 people aged 51 to 81). The benchmark applies causal filters. BETA also includes preprocessing by the original authors. See [methods and limitations](#methods-and-limitations).

The short version: four dry contacts at O1, Oz, O2 and POz won't reach 90% accuracy for most people. Eight dry contacts with about five minutes of calibration reach it for 47 of 102 people at 1.5 s windows and 54 at 2 s. Placement matters as much as count; the same number of contacts, placed differently, differs by 5 to 7 points on dry contacts.

<!--FIG-RECORDINGS-->

### Fewer contacts, and dry ones

Going dry and dropping to four channels each cost about 20 points. On the same 102 people at 1 s, with the strongest decoder (TDCA, about five minutes of calibration), going from gel to dry pins cost 19 points with all eight channels, and going from eight dry channels to four (O1, Oz, O2, POz) cost another 22. The data can't say which loss is bigger: four channels cost 3.6 points more, but the 95% interval runs from 2 points less to 9 more. With less calibration, going dry cost more, 27 points against 20 after two minutes and 22 against 15 with none. Without calibration, four dry channels were right 33% of the time on twelve targets, and three (O1, Oz, O2) only 21%.

### Where the contacts go

On the headband, the contacts should center on POz. Across all 70 ways to pick four of its eight sites, POz was the best single site for both contact types. The best dry four without calibration were POz, PO4, PO5 and PO6, and the best wet four were POz, PO3, PO4 and Oz, while O1, Oz, O2 and POz ranked 37th to 56th of 70. The proposed four sites (POz, PO3, PO4, Oz) beat that O-row four by 5 to 7 points dry and 12 to 16 wet, with every interval clear of zero. Choosing sets on half the people and scoring them on the other half lost two points at most in this sample.

The caps agree only in part. Re-referenced the way a headband would be, to linked mastoids or the forehead, the two young-adult caps put POz, Oz and a lateral PO pair in their best four, and with calibrated TDCA the recommended four beat the O-row four by 4 to 6 points (intervals from 2 to 11). On the older-adult cap the best four were POz, PO6, O1 and Oz, and with TDCA the two sets tied (0.7 points apart, interval from 1 lower to 2 higher). Without calibration the recommended four showed no reliable gain on any cap, and on the older-adult cap it lost 2 points. So the case for it rests on the headband recordings and on trained decoders.

Ranks alone are noisy. Resampling people moves the O-row set's rank on the caps by 30 to 100 places out of 210. POz and Oz are in the best set in all six re-referenced cap analyses, but narrowly: the best four without POz trail by 1 to 3 points, and on its own POz ranks 7th or 8th of ten sites on the older-adult cap. The lateral pair changes most from one dataset to the next, which is a reason to carry all eight contacts and keep the O row. On the caps the best single site was Oz rather than POz, so part of POz's lead on the headband probably comes from how firmly the band presses each contact.

### Calibration and the decoder

Three looks at each target, about two minutes, lifted eight dry channels from 48% without calibration to 58% with TDCA, and about five minutes reached 73%. Ensemble TRCA, the usual choice, scored *below* no calibration on dry contacts with that little data (27 to 35%). When calibration has to be short, TDCA is the decoder to build around.

Letting the decoder abstain trades speed for accuracy, and it only works with enough signal. When it may hold back whenever its top two scores are close, eight dry channels with TDCA committed to 55% of selections at 95% correct and 32% at 99%. With gel it committed to 95% at 95% correct. With the 95% threshold set on other people, the median person committed to 56% of selections, but 19 of 102 committed to fewer than a quarter. Four dry channels committed to 5% at 95% correct. The abstain rule reduces how often the confirm step is needed; it doesn't replace it.

A live decoder has to filter the stream, not each window. Filtering each 1 s window on its own, as a naive live loop would, cost a lot on dry contacts: FBCCA on eight dry channels fell from 48% to 42%, and on four from 33% to 21%. The streaming JavaScript decoder showed the same pattern, with 39% on bare windows and 46% with a causal streaming filter bank (19% and 31% with four dry channels).

### Older adults

Older adults came close to younger ones with a trained decoder and fell further behind without one. eldBETA recorded 100 volunteers aged 51 to 81 on a gel cap. On a task matched across the three cap sets, the older group with a trained decoder matched BETA's younger volunteers, give or take 5 points (0.4 lower at 1 s; 95% interval from 5.2 lower to 4.2 higher). Without calibration it was 3 points lower at 1 s, inside the uncertainty, and 7 lower at 2 s. Against the Benchmark, recorded like eldBETA in a shielded room, it was 6 to 8 points lower trained and 11 to 14 untrained. Near the ceiling, even the smaller gap means about three times the errors (12% wrong against 3% at 1 s).

Accuracy on the five flicker frequencies all three cap sets share (8, 9, 10, 11 and 12 Hz, where chance is 20%), with nine channels. Trained means TDCA with three looks per target.

| Recording | People | No calibration, 1 s | No calibration, 2 s | Trained, 1 s | Trained, 2 s |
|---|--:|--:|--:|--:|--:|
| Tsinghua Benchmark: ages 17 to 34, shielded room, 40 targets on screen | 35 | 85% | 96% | 97% | 99% |
| BETA: ages 10 to 64 (mean 25), not shielded, 40 targets on screen | 70 | 74% | 93% | 89% | 93% |
| eldBETA: ages 51 to 81, shielded room, 9 targets on screen | 100 | 71% | 85% | 88% | 93% |

Within the older group, accuracy showed no trend with age: the 28 people aged 68 and over scored as well as the 36 aged 60 and under. A hundred people could miss a weak trend, though, and with only four people over 71 these data say little about anyone past their early seventies. This compares separate studies, and the intervals aren't corrected for multiple comparisons. The older group saw 9 targets flicker at once and the younger groups 40, which may favor the older group, although one study found that the number of flickers on screen didn't change SSVEP amplitude (Wang et al. 2020). Everyone in BETA had used SSVEP before, and the rooms, screens and sessions differ. Published comparisons within a single study are small and point the same way: 16 bits per minute for ten people aged 64 to 76 against 27 for ten aged 19 to 27 on one speller (Volosyak et al. 2017), and slightly lower accuracy for 18 people aged 60 to 75 than for 18 aged 22 to 30 (Zhang et al. 2022).

### What this changes

- Any dry build uses eight channels centered on POz, with PO3, PO4, PO5 and PO6 and the O row as supporting sites. The custom board has eight inputs either way, so this costs contacts and comfort, not electronics.
- Semi-dry contacts run as a parallel track from the first pilot. With eight channels and TDCA, gel brought 83 of 102 people to 90% at 1.5 s and dry pins brought 47 (85 and 54 at 2 s).
- TDCA takes over from the first calibrated session, FBCCA covers the start with no setup, and the filters run continuously over the stream instead of window by window.
- The pilot recruits volunteers of all ages and reports people over 50 separately. No public dataset has older adults on dry contacts, and the calibration-free decoder is where older adults fell furthest behind.
- The pilot's pass condition is reachable on this evidence but not certain: 90% at 1.5 s or less for two thirds of volunteers after five minutes of calibration, tested on a different day (see the [development plan](#development-plan)).

## Engineering handoff

### First milestone — verify the display

A browser can log a frame that the monitor never shows. The first deliverable is a measured timing record for one full-screen configuration. Keep the overlay result separate so a failure there does not obscure a working path for communication.

| Proposed owner | Work | Evidence for review |
|---|---|---|
| Display engineer | Follow the [timing rig guide](https://github.com/lukeslp/ssvep-bci-headband/tree/main/rig). Compare the corner photodiode trace with the frame log at idle and under load. | Display model, refresh settings, OS and browser versions, software revision, raw trace, frame log and timing grade for each run. |
| Signal processing engineer | Reproduce the [wearable benchmark](https://github.com/lukeslp/ssvep-bci-headband/blob/main/bench/results/real-eeg-benchmark.md) before changing the decoder. | Per-person results for four and eight contacts, calibration split, window length and filter settings. Keep abstentions separate from incorrect choices. |
| Interaction designer | Walk through a phrase selection with static targets. Include reading, an uncertain choice, cancellation and an explicit confirmation. | A state trace showing exactly when the system may speak and how the person can stop it. |
| Research lead | Define the refitting procedure, comparison with existing access and criteria for stopping a session. | A reviewable protocol with separate outcomes for signal quality, comfort, communication and unintended actions. |

**Display acceptance.** For each candidate path, measure every target frequency in the standard run of about 90 seconds. Require absolute error below 0.01 Hz for every target and zero unexplained dropped frames in a ten-minute endurance run. Retain failures alongside passing runs. Repeat after changing the display path or timing settings.

If only the overlay fails, keep the full-screen path and defer desktop control. If full-screen timing fails, resolve the discrepancy and repeat the measurement before proceeding. Passing timing alone says nothing about visual comfort or photosensitivity. The [safety review](#safety) remains a separate prerequisite for participant work.

### How the components work together

The first integration test can use synthetic data with a static screen. Start at rest, arm selection, propose a phrase and cancel it. Repeat and confirm it. The output log should contain exactly one speech request, for the confirmed phrase. This checks control flow. The [recorded replay](https://github.com/lukeslp/ssvep-bci-headband/tree/main/evaluation) addresses a separate question about decoder behavior.

| Boundary | Proposed data passed forward | Failure behavior to test |
|---|---|---|
| Acquisition to decoder | Time-stamped samples, channel order, contact quality and gap indicators | Invalidate a window that spans a gap. Wait for fresh data. |
| Display to decoder | Target identifiers, stimulus schedule and measured frame times on a shared time base | Withhold a result if the window cannot be aligned to the stimulus. |
| Decoder to interaction | Window times, candidate scores and a proposed target or abstention | An abstention leaves the message unchanged. A late result from an earlier selection expires. |
| Interaction to output | Previewed text, action identifier and confirmation state | Cancel clears the pending action. Repeated confirmation of the same action produces no duplicate speech. |

### Decisions before a pilot

- **Research** — Set the sample size, define how incomplete sessions count and specify how much time participants will spend reading without making selections. Report who can use each method alongside the group average.
- **Product** — Agree with AAC users on which actions require confirmation, how a person pauses selection and how to compare the proposed screen with their existing method.
- **Engineering** — Choose the first display configuration from the measured runs. Specify clock alignment tolerances and signal quality cutoffs before scoring pilot data.

The [development plan](#development-plan) gives the proposed thresholds for each phase. If dry contacts miss the pilot threshold, evaluate the semi-dry alternative against the same criteria before committing to custom hardware.

## Hardware

The proposed pilot uses commercially available boards. Contact performance would inform a later custom band. Prices are US list prices from November 2026.

### Off-the-shelf headsets

| Device | Sites over visual cortex | Electrodes | Price | Fit for this design |
|---|---|---|--:|---|
| g.tec Unicorn Hybrid Black | PO7, Oz, PO8 (of 8) | hybrid dry or gel | $1,518 | Raw data and a Python API (sold separately), but only three fixed posterior sites. On the Tsinghua Benchmark that trio lost about 19 points to nine channels even with gel (5 to 20 on the other two cap sets), so it suits a cross-check, not the pilot. |
| OpenBCI Cyton + headband kit | any, user-placed | dry comb or gel | $1,249 + $350 | Best pilot for montage experiments; open hardware |
| OpenBCI Ganglion | any, 4 channels | dry or gel | $625 | A cheap check of the four-contact fallback (POz, PO3, PO4, Oz); too few channels for the eight-contact dry baseline |
| BrainBit headband | O1, O2 (plus T3, T4) | dry | $499 | Closest to the target form factor; only two occipital sites |
| Emotiv EPOC X | O1, O2 (of 14) | saline felt | $999 to $1,199 | Usable; 128 or 256 Hz sampling, saline setup each session |
| Neurosity Crown | PO3, PO4 only | dry | about $1,499 | Partial coverage |
| Wearable Sensing DSI-VR300 | PO7, Oz, PO8 | dry | quote | VR-oriented |
| Muse, IDUN, Neurable | none | dry | varies | Not suitable for SSVEP |

### Pilot parts

| Item | Choice | Price |
|---|---|--:|
| EEG | OpenBCI Cyton plus EEG headband kit, with all eight electrodes moved to POz, PO3, PO4, PO5, PO6, Oz, O1 and O2 | $1,599 |
| or | PiEEG IronBCI (8-channel ADS1299, BLE 5) plus an 8-channel dry cap, at the same sites | $790 |
| Cross-check only | g.tec Unicorn Hybrid Black: 8 channels, but only PO7, Oz and PO8 over the visual cortex, at fixed sites; dry or gel; 250 Hz; raw data, BrainFlow and LSL | $1,518 |
| Spare contacts | OpenBCI 5 mm Ag/AgCl dry combs, pack of 30 (about ten uses each) | $45 to $50 |
| Display | A 240 Hz OLED (the ASUS PG27AQDM has been measured in vision-science papers), or an existing 120 to 144 Hz monitor with variable refresh off | $549 to $749 |
| Display timing rig | Raspberry Pi Pico, Vishay BPW34 photodiode and MCP6002 transimpedance amplifier on a breadboard; the same front end can later feed a spare EEG input | about $22 |
| **Total** | With the Cyton kit, spare contacts, OLED and timing rig. About $1,600 with the IronBCI kit, and $550 to $750 less with an existing high-refresh monitor | **about $2,400** |

### Custom eight-channel band

Parts per unit, at one to five units:

| Block | Part | Price |
|---|---|--:|
| Analog front end | Two TI ADS1299-4 daisy-chained, or one 8-channel ADS1299. The 8-channel part was out of stock at a major distributor in November 2026, so the board is laid out to take either. | about $85 |
| Active electrode buffers | An OPA376 op-amp at each contact (10 pA bias), so a high-impedance dry contact drives the cable through a low-impedance output | about $10 |
| Contacts | Ag/AgCl dry combs with 5 to 7 mm pins, and a saline-felt semi-dry insert as the alternative | about $47 |
| Radio | Nordic nRF52840 (a Seeed XIAO board for bring-up), BLE with data length extension, sample counters on the device | $9.90 |
| Power | 500 mAh LiPo, low-noise regulators, protection; battery-only while worn | about $23 |
| Board and band | PCB assembly in small batches; elastic strap with 3D-printed contact carriers and shielded leads | about $27 to $45 |
| **Parts per unit** | Excluding tools, enclosure iterations and the display. Estimated battery life is about 17 to 20 hours. | **about $200 to $220** |

### Engineering notes

The signal is won or lost at the contact. The ADS1299 has about 1 µV peak-to-peak input noise at 250 samples per second, but dry contacts run at hundreds of kilohms (262 kΩ against 20 kΩ wet in Zhu 2021), and mismatched contact impedance turns mains hum into a common-mode error of a few microvolts, about the size of the SSVEP itself. Active buffering at each contact, short shielded leads, a driven bias electrode and live per-contact impedance matter more than the amplifier.

Calibration narrows the dry gap, and contact design has to close the rest. Xing et al. 2018 put claw-shaped dry electrodes in a headband at the same eight sites, with a forehead reference, and reached 93.2% dry against 97.4% wet with TRCA and 1 s windows. Their 11 people had used electrodes before, calibration took about four minutes, and the dry contacts ran at about 39 kΩ, against 262 kΩ for the pins in Zhu 2021. Zhu's 102 first-time users also wore a headband, and their dry contacts reached 73% against 92% wet at 1 s even after about five minutes of calibration with TDCA. That gap is why semi-dry contacts are a parallel track rather than an afterthought.

Comfort is the other half. Only about a fifth of Zhu's 102 participants called the dry electrodes comfortable. Pin length, spring force and staying clear of a wheelchair headrest matter as much as impedance for daily use.

The radio needs careful packing more than bandwidth. Eight 24-bit channels at 250 Hz is 48 kbit/s, far below what BLE carries, but Apple devices impose connection intervals of at least 15 ms, so several samples go in each packet, with a counter to catch gaps.

The display has to be fast, and it has to be measured. In a 2025 study, a 240 Hz OLED switched in under a millisecond with a clean square waveform, while a 144 Hz LCD averaged about 8 ms transitions and spent little of each frame at full brightness (Abu Haila et al. 2025). Variable refresh rate has to be off. LEDs outperformed an LCD for SSVEP in a direct comparison, 0.938 against 0.853 accuracy (Xie et al. 2016).

Electrical safety comes before anyone wears it: battery-only operation while worn, series current limiting on every electrode line, the lowest DC lead-off current setting, and a USB isolator on the bench, which isn't medical isolation. The EEG particular standard is now IEC 80601-2-26, which replaced IEC 60601-2-26. A product's skin-contact materials need ISO 10993 testing for cytotoxicity, sensitization and irritation.

### Display timing rig

Software timestamps record when a frame was submitted, not when light reached the eye, so every display path gets graded with a photodiode before anyone looks at it. A BPW34 photodiode and a transimpedance amplifier feed a Raspberry Pi Pico sampling at 100 kHz. A browser page plays a 90-second test and a 10-minute endurance run under the sensor, then grades frequency, phase, missed frames, onset jitter, latency and delivered modulation depth. A positive control of deliberate stalls confirms that the rig catches a dropped frame. Each candidate path gets tested full-screen and as an overlay over other applications, idle and under load, with variable refresh, motion smoothing and auto-brightness off.

A published bench test of browser stimuli, which averaged a tachometer over minutes, came within about 0.011 Hz of the intended frequencies (Camilleri et al. 2020). That method can't see a single dropped frame, and the rig can. Its software works against simulated displays; the hardware hasn't been built.

## Software

<!--FIG-HEAD-->

The application has five layers. Acquisition reads samples, checks contacts, timestamps them and detects gaps, using BrainFlow for off-the-shelf boards and Lab Streaming Layer to share streams between processes. Timing records when each frame actually lit up, from a photodiode patch in a screen corner on a spare EEG or auxiliary channel, because software timestamps only say when a frame was submitted. The decoder turns a window of EEG into a score for each target, or abstains, with filters running continuously over the stream. The interaction layer decides whether to act. Output speaks, types or acts through system speech, UI Automation, AXUIElement or AT-SPI, and HID switch reports, which reach existing apps and switch access without custom integrations.

### Decoder roadmap

| Stage | Decoder | Data needed | Ship when |
|---|---|---|---|
| Day one | FBCCA (Chen 2015 filter bank and weights) with dynamic stopping that can abstain; unsupervised online adaptation from confident trials only (OACCA, then OAECA) | None. Distinct frequencies: the twelve of Zhu 2021 (9.25 to 14.75 Hz), at about 50% modulation depth | False activations per minute have been measured at rest and while reading |
| Short setup | TDCA once two or more blocks exist; stCCA or multi-stimulus eCCA/eTRCA with one or two trials per target; no plain TRCA with very few trials | About two minutes: twelve targets, 2 s each, three times. On the public dry-headband recordings this lifted eight-channel TDCA 10 points above FBCCA at 1 s, while ensemble TRCA fell below it | It beats day-one accuracy for the same person in a held-out session |
| Across people | A representative-model cold start, transferred templates, or a pretrained network adapted with unlabeled data | The Zhu 2021 dry and wet recordings (102 people, CC BY 4.0), plus data from the system's own users with their consent | At least 10 points better than FBCCA at 1 s on the dry recordings, leave-one-subject-out, including a four-channel test |
| In parallel from the pilot | Textured burst c-VEP (Timeflux burst app, MIT) | About 1.5 minutes of calibration data. With that much, textured targets reached 94 to 96% on eight dry contacts where plain flashing reached 66% (Dehais 2024, five targets) | Comfort and accuracy beat SSVEP in a within-person comparison |

Online speed gets reported as ITR including gaze-shift time, with corrected characters per minute next to it.

### Open-source components

| Project | Use | License | Last activity |
|---|---|---|---|
| MOABB | Dataset loaders (18 SSVEP, 8 c-VEP) and CCA, TRCA and TDCA pipelines for benchmarking | BSD-3 | 2026-11 |
| BrainFlow | One acquisition API across OpenBCI, Unicorn, BrainBit, Crown, PiEEG and IronBCI | MIT | 2026-11 |
| Lab Streaming Layer | Synchronized streams between acquisition, stimulus and decoder processes | MIT | active |
| MetaBCI | The broadest maintained decoder set, including TDCA, plus stimulus presentation | GPL-2.0 (copyleft; affects a closed product) | 2026-11 |
| meegkit | TRCA and denoising (ZapLine for line noise) | BSD-3 | 2026-08 |
| pyRiemann | Riemannian alignment for transfer learning | BSD-3 | 2026-11 |
| PyntBCI | c-VEP, zero-training decoding, Bayesian dynamic stopping | BSD-3 | 2026-08 |
| Timeflux and its burst app | Real-time pipeline with a browser interface; a working burst c-VEP app | MIT | 2024-12 |
| PsychoPy or Psychtoolbox | A frame-accurate native stimulus baseline to compare a browser renderer against | varies by project | active |
| TRCA reference code (Nakanishi) | The original TRCA implementation, to check a port against | MIT | 2023-12 |
| SSVEP Analysis Toolbox | Wide algorithm coverage for comparisons | no license file, so reference only | 2024-07 |

The reference decoder uses dependency-free JavaScript and runs in browser workers and Node.js tests.

## Development plan

The phases run in the order that tests the riskiest assumptions first, while testing them is cheap. Each ends with a pass condition that has to hold before the next phase is worth its cost. The durations assume one person working part-time with occasional help, and they're estimates.

| Phase | Duration | Question | Status |
|---|---|---|---|
| 0. Desk validation | 2 to 3 weeks | What does a headband lose, and does the display emit what it should? | Decoder analysis done; timing rig tested in simulation |
| 1. Off-the-shelf pilot | 4 to 6 weeks | Which contacts reach 90% for most people, across days? | Not started |
| 2. Communication screen | 6 to 8 weeks | Is it fast enough, and quiet enough when idle, for daily AAC? | Not started |
| 3. Computer control | 6 to 8 weeks | Can it run everyday tasks in real applications? | Not started |
| 4. Custom headband | 8 to 12 weeks, overlapping | Can a purpose-built band match the pilot hardware? | Not started |
| 5. Clinical study | Months, with partners | Do people who need it choose to use it? | Not started |

### Phase 0: desk validation (2 to 3 weeks)

Run training-free and calibrated decoders on public recordings restricted to headband sites, with causal filtering, and reproduce published results. That part is done for four datasets and 307 people. Then build the display timing rig and grade each candidate display path: full-screen and as an overlay over other applications, idle and under load, with variable refresh, motion smoothing and auto-brightness off. The rig's software works end to end on simulated displays; the hardware, about $22 of parts, isn't built.

**Pass condition.** Published FBCCA accuracy reproduced within a few points on the full montage: met, within 1.3 points at 1 s with the paper's offline filtering. The four-channel loss measured on the dry recordings: met, 22 points with TDCA and 15 with FBCCA. Frequency error under 0.01 Hz and no unexplained dropped frames in 10 minutes on the chosen display path: still open.

### Phase 1: off-the-shelf pilot (4 to 6 weeks)

An eight-channel ADS1299 board (OpenBCI Cyton) on a strap with interchangeable dry comb, soft multipin and saline-sponge contacts at POz, PO3, PO4, PO5, PO6, Oz, O1 and O2. That's the wearable dataset's layout, so results compare directly with its 102 people. A g.tec Unicorn serves only as a cross-check: its three posterior electrodes at PO7, Oz and PO8 scored 43% without calibration and 77% with TDCA at 1 s on the Tsinghua Benchmark's forty targets, against 62% and 97% for nine lab channels, even with gel in a shielded room.

Screened adult volunteers try each option in the same session: a wet reference against each dry contact, eight channels against four, full against reduced modulation depth, the low-frequency profile against the comfort profile, plain flicker against textured burst-coded targets, and a forehead reference against one behind the ear. Adults over 50 are included and reported separately. Setup time, contact comfort, headrest effects and discomfort ratings all get recorded. TDCA is trained at three looks per target (about two minutes) and nine (about five) on one day and tested on another, with dry and semi-dry contacts running in parallel from the start.

**Pass condition.** With the chosen contacts and eight channels, at least 90% accuracy at 1.5 s or less on twelve targets for at least two thirds of volunteers, after five minutes of calibration or less, tested on a different day from the calibration; and setup in under 10 minutes by someone who didn't design the band. For scale, on public data within a single session, about five minutes of calibration brought 83 of 102 people to 90% at 1.5 s with gel and 47 with dry pins (85 and 54 at 2 s). If dry contacts fall short, test semi-dry contacts against the same threshold.

### Phase 2: the communication screen (6 to 8 weeks)

The twelve-target speller with grouped letters, a local prediction model, phrases, Undo, Speak and Rest; the arm, choose, confirm state machine; and the stimulus budget enforced in code. Then long asynchronous sessions that mix communication with reading, conversation and video, counting false committed actions per hour, missed intended selections and corrected characters per minute.

**Pass condition.** At least 15 corrected characters per minute with prediction, the low end of what people with ALS said would satisfy them, and no more than one false committed action in 6 hours of mixed use, on the way to one in 12.

### Phase 3: computer control (6 to 8 weeks)

Flicker hints over real applications, on one operating system first: macOS through AXUIElement, or Windows through UI Automation, which reaches more AAC users. Then the LED switch bar, decoded by the headband and reported as standard HID switches and through Apple's BCI HID profile to drive Switch Control on iPad.

**Pass condition.** A set of everyday tasks (open a message, reply, browse to a page, adjust the volume) completed with flicker hints at a measured success rate and time, compared with the same person's existing access method.

### Phase 4: the custom headband (8 to 12 weeks, overlapping)

A custom board with an ADS1299 (or two ADS1299-4), actively buffered dry electrodes, an nRF52840 radio, battery-only operation, sample counters and on-device timestamps. A band shaped for the back of the head, with local compliance at each contact, a single size adjustment, nothing pressing where a wheelchair headrest sits, and a live display of each contact's signal quality. Pre-compliance testing against IEC 60601-1 and IEC 80601-2-26, and biocompatibility of the skin-contact materials (ISO 10993), before any regulatory filing.

**Pass condition.** The custom band matches the Phase 1 results for the selected contact type on the same volunteers.

### Phase 5: people who need it (months, with partners)

An ethics-approved study with a clinical partner, for adults with ALS or other conditions whose eye tracking is unreliable and who can still open their eyes and roughly fixate. Vision and photosensitivity are screened, and caregivers are involved from the first session. The main outcome is voluntary use time against the person's existing access method, the same outcome CHOICE uses, with corrected characters per minute and false actions per hour alongside.

**Pass condition.** People choose to use it on their own time. If they don't, finding out why comes before building anything else.

### When to stop or change course

- Dry contacts in a band can't reach 80% at 2 s for most volunteers after two rounds of electrode changes: switch to semi-dry contacts or a light cap and accept the setup cost.
- False actions stay above one per hour even with arming and preview: require a residual switch for arming.
- The timing rig shows that the overlay path drops frames under normal load: fall back to the full-screen communication app and the LED bar.
- A freedom-to-operate review finds a blocking patent: redesign that part before going further.

## Open risks

- Dry contacts may not carry enough signal. Four dry contacts failed for most people in the public recordings. Same-session calibration can flatter the numbers, and an average hides people for whom dry contacts never work, so the setup screen reports each person's contact quality and commit rate, and the pilot tests across days.
- Looking will sometimes be taken as choosing. Attention doesn't establish intention, and nobody has solved this "Midas touch" problem. The interaction layer carries intent, and false committed actions per hour is a main outcome.
- In the 32-person comparison, eye tracking was faster among participants able to use all systems. The proposed pilot compares access methods within participants and records who can complete each task.
- SSVEP may not be the best visual code. A 2026 head-to-head found c-VEP faster and more accurate with four targets, and textured burst codes did better than plain flashing on dry contacts. SSVEP stays for day one because it works without calibration, and the pilot compares the two in the same people.
- People may prefer active control. People with locked-in syndrome surveyed by Branco et al. 2021 preferred active strategies to reactive ones, and SSVEP is reactive. Voluntary daily use as the clinical outcome would show that directly.
- Older users on dry contacts are untested. The only older-adult recordings are on gel.
- Platforms limit what's possible. iOS doesn't let third-party apps draw over other apps, and Apple's BCI HID profile doesn't list macOS, which is why the LED bar exists and flicker hints start on a desktop operating system.
- Phase codes do nothing without calibration, since sine-cosine CCA can't see phase. The training-free stage uses distinct frequencies, and phase comes in only with template decoders after calibration.
- Patents cover nearby ground (listed below). A freedom-to-operate review by patent counsel comes before any product investment.

## Related work and market

Research platforms include g.tec, Wearable Sensing, OpenBCI and BrainBit. Posterior electrode coverage and access to raw recordings are important criteria for a visual BCI.

### Rutgers ChatBCI-Assist

Laleh Najafizadeh's Integrated Systems and NeuroImaging Laboratory announced ChatBCI-Assist on 2026-11-20. Rows and columns of a letter grid flash on a screen, an EEG cap records the P300 response to the flash that contains the wanted item, and a language model fine-tuned on ALS communication examples runs locally to predict words and intended meaning. The paper (Hong, Rao, Wang and Najafizadeh, *IEEE Transactions on Biomedical Engineering* 73(8), August 2026) reports an estimated 105.2 bits per minute, 19.7 characters per minute when copying text and 30.7 when spelling by intent. All participants so far are healthy, testing with people with ALS is being planned, and a provisional patent has been filed. It uses a different signal (P300) and a cap rather than a headband, but its spelling-by-intent mode, which made the same EEG signal half again as productive, shaped the language layer here.

### Apple's BCI HID profile

Apple announced the profile on 2025-05-13 and documents it for iOS, iPadOS, Mac Catalyst and visionOS 26. A BCI device that identifies itself with Apple's HID descriptor (usage page 0x60) drives Switch Control and AssistiveTouch with no driver, and the descriptor covers "implanted or external" sensors. The device can report signal quality (shown as an overlay), 32 buttons, a 1D gliding cursor or a 2D or 3D pointer in relative or absolute mode, and direct selection of an item by index. Switch Control sends back the current scan cycle: the number of items, the focused item and a cycle identifier. It withholds keyboard keys for privacy. Synchron, which makes an implant, is the only company publicly using it, and macOS isn't among the documented platforms.

For a non-invasive design, that means a decoder that sends "next" and "select" buttons, or picks an item by index from the scan report, can work across iPhone, iPad and Vision Pro without a custom app. iOS doesn't let a third-party app draw flicker over other apps, though, so on Apple's mobile devices the stimulus has to live off the screen. That's the job of the LED switch bar.

### Research, 2024 to 2026

A calibrated 40-target speller on a gel cap reached 325 bits per minute online (Nakanishi et al. 2018). Intended-use studies also need to measure setup time, correction effort and successful messages.

In a four-target online comparison, c-VEP scored 97.8% at 1.15 s per selection and SSVEP 93.4% at 1.94 s, and flicker-free motion variants traded accuracy for comfort (Scheppink et al., *Frontiers in Neuroergonomics* 2026). On an eight-contact dry headset, burst codes drawn as small textured patches reached 94 to 96% with five targets (Dehais et al. 2024).

Language models are moving into spellers. Besides ChatBCI-Assist, MindChat (Zhejiang University, an arXiv preprint from 2025-07-29) paired an SSVEP speller with GPT-4o and reported 62% fewer keystrokes and 33% less time than a standard speller in a pseudo-online test with ten healthy users. On the sensor side, Georgia Tech's microneedle sensors, placed between hair follicles, controlled AR video calls with 96.4% accuracy in six people (*PNAS*, 2025-04-07).

### Where this fits

A proposed local AAC system would combine editable language predictions, configurable targets, caregiver setup and access to alternative inputs. A practical comparison should measure successful communication, fatigue and voluntary use across days.

### Patents

Two MIT patents address visual tagging and display timing. The summaries below follow the published abstracts.

- US 11,445,972 (MIT, 2022-09-20): imperceptible flicker above the fusion rate, with refresh-rate compensation.
- US 12,667,298 (MIT, 2026-06-30), a continuation of US 11,445,972: according to its abstract, computer operations mapped to visual elements that carry imperceptible flicker, which can be added to an existing display without visible change.

Anyone turning this into a product needs a freedom-to-operate review by patent counsel first.

## Regulation and reimbursement

Regulatory classification and coverage depend on intended use, claims and jurisdiction. The discussion below identifies questions for further review.

In the US, an access method for AAC fits the description of a powered communication system (21 CFR 890.3710, product code ILQ, Class II, exempt from 510(k)). The exemption doesn't apply to a "different fundamental scientific technology" (21 CFR 890.9), and EEG-driven selection plausibly is one, with no EEG communication device to serve as a predicate. The closest precedent is IpsiHand, an EEG-driven rehabilitation device that received De Novo authorization DEN200046 in April 2021, creating a new Class II regulation (890.5420). The likely path is an early pre-submission meeting with FDA and then a De Novo request. FDA's only BCI guidance (May 2021) covers implanted devices and points non-implanted BCIs to the pre-submission process, and no non-invasive BCI has been cleared for communication.

Medicare's speech-generating device policy (LCD L33739, article A52469) covers eye tracking and EMG sensor accessories with an evaluation by a speech-language pathologist, and never mentions BCI or EEG. An SSVEP access method would most plausibly bill as an E2599 accessory with an E2510 device. E2513 describes "bioelectric signals" but is defined as an EMG sensor. Computer control beyond speech, text, email and phone appears to fall outside the speech-generating device benefit.

In the European Union, MDR guidance probably puts an access device with no diagnostic claim in Class I. A claim to monitor brain state would raise the class.

Coverage puts a speech-language pathologist at the center of the funding path, which is one more reason to build it AAC-first.

## Methods and limitations

The recordings are of volunteers with normal or corrected vision, in labs. People with ALS, people with limited eye movement and older adults on dry contacts aren't in them. Calibration and testing came from the same session, so generalization across days remains uncertain. The four-channel results are subsets of an eight-channel recording with a forehead reference, not a band designed for four contacts, which could press them better. The headband recordings come from one 60 Hz LCD and twelve targets, and none of the datasets has long idle periods, so false activations during hours of real use remain unmeasured. The older-adult comparison is across separate studies with different rooms, screens and numbers of targets. The display timing rig has only run against simulated displays.

<details>
<summary>Datasets, processing and checks</summary>

| Dataset | People | Ages | Recording | Targets |
|---|--:|---|---|--:|
| Zhu et al. 2021, wearable | 102 | 8 to 52, all first-time users | Eight-channel headband (POz, PO3, PO4, PO5, PO6, Oz, O1, O2) with a forehead reference, worn once with gel and once with dry pins; 60 Hz LCD | 12 |
| Tsinghua Benchmark (Wang et al. 2017) | 35 | 17 to 34 | 64-channel wet cap, shielded room | 40 |
| BETA (Liu et al. 2020) | 70 | 10 to 64, mean 25 | 64-channel wet cap, not shielded; all had used SSVEP before | 40 |
| eldBETA (Liu et al. 2022) | 100 | 51 to 81 | 64-channel wet cap, shielded room | 9 |

Every wearable file and eldBETA archive matched its published MD5 checksum, and the Tsinghua archives matched their published sizes. The wearable dataset's readme labels the first electrode type wet, but its impedance file (262 kΩ against 20 kΩ) and the accuracies both show that the first is dry, so the analysis treats it as dry. The eldBETA paper gives ages of 52 to 81; its files and participant table say 51.

The cap datasets were cut to the sites a headband can reach and re-referenced the way a headband would be, to linked mastoids or the forehead. The benchmark runs causal filters. The published BETA epochs had already received a zero-phase bandpass filter from the dataset authors. The decoders are CCA, FBCCA with the Chen 2015 filter bank and weights, TRCA, ensemble TRCA and TDCA, scored at 1, 1.5 and 2 s windows. Calibration levels are none (FBCCA), three looks per target (36 looks of 2 s plus cues, about two minutes) and nine (108, about five minutes), with training and test blocks kept apart. Training TDCA on only the first three blocks and testing on the seven after them, the order a real calibration takes, gave 58% on eight dry channels at 1 s, the same as the main analysis.

The site search covers all 70 four-site subsets of the headband's eight sites, with sets chosen on half the people and scored on the other half. For abstaining, the decoder holds back when the margin between its top two scores falls below a threshold set on one half of the people and tested on the other. Intervals are 95% bootstrap intervals over people, not corrected for multiple comparisons. ITR uses the Wolpaw formula with the full time per selection, including gaze shift, averaged over each person's rate. The offline analysis runs in Python with NumPy and SciPy, and its CCA agrees with the JavaScript live decoder to six decimal places.

The published wearable-dataset analysis filtered offline. With that same offline filtering, CCA and FBCCA here came within 1.3 points of the paper at 1 s. With the causal filtering used for every result in this report, CCA and FBCCA came 1 to 5 points below the paper (dry FBCCA 48% against 53%, gel 70% against 73%), and filter-bank TRCA came 4 (gel) to 14 (dry) points below it. TDCA, which the conclusions lean on, scored above all five of the paper's figures it was compared with (its CCA, FBCCA and filter-bank TRCA at 1 or 2 s), even with causal filtering. On eldBETA the same code came within half a point of the four published figures checked, with either kind of filtering (TDCA at 1 s: 92.4% offline and 92.0% causal, against 92.5% published).

</details>

## References

### Market and related work

- Rutgers News, ChatBCI-Assist, 2026-11-20. [rutgers.edu](https://www.rutgers.edu/news/how-rutgers-engineers-made-noninvasive-brain-computer-communication-system)
- Hong, Rao, Wang, Najafizadeh. *IEEE TBME* 73(8):2876, 2026. [doi:10.1109/TBME.2026.3693965](https://doi.org/10.1109/TBME.2026.3693965)
- Apple, [BCI HID reference](https://developer.apple.com/documentation/accessibility/brain-computer-interface-hid-reference-for-connecting-to-apple-platforms); [Newsroom](https://www.apple.com/newsroom/2025/05/apple-unveils-powerful-accessibility-features-coming-later-this-year/), 2025-05-13
- g.tec, [Unicorn Hybrid Black](https://www.gtec.at/product/unicorn-hybrid-black/)
- Scheppink et al. 2026, c-VEP vs SSVEP. [arXiv:2605.15801](https://arxiv.org/abs/2605.15801)
- MindChat, SSVEP with GPT-4o. [arXiv:2507.21435](https://arxiv.org/abs/2507.21435)
- Georgia Tech microneedle BCI, 2025-04-07. [news](https://news.research.gatech.edu/2025/04/07/new-wearable-brain-computer-interface); [doi:10.1073/pnas.2419304122](https://doi.org/10.1073/pnas.2419304122)

### Decoding and datasets

- Lin et al. 2006, CCA. [doi:10.1109/TBME.2006.886577](https://doi.org/10.1109/TBME.2006.886577)
- Chen et al. 2015, FBCCA. [doi:10.1088/1741-2560/12/4/046008](https://doi.org/10.1088/1741-2560/12/4/046008)
- Chen et al. 2015, high-speed speller, *PNAS*. [doi:10.1073/pnas.1508080112](https://doi.org/10.1073/pnas.1508080112)
- Nakanishi et al. 2018, TRCA. [doi:10.1109/TBME.2017.2694818](https://doi.org/10.1109/TBME.2017.2694818)
- Liu et al. 2021, TDCA. [doi:10.1109/TNSRE.2021.3114340](https://doi.org/10.1109/TNSRE.2021.3114340)
- Zhu et al. 2021, wearable wet/dry dataset. [doi:10.3390/s21041256](https://doi.org/10.3390/s21041256); data [figshare](https://doi.org/10.6084/m9.figshare.13560281) (CC BY 4.0)
- Xing et al. 2018, dry headband. [doi:10.1038/s41598-018-32283-8](https://doi.org/10.1038/s41598-018-32283-8)
- Oikonomou 2022, adaptive TRCA for scarce calibration data, with nine- and three-channel results. [doi:10.3390/s22207715](https://doi.org/10.3390/s22207715)
- Wang YT et al. 2017, hairless sites. [doi:10.1109/TNSRE.2016.2573819](https://doi.org/10.1109/TNSRE.2016.2573819)
- Chan et al. 2018, few channels. [doi:10.1109/EMBC.2018.8512662](https://doi.org/10.1109/EMBC.2018.8512662)
- Wang Y et al. 2017, Tsinghua Benchmark. [doi:10.1109/TNSRE.2016.2627556](https://doi.org/10.1109/TNSRE.2016.2627556); Liu et al. 2020, BETA. [doi:10.3389/fnins.2020.00627](https://doi.org/10.3389/fnins.2020.00627). Both from the [Tsinghua BCI download page](https://bci.med.tsinghua.edu.cn/download.html).
- Liu B et al. 2022, eldBETA, 100 people aged 51 to 81. [doi:10.1038/s41597-022-01372-9](https://doi.org/10.1038/s41597-022-01372-9); data [figshare](https://doi.org/10.6084/m9.figshare.18032669) (CC BY 4.0). Older against younger users: Volosyak et al. 2017, [doi:10.1016/j.neucom.2016.08.121](https://doi.org/10.1016/j.neucom.2016.08.121); Zhang X et al. 2022, [doi:10.3389/fnagi.2022.1004188](https://doi.org/10.3389/fnagi.2022.1004188). Number of flickers on screen: Wang L et al. 2020, [doi:10.3390/brainsci10090616](https://doi.org/10.3390/brainsci10090616)
- Code: [MOABB](https://github.com/NeuroTechX/moabb), [BrainFlow](https://github.com/brainflow-dev/brainflow), [MetaBCI](https://github.com/TBC-TJU/MetaBCI), [meegkit](https://github.com/nbara/python-meegkit), [PyntBCI](https://github.com/thijor/pyntbci), [Timeflux](https://github.com/timeflux/timeflux), [TRCA-SSVEP](https://github.com/mnakanishi/TRCA-SSVEP)

### People, clinic and safety

- Huggins, Wren, Gruis 2011. [doi:10.3109/17482968.2011.572978](https://doi.org/10.3109/17482968.2011.572978); Huggins et al. 2015. [doi:10.1016/j.apmr.2014.05.028](https://doi.org/10.1016/j.apmr.2014.05.028)
- Wolpaw et al. 2018, home BCI. [doi:10.1212/WNL.0000000000005812](https://doi.org/10.1212/WNL.0000000000005812)
- Peters et al. 2020, SSVEP in late-stage ALS. [PMC7715037](https://pmc.ncbi.nlm.nih.gov/articles/PMC7715037/)
- Combaz et al. 2013, [doi:10.1371/journal.pone.0073691](https://doi.org/10.1371/journal.pone.0073691); Lesenfants et al. 2014, [doi:10.1088/1741-2560/11/3/035002](https://doi.org/10.1088/1741-2560/11/3/035002); Pasqualotto et al. 2015, [doi:10.1177/1545968315575611](https://doi.org/10.1177/1545968315575611); Branco et al. 2021, [doi:10.1177/1545968321989331](https://doi.org/10.1177/1545968321989331); Stawicki et al. 2017, eye tracking against SSVEP and a hybrid, [doi:10.3390/brainsci7040035](https://doi.org/10.3390/brainsci7040035)
- Fisher et al. 2005, [doi:10.1111/j.1528-1167.2005.31405.x](https://doi.org/10.1111/j.1528-1167.2005.31405.x); Harding et al. 2005, [doi:10.1111/j.1528-1167.2005.31305.x](https://doi.org/10.1111/j.1528-1167.2005.31305.x); Fisher et al. 2022, [doi:10.1111/epi.17175](https://doi.org/10.1111/epi.17175)
- [ITU-R BT.1702](https://www.itu.int/rec/R-REC-BT.1702/en); [WCAG 2.2, 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html)
- Ladouce et al. 2022, [doi:10.1038/s41598-022-12733-0](https://doi.org/10.1038/s41598-022-12733-0); Chang et al. 2014, [doi:10.1016/j.clinph.2013.11.016](https://doi.org/10.1016/j.clinph.2013.11.016); Ming et al. 2023, [doi:10.1088/1741-2552/acb50e](https://doi.org/10.1088/1741-2552/acb50e); Azadi Moghadam and Maleki 2023, [doi:10.3389/fnhum.2023.1248474](https://doi.org/10.3389/fnhum.2023.1248474); Dehais et al. 2024, textured burst codes on dry electrodes, [doi:10.1088/1741-2552/ad8ef7](https://doi.org/10.1088/1741-2552/ad8ef7); Cabrera Castillos et al. 2023, [doi:10.1016/j.neuroimage.2023.120446](https://doi.org/10.1016/j.neuroimage.2023.120446)

### Hardware, regulation, patents

- TI [ADS1299](https://www.ti.com/product/ADS1299); Abu Haila et al. 2025, display timing, [PMC11875038](https://pmc.ncbi.nlm.nih.gov/articles/PMC11875038/); Xie et al. 2016, LED against LCD stimuli, [PMC5156793](https://pmc.ncbi.nlm.nih.gov/articles/PMC5156793/); Apple [QA1931](https://developer.apple.com/library/archive/qa/qa1931/_index.html) (BLE connection intervals); Camilleri et al. 2020, browser stimulus timing, [doi:10.5220/0010159400740083](https://doi.org/10.5220/0010159400740083)
- [21 CFR 890.3710](https://www.ecfr.gov/current/title-21/chapter-I/subchapter-H/part-890/subpart-D/section-890.3710); FDA De Novo DEN200046 (IpsiHand, 2021); CMS [LCD L33739](https://www.cms.gov/medicare-coverage-database/view/lcd.aspx?lcdid=33739) and [article A52469](https://www.cms.gov/medicare-coverage-database/view/article.aspx?articleid=52469); MDCG 2019-11 Rev.1
- [US 11,445,972](https://patents.google.com/patent/US11445972B2/en), [US 12,667,298](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/12667298)
- Flicker labels on web controls: [Accessify](https://github.com/brainsatplay/accessify) (archived)

---

© 2026 Luke Steuber. Built from public sources.
