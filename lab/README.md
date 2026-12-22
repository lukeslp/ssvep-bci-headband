# Acquisition and display plan

**Experimental planning.** The public browser simulator uses generated EEG. The command-line monitor below scores three-channel recordings independently of the browser controls.

A CSV recording should contain evenly sampled O1, Oz and O2 columns in microvolts. Extra columns are ignored. Supply the acquisition rate in hertz. Output includes the sample count, the decoder state and the first accepted frequency after a release. Keep recordings outside the repository.

```sh
node lab/monitor.mjs path/to/recording.csv 256
```

A proposed hardware session would begin with a posterior montage, verified reference and ground, board timestamps, contact checks and a calibrated display. Log raw samples locally, preserve the true sampling rate, and mark gaps or clock discontinuities before computing windows. A line containing `# gap` clears the sample window and pending vote. Plain CSV files without timing markers should be split at known interruptions. The monitor expects numerical, unquoted channel samples and stops on non-finite values.

Measure screen output and stimulus markers together with a photodiode before participant work. The physical evaluation should document screening and stop controls, repeat the task after reseating the headband, retain the participant’s existing access method, and measure both intentional selection and false activations during ordinary idle use. Physical hardware and participant outcomes are unverified in this edition.

## Optional BrainFlow intake

The acquisition script emits three channels in microvolts and reports the board sampling rate on standard error. Its default run is 30 seconds. A physical board requires a verified O1, Oz and O2 mapping and the acquisition arguments for that device. The SDK synthetic board supports a software-only rehearsal at 250 Hz.

```sh
python3 -m pip install brainflow
python3 lab/acquire.py --board-id=-1 --seconds 5 | node lab/monitor.mjs - 250
```

The monitor reports decoder decisions on the command line. Input rows stay in process memory when piped directly. The public browser workflow uses synthetic input. Any future hardware-driven control or visual stimulation requires separate integration and bench validation.
