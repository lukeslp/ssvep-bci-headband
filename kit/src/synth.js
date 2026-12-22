// Synthetic SSVEP epochs for testing the pipeline end to end.
// This checks that code does what it claims. It says nothing about how well
// the system will work on real people; only recorded EEG can do that.

export function rng(seed) {
  // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gaussian(rand) {
  let u = 0;
  while (u === 0) u = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

// Approximate pink (1/f) noise: sum of AR(1) processes with spread time constants.
function pinkNoise(n, rand) {
  const poles = [0.997, 0.985, 0.95, 0.85, 0.6];
  const gains = [0.25, 0.3, 0.35, 0.4, 0.5];
  const state = new Float64Array(poles.length);
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let p = 0; p < poles.length; p++) {
      state[p] = poles[p] * state[p] + gaussian(rand) * gains[p] * Math.sqrt(1 - poles[p] * poles[p]);
      s += state[p];
    }
    out[i] = s + 0.3 * gaussian(rand);
  }
  return out;
}

function rms(x) {
  let s = 0;
  for (let i = 0; i < x.length; i++) s += x[i] * x[i];
  return Math.sqrt(s / x.length);
}

// One epoch: channels x samples.
// snrDb compares SSVEP power to broadband background power per channel.
// freq = null makes an idle epoch (background only).
export function synthEpoch({
  freq,
  phase = 0,
  fs = 250,
  seconds = 1,
  nChannels = 3,
  snrDb = -10,
  latency = 0.14,
  lineHz = 60,
  seed = 1,
}) {
  const rand = rng(seed);
  const n = Math.round(fs * seconds);
  const harmonicAmp = [1, 0.55, 0.3, 0.15, 0.08];
  // Shared background (volume conduction) plus a per-channel part.
  const common = pinkNoise(n, rand);
  const alphaF = 9.5 + rand() * 2;
  const alphaPhase = rand() * 2 * Math.PI;
  const epoch = [];
  for (let c = 0; c < nChannels; c++) {
    const own = pinkNoise(n, rand);
    const bg = new Float64Array(n);
    const chPhase = (c - (nChannels - 1) / 2) * 0.25;
    const chGain = 1 - 0.15 * Math.abs(c - (nChannels - 1) / 2);
    for (let i = 0; i < n; i++) {
      const t = i / fs;
      const alphaEnv = 0.6 + 0.4 * Math.sin(2 * Math.PI * 0.7 * t + c);
      bg[i] = 0.7 * common[i] + 0.7 * own[i] +
        0.8 * alphaEnv * Math.sin(2 * Math.PI * alphaF * t + alphaPhase + 0.1 * c) +
        (lineHz ? 0.5 * Math.sin(2 * Math.PI * lineHz * t + 0.3) : 0);
    }
    const ch = Float64Array.from(bg);
    if (freq != null) {
      const sig = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        const t = i / fs - latency;
        let s = 0;
        for (let h = 0; h < harmonicAmp.length; h++) {
          s += harmonicAmp[h] * Math.sin(2 * Math.PI * (h + 1) * freq * t + (h + 1) * phase + chPhase * (h + 1));
        }
        sig[i] = chGain * s;
      }
      const scale = (rms(bg) / rms(sig)) * Math.pow(10, snrDb / 20);
      for (let i = 0; i < n; i++) ch[i] += scale * sig[i];
    }
    epoch.push(ch);
  }
  return epoch;
}
