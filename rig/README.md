# Photodiode timing rig

This rig checks that a display really shows SSVEP flicker the way the decoder assumes: the right frequencies and phases, frame after frame, with nothing dropped. A photodiode taped over a corner patch of the screen reads the light 20,000 times a second. A browser page plays a test sequence on that patch, logs every frame it drew, then grades the recording against the Phase 0 gate in the report:

- every stimulus frequency within 0.01 Hz (standard run, about 90 seconds);
- no unexplained dropped frames in 10 minutes on the chosen display path (endurance run).

The rig is about $22 of parts. Everything except the hardware itself has been built and tested in simulation. See "What has been checked" at the end.

## Tests

From the repository root, use Node.js 24 and a C compiler (`cc`):

```bash
npm --prefix rig test
```

The suite uses simulated displays and a fake Pico, without downloads or hardware.

## Parts

Prices were checked on 2026-11-29. Digi-Key and Mouser block automated reads, so their prices come from search snippets and are marked unverified.

| Part | Choice | Price | Where |
|---|---|---|---|
| Microcontroller | Raspberry Pi Pico H (RP2040, headers already soldered), SC0917 | $5.00 | PiShop.us; Adafruit 5525 and SparkFun DEV-20172 also list it |
| Photodiode | Vishay BPW34 silicon PIN photodiode | about $1.06 to $1.37 (unverified) | Mouser 782-BPW34, Digi-Key 751-1015-ND; SparkFun PRT-09541 sells a BPW34 for $1.75 without naming the maker |
| Op-amp | Microchip MCP6002-I/P (dual, DIP-8, rail-to-rail, 1 MHz) | about $0.44 (unverified) | Digi-Key MCP6002-I/P-ND |
| Gain trimmer | Bourns 3362P-1-504LF, 500 kΩ | about $0.90 (unverified) | Digi-Key 3362P-504LF-ND |
| Resistors | 47 kΩ and 1 kΩ, 1/4 W | $0.10 each, or $0.75 a pack of 25 | SparkFun COM-30156 (47 kΩ); Adafruit 2786 (47 kΩ) and 4294 (1 kΩ) |
| Capacitors | 22 pF (C0G if possible), 10 nF, 100 nF ceramic | about $0.30 to $0.50 each | SparkFun COM-08571 (22 pF), COM-08375 (100 nF); 10 nF KEMET C320C103K5R5TA (unverified) |
| Breadboard | half size, 400 points | $4.95 | Adafruit 64 |
| Jumper wires | bundle | $4.95 | Adafruit 153 |
| USB cable | USB-C to Micro-B, data | $3.50 | Adafruit 3878 (or USB-A: SparkFun CAB-10215, $6.50) |
| Light shield | black electrical tape or a scrap of black foam | on hand | |

Order the Vishay part number. ams OSRAM sells a different part called "BPW 34". Its specifications are close, and the gain trimmer should cover the difference, but this circuit was sized for the Vishay part. A plain Pico ($3.95 to $4.00) works too if you solder headers. So does a Pico 2 (RP2350, $5), but the firmware's RP2350 path is untested. Don't use a Pico W or Pico 2 W: their GPIO23 belongs to the radio, and nothing here needs one.

## Build

![Schematic](hardware/schematic.svg)

The photodiode feeds a transimpedance amplifier. Light makes a current of a few microamps; the op-amp turns it into a voltage of up to 3.3 V, and the trimmer sets how many volts per microamp. A 1 kΩ resistor and a 10 nF capacitor filter out anything above about 16 kHz before the Pico's ADC reads it.

Connections:

| Net | Connects |
|---|---|
| 3.3 V | Pico pin 36 (3V3 OUT), MCP6002 pin 8, one side of the 100 nF |
| Ground | Pico pin 33 (AGND) and pin 38 (GND), MCP6002 pins 3, 4 and 5, the photodiode's anode, the other side of the 100 nF and of the 10 nF |
| Summing node | MCP6002 pin 2, the photodiode's cathode, one end of the 47 kΩ, one side of the 22 pF |
| Feedback | the 47 kΩ's other end to the trimmer (pin 1). Join trimmer pins 2 and 3; pin 3 goes to MCP6002 pin 1 |
| Output | MCP6002 pin 1, trimmer pin 3, the 22 pF's other side, one end of the 1 kΩ |
| ADC | the 1 kΩ's other end, the 10 nF, Pico pin 31 (GPIO26, ADC0) |
| Unused half | MCP6002 pin 5 to ground, pin 6 joined to pin 7 |

Steps:

1. Press the Pico H and the MCP6002 into the breadboard across the center gap. The notch on the op-amp marks pin 1's end.
2. Wire the table above. Put the 100 nF right across pins 8 and 4.
3. Solder the photodiode to a twisted pair of wires no longer than 30 cm. The input is a high-impedance node, so long or loose leads pick up mains hum.
4. Wrap the photodiode in black tape or seat it in black foam so only its face is open. Room light on the sensor shows up as 100 or 120 Hz flicker.
5. Plug the Pico into the computer.

To find the photodiode's polarity, use a multimeter's diode test in the dark. The anode is the lead on the red probe when it reads about 0.3 to 0.6 V. If the level on the page doesn't rise when you shine a light at the sensor, turn the photodiode around.

## Firmware

1. Install the Arduino IDE (version 2).
2. In Preferences, add this boards manager URL: `https://github.com/earlephilhower/arduino-pico/releases/download/global/package_rp2040_index.json`.
3. In the Boards Manager, install "Raspberry Pi Pico/RP2040/RP2350" by Earle F. Philhower, III.
4. Choose Tools, Board, Raspberry Pi Pico. Open `firmware/photodiode_rig/photodiode_rig.ino`; `rig_core.c` and `rig_core.h` sit in the same folder and build with it.
5. For the first upload, hold the BOOTSEL button while plugging the Pico in, then click Upload.

The LED stays on while the rig is idle and blinks four times a second while it streams. The firmware samples GPIO26 at 100 kHz with the ADC's own clock and DMA. It sums each five readings into one output sample and frames the samples into packets with a running index and a CRC. It answers pings with the reading count at the moment each ping arrived. The wire format is described at the top of `web/protocol.js`.

## Run a test

Serve the folder and open the page in Chrome or Edge on a computer (they support Web Serial):

```bash
# From the repository root:
python3 -m http.server 8765 --bind 127.0.0.1 --directory .
```

Then open <http://localhost:8765/rig/web/>.

1. Set up the display: a fixed refresh rate; variable refresh (G-Sync, FreeSync, Adaptive-Sync, ProMotion) off; auto-brightness, dimming, HDR, True Tone, Night Shift and motion smoothing off; a laptop on power. If you changed the refresh rate, restart the browser. Enter the rate the display is set to under "Display set to"; the test then fails if the browser draws at any other rate (browsers can quietly draw at 60 Hz on a 120 Hz screen).
2. Click **Connect sensor** and choose the Pico.
3. Click **Show the patch**. Tape the sensor over the white square, then turn the trimmer until the level sits between the two marks (60 to 85% of full scale). On a bright screen the top of the trimmer's range saturates the amplifier; the meter says so.
4. Click **Run the standard test**. The page goes full screen, plays the sequence under the sensor, and shows the results about 90 seconds later. Press Esc to stop. Run it at full contrast first, then again with **Flicker depth** set to the depth people will see (50% or 30%); the delivered-modulation check grades each run against its own depth.
5. Click **Run the endurance test** with 10 minutes. This is the other half of the gate.
6. Click **Save the capture** to keep the raw recording. To re-grade a saved capture later, run `node cli.js capture.json`.

To test a phone, tablet, another computer or an overlay window: plug the sensor into a computer and choose **Record only** there. Run **Stimulus only** on the device under test, then open its saved frame log on the recording computer. Latency needs both on one page, so this path doesn't measure it.

- Make one recording per test. The page pairs a recording with one frame log, and refuses a frame log whose test did not run while the recording did. The two devices' clocks must agree within two minutes.
- If the sensor comes unplugged during a test, the flicker stops at once. If it comes unplugged during a recording, even briefly, the recording is discarded.

With no sensor, **Demo with a simulated display** plays the real test on this screen and grades the light a simulated OLED, slow LCD, PWM-dimmed LCD or variable-refresh display would emit. From the command line, `node cli.js --demo lcd60` does the same.

Warning: the patch flickers at up to half the refresh rate. Don't run the test near anyone with photosensitive epilepsy or migraine. The sensor covers the patch during the test; look away from the screen.

## What the test measures

The sequence, in order:

1. Black and white seconds set the levels.
2. A 17-step gray ramp measures the luminance response (gamma).
3. Ten seconds of flipping the patch on every frame give the refresh period, timing jitter and missed refreshes at idle.
4. Four seconds of flipping include three deliberate stalls of the page's main thread. This is the positive control.
5. Each of the twelve targets plays as a sampled sinusoid (9.25 to 14.75 Hz) for 2.5 seconds.
6. Twenty white flashes at irregular gaps measure onset jitter and frame-to-light latency.
7. Ten seconds of flipping under load: the full 12-target layout redraws every frame at low contrast while the kit's FBCCA decoder runs in a worker.
8. A final white segment measures brightness drift.

| Check | Pass | Why |
|---|---|---|
| Stimulus frequencies | within 0.01 Hz | The report's gate. At 15 Hz, 0.01 Hz is 0.07%. |
| Missed frames, idle and under load | zero events | One missed frame shifts the stimulus phase by 360° × f / refresh (72° at 12 Hz on 60 Hz), and JFPM phase codes sit 63 to 90° apart. |
| Positive control | all three stalls caught | If the rig misses a dropped frame it caused itself, nothing else it says counts. |
| Onset jitter | every flash within 1 ms of the median | Template decoders need each trial to start at the same time relative to the light. |
| Stimulus phases | residual SD under 10° after one common delay | A delay shared by all targets is harmless. Different delays per target blur phase codes. |
| Refresh timing jitter | SD under 0.25 ms | A fixed-rate display is far below this. More than 2% of intervals off the frame grid means variable refresh is on, and phase, onset and latency are then withheld. |
| Refresh rate | page's estimate within 0.05% | Otherwise every frequency is scaled by the error. |
| Delivered modulation | every target at least 80% of what the display's own response predicts | The prediction is the fundamental that the measured gray-level response gives a sinusoid at the depth the run drew, times the sample-and-hold loss. Slow or overdriven pixels deliver less, and a panel can pass every timing check while doing so ([Hallum and Cloherty 2021](https://doi.org/10.1371/journal.pone.0248180)). |
| Steady white stays steady | under 1% flicker below 30 Hz | Light modulation near a multiple of the 100 kHz sample rate folds straight into the stimulus band, and no filter after the ADC can remove it. Neither can room light or interference. |
| Drawing at the display's rate | within 1% of the rate you enter | Catches a browser drawing at 60 Hz on a 120 Hz display. |
| Sample timing | no ADC FIFO overflow | The firmware flags one if it ever happens. A lost reading would shift every later sample time. |
| Brightness drift | under 3% | Auto-brightness, dimming, True Tone or Night Shift is on. True Tone and Night Shift change the white point, and the photodiode's color response turns that into a brightness change. |
| Sensor level | white between 15% and 97% of full scale | Too low is noisy; at full scale it saturates. |
| PWM, room light, gamma, rise and fall, latency | reported | They explain results. Frame-to-light latency is a constant that software corrects. |

Why measure instead of trusting the browser: the one published browser test I found (Camilleri et al. 2020, [doi:10.5220/0010159400740083](https://doi.org/10.5220/0010159400740083)) pointed a tachometer at CSS and WebGL square-wave stimuli in Chrome and Firefox on one 60 Hz monitor. Mean frequency came within about 0.011 Hz of target at five frequencies, averaged over 12 minutes each. An average cannot show a dropped frame or a phase slip, and its worst case (10.5 Hz) would miss the 0.01 Hz gate here.

How the analysis works:

- **Missed frames.** Flipping the patch on every callback means each missed vsync, whether the page saw it or the compositor dropped the frame silently, removes one or two light transitions. The analyzer times every transition and fits them to a frame grid. Each gap longer than one frame is an event. It also says whether the page itself noticed the event. One frame the compositor drops removes two transitions, the same as two dropped frames, so the count of missed refreshes is approximate; the count of events is exact.
- **Coverage.** The transitions must run from a segment's first frame to its last. A gap of more than a quarter second, or a dark start or end, means the sensor lost the light or the display froze. The segment then fails as "light lost", because the rig cannot vouch for what it did not see. The detector's threshold is set locally, so a panel that dims still registers, though the drift check fails it.
- **Frequency and phase.** Each target is fitted on one value per frame (the mean light in that frame), with three harmonics, by least squares on the frequency. In per-frame terms, a sampled sinusoid through the display's gray-level response is exactly a sum of harmonics, so the fit has no model error. On a 60 Hz screen, fitting the raw trace instead was biased by 1 to 3 mHz: the third harmonic's image sits 1 Hz from the target. The phase is compared with an ideal sample-and-hold display, which lags half a frame.
- **Frame mapping.** Each toggle segment is timed from its own first callback. If the white opening disagrees (it was shown late), the page says so.
- **Latency.** The page's clock is put on the sensor's clock through ping round trips, using the fastest third of the pings. Each ping pins the clock offset to within half its own round trip, so the reported uncertainty is half the slowest round trip among those pings, typically 0.5 to 1 ms.

## Files

| Path | What it is |
|---|---|
| `hardware/schematic.svg` | The circuit |
| `firmware/photodiode_rig/` | Arduino sketch (`photodiode_rig.ino`, hardware glue) and `rig_core.c/.h` (framing, CRC, decimation, output queue, commands) |
| `firmware/test/` | Host tests for the core (`test_core.c`) and the byte stream the page parser is tested against (`emit_stream.c`) |
| `web/index.html`, `web/app.js` | The page: Web Serial, full-screen stimulus, frame log, results |
| `web/plan.js` | Test sequences (standard and endurance) |
| `web/analyze.js`, `web/dsp.js`, `web/framelog.js` | The analyzer |
| `web/protocol.js` | Packet parser, sample store, file encoding |
| `web/simulate.js` | Simulated displays and sensor, for tests and the demo |
| `web/load-worker.js` | Decoder load for the "under load" segments |
| `cli.js` | Re-grade a saved capture, or grade a simulated display |
| `test/rig.test.js` | 30 tests of the protocol, plan, simulator and analyzer: `npm test` (needs Node; the firmware cross-check also needs a C compiler) |
| `test/page.test.js`, `test-support/` | 15 tests of the page itself, run against a fake Pico on a fake USB port with a virtual clock (`page-harness.mjs`, `page-scenarios.mjs`) |

## What has been checked

- **Firmware core.** It compiles cleanly with `-Wall -Wextra -Wpedantic -Wconversion` and passes host tests: CRC check value, sums and indices across a lost run of readings, the queue dropping and flagging, ping replies jumping the queue only between packets, and the packet layouts.
- **Protocol.** The C core's output, drained in uneven chunks, is parsed by the page's JavaScript, and every sample matches. A corrupted byte costs exactly one packet.
- **Analyzer**, on simulated captures:
  - On a 240 Hz OLED it recovers the refresh rate within 0.001 Hz, stimulus frequencies within 0.5 mHz (also at 60 and 50 Hz), phases within 1°, gamma within 0.05, latency within 0.3 ms and rise times within 0.08 ms.
  - On a slow 60 Hz LCD, the delivered modulation matches first-order pixel theory within 3%.
  - At half depth it grades the flicker against what the measured gray-level response predicts for that depth, so a healthy display still passes.
  - It counts injected missed frames exactly and says which ones the page could see.
  - It catches all three deliberate stalls.
  - It flags a 59.94 Hz display that the page assumed was 60 Hz, backlight PWM, variable refresh, saturation, drift, room light and gaps in the data.
  - It flags light modulation at 100,010 Hz, which folds to 10 Hz at the sample rate.
  - It fails, rather than passes, a run where the light is lost partway.
  - It keeps its timing when a bright page sits under the sensor before the test, when the white opening is shown late, and when the first packet is lost.
  - Its latency stays within its stated bound when the two USB directions have different delays.
- **Independent review.** A separate reviewer, working from the code and its own hand-built captures rather than this simulator, found eight defects. All are fixed, each with a regression test, and the three main ones were checked by putting the bug back and watching the test fail.
- **Second review, of the page.** A reviewer ran `web/app.js` unmodified against a fake Pico and found seven defects in how the page handles the sensor, plus smaller ones. An old recording could be paired with a new frame log and pass. A recording survived an unplug and reconnect with a hole in it. The level could not be seen while the white patch was up, and unplugging just after a test lost the results. All are fixed. The reviewer's harness is now part of the suite, and 13 of its 15 tests fail when the old page code is put back.
- **Page.** It ran end to end in headless Chrome: the real test sequence on the browser's real frame clock, then simulated light, analysis and the results view, with no script errors. Screenshots were checked in light and dark mode. Its sensor path runs in Node against the fake Pico: connect, test, record on one device and play on another, unplug at each stage, a device that never answers, and damaged files.
- **SDK calls.** The calls the sketch makes into the pico-sdk and the arduino-pico core were checked by name and signature against their published source: `Serial.availableForWrite()`, the ADC FIFO and DMA calls, `DREQ_ADC`, the RP2350 transfer-count mode bits and the board macros.

Not yet checked:

- **No rig has been built.** The firmware has not been compiled for the Pico. Compiling for the board requires the Pico toolchain described above; compile fixes may be needed on the first build. The page's Web Serial path has therefore never run against a real device or in a real browser's serial stack. It is tested against a fake Pico that speaks the real packet format, which checks the page's logic but not Chrome's behavior or the firmware's timing.
- **The photocurrent is an estimate.** About 6 µA for a 250 cd/m² white patch comes from datasheet figures, not a measurement. The trimmer covers roughly 4 to 50 µA at 70% of full scale. On a brighter screen, use a smaller fixed resistor; on a dimmer one, raise the display brightness.
- **One photodiode sees one spot.** Tearing, and compositing that differs elsewhere on the screen, won't show. For an overlay, put the patch where the flicker hints will be.
- **Targets at different heights light up at different times.** The panel scans top to bottom, so a target near the bottom lags one near the top by up to a frame. Template decoders (TRCA, TDCA) learn each target's delay. A training-free decoder that used phase would need to correct by height (frame period × height fraction). The rig measures one position.
- **Gamma is approximate.** The RP2040's ADC has known small nonlinearities. Averaging lowers the noise but not that error. Timing measurements are unaffected.
- **The test covers the browser canvas path.** A native renderer needs to play the same sequence and write the same frame log.

Later, in Phase 1, the same front end can feed a spare EEG or auxiliary input. Each trial's onset is then marked on the EEG clock itself, as the report's design calls for.

## License

I license this code and documentation under [MIT](../LICENSE).
