// Test plans for the photodiode timing rig.
//
// A plan is a list of segments, each a run of display frames. The page draws them under
// the sensor; the analyzer reads them back from the photodiode trace. Plans are plain JSON
// so a capture file carries the exact plan it was recorded with.
//
// Frame indices are refresh indices counted from the first frame, derived from
// requestAnimationFrame timestamps, so a missed vsync skips an index instead of
// shifting everything after it. Toggle segments are the exception: they flip the patch
// once per callback, so every missed vsync shows up as one missing transition.

import { luminance } from '../../kit/src/stimulus.js';
import { rng } from '../../kit/src/synth.js';

// The twelve-target layout used for the report's benchmark (9.25 to 14.75 Hz in 0.5 Hz
// steps, phases cycling 0, pi/2, pi, 3pi/2).
export const TARGETS_12 = Object.freeze(
  Array.from({ length: 12 }, (_, i) => Object.freeze({ freq: 9.25 + 0.5 * i, phase: ((i % 4) * Math.PI) / 2 })),
);

export const STANDARD = Object.freeze({
  leadS: 1, // black: the analyzer's dark reference
  whiteS: 1, // white: bright reference, backlight or OLED PWM, rise time
  blackS: 1,
  rampLevels: [0, 16, 32, 48, 64, 80, 96, 112, 128, 144, 160, 176, 192, 208, 224, 240, 255],
  rampStepS: 0.3, // luminance response (gamma)
  gapS: 0.5,
  toggleS: 10, // flip every callback: refresh rate, jitter, missed frames at idle
  controlS: 4, // positive control: deliberate main-thread stalls the rig must catch
  stalls: 3,
  stallFrames: 2.5,
  stimS: 2.5, // each target's sampled sinusoid: delivered frequency and phase
  stimAmp: 1,
  targets: TARGETS_12,
  flashes: 20, // short white flashes at irregular intervals: onset jitter and latency
  flashS: 0.05,
  flashGapS: [0.25, 0.45],
  seed: 7,
  loadS: 10, // flip every callback while the full layout redraws and a decoder runs
  endWhiteS: 0.5, // compared with the first white segment: brightness drift
  endS: 0.5,
});

export const ENDURANCE = Object.freeze({
  leadS: 1,
  whiteS: 1,
  blackS: 1,
  gapS: 0.5,
  minutes: 10, // the report's Phase 0 gate: no unexplained dropped frames in 10 minutes
  endWhiteS: 0.5,
  endS: 0.5,
});

export const TOGGLE_KINDS = Object.freeze(['toggle', 'control', 'load']);
export const isToggle = (seg) => TOGGLE_KINDS.includes(seg.kind);

export function buildPlan(kind, refreshHz, overrides = {}) {
  if (!(refreshHz > 20 && refreshHz < 1000)) throw new Error(`implausible refresh rate ${refreshHz}`);
  const cfg = { ...(kind === 'endurance' ? ENDURANCE : STANDARD), ...overrides };
  const fr = (s) => Math.max(1, Math.round(s * refreshHz));
  const segments = [];
  let start = 0;
  const add = (name, segKind, frames, extra = {}) => {
    segments.push({ i: segments.length, name, kind: segKind, start, frames, ...extra });
    start += frames;
  };
  const gap = () => add('gap', 'level', fr(cfg.gapS), { v: 0 });

  add('lead', 'level', fr(cfg.leadS), { v: 0 });
  add('white', 'level', fr(cfg.whiteS), { v: 1 });
  add('black', 'level', fr(cfg.blackS), { v: 0 });
  if (kind === 'standard') {
    const per = fr(cfg.rampStepS);
    add('ramp', 'ramp', per * cfg.rampLevels.length, { levels: [...cfg.rampLevels], perLevel: per });
    gap();
    add('toggle', 'toggle', fr(cfg.toggleS));
    gap();
    const ctrl = fr(cfg.controlS);
    const stalls = Array.from({ length: cfg.stalls }, (_, j) => Math.round((ctrl * (j + 1)) / (cfg.stalls + 1)));
    add('control', 'control', ctrl, { stalls, stallFrames: cfg.stallFrames });
    cfg.targets.forEach((t, j) => {
      gap();
      add(`stim${j + 1}`, 'stim', fr(cfg.stimS), { freq: t.freq, phase: t.phase, amp: cfg.stimAmp });
    });
    gap();
    const rand = rng(cfg.seed);
    const nF = fr(cfg.flashS);
    const flashes = [];
    let k = fr(0.2);
    for (let j = 0; j < cfg.flashes; j++) {
      flashes.push({ start: k, frames: nF });
      k += nF + fr(cfg.flashGapS[0] + rand() * (cfg.flashGapS[1] - cfg.flashGapS[0]));
    }
    add('flashes', 'flashes', k, { flashes });
    gap();
    add('load', 'load', fr(cfg.loadS), { grid: true, worker: true });
    gap();
  } else if (kind === 'endurance') {
    gap();
    add('load', 'load', fr(cfg.minutes * 60), { grid: true, worker: true });
    gap();
  } else {
    throw new Error(`unknown plan kind ${kind}`);
  }
  add('endWhite', 'level', fr(cfg.endWhiteS), { v: 1 });
  add('end', 'level', fr(cfg.endS), { v: 0 });
  return { version: 1, kind, refreshHz, config: cfg, segments, totalFrames: start };
}

// Index of the segment containing frame f, or -1 past the end. hint: a starting guess.
export function segmentIndexAt(plan, f, hint = 0) {
  const segs = plan.segments;
  if (f < 0 || f >= plan.totalFrames) return -1;
  let i = Math.min(Math.max(0, hint), segs.length - 1);
  while (i > 0 && f < segs[i].start) i--;
  while (i < segs.length - 1 && f >= segs[i].start + segs[i].frames) i++;
  return i;
}

// Intended luminance in [0, 1] for frame k of a segment (k counts from the segment's first
// frame). Toggle segments return null: the page flips them once per callback.
export function valueAt(plan, seg, k) {
  switch (seg.kind) {
    case 'level':
      return seg.v;
    case 'ramp':
      return seg.levels[Math.min(seg.levels.length - 1, Math.floor(k / seg.perLevel))] / 255;
    case 'stim':
      return luminance(k, plan.refreshHz, seg.freq, seg.phase, seg.amp);
    case 'flashes':
      for (const fl of seg.flashes) if (k >= fl.start && k < fl.start + fl.frames) return 1;
      return 0;
    default:
      return null;
  }
}

// Gray level actually drawn for a luminance value.
export const toGray = (v) => Math.max(0, Math.min(255, Math.round(255 * v)));

export function planSeconds(plan) {
  return plan.totalFrames / plan.refreshHz;
}
