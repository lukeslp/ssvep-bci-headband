import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { crc16, PacketParser, SampleStore, encodeData, u16ToBase64, base64ToU16 } from '../web/protocol.js';
import { buildPlan, valueAt, segmentIndexAt, TARGETS_12 } from '../web/plan.js';
import { simulateRun, simulateCapture, idealFrameLog, DISPLAYS } from '../web/simulate.js';
import { analyzeCapture, detectTransitions } from '../web/analyze.js';
import { luminance } from '../../kit/src/stimulus.js';

const here = dirname(fileURLToPath(import.meta.url));
const verdict = (res, id) => res.verdicts.find((v) => v.id === id);

test('CRC-16/CCITT-FALSE check value', () => {
  assert.equal(crc16(new TextEncoder().encode('123456789')), 0x29b1);
});

test('parser decodes packets split at any byte boundary and resyncs after corruption', () => {
  const pkts = [];
  for (let p = 0; p < 50; p++) pkts.push(encodeData(p * 100, 0, Uint16Array.from({ length: 100 }, (_, i) => (p * 100 + i) * 3)));
  const all = new Uint8Array(pkts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of pkts) { all.set(p, o); o += p.length; }
  const bad = Uint8Array.from(all);
  bad[pkts[0].length * 10 + 50] ^= 0xff; // corrupt one byte inside packet 10
  for (const [bytes, wantPackets] of [[all, 50], [bad, 49]]) {
    const parser = new PacketParser();
    const store = new SampleStore();
    let i = 0, seed = 1;
    while (i < bytes.length) {
      seed = (seed * 1103515245 + 12345) >>> 0;
      const n = 1 + (seed >>> 16) % 97;
      for (const pk of parser.push(bytes.subarray(i, i + n))) if (pk.type === 'data') store.add(pk.first, pk.samples);
      i += n;
    }
    assert.equal(parser.stats.packets, wantPackets);
    const { samples, gaps } = store.toArray();
    assert.equal(samples.length, 5000);
    if (wantPackets === 50) {
      assert.equal(gaps.length, 0);
      for (let k = 0; k < 5000; k++) assert.equal(samples[k], k * 3);
    } else {
      assert.equal(parser.stats.crcErrors, 1);
      assert.deepEqual(gaps, [[1000, 100]]);
      assert.equal(samples[999], 999 * 3);
      assert.equal(samples[1100], 1100 * 3);
    }
  }
});

test('the firmware core and the page parser agree byte for byte', (t) => {
  const src = join(here, '..', 'firmware');
  const exe = join(mkdtempSync(join(tmpdir(), 'rig-')), 'emit');
  try {
    execFileSync('cc', ['-std=c99', '-O2', '-I', join(src, 'photodiode_rig'), '-o', exe, join(src, 'test', 'emit_stream.c'), join(src, 'photodiode_rig', 'rig_core.c')]);
  } catch {
    t.skip('no C compiler');
    return;
  }
  const bytes = execFileSync(exe, { maxBuffer: 1 << 24 });
  const parser = new PacketParser();
  const store = new SampleStore();
  const kinds = {};
  let pong = null, info = null, status = null;
  for (let i = 0; i < bytes.length; i += 333) {
    for (const pk of parser.push(bytes.subarray(i, i + 333))) {
      kinds[pk.type] = (kinds[pk.type] || 0) + 1;
      if (pk.type === 'data') store.add(pk.first, pk.samples);
      if (pk.type === 'pong') pong = pk;
      if (pk.type === 'info') info = pk;
      if (pk.type === 'status') status = pk;
    }
  }
  assert.equal(parser.stats.crcErrors, 0);
  assert.equal(parser.stats.skippedBytes, 0);
  assert.deepEqual(info && { decim: info.decim, adcRate: info.adcRate, perPacket: info.perPacket, board: info.board }, { decim: 5, adcRate: 100000, perPacket: 100, board: 'host-test' });
  assert.deepEqual(pong && { id: pong.id, raw: pong.raw }, { id: 42, raw: 31337 });
  // Raw readings 20003..21236 were lost, so output blocks 4000..4247 are missing.
  assert.deepEqual(status && { lost: status.lost, next: status.next }, { lost: 1234, next: 10000 });
  const { samples, gaps } = store.toArray();
  assert.deepEqual(gaps, [[4000, 248]]);
  const pattern = (i) => (i * 37 + Math.floor(i / 128)) & 0x0fff;
  for (let k = 0; k < samples.length; k++) {
    if (k >= 4000 && k < 4248) continue;
    let want = 0;
    for (let r = 0; r < 5; r++) want += pattern(5 * k + r);
    assert.equal(samples[k], want, `sample ${k}`);
  }
});

test('capture samples survive the base64 round trip', () => {
  const a = Uint16Array.from({ length: 70001 }, (_, i) => (i * 2654435761) & 0xffff);
  assert.deepEqual(base64ToU16(u16ToBase64(a)), a);
});

test('plan segments are contiguous and stimulus values match the kit', () => {
  for (const hz of [60, 59.94, 120, 144, 240]) {
    const plan = buildPlan('standard', hz);
    let f = 0;
    for (const s of plan.segments) {
      assert.equal(s.start, f);
      f += s.frames;
    }
    assert.equal(plan.totalFrames, f);
    assert.equal(segmentIndexAt(plan, f), -1);
    const stims = plan.segments.filter((s) => s.kind === 'stim');
    assert.equal(stims.length, 12);
    stims.forEach((s, j) => {
      assert.equal(s.freq, TARGETS_12[j].freq);
      for (const k of [0, 7, 100]) assert.equal(valueAt(plan, s, k), luminance(k, hz, s.freq, s.phase, 1));
    });
  }
  const end = buildPlan('endurance', 240);
  assert.equal(end.segments.find((s) => s.kind === 'load').frames, 240 * 600);
});

test('transition detector times a clean square wave to a few microseconds', () => {
  const fs = 20000, P = 1 / 240;
  const y = new Float32Array(fs);
  const edges = [];
  for (let n = 0; n < y.length; n++) {
    const t = n / fs;
    const k = Math.floor((t - 0.1) / P);
    y[n] = t < 0.1 ? 0 : k % 2 === 0 ? 1 : 0;
  }
  for (let k = 0; 0.1 + k * P < 0.95; k++) edges.push(0.1 + k * P);
  const det = detectTransitions(y, 0, y.length - 1000, P * fs);
  // Each edge falls between two samples, so interpolation can place it up to about half a
  // sample away.
  det.idx.slice(0, 50).forEach((ix, i) => assert.ok(Math.abs(ix / fs - edges[i]) <= 0.6 / fs, `edge ${i}`));
  assert.equal(det.dirs[0], 1);
});

test('OLED at 240 Hz: every check passes and the numbers match the simulated truth', () => {
  const cap = simulateRun('standard', DISPLAYS.oled240);
  const res = analyzeCapture(cap);
  assert.deepEqual(res.errors, []);
  for (const v of res.verdicts) assert.notEqual(v.status, 'fail', `${v.label}: ${v.value} ${v.detail}`);
  assert.equal(res.gate.status, 'pass');
  assert.ok(Math.abs(res.mapping.refreshHzPageClock - 240) < 0.001, `refresh ${res.mapping.refreshHzPageClock}`);
  assert.ok(res.stimSummary.maxAbsFreqErr < 0.0005, `freq err ${res.stimSummary.maxAbsFreqErr}`);
  assert.ok(res.stimSummary.phaseResidSdDeg < 1, `phase ${res.stimSummary.phaseResidSdDeg}`);
  assert.ok(Math.abs(res.gamma.gamma - 2.2) < 0.05, `gamma ${res.gamma.gamma}`);
  // Truth: latency + scanout of the patch row + time to half brightness (first-order rise).
  const { lat, scanFrac, P, display } = cap.truth;
  const tau = display.riseMs / 1000 / Math.log(9);
  const want = 1000 * (lat + scanFrac * P + tau * Math.log(2));
  assert.ok(Math.abs(res.flashes.latency.meanMs - want) < 0.3, `latency ${res.flashes.latency.meanMs} vs ${want}`);
  assert.ok(Math.abs(res.clock.ppm - 30) < 5, `ppm ${res.clock.ppm}`);
  assert.equal(res.toggles.find((t) => t.kind === 'control').stalls.filter((s) => s.detected).length, 3);
  assert.ok(Math.abs(res.response.riseMs - 0.25) < 0.08 && Math.abs(res.response.fallMs - 0.2) < 0.08, `rise ${res.response.riseMs} fall ${res.response.fallMs}`);
});

test('slow 60 Hz LCD: timing still exact, the panel lag shows as a common delay', () => {
  const res = analyzeCapture(simulateRun('standard', DISPLAYS.lcd60));
  assert.equal(res.gate.status, 'pass');
  assert.ok(Math.abs(res.mapping.refreshHzPageClock - 60) < 0.001);
  assert.ok(res.stimSummary.maxAbsFreqErr < 0.003);
  assert.ok(res.stimSummary.commonDelayMs > 0.3, `delay ${res.stimSummary.commonDelayMs}`);
  assert.ok(Math.abs(res.response.riseMs - 9) < 0.5 && Math.abs(res.response.fallMs - 5) < 0.5);
});

test('backlight PWM is found and does not break the frame timing', () => {
  const res = analyzeCapture(simulateRun('standard', DISPLAYS.lcd144pwm));
  assert.equal(verdict(res, 'pwm').status, 'warn');
  assert.ok(Math.abs(res.pwm.peakHz - 1250) < 5, `pwm ${res.pwm.peakHz}`);
  assert.equal(verdict(res, 'drops-toggle').status, 'pass');
  assert.equal(verdict(res, 'drops-load').status, 'pass');
  assert.equal(verdict(res, 'freq').status, 'pass');
});

test('missed frames are counted and attributed: page-visible vs compositor', () => {
  const plan = buildPlan('standard', 240);
  const tog = plan.segments.find((s) => s.kind === 'toggle');
  const load = plan.segments.find((s) => s.kind === 'load');
  // The page misses two vsyncs during the idle toggle...
  const log = idealFrameLog(plan, { skip: [tog.start + 500, tog.start + 1500] });
  // ...and the compositor drops three of its frames during the load segment.
  const idx = (f) => log.f.indexOf(f);
  const drops = [load.start + 300, load.start + 1100, load.start + 2000].map(idx);
  const res = analyzeCapture(simulateCapture(plan, log, { display: DISPLAYS.oled240, compositorDrops: drops }));
  const t = res.toggles.find((x) => x.kind === 'toggle');
  const l = res.toggles.find((x) => x.kind === 'load');
  assert.equal(t.eventCount, 2);
  assert.equal(t.invisibleToPage, 0);
  assert.equal(l.eventCount, 3);
  assert.equal(l.invisibleToPage, 3);
  assert.deepEqual(l.events.map((e) => e.frame), [load.start + 299, load.start + 1099, load.start + 1999]);
  assert.equal(verdict(res, 'drops-load').status, 'fail');
  assert.equal(res.gate.status, 'fail');
});

test('a wrong refresh assumption shows up as a frequency error', () => {
  // The display runs at 59.94 Hz but the page plans for 60.
  const res = analyzeCapture(simulateRun('standard', { ...DISPLAYS.lcd60, refreshHz: 59.94 }, { pageRefreshHz: 60 }));
  assert.equal(verdict(res, 'freq').status, 'fail');
  const s = res.stimuli[res.stimuli.length - 1];
  assert.ok(Math.abs(s.freqErr - s.freq * (59.94 / 60 - 1)) < 0.002, `err ${s.freqErr}`);
  assert.equal(verdict(res, 'refresh').status, 'warn');
});

test('variable refresh is called out and grid-based results are withheld', () => {
  const res = analyzeCapture(simulateRun('standard', DISPLAYS.vrr120));
  assert.equal(verdict(res, 'fixed').status, 'fail');
  for (const id of ['freq', 'phase', 'depth', 'onset', 'latency', 'drift', 'gamma']) assert.equal(verdict(res, id), undefined, id);
  assert.match(verdict(res, 'refresh').value, /^about /);
  assert.equal(res.gate.status, 'fail');
});

test('without pings there is no latency, and nothing else changes', () => {
  const res = analyzeCapture(simulateRun('standard', DISPLAYS.oled240, { pings: false }));
  assert.equal(res.flashes.latency, null);
  assert.equal(verdict(res, 'latency').value, 'not measured');
  assert.equal(res.gate.status, 'pass');
});

test('sensor saturation, brightness drift and room light are reported', () => {
  const sat = analyzeCapture(simulateRun('standard', DISPLAYS.oled240, { sensor: { rawWhite: 4300 } }));
  assert.equal(verdict(sat, 'signal').status, 'fail');
  const drift = analyzeCapture(simulateRun('standard', DISPLAYS.oled240, { driftFrac: -0.06 }));
  assert.equal(verdict(drift, 'drift').status, 'warn');
  const hum = analyzeCapture(simulateRun('standard', DISPLAYS.oled240, { sensor: { humRaw: 60, humHz: 100 } }));
  assert.equal(verdict(hum, 'hum').status, 'warn');
  assert.equal(hum.hum.hz, 100);
});

test('a short endurance run: gate needs 10 minutes and no drops', () => {
  const plan = buildPlan('endurance', 120, { minutes: 0.5 });
  const res = analyzeCapture(simulateCapture(plan, idealFrameLog(plan), { display: { ...DISPLAYS.oled240, refreshHz: 120 } }));
  assert.equal(verdict(res, 'drops-load').status, 'pass');
  assert.equal(res.gate.status, 'fail'); // 0.5 minutes is not 10
  assert.ok(Math.abs(res.gate.minutes - 0.5) < 0.01);
});

test('lost samples are flagged on the measurements they touch', () => {
  const cap = simulateRun('standard', DISPLAYS.oled240);
  const s3 = cap.plan.segments.find((s) => s.name === 'stim3');
  const n0 = Math.round((cap.truth.leadS + (s3.start + 100) / 240) * 20000);
  cap.gaps = [[n0, 400]];
  const res = analyzeCapture(cap);
  assert.equal(res.stimuli.find((s) => s.name === 'stim3').gap, true);
  assert.equal(res.stimuli.filter((s) => s.gap).length, 1);
});

test('missing pieces give errors, not exceptions', () => {
  assert.ok(analyzeCapture({ samples: new Uint16Array(10) }).errors.length);
  const cap = simulateRun('standard', DISPLAYS.oled240);
  const dark = analyzeCapture({ ...cap, samples: new Uint16Array(cap.samples.length).fill(300) });
  assert.match(dark.errors[0], /No light change/);
  assert.equal(dark.gate.status, 'fail');
});

test('a slow panel delivers less modulation than its static response predicts', () => {
  const slow = { ...DISPLAYS.lcd60, riseMs: 40, fallMs: 30 };
  const res = analyzeCapture(simulateRun('standard', slow));
  assert.equal(verdict(res, 'depth').status, 'warn');
  const lcd = analyzeCapture(simulateRun('standard', DISPLAYS.lcd60));
  assert.ok(res.stimSummary.minDepth < lcd.stimSummary.minDepth, `${res.stimSummary.minDepth} vs ${lcd.stimSummary.minDepth}`);
  // First-order pixel response, 9 ms 10-90% rise: about 0.93 of the static fundamental at 14.75 Hz.
  const tau = 9 / 1000 / Math.log(9);
  const want = 1 / Math.hypot(1, 2 * Math.PI * 14.75 * tau);
  assert.ok(Math.abs(lcd.stimSummary.minDepth - want) < 0.03, `${lcd.stimSummary.minDepth} vs ${want}`);
});

test('light modulation near the ADC rate aliases into the stimulus band and is caught', () => {
  // 100,010 Hz PWM folds to 10 Hz at the 100 kHz sample rate, inside the 9.25 to 14.75 Hz band.
  const res = analyzeCapture(simulateRun('standard', { ...DISPLAYS.oled240, pwmHz: 100010, pwmDepth: 0.3, pwmDuty: 0.5 }));
  assert.equal(verdict(res, 'steady').status, 'warn');
  assert.ok(Math.abs(res.steady.peakHz - 10) < 1.5, `peak ${res.steady.peakHz}`);
  const clean = analyzeCapture(simulateRun('standard', DISPLAYS.oled240));
  assert.equal(verdict(clean, 'steady'), undefined);
});

test('drawing below the display\'s set rate fails when the rate is given', () => {
  const plan120 = buildPlan('standard', 60, { intendedHz: 120 });
  const res = analyzeCapture(simulateCapture(plan120, idealFrameLog(plan120), { display: DISPLAYS.oled240 }));
  assert.equal(verdict(res, 'mode').status, 'fail');
  const plan60 = buildPlan('standard', 60, { intendedHz: 59.94 });
  const ok = analyzeCapture(simulateCapture(plan60, idealFrameLog(plan60), { display: DISPLAYS.oled240 }));
  assert.equal(verdict(ok, 'mode').status, 'pass');
});

test('an ADC FIFO overflow reported by the firmware fails the run', () => {
  const cap = simulateRun('standard', DISPLAYS.oled240);
  cap.meta = { packetFlags: { adcLost: 0, queueDrop: 0, fifoOver: 1 } };
  const res = analyzeCapture(cap);
  assert.equal(verdict(res, 'stream').status, 'fail');
  assert.equal(res.gate.status, 'fail');
});

test('lost light is a failure, never a pass: endurance and standard runs', () => {
  const plan = buildPlan('endurance', 120, { minutes: 1 });
  const log = idealFrameLog(plan);
  const disp = { ...DISPLAYS.oled240, refreshHz: 120 };
  const load = plan.segments.find((s) => s.kind === 'load');
  const tAt = (f) => 0.4 + f / 120;
  // The screen goes dark 40% of the way through the load segment and stays dark.
  const dark = analyzeCapture(simulateCapture(plan, log, { display: disp, lightLoss: { at: tAt(load.start + 0.4 * load.frames) } }));
  assert.equal(verdict(dark, 'drops-load').status, 'fail');
  assert.match(verdict(dark, 'drops-load').value, /light lost/);
  assert.equal(dark.gate.status, 'fail');
  // The panel dims to a quarter halfway through: transitions are still seen, but the gate fails on brightness.
  const dimmed = analyzeCapture(simulateCapture(plan, log, { display: disp, dim: { at: tAt(load.start + 0.5 * load.frames), to: 0.25 } }));
  const t = dimmed.toggles.find((x) => x.kind === 'load');
  assert.equal(t.lostLight, null);
  assert.equal(t.eventCount, 0);
  assert.equal(dimmed.gate.status, 'fail');
  // Standard run: only the first 2 s of the idle toggle is visible.
  const std = buildPlan('standard', 120);
  const tog = std.segments.find((s) => s.kind === 'toggle');
  const res = analyzeCapture(simulateCapture(std, idealFrameLog(std), { display: disp, lightLoss: { at: tAt(tog.start + 240) } }));
  assert.equal(verdict(res, 'drops-toggle').status, 'fail');
  assert.equal(res.gate.status, 'fail');
});

test('a bright page under the sensor before the test does not fool the anchor', () => {
  const plan = buildPlan('standard', 60);
  // Recording starts in the dark, the page lights the sensor for 3.6 s, then the test begins.
  const cap = simulateCapture(plan, idealFrameLog(plan), { display: DISPLAYS.lcd60, clock: { leadS: 7 }, uiBefore: { gray: 247, startS: 1, endsBeforeFirstFrameS: 2.4 }, pings: false });
  const res = analyzeCapture(cap);
  assert.deepEqual(res.errors, []);
  assert.equal(res.gate.status, 'pass', res.verdicts.filter((v) => v.status === 'fail').map((v) => v.label).join(', '));
});

test('a late white second no longer shifts the frame mapping, and is reported', () => {
  const plan = buildPlan('standard', 60);
  const white = plan.segments.find((s) => s.name === 'white');
  for (const k of [1, 2, 3]) {
    const log = idealFrameLog(plan);
    // The compositor drops the first k white frames, so white appears k frames late.
    const drops = Array.from({ length: k }, (_, j) => log.f.indexOf(white.start + j));
    const res = analyzeCapture(simulateCapture(plan, log, { display: DISPLAYS.oled240, compositorDrops: drops }));
    assert.equal(verdict(res, 'control').status, 'pass', `k=${k}`);
    assert.equal(verdict(res, 'onset').status, 'pass', `k=${k}`);
    assert.equal(verdict(res, 'phase').status, 'pass', `k=${k}`);
    assert.ok(res.warnings.some((w) => /shown late/.test(w)), `k=${k}: ${res.warnings.join(' | ')}`);
  }
});

test('the clock-sync bound holds when the two directions differ', () => {
  for (const [up, down] of [[[0.1, 0.0001], [0.3, 1.2]], [[0.2, 0.0001], [0.5, 1.8]], [[0.05, 0.0001], [0.25, 0.6]]]) {
    const cap = simulateRun('standard', DISPLAYS.oled240, { clock: { up, down } });
    const res = analyzeCapture(cap);
    const { lat, scanFrac, P, display } = cap.truth;
    const want = 1000 * (lat + scanFrac * P + (display.riseMs / 1000 / Math.log(9)) * Math.log(2));
    const err = Math.abs(res.flashes.latency.meanMs - want);
    assert.ok(err <= res.flashes.latency.uncertaintyMs, `error ${err.toFixed(3)} > bound ${res.flashes.latency.uncertaintyMs.toFixed(3)}`);
  }
});

test('a capture whose first packet was lost keeps its time base', () => {
  const cap = simulateRun('standard', DISPLAYS.oled240);
  const ref = analyzeCapture(cap).flashes.latency.meanMs;
  const res = analyzeCapture({ ...cap, samples: cap.samples.subarray(100), firstIndex: 100 });
  assert.ok(Math.abs(res.flashes.latency.meanMs - ref) < 0.05, `${res.flashes.latency.meanMs} vs ${ref}`);
});

test('slow backlight PWM spreads onsets and is named as the cause', () => {
  const res = analyzeCapture(simulateRun('standard', { ...DISPLAYS.lcd60, riseMs: 2, fallMs: 2, pwmHz: 240.7, pwmDepth: 1, pwmDuty: 0.5 }));
  const onset = verdict(res, 'onset');
  assert.notEqual(onset.status, 'fail', `${onset.value} ${onset.detail}`);
  if (onset.status === 'warn') assert.match(onset.detail, /PWM/);
});

test('frequency estimates stay unbiased on a 60 Hz and a 50 Hz display', () => {
  for (const hz of [60, 50]) {
    const res = analyzeCapture(simulateRun('standard', { ...DISPLAYS.oled240, refreshHz: hz }));
    assert.ok(res.stimSummary.maxAbsFreqErr < 0.0005, `${hz} Hz: ${1000 * res.stimSummary.maxAbsFreqErr} mHz`);
  }
});

test('reduced-depth flicker is graded against its own expected modulation', () => {
  for (const amp of [0.5, 0.3]) {
    const res = analyzeCapture(simulateRun('standard', DISPLAYS.oled240, { planOverrides: { stimAmp: amp } }));
    assert.equal(res.gate.status, 'pass', `depth ${amp}`);
    assert.ok(Math.abs(res.stimSummary.minDepth - 1) < 0.05, `depth ${amp}: ${res.stimSummary.minDepth}`);
    assert.ok(res.stimSummary.maxAbsFreqErr < 0.0005, `depth ${amp}: ${res.stimSummary.maxAbsFreqErr}`);
    // The delivered fundamental shrinks with depth, so it is the ratio that must hold, not the size.
    assert.ok(res.stimuli[0].amp < 0.5 * amp + 0.05, `depth ${amp}: amplitude ${res.stimuli[0].amp}`);
  }
});

test('sample store counts a restarted stream and keeps its samples out', () => {
  const store = new SampleStore();
  const block = (first) => Uint16Array.from({ length: 100 }, (_, i) => first + i);
  for (let k = 0; k < 200; k++) store.add(100 * k, block(100 * k)); // 20,000 samples in order
  assert.equal(store.count, 20000);
  // The device was reset: its index starts again from zero.
  for (let k = 0; k < 50; k++) store.add(100 * k, block(100 * k));
  assert.equal(store.restarts, 50);
  assert.equal(store.count, 20000, 'restarted samples must not be appended or silently dropped as duplicates');
  assert.equal(store.duplicates, 0);
  // A one-packet overlap is still treated as a duplicate, not a restart.
  store.add(19950, block(19950));
  assert.equal(store.restarts, 50);
  assert.equal(store.duplicates, 50);
  assert.equal(store.count, 20050);
});
