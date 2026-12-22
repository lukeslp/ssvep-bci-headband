// Analyzer for photodiode captures. Input: the capture (samples, plan, frame log, pings);
// output: measurements and pass/fail verdicts against the report's Phase 0 gate.
//
// Time base: output sample n is the sum of ADC readings decim*n .. decim*n+decim-1, so it
// sits at device time (decim*n + (decim-1)/2) / adcRate seconds. All photodiode times
// below are device seconds. Page times (rAF timestamps, ms) reach the device clock only
// through the ping replies.

import {
  mean, median, sd, percentile, movingAverage, wrapPi, ols, fitHarmonics, fitFreqs, goldenMax,
  amplitudeSpectrum, toneAmplitude, largestPowerOfTwoAtMost, peakFrequency,
} from './dsp.js';
import { isToggle } from './plan.js';
import { fitFrameClock, firstCallbackAtOrAfter, pageStats, pageSawGap } from './framelog.js';

export const THRESHOLDS = Object.freeze({
  freqErrHz: 0.01, // the report's gate: delivered frequency within 0.01 Hz
  phaseResidDeg: 10, // phase codes in JFPM plans sit 63 to 90 degrees apart
  onsetDevMs: 1, // flash onsets must stay locked to the refresh grid
  refreshJitterMs: 0.25,
  irregularFrac: 0.25, // an interval this far from a whole number of frames is irregular
  driftPct: 3,
  whiteMinFrac: 0.15, // white level as a fraction of ADC full scale
  whiteMaxFrac: 0.97,
  pwmRmsPct: 2,
  humPct: 1,
  steadyPct: 1, // slow flicker on the steady white patch (aliased PWM or interference)
  depthMin: 0.8, // delivered modulation at least 80% of what the display's own response predicts
  modeTolerance: 0.01, // drawn frame rate within 1% of the rate the display is set to
  refreshMismatch: 0.0005, // 0.05%: at 15 Hz that alone is a 7.5 mHz frequency error
});

const PASS = 'pass', FAIL = 'fail', WARN = 'warn', INFO = 'info';

// Hysteresis zero-crossing detector on y minus its two-frame local mean. A two-frame window
// centered on a transition spans the last frame of the old content and the first of the
// new, so its mean is the midpoint whatever came before; the result does not depend on
// the scale or offset of y. Starts in the low state because toggle segments follow black.
// The threshold is local (blocks of 60 frames, the smallest of each block and its two
// neighbors) so a panel that dims partway still registers, and floored at `floor` so a
// sensor that sees no light registers nothing rather than noise.
// Returns fractional sample indices and directions (1 rising, 0 falling).
export function detectTransitions(y, n0, n1, spf, floor = 0) {
  const L = Math.max(3, Math.round(2 * spf)) | 1;
  const avg = movingAverage(y, L, n0, n1);
  const z = new Float32Array(n1 - n0);
  for (let n = n0; n < n1; n++) z[n - n0] = y[n] - avg[n - n0];
  const absz = Float32Array.from(z, Math.abs);
  const amp = percentile(absz, 90);
  const bn = Math.max(8, Math.round(60 * spf));
  const nb = Math.ceil(z.length / bn);
  const p90 = Array.from({ length: nb }, (_, b) => percentile(absz, 90, b * bn, Math.min(z.length, (b + 1) * bn)));
  const thrB = p90.map((_, b) => Math.max(floor, 0.3 * Math.min(p90[Math.max(0, b - 1)], p90[b], p90[Math.min(nb - 1, b + 1)])));
  const idx = [], dirs = [];
  let state = -1;
  const crossing = (i, positive) => {
    let k = i;
    while (k > 1 && (positive ? z[k - 1] > 0 : z[k - 1] < 0)) k--;
    const z0 = z[k - 1], z1 = z[k];
    return n0 + k - 1 + (z1 !== z0 ? -z0 / (z1 - z0) : 0);
  };
  for (let i = 1; i < z.length; i++) {
    const thr = thrB[Math.floor(i / bn)];
    if (state < 0 && z[i] > thr) { idx.push(crossing(i, true)); dirs.push(1); state = 1; }
    else if (state > 0 && z[i] < -thr) { idx.push(crossing(i, false)); dirs.push(0); state = -1; }
  }
  return { idx, dirs, amp };
}

// Fit crossing times c_i = A + P m_i + delta r_i, where m_i counts refreshes since the first
// crossing and r_i marks rising crossings (LCD rise and fall delays differ).
function fitCrossings(c, dirs, P0, irregularFrac) {
  let P = P0, nI = [], m = [], fit = null;
  for (let pass = 0; pass < 2; pass++) {
    nI = [];
    m = [0];
    for (let i = 0; i + 1 < c.length; i++) {
      const k = Math.max(1, Math.round((c[i + 1] - c[i]) / P));
      nI.push(k);
      m.push(m[i] + k);
    }
    fit = ols(c.map((_, i) => [1, m[i], dirs[i]]), c);
    if (!fit) return null;
    P = fit.coef[1];
  }
  const irregular = [];
  for (let i = 0; i + 1 < c.length; i++) {
    const q = (c[i + 1] - c[i]) / P;
    if (Math.abs(q - Math.round(q)) > irregularFrac) irregular.push(i);
  }
  return { A: fit.coef[0], P, delta: fit.coef[2], residSd: fit.residSd, nI, m, irregular };
}

export function analyzeCapture(cap, opts = {}) {
  const T = { ...THRESHOLDS, ...(opts.thresholds || {}) };
  const out = { version: 1, warnings: [], errors: [], verdicts: [] };
  const plan = cap.plan, log = cap.frameLog;
  const logOk = log && Array.isArray(log.f) && log.f.length >= 10 && ['ts', 'v'].every((k) => Array.isArray(log[k]) && log[k].length === log.f.length);
  if (!plan || !logOk) {
    out.errors.push('The capture has no plan, or its frame log is missing or damaged.');
    return finish(out, T, plan);
  }
  const adcRate = cap.adcRate, decim = cap.decim, fs = adcRate / decim;
  const x = cap.samples; // Uint16Array from the rig, or any numeric array
  const has = (name) => Array.isArray(plan.segments) && plan.segments.some((s) => s.name === name);
  if (!(adcRate > 0) || !(decim > 0) || !x || !x.length || !has('white') || !has('black')) {
    out.errors.push('This capture is incomplete: it has no samples, no sample rate, or a test plan without the white and black opening.');
    return finish(out, T, plan);
  }
  const fullScale = cap.fullScale ?? 4095 * decim;
  const N = x.length;
  // firstIndex: the device index of samples[0] (0 unless the first packets were lost).
  const i0 = cap.firstIndex ?? 0;
  const tOf = (n) => (decim * (n + i0) + (decim - 1) / 2) / adcRate;
  const nOf = (t) => (t * adcRate - (decim - 1) / 2) / decim - i0;
  const clampN = (n) => Math.max(0, Math.min(N, Math.round(n)));
  const sec = (s) => Math.round(s * fs);
  const segNamed = (name) => plan.segments.find((s) => s.name === name);
  const gaps = cap.gaps || [];
  const gapIn = (t0, t1) => gaps.some(([g0, len]) => tOf(g0 + len) > t0 && tOf(g0) < t1);
  out.capture = { samples: N, seconds: N / fs, sampleRate: fs, adcRate, decim, gaps: gaps.length, lostSamples: gaps.reduce((s, g) => s + g[1], 0), board: cap.info?.board ?? null };
  out.capture.packetFlags = cap.meta?.packetFlags ?? null;
  if (gaps.length) out.warnings.push(`${gaps.length} gap(s) in the sample stream (${out.capture.lostSamples} samples). Stimulus measurements that overlap a gap are flagged.`);

  const fc = fitFrameClock(log);
  const Ppage = fc.periodMs / 1000;
  out.page = { assumedHz: plan.refreshHz, rafHz: 1000 / fc.periodMs, ...pageStats(log) };

  // 1. Coarse location of the first white second, smoothing over 10 ms so PWM can't split it.
  const white = segNamed('white');
  const black = segNamed('black');
  const whiteDur = white.frames * Ppage;
  const lo = percentile(x, 2), hi = percentile(x, 98);
  if (!(hi - lo > 0.01 * fullScale)) {
    out.errors.push('No light change found. Check that the sensor sits on the patch, the cable is in, and the gain is not at zero.');
    return finish(out, T, plan);
  }
  // The plan opens with black, one white second, then black. Look for exactly that, so a
  // bright page shown before the test (two-device mode starts recording early) is skipped.
  const thrHi = lo + 0.5 * (hi - lo), thrStay = lo + 0.3 * (hi - lo);
  const whiteN = sec(whiteDur), L10 = sec(0.01) | 1, darkN = sec(0.4), edgeN = sec(0.05);
  const findAnchor = (strict) => {
    for (let b0 = 0; b0 < N; b0 += sec(120)) {
      const a = Math.max(0, b0 - darkN - edgeN), b1 = Math.min(N, b0 + sec(120) + 2 * whiteN + darkN + L10);
      const s10 = movingAverage(x, L10, a, b1);
      const at = (n) => s10[n - a];
      for (let n = Math.max(b0, a + 1); n < Math.min(N, b0 + sec(120)); n++) {
        if (!(at(n) > thrHi && at(n - 1) <= thrHi)) continue;
        let e = n;
        while (e < b1 - 1 && at(e) >= thrStay) e++;
        const run = e - n;
        if (run < 0.8 * whiteN || (strict && run > 1.25 * whiteN)) { n = e; continue; }
        if (!strict) return n;
        const darkBefore = n - edgeN - Math.max(a, n - edgeN - darkN) >= sec(0.1) && mean(s10, Math.max(0, n - edgeN - darkN - a), n - edgeN - a) < thrStay;
        const darkAfter = e + edgeN + darkN <= b1 && mean(s10, e + edgeN - a, e + edgeN + darkN - a) < thrStay;
        if (darkBefore && darkAfter) return n;
        n = e;
      }
    }
    return -1;
  };
  let coarse = findAnchor(true);
  if (coarse < 0) {
    coarse = findAnchor(false);
    if (coarse >= 0) out.warnings.push('The black, white, black opening of the test was not clean; the analysis anchored on the first long bright stretch, which may not be the test.');
  }
  if (coarse < 0) {
    out.errors.push('Could not find the first white second of the test. Start recording before the test begins.');
    return finish(out, T, plan);
  }

  // 2. Provisional levels, then high-frequency modulation (backlight or OLED PWM) in the white window.
  const leadA = clampN(coarse - sec(0.9)), leadB = clampN(coarse - sec(0.1));
  const blackA = clampN(coarse + sec(whiteDur + 0.2)), blackB = clampN(coarse + sec(whiteDur + black.frames * Ppage - 0.05));
  const hasLead = leadB - leadA > sec(0.3);
  if (!hasLead) out.warnings.push('Recording started less than half a second before the test, so the dark level comes from the black segment after white.');
  const [dkA, dkB] = hasLead ? [leadA, leadB] : [blackA, blackB];
  const B = median(x.subarray ? x.subarray(dkA, dkB) : x.slice(dkA, dkB));
  const whA = clampN(coarse + sec(0.15)), whB = clampN(coarse + sec(whiteDur - 0.08));
  const W0 = mean(x, whA, whB);
  const yw = new Float32Array(whB - whA);
  for (let i = 0; i < yw.length; i++) yw[i] = (x[whA + i] - B) / (W0 - B);
  const ywLow = movingAverage(yw, Math.round(fs / 70) | 1);
  let hf = 0;
  for (let i = 0; i < yw.length; i++) hf += (yw[i] - ywLow[i]) ** 2;
  const hfRmsPct = 100 * Math.sqrt(hf / yw.length);
  const spec = amplitudeSpectrum(yw, 0, largestPowerOfTwoAtMost(yw.length), fs);
  let kPeak = Math.ceil(70 / spec.df);
  for (let k = kPeak; k < spec.amp.length - 2; k++) if (spec.amp[k] > spec.amp[kPeak]) kPeak = k;
  let fPeak = kPeak * spec.df;
  {
    const a0 = spec.amp[kPeak - 1], a1 = spec.amp[kPeak], a2 = spec.amp[kPeak + 1];
    const den = a0 - 2 * a1 + a2;
    if (den !== 0) fPeak = (kPeak + (0.5 * (a0 - a2)) / den) * spec.df;
  }
  const pwmPresent = hfRmsPct >= T.pwmRmsPct;
  const Ls = pwmPresent ? Math.max(3, Math.round(fs / fPeak) | 1) : Math.max(3, sec(0.00025) | 1);
  out.pwm = { present: pwmPresent, hfRmsPct, peakHz: fPeak, peakPct: 100 * spec.amp[kPeak], smoothingSamples: Ls };
  // Slow flicker on the steady white patch: anything below about 30 Hz after removing a
  // linear trend. Light modulation near a multiple of the 100 kHz ADC rate folds into this
  // band, as would room light or interference; it would contaminate the stimulus band.
  {
    const n = ywLow.length;
    let st = 0, sy = 0, stt = 0, sty = 0;
    for (let i = 0; i < n; i++) { st += i; sy += ywLow[i]; stt += i * i; sty += i * ywLow[i]; }
    const slope = (n * sty - st * sy) / (n * stt - st * st), icpt = (sy - slope * st) / n;
    let ss = 0;
    for (let i = 0; i < n; i++) ss += (ywLow[i] - icpt - slope * i) ** 2;
    out.steady = { lfRmsPct: 100 * Math.sqrt(ss / n), peakHz: peakFrequency(ywLow, 0, n, fs, 1, 60) };
  }
  if (pwmPresent && fPeak > 0.4 * fs) out.warnings.push(`The modulation peak (${fPeak.toFixed(0)} Hz) is near half the sample rate; the true PWM frequency may be higher.`);
  const xs = movingAverage(x, Ls); // light smoothing used for every edge measurement

  // 3. Precise anchor: first upward 50% crossing near the coarse location.
  const mid0 = 0.5 * (B + W0);
  let tAnchor = NaN;
  for (let n = clampN(coarse - sec(0.03)); n < Math.min(N - 1, coarse + sec(0.05)); n++) {
    if (xs[n] < mid0 && xs[n + 1] >= mid0) { tAnchor = tOf(n + (mid0 - xs[n]) / (xs[n + 1] - xs[n])); break; }
  }
  if (!Number.isFinite(tAnchor)) tAnchor = tOf(coarse);

  const W = mean(x, clampN(nOf(tAnchor + 0.15)), clampN(nOf(tAnchor + whiteDur - 0.05)));
  const span = W - B;
  const norm = (v) => (v - B) / span;
  const yMean = (a, b) => norm(mean(x, a, b));
  const ysAt = (n) => (xs[n] - B) / span;
  let noise = 0;
  for (let i = dkA; i < dkB; i++) noise += (x[i] - B) ** 2;
  const noiseSd = Math.sqrt(noise / Math.max(1, dkB - dkA));
  out.signal = {
    blackCounts: B, whiteCounts: W, fullScale,
    whiteFrac: W / fullScale, peakFrac: percentile(x, 99.9) / fullScale, contrastFrac: span / fullScale,
    noisePct: (100 * noiseSd) / span,
  };
  out.hum = { pct: 0, hz: null };
  for (const hz of [50, 60, 100, 120]) {
    const a = (100 * toneAmplitude(x, dkA, dkB, fs, hz)) / span;
    if (a > out.hum.pct) out.hum = { pct: a, hz };
  }

  // Rise and fall of the full black-to-white and white-to-black steps (10 to 90 percent),
  // on the unsmoothed trace so the 0.25 ms smoothing does not widen fast OLED edges.
  const edge = (tCenter, rising) => {
    const n0 = clampN(nOf(tCenter - 0.03)), n1 = clampN(nOf(tCenter + 0.03));
    const at = (q) => {
      for (let n = n0; n < n1 - 1; n++) {
        const a = norm(x[n]), b = norm(x[n + 1]);
        if (rising ? a < q && b >= q : a > q && b <= q) return tOf(n + (q - a) / (b - a));
      }
      return NaN;
    };
    return 1000 * (rising ? at(0.9) - at(0.1) : at(0.1) - at(0.9));
  };
  out.response = pwmPresent
    ? { riseMs: null, fallMs: null, note: 'Not measured: PWM smoothing blurs the edges.' }
    : { riseMs: edge(tAnchor, true), fallMs: edge(tAnchor + whiteDur, false) };

  // Clock sync from pings (only when the sensor was read by the same page). b converts a
  // frequency on the device clock to the page clock.
  const clock = fitClock(cap);
  out.clock = clock && { ...clock, toDevice: undefined };
  const b = clock ? 1 + clock.ppm * 1e-6 : 1;

  // 4. Toggle segments: refresh period, jitter, missed refreshes. The first idle toggle (or
  // the load segment in an endurance run) fixes the mapping from frame index to light.
  const iWhite = firstCallbackAtOrAfter(log, white.start);
  const fWhite = log.f[iWhite];
  const toggles = plan.segments.filter(isToggle);
  const ref = toggles.find((s) => s.kind === 'toggle') ?? toggles[0];

  const runToggle = (segm, Tmap, P) => {
    const t0 = Tmap(segm.start) - 3 * P, t1 = Tmap(segm.start + segm.frames) + 3 * P;
    const res = { name: segm.name, kind: segm.kind, seconds: segm.frames * Ppage };
    if (t0 < 0 || nOf(t1) > N) { res.error = 'This segment is not fully inside the recording.'; return res; }
    const n0 = clampN(nOf(t0)), n1 = clampN(nOf(t1));
    const det = detectTransitions(xs, n0, n1, P * fs, floor);
    const c = det.idx.map(tOf);
    if (c.length < 8) { res.error = 'No transitions found in this segment. Is the sensor on the patch?'; return res; }
    const fit = fitCrossings(c, det.dirs, P, T.irregularFrac);
    if (!fit) { res.error = 'Could not fit the transitions.'; return res; }
    if (det.dirs[0] !== 1) out.warnings.push(`The first transition in ${segm.name} was not black to white; the frame mapping may be off by one.`);
    // The segment's first callback draws white, so the first rising crossing is that frame.
    // Anchoring here, not on the white second, keeps a late white second from shifting the
    // whole mapping. A disagreement between the two is reported.
    const F0 = log.f[firstCallbackAtOrAfter(log, segm.start)];
    const F0anchor = fWhite + Math.round((c[0] - tAnchor) / fit.P);
    if (F0anchor !== F0) anchorOff.push({ name: segm.name, frames: F0 - F0anchor });
    // Coverage: the light must be watched from the segment's first frame to its last.
    // A gap this long is lost light or a frozen display, not an ordinary missed frame.
    const lostLimit = Math.max(30, Math.round(0.25 / fit.P));
    const headFrames = (c[0] - Tmap(F0)) / fit.P;
    const tailFrames = (Tmap(segm.start + segm.frames) - c[c.length - 1]) / fit.P;
    const longest = Math.max(...fit.nI);
    const lost = [];
    if (headFrames > lostLimit) lost.push(`its first ${(headFrames * fit.P).toFixed(1)} s`);
    if (tailFrames > lostLimit) lost.push(`its last ${(tailFrames * fit.P).toFixed(1)} s`);
    if (longest > lostLimit) lost.push(`${(longest * fit.P).toFixed(1)} s in the middle`);
    const events = [];
    for (let i = 0; i < fit.nI.length; i++) {
      if (fit.nI[i] < 2) continue;
      const fA = F0 + fit.m[i], fB = F0 + fit.m[i + 1];
      events.push({ t: c[i], frame: fA, missed: fit.nI[i] - 1, pageSaw: pageSawGap(log, fA - 1, fB + 1) });
    }
    const highs = [], lows = [];
    for (let i = 0; i + 1 < c.length; i++) {
      if (fit.nI[i] !== 1) continue;
      const a = clampN(nOf(c[i])), b = clampN(nOf(c[i + 1]));
      let ext = det.dirs[i] ? -Infinity : Infinity;
      for (let n = a; n < b; n++) ext = det.dirs[i] ? Math.max(ext, ysAt(n)) : Math.min(ext, ysAt(n));
      if (b > a) (det.dirs[i] ? highs : lows).push(ext);
    }
    Object.assign(res, {
      transitions: c.length,
      refreshHz: 1 / fit.P,
      periodMs: 1000 * fit.P,
      jitterMs: 1000 * fit.residSd,
      riseFallOffsetMs: 1000 * fit.delta,
      swing: highs.length && lows.length ? median(highs) - median(lows) : NaN,
      events,
      eventCount: events.length,
      missedRefreshes: events.reduce((s, e) => s + e.missed, 0),
      invisibleToPage: events.filter((e) => !e.pageSaw).length,
      irregular: fit.irregular.length,
      intervalsMs: fit.nI.map((_, i) => 1000 * (c[i + 1] - c[i])),
      medianRefreshHz: 1 / median(fit.nI.flatMap((k, i) => (k === 1 ? [c[i + 1] - c[i]] : []))),
      coverage: ((c[c.length - 1] - c[0]) / fit.P + 1) / segm.frames,
      lostLight: lost.length ? lost : null,
      gap: gapIn(t0, t1),
      fit: { A: fit.A, P: fit.P, delta: fit.delta, F0, c0: c[0], dir0: det.dirs[0] },
    });
    if (segm.kind === 'control') {
      const matched = new Set();
      res.stalls = segm.stalls.map((s) => {
        const fS = segm.start + s;
        const hit = events.findIndex((e) => e.frame >= fS - 3 && e.frame <= fS + 5);
        if (hit >= 0) matched.add(hit);
        return { frame: fS, detected: hit >= 0 };
      });
      res.unexpected = events.length - matched.size;
    }
    return res;
  };

  const coarseT = (f) => tAnchor + (f - fWhite) * Ppage;
  const anchorOff = [];
  // Ignore anything under 3% of the black-to-white range or six times the noise, so a
  // sensor that has lost the light sees no transitions instead of noise.
  const floor = Math.max(0.03 * span, (6 * noiseSd) / Math.sqrt(Ls));
  const refRes = ref ? runToggle(ref, coarseT, Ppage) : null;
  let Tm = coarseT, P = Ppage, mapped = false;
  if (refRes && !refRes.error) {
    const { A, P: Pf, delta, F0 } = refRes.fit;
    Tm = (f) => A + 0.5 * delta + Pf * (f - F0);
    P = Pf;
    mapped = true;
    out.mapping = { refreshHz: 1 / Pf, refreshHzPageClock: clock ? b / Pf : null, periodMs: 1000 * Pf, anchorResidualMs: 1000 * (tAnchor - (Tm(fWhite) + 0.5 * delta)) };
    // Variable refresh (G-Sync, FreeSync, Adaptive-Sync, ProMotion) breaks the fixed frame grid
    // that phase, onset and latency measurements rely on.
    out.variableRefresh = refRes.irregular > Math.max(2, 0.02 * refRes.transitions);
  } else {
    out.errors.push(`Could not measure the refresh timing: ${refRes?.error ?? 'the plan has no toggle segment'}`);
  }
  out.toggles = toggles.map((s) => (s === ref ? refRes : runToggle(s, Tm, P)));
  if (anchorOff.length && !out.variableRefresh) {
    out.anchorDisagreement = anchorOff;
    out.warnings.push(`The white opening and ${anchorOff.map((a) => `${a.name} (${a.frames > 0 ? '+' : ''}${a.frames} frames)`).join(', ')} disagree: one of them was shown late. Each toggle segment is timed from its own first frame.`);
  }

  // 5. Luminance response from the gray ramp.
  // staticFundamental: the fundamental (and second harmonic) that a measured response curve
  // gives a sampled sinusoid of a given depth, 0.5 + 0.5 * depth * sin.
  let responseCurve = null;
  const staticFundamental = (curve, depth) => {
    let a1s = 0, a1c = 0, a2s = 0, a2c = 0;
    for (let i = 0; i < 720; i++) {
      const th = (2 * Math.PI * i) / 720, l = curve(0.5 + 0.5 * depth * Math.sin(th));
      a1s += l * Math.sin(th); a1c += l * Math.cos(th);
      a2s += l * Math.sin(2 * th); a2c += l * Math.cos(2 * th);
    }
    return { a1: (2 / 720) * Math.hypot(a1s, a1c), h2Pct: (100 * Math.hypot(a2s, a2c)) / Math.hypot(a1s, a1c) };
  };
  const ramp = segNamed('ramp');
  if (ramp && mapped) {
    const pts = ramp.levels.map((g, j) => {
      const tA = Tm(ramp.start + j * ramp.perLevel), tB = Tm(ramp.start + (j + 1) * ramp.perLevel), d = tB - tA;
      return { gray: g, lum: yMean(clampN(nOf(tA + 0.5 * d)), clampN(nOf(tA + 0.95 * d))) };
    });
    let sxy = 0, sxx = 0;
    for (const p of pts) {
      if (p.gray < 32 || p.lum <= 0.003) continue;
      const lx = Math.log(p.gray / 255);
      sxy += lx * Math.log(p.lum);
      sxx += lx * lx;
    }
    const gamma = sxx > 0 ? sxy / sxx : NaN;
    let maxDev = 0, monotonic = true;
    pts.forEach((p, j) => {
      maxDev = Math.max(maxDev, Math.abs(p.lum - Math.pow(p.gray / 255, gamma)));
      if (j > 0 && p.lum <= pts[j - 1].lum) monotonic = false;
    });
    // Second harmonic that this response curve gives a full-contrast sampled sinusoid.
    const curve = (v) => {
      const g = 255 * v;
      let j = 0;
      while (j < pts.length - 2 && pts[j + 1].gray < g) j++;
      const a = pts[j], b = pts[j + 1];
      return a.lum + ((b.lum - a.lum) * (g - a.gray)) / (b.gray - a.gray);
    };
    responseCurve = curve;
    const full = staticFundamental(curve, 1);
    out.gamma = { points: pts, gamma, maxDev, monotonic, predictedH2Pct: full.h2Pct, a1Static: full.a1 };
  }

  // 6. Stimulus segments: delivered frequency and phase.
  // The fit uses one value per frame, the mean light over that frame's interval. In per-frame
  // terms a sampled sinusoid through the display's static response is exactly a sum of
  // harmonics of f (a harmonic above half the refresh rate and its image below it are the same
  // sequence), so the model has no error. Fitting the raw trace instead is biased by those
  // images: at 60 Hz the third harmonic of 14.75 Hz lands at 15.75 Hz.
  const stims = plan.segments.filter((s) => s.kind === 'stim');
  if (stims.length && mapped) {
    const blk = Math.max(1, Math.round(fs / 1000));
    out.stimuli = stims.map((s) => {
      const tOn = Tm(s.start), tEnd = Tm(s.start + s.frames);
      const k0 = Math.ceil(0.25 / P), nk = s.frames - 1 - k0;
      const tau = new Float64Array(nk), yy = new Float64Array(nk);
      for (let j = 0; j < nk; j++) {
        const k = k0 + j;
        const a = clampN(nOf(Tm(s.start + k))), e = clampN(nOf(Tm(s.start + k + 1)));
        yy[j] = yMean(a, Math.max(a + 1, e));
        tau[j] = (k + 0.5) * P;
      }
      // Nonlinear least squares: the frequency that minimizes the residual.
      const score = (f) => fitHarmonics(tau, yy, f, 3)?.r2 ?? -Infinity;
      let bestF = s.freq, bestA = -Infinity;
      for (let f = s.freq - 0.1; f <= s.freq + 0.1 + 1e-9; f += 0.004) {
        const a = score(f);
        if (a > bestA) { bestA = a; bestF = f; }
      }
      const fMeas = goldenMax(score, bestF - 0.004, bestF + 0.004, 1e-6);
      const fit = fitHarmonics(tau, yy, fMeas, 3);
      // Dominant frequency of the raw light (1 ms means), as an independent check.
      const n0 = clampN(nOf(tOn + 0.25)), n1 = clampN(nOf(tEnd - 0.02));
      const nb = Math.floor((n1 - n0) / blk);
      const yb = new Float64Array(nb), tb = new Float64Array(nb);
      for (let k = 0; k < nb; k++) {
        yb[k] = yMean(n0 + k * blk, n0 + (k + 1) * blk);
        tb[k] = tOf(n0 + k * blk + (blk - 1) / 2) - tOn;
      }
      const fDom = peakFrequency(yb, 0, nb, fs / blk, 1, Math.min(60, 0.5 / P));
      // Delivered modulation is the continuous light's fundamental, which is what reaches the
      // eye. Fit it at the measured frequency with the harmonics and their images below the
      // refresh rate, so no nearby image leaks into it.
      const comps = [fMeas, 2 * fMeas, 3 * fMeas];
      for (const h of [1, 2, 3]) {
        const fi = 1 / P - h * fMeas;
        if (fi > 0.5 && comps.every((c) => Math.abs(c - fi) > 0.5)) comps.push(fi);
      }
      const cont = fitFreqs(tb, yb, comps);
      // Frame k holds sin(2 pi f k P + phase), and its per-frame value sits at (k + 0.5) P.
      const ideal = s.phase - Math.PI * s.freq * P;
      // Expected: the static response's fundamental for a sinusoid at the depth this run
      // drew (s.amp), times the sample-and-hold loss sinc(f P). Slow or overdriven pixels deliver less (Hallum and
      // Cloherty 2021, doi:10.1371/journal.pone.0248180).
      const x0 = Math.PI * fMeas * P;
      const expectedAmp = responseCurve && cont ? staticFundamental(responseCurve, s.amp ?? 1).a1 * (Math.sin(x0) / x0) : null;
      const phaseErr = wrapPi(fit.phase[0] - ideal);
      return {
        name: s.name, freq: s.freq, phaseDeg: (180 / Math.PI) * s.phase,
        measFreq: fMeas * b, freqErr: fMeas * b - s.freq, dominantHz: fDom * b, clock: clock ? 'page' : 'device',
        amp: cont ? cont.amp[0] : fit.amp[0], depth: expectedAmp ? cont.amp[0] / expectedAmp : null,
        h2Pct: (100 * fit.amp[1]) / fit.amp[0], h3Pct: (100 * fit.amp[2]) / fit.amp[0], r2: fit.r2,
        phaseErrDeg: (180 / Math.PI) * phaseErr, delayMs: (-1000 * phaseErr) / (2 * Math.PI * s.freq),
        gap: gapIn(tOn, tEnd),
      };
    });
    // Best common delay across targets, then each target's leftover phase error.
    const resid = (d) => out.stimuli.map((r) => wrapPi((r.phaseErrDeg * Math.PI) / 180 + 2 * Math.PI * r.freq * d));
    const cost = (d) => -resid(d).reduce((s, e) => s + e * e, 0);
    let bestD = 0, bestC = -Infinity;
    for (let d = -2 * P; d <= 2 * P; d += P / 200) {
      const c = cost(d);
      if (c > bestC) { bestC = c; bestD = d; }
    }
    bestD = goldenMax(cost, bestD - P / 200, bestD + P / 200, 1e-8);
    const r = resid(bestD).map((e) => (180 / Math.PI) * e);
    out.stimuli.forEach((s, j) => { s.phaseResidDeg = r[j]; });
    const refreshRel = out.page.rafHz / plan.refreshHz - 1;
    out.stimSummary = {
      maxAbsFreqErr: Math.max(...out.stimuli.map((s) => Math.abs(s.freqErr))),
      commonDelayMs: 1000 * bestD,
      phaseResidSdDeg: Math.sqrt(r.reduce((s, e) => s + e * e, 0) / r.length),
      phaseResidMaxDeg: Math.max(...r.map(Math.abs)),
      // If the page's refresh estimate was off, every frequency is off by this fraction.
      refreshExplainedRel: refreshRel,
      wrongDominant: out.stimuli.filter((s) => Math.abs(s.dominantHz - s.freq) > 0.2).map((s) => s.name),
      minDepth: out.stimuli.every((s) => s.depth != null) ? Math.min(...out.stimuli.map((s) => s.depth)) : null,
      gaps: out.stimuli.filter((s) => s.gap).map((s) => s.name),
    };
  }

  // 7. Flashes: onset jitter on the refresh grid, and latency when pings give a shared clock.
  const flashSeg = plan.segments.find((s) => s.kind === 'flashes');
  if (flashSeg && mapped) {
    const rows = flashSeg.flashes.map((fl) => {
      const g = flashSeg.start + fl.start;
      const tExp = Tm(g);
      const n0 = clampN(nOf(tExp - 2 * P)), n1 = clampN(nOf(tExp + Math.max(5 * P, 0.03)));
      let tOn = NaN;
      for (let n = n0; n < n1 - 1; n++) {
        const a = ysAt(n), b = ysAt(n + 1);
        if (a < 0.5 && b >= 0.5) { tOn = tOf(n + (0.5 - a) / (b - a)); break; }
      }
      let latencyMs = null;
      const ic = firstCallbackAtOrAfter(log, g);
      if (clock && ic >= 0 && Number.isFinite(tOn)) latencyMs = 1000 * (tOn - clock.toDevice(log.ts[ic]));
      return { frame: g, offsetMs: 1000 * (tOn - tExp), latencyMs };
    });
    const found = rows.filter((r) => Number.isFinite(r.offsetMs));
    const offs = found.map((r) => r.offsetMs);
    const medOff = median(offs);
    const lats = found.map((r) => r.latencyMs).filter((v) => v != null);
    out.flashes = {
      n: rows.length, found: found.length,
      onsetSdMs: sd(offs), onsetMaxDevMs: offs.length ? Math.max(...offs.map((o) => Math.abs(o - medOff))) : NaN,
      latency: lats.length ? { meanMs: mean(lats), sdMs: sd(lats), minMs: Math.min(...lats), maxMs: Math.max(...lats), uncertaintyMs: clock.uncertaintyMs } : null,
    };
  }

  // 8. Brightness drift: the last white segment against the first.
  const endWhite = segNamed('endWhite');
  if (endWhite && mapped) {
    const tA = Tm(endWhite.start), tB = Tm(endWhite.start + endWhite.frames);
    const lvl = yMean(clampN(nOf(tA + 0.15)), clampN(nOf(tB - 0.05)));
    out.drift = { endWhite: lvl, pct: 100 * (lvl - 1) };
  }

  return finish(out, T, plan);
}

// Map page milliseconds to device seconds from ping round trips, using the fastest third.
export function fitClock(cap) {
  const pongs = (cap.pongs || []).filter((p) => p.recv > p.send);
  if (pongs.length < 5) return null;
  const rtt = pongs.map((p) => p.recv - p.send);
  const cut = [...rtt].sort((a, b) => a - b)[Math.max(4, Math.floor(pongs.length / 3)) - 1];
  const use = pongs.filter((_, i) => rtt[i] <= cut);
  const fit = ols(use.map((p) => [1, (p.send + p.recv) / 2000]), use.map((p) => p.raw / cap.adcRate));
  if (!fit) return null;
  const [a, b] = fit.coef;
  const minRtt = Math.min(...rtt);
  // Each used ping pins the offset to within half its own round trip, whatever the split
  // between the two directions, so half the slowest used round trip bounds the average.
  return { n: pongs.length, used: use.length, minRttMs: minRtt, medianRttMs: median(rtt), ppm: (b - 1) * 1e6, residMs: 1000 * fit.residSd, uncertaintyMs: cut / 2, toDevice: (ms) => a + (b * ms) / 1000 };
}

function finish(out, T, plan) {
  const v = (id, label, status, value, detail = '') => out.verdicts.push({ id, label, status, value, detail });
  const fmt = (x, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : 'n/a');
  const pf = out.capture?.packetFlags;
  if (pf?.fifoOver) v('stream', 'Sample timing', FAIL, `ADC FIFO overflowed ${pf.fifoOver} time(s)`,
    'The sensor lost readings without knowing how many, so sample times after that point may be off. Run the test again; if it repeats, the firmware is being held up.');
  const s = out.signal;
  if (s) {
    const st = s.peakFrac >= T.whiteMaxFrac ? FAIL : s.whiteFrac < T.whiteMinFrac ? WARN : PASS;
    v('signal', 'Sensor level', st, `white at ${fmt(100 * s.whiteFrac, 0)}% of full scale`,
      st === FAIL ? 'The sensor saturates: turn the gain trimmer down or lower the display brightness.'
        : st === WARN ? 'Weak signal: turn the gain trimmer up or press the sensor flatter against the screen.'
          : `Noise is ${fmt(s.noisePct, 2)}% of the black-to-white range.`);
  }
  if (out.steady && out.steady.lfRmsPct >= T.steadyPct) v('steady', 'Steady white stays steady', WARN, `${fmt(out.steady.lfRmsPct, 1)}% slow flicker, peak ${fmt(out.steady.peakHz, 1)} Hz`,
    'A white patch that should be constant flickered below 30 Hz. Light modulation near a multiple of the 100 kHz sample rate folds into this band, as do room light and interference, and it would land on the stimulus frequencies. Shield the sensor; if it persists, the display modulates its light near that rate.');
  const intended = plan?.config?.intendedHz;
  if (intended && out.page) {
    const off = out.page.rafHz / intended - 1;
    v('mode', 'Drawing at the display\'s rate', Math.abs(off) > T.modeTolerance ? FAIL : PASS, `${fmt(out.page.rafHz, 2)} Hz drawn, display set to ${fmt(intended, 2)} Hz`,
      Math.abs(off) > T.modeTolerance ? 'The browser is drawing below the display\'s rate (power saving, a browser setting or the display setting itself). Every result here describes the drawn rate, not the one you set.' : '');
  }
  if (out.hum && out.hum.pct >= T.humPct) v('hum', 'Room light or hum', WARN, `${fmt(out.hum.pct, 1)}% at ${out.hum.hz} Hz`, 'Shield the sensor from room light and keep its leads short and twisted.');
  if (out.pwm) v('pwm', 'Backlight or OLED PWM', out.pwm.present ? WARN : INFO,
    out.pwm.present ? `${fmt(out.pwm.peakHz, 0)} Hz, ${fmt(out.pwm.hfRmsPct, 1)}% RMS` : `none above ${T.pwmRmsPct}% RMS`,
    out.pwm.present ? 'The display modulates its light. Try a higher brightness setting, or turn off any flicker or motion-blur reduction mode, and test again.' : '');
  const toggles = (out.toggles || []).filter(Boolean);
  const refT = toggles.find((t) => t.kind === 'toggle') ?? toggles[0];
  const vrr = !!out.variableRefresh;
  if (refT && !refT.error) {
    // Under variable refresh the frame-grid fit is meaningless; the median interval is not.
    const hz = vrr ? refT.medianRefreshHz : out.mapping?.refreshHzPageClock ?? refT.refreshHz;
    const mismatch = hz / out.page.assumedHz - 1;
    if (vrr) v('fixed', 'Fixed refresh rate', FAIL, `${refT.irregular} of ${refT.transitions - 1} intervals irregular`,
      'Frame intervals vary, so variable refresh (G-Sync, FreeSync, Adaptive-Sync or ProMotion) looks switched on. Turn it off, fix the refresh rate, and test again. Phase, onset and latency results need a fixed frame grid and are not shown.');
    v('refresh', 'Refresh rate', vrr || Math.abs(mismatch) > T.refreshMismatch ? WARN : PASS, `${vrr ? 'about ' : ''}${fmt(hz, 3)} Hz`,
      `The page assumed ${fmt(out.page.assumedHz, 3)} Hz.${Math.abs(mismatch) > T.refreshMismatch ? ' The difference shifts every stimulus frequency.' : ''}${out.mapping?.refreshHzPageClock ? ' Measured against the computer\'s clock.' : ' Measured against the sensor\'s clock, which can differ from the computer\'s by a few parts per million.'}`);
    if (!vrr) v('jitter', 'Refresh timing jitter', refT.jitterMs > T.refreshJitterMs || refT.irregular > 0 ? WARN : PASS, `${fmt(refT.jitterMs, 3)} ms SD`,
      refT.irregular > 0 ? `${refT.irregular} interval(s) were not a whole number of frames.` : '');
  }
  for (const t of toggles) {
    if (t.kind === 'control') continue;
    const label = t.kind === 'load' ? (plan.kind === 'endurance' ? `Missed frames over ${fmt(t.seconds / 60, 1)} min under load` : 'Missed frames under load') : 'Missed frames at idle';
    if (t.error) { v(`drops-${t.kind}`, label, FAIL, 'not measured', t.error); continue; }
    if (t.lostLight) {
      v(`drops-${t.kind}`, label, FAIL, `light lost for ${t.lostLight.join(' and ')}`,
        `The rig saw ${Math.round(100 * t.coverage)}% of this segment, so it cannot say whether frames were missed. The sensor moved, something covered the window, or the display went dark or froze.`);
      continue;
    }
    // One frame the compositor drops removes two transitions, the same as two dropped frames,
    // so the refresh count is approximate; the event count is exact.
    v(`drops-${t.kind}`, label, t.eventCount === 0 ? PASS : FAIL, t.eventCount ? `${t.eventCount} event(s), about ${t.missedRefreshes} refreshes` : 'none',
      t.eventCount ? `${t.invisibleToPage} of them invisible to the page (compositor or display).` : `${t.transitions} transitions checked.`);
  }
  const ctrl = toggles.find((t) => t.kind === 'control');
  if (ctrl) {
    if (ctrl.error) v('control', 'Positive control', FAIL, 'not measured', ctrl.error);
    else {
      const hit = ctrl.stalls.filter((x) => x.detected).length;
      v('control', 'Positive control (deliberate stalls)', hit === ctrl.stalls.length ? PASS : FAIL, `${hit} of ${ctrl.stalls.length} caught`,
        hit === ctrl.stalls.length ? `The rig sees a dropped frame when one happens${ctrl.unexpected ? `; ${ctrl.unexpected} other event(s) in this segment` : ''}.`
          : 'The rig missed a deliberate dropped frame. Check the sensor placement and gain before trusting the other results.');
    }
  }
  if (vrr) out.warnings.push('Frequency, phase, delivered modulation, onset, latency, gamma and brightness checks all need a fixed frame grid, so they are not shown.');
  if (out.stimSummary && !vrr) {
    const ss = out.stimSummary;
    const ok = ss.maxAbsFreqErr < T.freqErrHz && !ss.wrongDominant.length;
    v('freq', 'Stimulus frequencies', ok ? PASS : FAIL, `largest error ${fmt(1000 * ss.maxAbsFreqErr, 2)} mHz`,
      ss.wrongDominant.length ? `Wrong dominant frequency on ${ss.wrongDominant.join(', ')}.`
        : Math.abs(ss.refreshExplainedRel) > T.refreshMismatch ? `The page's refresh estimate was off by ${fmt(100 * ss.refreshExplainedRel, 3)}%, which scales every frequency.` : `Gate: under ${1000 * T.freqErrHz} mHz.`);
    if (!vrr) v('phase', 'Stimulus phases', ss.phaseResidSdDeg < T.phaseResidDeg ? PASS : WARN, `${fmt(ss.phaseResidSdDeg, 1)}° SD after a common ${fmt(ss.commonDelayMs, 2)} ms delay`,
      'Phase codes need the same delay on every target; a common delay is fine.');
    if (ss.minDepth != null) v('depth', 'Delivered modulation', ss.minDepth >= T.depthMin ? PASS : WARN, `lowest ${fmt(100 * ss.minDepth, 0)}% of expected`,
      ss.minDepth >= T.depthMin ? 'Each target delivers the flicker this display\'s own response predicts.' : 'Some targets deliver less flicker than the display\'s response to steady grays predicts: slow or overdriven pixels smear them. Expect weaker responses there.');
    if (ss.gaps.length) out.warnings.push(`Sample gaps overlap ${ss.gaps.join(', ')}.`);
  }
  if (out.flashes && !vrr) {
    const f = out.flashes;
    const ok = f.found === f.n && f.onsetMaxDevMs < T.onsetDevMs;
    // Under backlight PWM the light arrives in pulses, so an onset can't be timed more finely
    // than one pulse; that spread is real but is the backlight, not the frame timing.
    const pwmPeriodMs = out.pwm?.present ? 1000 / out.pwm.peakHz : 0;
    const pwmCause = !ok && f.found === f.n && pwmPeriodMs && f.onsetMaxDevMs < pwmPeriodMs;
    v('onset', 'Onset jitter', ok ? PASS : pwmCause ? WARN : FAIL, `${fmt(f.onsetSdMs, 3)} ms SD, worst ${fmt(f.onsetMaxDevMs, 2)} ms`,
      f.found < f.n ? `${f.n - f.found} flash(es) not found.`
        : pwmCause ? `Within one pulse (${fmt(pwmPeriodMs, 1)} ms) of the backlight's ${fmt(out.pwm.peakHz, 0)} Hz PWM, the likely cause: the light comes in pulses.` : '');
    if (f.latency) v('latency', 'Frame-to-light latency', INFO, `${fmt(f.latency.meanMs, 1)} ms (SD ${fmt(f.latency.sdMs, 2)})`,
      `From the requestAnimationFrame timestamp to half brightness, ±${fmt(f.latency.uncertaintyMs, 2)} ms from clock sync. Software corrects a constant offset.`);
    else v('latency', 'Frame-to-light latency', INFO, 'not measured', 'Needs the sensor connected to the same page, which syncs clocks by ping.');
  }
  if (out.drift && !vrr) v('drift', 'Brightness drift', Math.abs(out.drift.pct) < T.driftPct ? PASS : WARN, `${fmt(out.drift.pct, 2)}%`,
    Math.abs(out.drift.pct) >= T.driftPct ? 'Turn off auto-brightness, dimming and power saving.' : '');
  if (out.gamma && !vrr) v('gamma', 'Luminance response', out.gamma.monotonic ? INFO : WARN, `gamma ${fmt(out.gamma.gamma, 2)}`,
    `A full-contrast sinusoid gets a ${fmt(out.gamma.predictedH2Pct, 0)}% second harmonic from this curve${out.gamma.monotonic ? '' : '; some gray levels are not brighter than the one below'}.`);
  if (out.response && out.response.riseMs != null) v('response', 'Black-white rise / fall (10-90%)', INFO, `${fmt(out.response.riseMs, 2)} / ${fmt(out.response.fallMs, 2)} ms`, '');

  // The report's Phase 0 gate has two parts: frequency within 0.01 Hz with no failed checks
  // (standard run), and no unexplained dropped frames in 10 minutes (endurance run).
  const failed = out.verdicts.filter((x) => x.status === FAIL);
  // A display that dims or brightens during the run was not in its test condition.
  const steadyLight = !out.drift || Math.abs(out.drift.pct) < T.driftPct;
  if (plan?.kind === 'endurance') {
    const load = toggles.find((t) => t.kind === 'load');
    const minutes = load ? load.seconds / 60 : 0;
    out.gate = { part: '10 minutes without dropped frames', status: load && !load.error && !load.lostLight && load.eventCount === 0 && minutes >= 9.99 && !failed.length && !out.errors.length && steadyLight ? PASS : FAIL, minutes };
  } else {
    out.gate = { part: 'frequency within 0.01 Hz and no failed checks', status: out.stimSummary && out.stimSummary.maxAbsFreqErr < T.freqErrHz && !failed.length && !out.errors.length && steadyLight ? PASS : FAIL };
  }
  if (!steadyLight) out.gate.note = 'Brightness changed during the run, so the display was not in its test condition.';
  out.ok = !failed.length && !out.errors.length;
  return out;
}

// Plain-text summary for the command line.
export function summaryLines(res) {
  const lines = [];
  for (const e of res.errors) lines.push(`ERROR  ${e}`);
  for (const v of res.verdicts) lines.push(`${v.status.toUpperCase().padEnd(5)}  ${v.label}: ${v.value}${v.detail ? ` (${v.detail})` : ''}`);
  if (res.gate) lines.push(`GATE   ${res.gate.part}: ${res.gate.status.toUpperCase()}`);
  for (const w of res.warnings) lines.push(`NOTE   ${w}`);
  return lines;
}
