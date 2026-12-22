// Run the kit's own FBCCA on real headband recordings exported by bench/export_for_kit.py.
// Usage: node bench/real-eeg.js <dir> <seconds | export tag such as 1.0s-h0.5> [channels comma-separated or -] [causal]
// Without history the kit filters only the window it is given. Exports made with history carry
// earlier samples that the kit uses to settle its filters (the history option), as a live decoder can.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fbccaScores, StreamingFilterBank, fbccaScoresFiltered } from '../src/decoder.js';

const [dir, which, chArg, mode] = process.argv.slice(2);
const causal = mode === 'causal';
const tag = /^\d+(\.\d+)?$/.test(which) ? `${which}s` : which;
const meta = JSON.parse(readFileSync(join(dir, `zhu-${tag}.json`), 'utf8'));
const buf = readFileSync(join(dir, `zhu-${tag}.f32`));
const history = meta.history || 0;
const data = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
const nCh = meta.channels.length, n = meta.n;
const pick = chArg && chArg !== '-' ? chArg.split(',').map((c) => meta.channels.indexOf(c)) : meta.channels.map((_, i) => i);
let off = 0;
const results = { dry: [], wet: [] };
for (const item of meta.items) {
  let correct = 0;
  for (const target of item.y) {
    const epoch = pick.map((c) => Array.from(data.subarray(off + c * n, off + (c + 1) * n)));
    let scores;
    if (causal) {
      // A running causal filter over the history and the window, as a live loop would apply it.
      const bands = new StreamingFilterBank(epoch.length, meta.fs, { lineHz: 50 }).push(epoch);
      scores = fbccaScoresFiltered(bands.map((b) => b.map((ch) => Array.from(ch.slice(history)))), meta.freqs, meta.fs);
    } else {
      scores = fbccaScores(epoch, meta.freqs, meta.fs, { lineHz: 50, history });
    }
    const best = scores.indexOf(Math.max(...scores));
    if (best === target) correct++;
    off += nCh * n;
  }
  results[item.electrode].push(correct / item.y.length);
}
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const out = {
  export: tag, historySamples: history, filtering: causal ? 'causal stream' : 'zero-phase', channels: pick.map((i) => meta.channels[i]),
  dry: { mean: mean(results.dry), ge90: results.dry.filter((v) => v >= 0.9).length, n: results.dry.length },
  wet: { mean: mean(results.wet), ge90: results.wet.filter((v) => v >= 0.9).length, n: results.wet.length },
};
console.log(JSON.stringify(out));
