import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  canonicalCorrelations, referenceSignals, filtfilt, bandpassSections,
  fbccaScores, ccaScores, decide, itrBitsPerMinute,
  StreamingFilterBank, fbccaScoresFiltered,
} from '../src/decoder.js';
import { jfpmPlan, luminanceSequence, checkPlan, dftMagnitude } from '../src/stimulus.js';
import { assignCodes, planHints, selectionsNeeded, spatialGroups } from '../src/hints.js';
import { synthEpoch, rng, gaussian } from '../src/synth.js';

test('CCA is 1 for a signal inside the reference space', () => {
  const fs = 250, n = 250;
  const refs = referenceSignals(10, fs, n, 2);
  const x = [Float64Array.from(refs[0], (v, i) => 0.7 * v + 0.2 * refs[1][i])];
  const [rho] = canonicalCorrelations(x, refs);
  assert.ok(Math.abs(rho - 1) < 1e-9, `rho=${rho}`);
});

test('CCA is small for independent noise', () => {
  const rand = rng(7);
  const n = 2000;
  const x = [Float64Array.from({ length: n }, () => gaussian(rand))];
  const y = [Float64Array.from({ length: n }, () => gaussian(rand))];
  const [rho] = canonicalCorrelations(x, y);
  assert.ok(rho < 0.08, `rho=${rho}`);
});

test('CCA matches the closed form for one column against one column', () => {
  const rand = rng(3);
  const n = 500;
  const a = Float64Array.from({ length: n }, () => gaussian(rand));
  const b = Float64Array.from(a, (v) => 0.6 * v + 0.8 * gaussian(rand));
  const mean = (v) => v.reduce((s, x) => s + x, 0) / v.length;
  const ma = mean(a), mb = mean(b);
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; }
  const pearson = Math.abs(sab / Math.sqrt(saa * sbb));
  const [rho] = canonicalCorrelations([a], [b]);
  assert.ok(Math.abs(rho - pearson) < 1e-9);
});

test('band-pass keeps in-band and removes out-of-band sinusoids', () => {
  const fs = 250, n = 1000;
  const sin = (f) => Float64Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * f * i) / fs));
  const secs = bandpassSections(8, 88, fs);
  const amp = (x) => Math.sqrt(2 * x.slice(200, 800).reduce((s, v) => s + v * v, 0) / 600);
  assert.ok(Math.abs(amp(filtfilt(sin(20), secs)) - 1) < 0.02);
  assert.ok(amp(filtfilt(sin(2), secs)) < 0.01);
  assert.ok(amp(filtfilt(sin(115), secs)) < 0.05);
});

test('a sampled sinusoid on a 60 Hz screen carries the intended frequency', () => {
  const seq = luminanceSequence(600, 60, 8.2); // 10 s
  const at = dftMagnitude(seq, 60, 8.2);
  for (const f of [8.0, 8.4, 9.2, 16.4]) assert.ok(dftMagnitude(seq, 60, f) < at / 10, `leak at ${f}`);
  assert.ok(Math.abs(at - 0.5) < 0.01, `amplitude ${at}`);
});

test('JFPM 40-target plan matches Chen 2015 and flags the photosensitive band', () => {
  const plan = jfpmPlan(40);
  assert.equal(plan[0].freq, 8);
  assert.equal(plan[39].freq, 15.8);
  const issues = checkPlan(plan, 60);
  assert.ok(issues.some((s) => s.includes('15 and 25 Hz')));
  assert.ok(!issues.some((s) => s.includes('octave')));
  assert.ok(checkPlan(jfpmPlan(40, { f0: 8, df: 0.25 }), 60).some((s) => s.includes('octave')));
});

test('adjacent controls get distant codes', () => {
  const row = Array.from({ length: 12 }, (_, i) => ({ id: `b${i}`, x: i * 60, y: 0 }));
  const codes = assignCodes(row, 12);
  assert.equal(new Set(codes).size, 12);
  let minGap = Infinity;
  for (let i = 1; i < codes.length; i++) minGap = Math.min(minGap, Math.abs(codes[i] - codes[i - 1]));
  assert.ok(minGap >= 3, `adjacent code gap ${minGap}`);
});

test('more controls than codes forces a group stage with every control covered once', () => {
  const rand = rng(11);
  const controls = Array.from({ length: 140 }, (_, i) => ({ id: `c${i}`, x: rand() * 1600, y: rand() * 1000 }));
  const plan = planHints(controls, 12);
  assert.equal(plan.stage, 'group');
  assert.equal(plan.hints.length, 12);
  const covered = plan.hints.flatMap((h) => h.members.map((m) => m.id));
  assert.equal(covered.length, 140);
  assert.equal(new Set(covered).size, 140);
  assert.equal(selectionsNeeded(140, 12), 2);
  assert.equal(spatialGroups(controls, 12).length, 12);
});

test('CCA and FBCCA pick the right target on a synthetic epoch', () => {
  const freqs = Array.from({ length: 12 }, (_, i) => 9.25 + 0.5 * i);
  const ep = synthEpoch({ freq: freqs[5], seconds: 2, snrDb: -5, seed: 42 });
  const s = fbccaScores(ep, freqs, 250);
  assert.equal(decide(s).index, 5);
  const c = ccaScores(ep, freqs, 250);
  assert.equal(decide(c).index, 5);
});

test('Wolpaw ITR matches hand calculation', () => {
  // 40 targets, 100 percent, 1.5 s per selection: log2(40) * 40 = 212.88 bits/min
  assert.ok(Math.abs(itrBitsPerMinute(40, 1, 1.5) - Math.log2(40) * 40) < 1e-9);
  assert.equal(itrBitsPerMinute(4, 0.25, 1), 0);
});

test('filter history settles a large drift before the scored window', () => {
  const freqs = Array.from({ length: 12 }, (_, i) => 9.25 + 0.5 * i);
  const hist = 125;
  const ep = synthEpoch({ freq: freqs[7], seconds: 1.5, snrDb: -5, seed: 7 });
  // Dry-contact style drift: a 400-unit ramp and offset across the buffer.
  const drifted = ep.map((ch) => ch.map((v, i) => v + 2000 + 400 * (i / ch.length)));
  const s = fbccaScores(drifted, freqs, 250, { history: hist });
  assert.equal(s.length, 12);
  assert.equal(decide(s).index, 7);
  const c = ccaScores(drifted, freqs, 250, { history: hist });
  assert.equal(decide(c).index, 7);
});

test('streaming filter bank gives the same output in chunks as in one pass', () => {
  const ep = synthEpoch({ freq: 11.25, seconds: 2, snrDb: -5, seed: 3 });
  const whole = new StreamingFilterBank(ep.length, 250).push(ep);
  const fb = new StreamingFilterBank(ep.length, 250);
  const parts = [fb.push(ep.map((ch) => ch.slice(0, 137))), fb.push(ep.map((ch) => ch.slice(137)))];
  for (let m = 0; m < whole.length; m++) {
    for (let c = 0; c < ep.length; c++) {
      const joined = [...parts[0][m][c], ...parts[1][m][c]];
      const maxErr = Math.max(...joined.map((v, i) => Math.abs(v - whole[m][c][i])));
      assert.ok(maxErr < 1e-9, `band ${m} channel ${c} differs by ${maxErr}`);
    }
  }
});

test('streaming path picks the target on a drifting stream', () => {
  const freqs = Array.from({ length: 12 }, (_, i) => 9.25 + 0.5 * i);
  const ep = synthEpoch({ freq: freqs[4], seconds: 2, snrDb: -5, seed: 11 });
  const drifted = ep.map((ch) => ch.map((v, i) => v + 2000 + 400 * (i / ch.length)));
  const bands = new StreamingFilterBank(drifted.length, 250).push(drifted);
  const last = bands.map((band) => band.map((ch) => Array.from(ch.slice(-250))));
  assert.equal(decide(fbccaScoresFiltered(last, freqs, 250)).index, 4);
});

test('streaming filter survives an empty first chunk and resets cleanly', () => {
  const bank = new StreamingFilterBank(1, 250);
  bank.push([new Float64Array(0)]);
  const rand = rng(21);
  const x = Float64Array.from({ length: 500 }, (_, i) => 30000 + 5 * Math.sin((2 * Math.PI * 12 * i) / 250) + gaussian(rand));
  const a = bank.push([x]);
  assert.ok(a.every((band) => band[0].every(Number.isFinite)), 'no NaN after an empty first chunk');
  bank.reset();
  const fresh = new StreamingFilterBank(1, 250);
  const b = bank.push([x]), c = fresh.push([x]);
  for (let m = 0; m < b.length; m++) for (let i = 0; i < x.length; i++) assert.equal(b[m][0][i], c[m][0][i]);
});
