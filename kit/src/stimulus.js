// Stimulus planning for SSVEP targets on a fixed-refresh display.
//
// Joint frequency-phase modulation (JFPM) and sampled sinusoidal stimulation:
//   Chen et al. 2015, PNAS 112(44):E6058, doi:10.1073/pnas.1508080112
//   Manyakov et al. 2013, J Neural Eng 10:036011 (sampled sinusoidal stimulation)
// Sampled sinusoids let any frequency below refresh/2 be shown on a 60 Hz
// screen, instead of only refresh/k frequencies from on/off frame counting.

// Frequency and phase for each of n targets, JFPM style.
export function jfpmPlan(n, { f0 = 8, df = 0.2, phi0 = 0, dphi = 0.35 * Math.PI } = {}) {
  return Array.from({ length: n }, (_, i) => ({
    index: i,
    freq: +(f0 + i * df).toFixed(6),
    phase: (phi0 + i * dphi) % (2 * Math.PI),
  }));
}

// Luminance in [0, 1] for frame k. Amplitude below 1 lowers contrast, which
// reduces visual fatigue at some cost in signal; see the report's safety section.
export function luminance(frame, refreshHz, freq, phase = 0, amplitude = 1) {
  const s = Math.sin((2 * Math.PI * freq * frame) / refreshHz + phase);
  return 0.5 + 0.5 * amplitude * s;
}

export function luminanceSequence(nFrames, refreshHz, freq, phase = 0, amplitude = 1) {
  const out = new Float64Array(nFrames);
  for (let k = 0; k < nFrames; k++) out[k] = luminance(k, refreshHz, freq, phase, amplitude);
  return out;
}

// Problems with a frequency plan for a given display, as plain messages.
export function checkPlan(plan, refreshHz) {
  const issues = [];
  const freqs = plan.map((t) => t.freq).sort((a, b) => a - b);
  const lo = freqs[0];
  const hi = freqs[freqs.length - 1];
  if (hi >= refreshHz / 2) issues.push(`highest frequency ${hi} Hz is at or above half the refresh rate (${refreshHz / 2} Hz)`);
  if (hi >= 2 * lo) issues.push(`plan spans an octave or more (${lo} to ${hi} Hz), so some second harmonics land on other targets' fundamentals`);
  for (let i = 1; i < freqs.length; i++) {
    if (freqs[i] - freqs[i - 1] < 0.1) issues.push(`targets at ${freqs[i - 1]} and ${freqs[i]} Hz are closer than 0.1 Hz`);
  }
  const risky = freqs.filter((f) => f >= 15 && f <= 25);
  if (risky.length) issues.push(`${risky.length} target(s) between 15 and 25 Hz, the band of highest photosensitive risk; screen participants and limit stimulus area`);
  return issues;
}

// Magnitude of the DFT of a sequence at one frequency (used to verify that a
// rendered luminance sequence carries the intended frequency).
export function dftMagnitude(seq, sampleHz, freq) {
  let re = 0, im = 0, mean = 0;
  for (let k = 0; k < seq.length; k++) mean += seq[k];
  mean /= seq.length;
  for (let k = 0; k < seq.length; k++) {
    const a = (2 * Math.PI * freq * k) / sampleHz;
    re += (seq[k] - mean) * Math.cos(a);
    im -= (seq[k] - mean) * Math.sin(a);
  }
  return (2 * Math.hypot(re, im)) / seq.length;
}
