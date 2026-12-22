// Simulated display and sensor, for testing the analyzer and for the page's demo mode.
//
// Given a plan and a frame log (what the page drew, callback by callback), this produces
// the capture a real rig would record: 12-bit ADC readings at adcRate summed in groups of
// `decim`, plus ping replies for clock sync. The display model covers what the analyzer is
// meant to catch: refresh rate, latency, rise and fall times, gamma, backlight or OLED PWM,
// brightness drift, variable refresh, frames the compositor never showed, ambient hum and
// sensor noise.

import { rng, gaussian } from '../../kit/src/synth.js';
import { buildPlan, segmentIndexAt, valueAt, isToggle, toGray } from './plan.js';
import { fitFrameClock } from './framelog.js';

// refreshHz is used by simulateRun (tests). simulateCapture takes its timing from the frame
// log instead, so the page's demo simulates each display at the screen's real refresh rate.
export const DISPLAYS = Object.freeze({
  oled240: { label: 'OLED', refreshHz: 240, latencyMs: 9, riseMs: 0.25, fallMs: 0.2, gamma: 2.2, black: 0.0005 },
  lcd60: { label: 'Slow LCD', refreshHz: 60, latencyMs: 25, riseMs: 9, fallMs: 5, gamma: 2.2, black: 0.002 },
  lcd144pwm: { label: 'LCD with backlight PWM', refreshHz: 144, latencyMs: 14, riseMs: 4.5, fallMs: 3, gamma: 2.3, black: 0.002, pwmHz: 1250, pwmDepth: 0.7, pwmDuty: 0.6 },
  vrr120: { label: 'Variable refresh left on', refreshHz: 120, latencyMs: 12, riseMs: 1.5, fallMs: 1.2, gamma: 2.2, black: 0.001, vrrJitterFrac: 0.15 },
});

export const SENSOR = Object.freeze({ adcRate: 100000, decim: 5, rawBlack: 70, rawWhite: 2900, noiseRaw: 2.5, humHz: 60, humRaw: 0 });

// An ideal frame log: one callback per refresh at exactly 1/refreshHz, starting at t0Ms.
// skip: frame indices with no callback (the page missed that vsync).
// Control segments stall the callback at each listed frame for stallFrames frame periods,
// so the next callback lands ceil(stallFrames) frames later.
export function idealFrameLog(plan, { t0Ms = 1000, periodMs = 1000 / plan.refreshHz, skip = [], jitterMs = 0, seed = 3 } = {}) {
  const rand = rng(seed);
  const skipSet = new Set(skip);
  const ts = [], f = [], v = [], dur = [], stall = [];
  let toggleState = false, segIdx = 0, lastSeg = -1;
  const stallFrames = new Set();
  for (const seg of plan.segments) if (seg.kind === 'control') for (const s of seg.stalls) stallFrames.add(seg.start + s);
  let frame = 0;
  while (frame < plan.totalFrames) {
    if (skipSet.has(frame)) { frame++; continue; }
    segIdx = segmentIndexAt(plan, frame, segIdx);
    const seg = plan.segments[segIdx];
    if (segIdx !== lastSeg) { toggleState = false; lastSeg = segIdx; }
    let val;
    if (isToggle(seg)) { toggleState = !toggleState; val = toggleState ? 1 : 0; }
    else val = valueAt(plan, seg, frame - seg.start);
    const isStall = stallFrames.has(frame);
    ts.push(t0Ms + frame * periodMs + (jitterMs ? jitterMs * gaussian(rand) : 0));
    f.push(frame);
    v.push(val);
    dur.push(isStall ? seg.stallFrames * periodMs : 0.3);
    stall.push(isStall ? 1 : 0);
    frame += isStall ? Math.ceil(seg.stallFrames) : 1;
  }
  return { ts, f, v, dur, stall };
}

// display: a DISPLAYS entry plus overrides; sensor: SENSOR overrides; clock: page vs device.
// compositorDrops: frame-log indices whose frames never reach the screen.
// lightLoss: { at } — from device time `at` the sensor sees no light (it fell off, or the
// window was covered). dim: { at, to } — the panel dims to `to` of its brightness at `at`.
// uiBefore: { gray, startS, endsBeforeFirstFrameS } — a page shown under the sensor from
// device time startS until shortly before the test.
// clock.up / clock.down: [minimum, mean extra] one-way ping delays in ms.
export function simulateCapture(plan, log, { display = DISPLAYS.oled240, sensor = {}, clock = {}, compositorDrops = [], driftFrac = 0, scanFrac = 0.85, seed = 11, pings = true, lightLoss = null, dim = null, uiBefore = null } = {}) {
  const S = { ...SENSOR, ...sensor };
  const rand = rng(seed);
  const ppm = clock.ppm ?? 30; // device clock runs fast by this much relative to the page clock
  const leadS = clock.leadS ?? 0.4; // recording starts this long before the first frame
  const { originMs, periodMs } = fitFrameClock(log);
  const ts0 = log.ts[0];
  const toDev = (ms) => (leadS + (ms - ts0) / 1000) * (1 + ppm * 1e-6);

  // Refresh grid: the page's frame clock is the display's vsync, on the device clock.
  const P = (periodMs / 1000) * (1 + ppm * 1e-6);
  const lat = (display.latencyMs ?? 10) / 1000;
  const lastFrame = log.f[log.f.length - 1];
  const nRef = lastFrame + Math.ceil(0.6 / P) + 2;
  const refT = new Float64Array(nRef + 1);
  // Variable refresh: each refresh lands off the grid by a random amount (SD as a fraction of
  // a frame, or in ms).
  const vrr = display.vrrJitterFrac ? display.vrrJitterFrac * P : (display.vrrJitterMs ?? 0) / 1000;
  for (let r = 0; r <= nRef; r++) {
    let t = toDev(originMs + r * periodMs) + lat + scanFrac * P;
    if (vrr) t += Math.max(-0.4 * P, Math.min(0.4 * P, vrr * gaussian(rand)));
    refT[r] = t;
  }
  for (let r = 1; r <= nRef; r++) if (refT[r] <= refT[r - 1]) refT[r] = refT[r - 1] + 1e-6;

  // Content per refresh: the latest callback at or before it that reached the screen.
  const dropSet = new Set(compositorDrops);
  const target = new Float32Array(nRef);
  const gamma = display.gamma ?? 2.2, black = display.black ?? 0.001;
  let ci = -1, cur = 0;
  for (let r = 0; r < nRef; r++) {
    while (ci + 1 < log.f.length && log.f[ci + 1] <= r) {
      ci++;
      if (!dropSet.has(ci)) cur = log.v[ci];
    }
    target[r] = black + (1 - black) * Math.pow(toGray(cur) / 255, gamma);
  }

  // Sample the light at adcRate.
  const dt = 1 / S.adcRate;
  const tEnd = refT[nRef - 1] + 0.3;
  const nRaw = Math.floor(tEnd / dt);
  const nOut = Math.floor(nRaw / S.decim);
  const out = new Uint16Array(nOut);
  const tauR = Math.max(1e-7, (display.riseMs ?? 0.3) / 1000 / Math.log(9));
  const tauF = Math.max(1e-7, (display.fallMs ?? 0.2) / 1000 / Math.log(9));
  const aR = 1 - Math.exp(-dt / tauR), aF = 1 - Math.exp(-dt / tauF);
  const pwmHz = display.pwmHz ?? 0, depth = display.pwmDepth ?? 0, duty = display.pwmDuty ?? 0.5;
  const span = S.rawWhite - S.rawBlack;
  const uiGray = uiBefore ? black + (1 - black) * Math.pow(uiBefore.gray / 255, gamma) : 0;
  const uiStart = uiBefore?.startS ?? 0;
  const uiEnd = uiBefore ? refT[0] - uiBefore.endsBeforeFirstFrameS : -1;
  let L = uiBefore && uiStart <= 0 ? uiGray : black, r = -1, tgt = black;
  let acc = 0, k = 0, o = 0;
  for (let j = 0; j < nOut * S.decim; j++) {
    const t = j * dt;
    while (r + 1 < nRef && refT[r + 1] <= t) { r++; tgt = target[r]; }
    const goal = t >= uiStart && t < uiEnd ? uiGray : tgt;
    L += (goal - L) * (goal > L ? aR : aF);
    let lum = L;
    if (dim && t >= dim.at) lum *= dim.to;
    if (lightLoss && t >= lightLoss.at) lum = 0;
    if (pwmHz) lum *= ((t * pwmHz) % 1) < duty ? 1 : 1 - depth;
    if (driftFrac) lum *= 1 + (driftFrac * t) / tEnd;
    let raw = S.rawBlack + span * lum + S.noiseRaw * gaussian(rand);
    if (S.humRaw) raw += S.humRaw * Math.sin(2 * Math.PI * S.humHz * t);
    raw = Math.max(0, Math.min(4095, Math.round(raw)));
    acc += raw;
    if (++k === S.decim) { out[o++] = acc; acc = 0; k = 0; }
  }

  // Ping replies: send every 250 ms of page time; USB delays each way at least 0.25 ms.
  const pongs = [];
  if (pings) {
    const tFirst = log.ts[0] - leadS * 1000 + 50, tLast = log.ts[log.ts.length - 1] + 200;
    let id = 0;
    for (let send = tFirst; send < tLast; send += 250) {
      const [upMin, upMean] = clock.up ?? [0.25, 0.6];
      const [downMin, downMean] = clock.down ?? [0.25, 0.6];
      const up = upMin + upMean * -Math.log(1 - rand());
      const down = downMin + downMean * -Math.log(1 - rand()) + (clock.down ? 0 : rand() < 0.2 ? 2 * rand() : 0);
      const devAt = toDev(send + up);
      pongs.push({ id: id++ & 0xff, send, recv: send + up + down, raw: Math.floor(devAt * S.adcRate) });
    }
  }

  return {
    format: 'ssvep-rig-capture',
    version: 1,
    samples: out,
    adcRate: S.adcRate,
    decim: S.decim,
    fullScale: 4095 * S.decim,
    gaps: [],
    pongs,
    info: { proto: 1, fw: 'sim', decim: S.decim, adcRate: S.adcRate, perPacket: 100, adcBits: 12, board: 'simulated' },
    plan,
    frameLog: log,
    truth: { display, ppm, leadS, P, lat, scanFrac, compositorDrops: [...compositorDrops] },
  };
}

// Convenience for tests and demos: build a plan, an ideal frame log and a capture.
export function simulateRun(kind = 'standard', display = DISPLAYS.oled240, opts = {}) {
  const plan = buildPlan(kind, opts.pageRefreshHz ?? display.refreshHz, opts.planOverrides ?? {});
  const truePeriodMs = 1000 / display.refreshHz;
  const log = idealFrameLog(plan, { periodMs: truePeriodMs, skip: opts.skip ?? [], jitterMs: opts.tsJitterMs ?? 0 });
  return simulateCapture(plan, log, { display, ...opts });
}
