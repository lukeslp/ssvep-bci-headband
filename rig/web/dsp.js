// Small numeric helpers for the timing analyzer. No dependencies; runs in Node and browsers.

export function mean(a, i0 = 0, i1 = a.length) {
  let s = 0;
  for (let i = i0; i < i1; i++) s += a[i];
  return i1 > i0 ? s / (i1 - i0) : NaN;
}

export function sd(a) {
  if (a.length < 2) return 0;
  const m = mean(a);
  let s = 0;
  for (const v of a) s += (v - m) * (v - m);
  return Math.sqrt(s / (a.length - 1));
}

export function median(a) {
  if (!a.length) return NaN;
  const s = Float64Array.from(a).sort();
  const h = s.length >> 1;
  return s.length % 2 ? s[h] : 0.5 * (s[h - 1] + s[h]);
}

// Percentile (0..100) of a[i0:i1], estimated from at most ~maxN evenly strided samples.
export function percentile(a, p, i0 = 0, i1 = a.length, maxN = 200000) {
  const n = i1 - i0;
  if (n <= 0) return NaN;
  const stride = Math.max(1, Math.floor(n / maxN));
  const s = [];
  for (let i = i0; i < i1; i += stride) s.push(a[i]);
  s.sort((x, y) => x - y);
  const k = Math.min(s.length - 1, Math.max(0, Math.round((p / 100) * (s.length - 1))));
  return s[k];
}

// Centered moving average of x[i0:i1] with an odd window length; the window shrinks at the
// edges of x (not of the range). Uses a running sum, so memory is just the output.
export function movingAverage(x, len, i0 = 0, i1 = x.length) {
  const L = Math.max(1, len | 1);
  const h = (L - 1) >> 1;
  const n = x.length;
  const out = new Float32Array(i1 - i0);
  let lo = Math.max(0, i0 - h), hi = Math.min(n, i0 + h + 1);
  let s = 0;
  for (let k = lo; k < hi; k++) s += x[k];
  for (let i = i0; i < i1; i++) {
    const nlo = Math.max(0, i - h), nhi = Math.min(n, i + h + 1);
    while (hi < nhi) s += x[hi++];
    while (lo < nlo) s -= x[lo++];
    out[i - i0] = s / (hi - lo);
  }
  return out;
}

// Frequency of the largest spectral peak of x[i0:i1] between fmin and fmax, from a
// Hann-windowed FFT zero-padded to at least 16 times the window length.
export function peakFrequency(x, i0, i1, fs, fmin, fmax) {
  const n = i1 - i0;
  let N = 1;
  while (N < 16 * n) N *= 2;
  const re = new Float64Array(N), im = new Float64Array(N);
  let m = 0;
  for (let i = i0; i < i1; i++) m += x[i];
  m /= n;
  for (let i = 0; i < n; i++) re[i] = (x[i0 + i] - m) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
  fft(re, im);
  const k0 = Math.max(1, Math.floor((fmin * N) / fs)), k1 = Math.min(N / 2 - 1, Math.ceil((fmax * N) / fs));
  let kb = k0, pb = -1;
  for (let k = k0; k <= k1; k++) {
    const p = re[k] * re[k] + im[k] * im[k];
    if (p > pb) { pb = p; kb = k; }
  }
  return (kb * fs) / N;
}

export function wrapPi(a) {
  let r = (a + Math.PI) % (2 * Math.PI);
  if (r < 0) r += 2 * Math.PI;
  return r - Math.PI;
}

// Solve A x = b for a small dense system (Gaussian elimination, partial pivoting).
export function solve(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-300) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n];
    for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
    x[r] = s / M[r][r];
  }
  return x;
}

// Ordinary least squares y ~ X (rows of predictors). Returns coefficients and residual SD.
export function ols(rows, y) {
  const p = rows[0].length;
  const A = Array.from({ length: p }, () => new Array(p).fill(0));
  const b = new Array(p).fill(0);
  for (let i = 0; i < y.length; i++) {
    const r = rows[i];
    for (let j = 0; j < p; j++) {
      b[j] += r[j] * y[i];
      for (let k = j; k < p; k++) A[j][k] += r[j] * r[k];
    }
  }
  for (let j = 0; j < p; j++) for (let k = 0; k < j; k++) A[j][k] = A[k][j];
  const coef = solve(A, b);
  if (!coef) return null;
  let ss = 0;
  for (let i = 0; i < y.length; i++) {
    let e = y[i];
    for (let j = 0; j < p; j++) e -= coef[j] * rows[i][j];
    ss += e * e;
  }
  return { coef, residSd: Math.sqrt(ss / Math.max(1, y.length - p)) };
}

// Least-squares fit of c + sum_h (a_h sin(2 pi h f tau) + b_h cos(2 pi h f tau)).
// tau: times in seconds (any array), y: values. Harmonics come from angle addition on
// the fundamental, so each sample costs one sin and one cos.
export function fitHarmonics(tau, y, f, nHarm = 3) {
  const p = 1 + 2 * nHarm;
  const A = Array.from({ length: p }, () => new Array(p).fill(0));
  const b = new Array(p).fill(0);
  const row = new Float64Array(p);
  let sy = 0, syy = 0;
  for (let i = 0; i < y.length; i++) {
    const w = 2 * Math.PI * f * tau[i];
    const s1 = Math.sin(w), c1 = Math.cos(w);
    row[0] = 1;
    let s = s1, c = c1;
    for (let h = 0; h < nHarm; h++) {
      row[1 + 2 * h] = s;
      row[2 + 2 * h] = c;
      const s2 = s * c1 + c * s1;
      c = c * c1 - s * s1;
      s = s2;
    }
    const v = y[i];
    sy += v;
    syy += v * v;
    for (let j = 0; j < p; j++) {
      b[j] += row[j] * v;
      for (let k = j; k < p; k++) A[j][k] += row[j] * row[k];
    }
  }
  for (let j = 0; j < p; j++) for (let k = 0; k < j; k++) A[j][k] = A[k][j];
  const coef = solve(A, b);
  if (!coef) return null;
  // Residual sum of squares from the normal equations: y'y - coef' b.
  let fitSS = 0;
  for (let j = 0; j < p; j++) fitSS += coef[j] * b[j];
  const ssRes = Math.max(0, syy - fitSS);
  const ssTot = syy - (sy * sy) / y.length;
  const amp = [], phase = [];
  for (let h = 0; h < nHarm; h++) {
    const a = coef[1 + 2 * h], bb = coef[2 + 2 * h];
    amp.push(Math.hypot(a, bb));
    phase.push(Math.atan2(bb, a)); // a sin w + b cos w = A sin(w + phase)
  }
  return { c: coef[0], amp, phase, r2: ssTot > 0 ? 1 - ssRes / ssTot : 0, residSd: Math.sqrt(ssRes / Math.max(1, y.length - p)) };
}

// Least-squares fit of c + sum_i (a_i sin(2 pi f_i tau) + b_i cos(2 pi f_i tau)) for a list
// of frequencies (any spacing). Returns amplitudes and phases in the order given.
export function fitFreqs(tau, y, freqs) {
  const p = 1 + 2 * freqs.length;
  const A = Array.from({ length: p }, () => new Array(p).fill(0));
  const b = new Array(p).fill(0);
  const row = new Float64Array(p);
  for (let i = 0; i < y.length; i++) {
    row[0] = 1;
    for (let j = 0; j < freqs.length; j++) {
      const w = 2 * Math.PI * freqs[j] * tau[i];
      row[1 + 2 * j] = Math.sin(w);
      row[2 + 2 * j] = Math.cos(w);
    }
    for (let j = 0; j < p; j++) {
      b[j] += row[j] * y[i];
      for (let k = j; k < p; k++) A[j][k] += row[j] * row[k];
    }
  }
  for (let j = 0; j < p; j++) for (let k = 0; k < j; k++) A[j][k] = A[k][j];
  const coef = solve(A, b);
  if (!coef) return null;
  return {
    c: coef[0],
    amp: freqs.map((_, j) => Math.hypot(coef[1 + 2 * j], coef[2 + 2 * j])),
    phase: freqs.map((_, j) => Math.atan2(coef[2 + 2 * j], coef[1 + 2 * j])),
  };
}

// Golden-section search for the maximum of a unimodal function on [a, b].
export function goldenMax(fn, a, b, tol = 1e-7) {
  const g = (Math.sqrt(5) - 1) / 2;
  let c = b - g * (b - a), d = a + g * (b - a);
  let fc = fn(c), fd = fn(d);
  while (b - a > tol) {
    if (fc > fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = fn(c); }
    else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = fn(d); }
  }
  return 0.5 * (a + b);
}

// In-place radix-2 complex FFT. re and im are Float64Arrays of a power-of-two length.
export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ar = re[i + k], ai = im[i + k];
        const br = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci;
        const bi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ar + br; im[i + k] = ai + bi;
        re[i + k + len / 2] = ar - br; im[i + k + len / 2] = ai - bi;
        const t = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = t;
      }
    }
  }
}

// Amplitude spectrum of x[i0:i0+n] (n a power of two) with a Hann window.
// Returns amplitudes of equivalent sinusoids and the bin spacing in Hz.
export function amplitudeSpectrum(x, i0, n, fs) {
  const re = new Float64Array(n), im = new Float64Array(n);
  let m = 0;
  for (let i = 0; i < n; i++) m += x[i0 + i];
  m /= n;
  let wsum = 0;
  for (let i = 0; i < n; i++) {
    const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n);
    wsum += w;
    re[i] = (x[i0 + i] - m) * w;
  }
  fft(re, im);
  const amp = new Float64Array(n / 2);
  for (let k = 0; k < n / 2; k++) amp[k] = (2 * Math.hypot(re[k], im[k])) / wsum;
  return { amp, df: fs / n };
}

// Amplitude of a sinusoid at frequency f in x[i0:i1] sampled at fs (single-bin DFT).
export function toneAmplitude(x, i0, i1, fs, f) {
  let re = 0, im = 0, m = 0;
  for (let i = i0; i < i1; i++) m += x[i];
  m /= i1 - i0;
  for (let i = i0; i < i1; i++) {
    const a = (2 * Math.PI * f * (i - i0)) / fs;
    re += (x[i] - m) * Math.cos(a);
    im -= (x[i] - m) * Math.sin(a);
  }
  return (2 * Math.hypot(re, im)) / (i1 - i0);
}

export function largestPowerOfTwoAtMost(n) {
  let p = 1;
  while (p * 2 <= n) p *= 2;
  return p;
}
