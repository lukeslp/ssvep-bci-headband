// Synthetic benchmark: CCA vs FBCCA, window length, channel count, and an
// idle-rejection threshold. Synthetic data checks the pipeline and shows
// trends; it does not predict accuracy on real heads.
import { writeFileSync, mkdirSync } from 'node:fs';
import { ccaScores, fbccaScores, decide, itrBitsPerMinute } from '../src/decoder.js';
import { synthEpoch } from '../src/synth.js';

const fs = 250;
const freqs = Array.from({ length: 12 }, (_, i) => +(9.25 + 0.5 * i).toFixed(2));
const windows = [0.5, 1, 2];
const snrs = [-16, -12, -8];
const channelCounts = [3, 8];
const reps = 8;
const gazeShift = 0.5;

function accuracy(method, seconds, snrDb, nChannels) {
  let correct = 0, total = 0;
  for (let k = 0; k < freqs.length; k++) {
    for (let r = 0; r < reps; r++) {
      const ep = synthEpoch({ freq: freqs[k], seconds, snrDb, nChannels, seed: 1000 * k + r + 1 });
      const s = method === 'fbcca' ? fbccaScores(ep, freqs, fs) : ccaScores(ep, freqs, fs);
      if (decide(s).best === k) correct++;
      total++;
    }
  }
  return correct / total;
}

const rows = [];
for (const nCh of channelCounts) {
  for (const snr of snrs) {
    for (const w of windows) {
      const cca = accuracy('cca', w, snr, nCh);
      const fb = accuracy('fbcca', w, snr, nCh);
      rows.push({ nCh, snr, w, cca, fb, itr: itrBitsPerMinute(freqs.length, fb, w + gazeShift) });
    }
  }
}

// Idle rejection at 1 s, 3 channels, -8 dB: set the ratio threshold from
// idle epochs (background only), then measure how many real selections pass.
const idleRatios = [];
for (let r = 0; r < 400; r++) {
  const ep = synthEpoch({ freq: null, seconds: 1, nChannels: 3, seed: 50000 + r });
  idleRatios.push(decide(fbccaScores(ep, freqs, fs)).ratio);
}
idleRatios.sort((a, b) => a - b);
const selRatios = [];
for (let k = 0; k < freqs.length; k++) {
  for (let r = 0; r < 20; r++) {
    const ep = synthEpoch({ freq: freqs[k], seconds: 1, snrDb: -8, nChannels: 3, seed: 70000 + 100 * k + r });
    const d = decide(fbccaScores(ep, freqs, fs));
    selRatios.push({ ratio: d.ratio, correct: d.best === k });
  }
}
const idleRows = [0.95, 0.99].map((q) => {
  const thr = idleRatios[Math.floor(q * idleRatios.length)];
  const passed = selRatios.filter((s) => s.ratio >= thr);
  return { q, thr, accept: passed.length / selRatios.length, correct: passed.length ? passed.filter((s) => s.correct).length / passed.length : 0 };
});

const pct = (x) => `${(100 * x).toFixed(1)}%`;
let md = `# Synthetic benchmark\n\nGenerated ${new Date().toISOString().slice(0, 10)} by \`npm run bench\`. `;
md += `12 targets at ${freqs[0]} to ${freqs[freqs.length - 1]} Hz (0.5 Hz steps), ${fs} Hz sampling, ${reps} trials per target per cell, `;
md += `background of shared and per-channel 1/f noise, a drifting alpha rhythm and 60 Hz line noise. `;
md += `ITR assumes ${gazeShift} s for the gaze shift between selections.\n\n`;
md += `**Synthetic data checks that the code works and shows trends. It does not predict accuracy on real people.**\n\n`;
md += `| Channels | SNR (dB) | Window (s) | CCA | FBCCA | FBCCA ITR (bits/min) |\n|---:|---:|---:|---:|---:|---:|\n`;
for (const r of rows) md += `| ${r.nCh} | ${r.snr} | ${r.w} | ${pct(r.cca)} | ${pct(r.fb)} | ${r.itr.toFixed(1)} |\n`;
md += `\n## Idle rejection (3 channels, 1 s, -8 dB)\n\n`;
md += `Thresholds on the best-to-second score ratio, set from ${idleRatios.length} background-only epochs, applied to ${selRatios.length} real selections.\n\n`;
md += `| Idle epochs rejected | Ratio threshold | Selections accepted | Accepted selections correct |\n|---:|---:|---:|---:|\n`;
for (const r of idleRows) md += `| ${pct(r.q)} | ${r.thr.toFixed(3)} | ${pct(r.accept)} | ${pct(r.correct)} |\n`;
md += `\nA ratio rule alone is not an intent detector: a person who simply looks at a target produces a real SSVEP. See the report's interaction section for the arm, select, confirm design.\n`;

mkdirSync(new URL('../results/', import.meta.url), { recursive: true });
writeFileSync(new URL('../results/synthetic-benchmark.md', import.meta.url), md);
console.log(md);
