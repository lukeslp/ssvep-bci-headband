// Helpers for the page's frame log: one entry per requestAnimationFrame callback.
// Columns: ts (rAF timestamp, ms), f (refresh index since the first frame), v (luminance
// drawn on the sensor patch, 0..1), dur (callback duration, ms), stall (1 if the page
// stalled on purpose for the positive control).

// Least-squares fit ts = originMs + periodMs * f: the page's actual frame clock.
export function fitFrameClock(log) {
  const n = log.f.length;
  let sf = 0, st = 0;
  for (let i = 0; i < n; i++) { sf += log.f[i]; st += log.ts[i]; }
  const mf = sf / n, mt = st / n;
  let sff = 0, sft = 0;
  for (let i = 0; i < n; i++) {
    const df = log.f[i] - mf;
    sff += df * df;
    sft += df * (log.ts[i] - mt);
  }
  const periodMs = sff > 0 ? sft / sff : NaN;
  return { originMs: mt - periodMs * mf, periodMs };
}

// Index of the first callback whose frame index is >= f (log.f is increasing), or -1.
export function firstCallbackAtOrAfter(log, f) {
  let lo = 0, hi = log.f.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (log.f[mid] < f) lo = mid + 1;
    else hi = mid;
  }
  return lo < log.f.length ? lo : -1;
}

// What the page itself could see: skipped refresh indices and slow callbacks.
export function pageStats(log, fromF = -Infinity, toF = Infinity) {
  const { periodMs } = fitFrameClock(log);
  let callbacks = 0, missed = 0, gaps = 0, slow = 0, stalls = 0;
  for (let i = 0; i < log.f.length; i++) {
    if (log.f[i] < fromF || log.f[i] >= toF) continue;
    callbacks++;
    if (log.stall?.[i]) stalls++;
    else if (log.dur?.[i] > 0.5 * periodMs) slow++;
    if (i > 0 && log.f[i - 1] >= fromF) {
      const d = log.f[i] - log.f[i - 1];
      if (d > 1 && !log.stall?.[i - 1]) { gaps++; missed += d - 1; }
    }
  }
  return { callbacks, gaps, missed, slow, stalls, periodMs };
}

// Did the page skip a refresh index anywhere in [fromF, toF]?
export function pageSawGap(log, fromF, toF) {
  const i0 = Math.max(1, firstCallbackAtOrAfter(log, fromF));
  if (i0 < 1) return false;
  for (let i = i0; i < log.f.length && log.f[i - 1] <= toF; i++) if (log.f[i] - log.f[i - 1] > 1) return true;
  return false;
}
