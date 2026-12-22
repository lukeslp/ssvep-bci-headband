// Training-free SSVEP decoding: CCA and filter-bank CCA (FBCCA).
// Plain JavaScript with no dependencies, so the same file runs in Node for
// tests and in a browser or Web Worker in the live system.
//
// Data layout: an epoch is an array of channels, each a Float64Array of
// samples (channels x samples), already re-referenced.
//
// References:
//   Lin et al. 2006, IEEE TBME 53(12):2610, doi:10.1109/TBME.2006.886577 (CCA)
//   Chen et al. 2015, J Neural Eng 12:046008, doi:10.1088/1741-2560/12/4/046008 (FBCCA)

// ---------- small linear algebra ----------

function centerColumns(cols) {
  return cols.map((c) => {
    let m = 0;
    for (let i = 0; i < c.length; i++) m += c[i];
    m /= c.length;
    const out = new Float64Array(c.length);
    for (let i = 0; i < c.length; i++) out[i] = c[i] - m;
    return out;
  });
}

function dot(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

// Orthonormal basis for the column space (modified Gram-Schmidt, twice for
// numerical stability). Drops columns that are linearly dependent.
function orthonormalBasis(cols, tol = 1e-10) {
  const q = [];
  for (const c of cols) {
    const v = Float64Array.from(c);
    for (let pass = 0; pass < 2; pass++) {
      for (const u of q) {
        const p = dot(u, v);
        for (let i = 0; i < v.length; i++) v[i] -= p * u[i];
      }
    }
    const n = Math.sqrt(dot(v, v));
    if (n > tol) {
      for (let i = 0; i < v.length; i++) v[i] /= n;
      q.push(v);
    }
  }
  return q;
}

// Eigenvalues of a small symmetric matrix (cyclic Jacobi).
function symmetricEigenvalues(a) {
  const n = a.length;
  const m = a.map((row) => Float64Array.from(row));
  for (let sweep = 0; sweep < 100; sweep++) {
    let off = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += m[i][j] * m[i][j];
    if (off < 1e-22) break;
    for (let p = 0; p < n; p++) {
      for (let r = p + 1; r < n; r++) {
        if (Math.abs(m[p][r]) < 1e-300) continue;
        const theta = (m[r][r] - m[p][p]) / (2 * m[p][r]);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1);
        const s = t * c;
        for (let k = 0; k < n; k++) {
          const mkp = m[k][p];
          const mkr = m[k][r];
          m[k][p] = c * mkp - s * mkr;
          m[k][r] = s * mkp + c * mkr;
        }
        for (let k = 0; k < n; k++) {
          const mpk = m[p][k];
          const mrk = m[r][k];
          m[p][k] = c * mpk - s * mrk;
          m[r][k] = s * mpk + c * mrk;
        }
      }
    }
  }
  return m.map((row, i) => row[i]).sort((x, y) => y - x);
}

// Canonical correlations between two sets of columns (each a list of
// equal-length sample vectors). Returns them sorted, largest first.
export function canonicalCorrelations(xCols, yCols) {
  const qx = orthonormalBasis(centerColumns(xCols));
  const qy = orthonormalBasis(centerColumns(yCols));
  if (!qx.length || !qy.length) return [0];
  // M = Qx^T Qy; singular values of M are the canonical correlations.
  const [small, large] = qx.length <= qy.length ? [qx, qy] : [qy, qx];
  const m = small.map((u) => large.map((v) => dot(u, v)));
  const mmt = m.map((ri) => m.map((rj) => dot(ri, rj)));
  return symmetricEigenvalues(mmt).map((e) => Math.sqrt(Math.max(0, Math.min(1, e))));
}

// ---------- references ----------

// Sine-cosine reference set for one stimulus frequency, harmonics 1..nHarmonics.
export function referenceSignals(freq, fs, nSamples, nHarmonics = 5, delaySamples = 0) {
  const refs = [];
  for (let h = 1; h <= nHarmonics; h++) {
    const s = new Float64Array(nSamples);
    const c = new Float64Array(nSamples);
    for (let i = 0; i < nSamples; i++) {
      const t = (i + delaySamples) / fs;
      s[i] = Math.sin(2 * Math.PI * h * freq * t);
      c[i] = Math.cos(2 * Math.PI * h * freq * t);
    }
    refs.push(s, c);
  }
  return refs;
}

// ---------- filters ----------

// Second-order sections from the RBJ audio EQ cookbook (bilinear transform).
function biquad(type, f0, fs, q) {
  const w0 = (2 * Math.PI * f0) / fs;
  const alpha = Math.sin(w0) / (2 * q);
  const cw = Math.cos(w0);
  let b;
  if (type === 'lowpass') b = [(1 - cw) / 2, 1 - cw, (1 - cw) / 2];
  else if (type === 'highpass') b = [(1 + cw) / 2, -(1 + cw), (1 + cw) / 2];
  else if (type === 'notch') b = [1, -2 * cw, 1];
  else throw new Error(`unknown biquad ${type}`);
  const a0 = 1 + alpha;
  return {
    b: b.map((v) => v / a0),
    a: [1, (-2 * cw) / a0, (1 - alpha) / a0],
  };
}

function runSection(x, { b, a }) {
  const y = new Float64Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const x0 = x[i];
    const y0 = b[0] * x0 + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2;
    x2 = x1; x1 = x0; y2 = y1; y1 = y0;
    y[i] = y0;
  }
  return y;
}

// 4th-order Butterworth = two biquads with these Q values.
const BUTTER4_Q = [0.5411961, 1.3065630];

export function bandpassSections(lowHz, highHz, fs) {
  const secs = [];
  if (lowHz > 0) for (const q of BUTTER4_Q) secs.push(biquad('highpass', lowHz, fs, q));
  if (highHz < fs / 2) for (const q of BUTTER4_Q) secs.push(biquad('lowpass', highHz, fs, q));
  return secs;
}

export function notchSections(lineHz, fs, q = 30) {
  const secs = [];
  for (let h = lineHz; h < fs / 2; h += lineHz) secs.push(biquad('notch', h, fs, q));
  return secs;
}

// Zero-phase filtering (forward and backward) with reflected padding.
export function filtfilt(x, sections) {
  if (!sections.length) return Float64Array.from(x);
  const pad = Math.min(x.length - 1, 3 * 4 * sections.length);
  const n = x.length + 2 * pad;
  const ext = new Float64Array(n);
  for (let i = 0; i < pad; i++) ext[i] = 2 * x[0] - x[pad - i];
  ext.set(x, pad);
  for (let i = 0; i < pad; i++) ext[pad + x.length + i] = 2 * x[x.length - 1] - x[x.length - 2 - i];
  let y = ext;
  for (const s of sections) y = runSection(y, s);
  y.reverse();
  for (const s of sections) y = runSection(y, s);
  y.reverse();
  return y.slice(pad, pad + x.length);
}

// ---------- streaming (causal) filtering for a live decoder ----------

// One biquad with state (direct form II transposed).
class SectionState {
  constructor({ b, a }) { this.b = b; this.a = a; this.z1 = 0; this.z2 = 0; }
  step(x) {
    const y = this.b[0] * x + this.z1;
    this.z1 = this.b[1] * x - this.a[1] * y + this.z2;
    this.z2 = this.b[2] * x - this.a[2] * y;
    return y;
  }
}

// Causal notch and FBCCA filter bank for a live stream. State carries across push() calls, so
// the newest sample never sits at a filter edge, as it does when each window is filtered on its
// own. The phase lag is the same in every trial; CCA ignores it and trained templates absorb it.
// On real dry-electrode recordings, a running causal filter beat zero-phase filtering of the
// window plus history (bench/README.md).
export class StreamingFilterBank {
  constructor(nChannels, fs, opts = {}) {
    const o = { ...FBCCA_DEFAULTS, ...opts };
    const bands = [];
    for (let m = 1; m <= o.nBands; m++) {
      const low = o.bandStepHz * m;
      const high = Math.min(o.upperHz, fs / 2 - 1);
      if (low >= high) break;
      bands.push(bandpassSections(low, high, fs));
    }
    const notch = o.lineHz ? notchSections(o.lineHz, fs) : [];
    this.nBands = bands.length;
    this.chains = Array.from({ length: nChannels }, () => ({
      offset: null,
      notch: notch.map((sec) => new SectionState(sec)),
      bands: bands.map((secs) => secs.map((sec) => new SectionState(sec))),
    }));
  }

  // Forget all filter state, for example after a gap in the stream.
  reset() {
    for (const ch of this.chains) {
      ch.offset = null;
      for (const sec of [...ch.notch, ...ch.bands.flat()]) { sec.z1 = 0; sec.z2 = 0; }
    }
  }

  // chunk[channel] holds new samples. Returns out[band][channel], the filtered new samples.
  push(chunk) {
    const out = Array.from({ length: this.nBands }, () => chunk.map((samples) => new Float64Array(samples.length)));
    chunk.forEach((samples, c) => {
      const ch = this.chains[c];
      if (ch.offset === null && samples.length) ch.offset = samples[0]; // dry contacts sit at tens of millivolts; start from there
      for (let i = 0; i < samples.length; i++) {
        let x = samples[i] - ch.offset;
        for (const sec of ch.notch) x = sec.step(x);
        for (let m = 0; m < this.nBands; m++) {
          let y = x;
          for (const sec of ch.bands[m]) y = sec.step(y);
          out[m][c][i] = y;
        }
      }
    });
    return out;
  }
}

// FBCCA on sub-band windows that are already filtered, such as the latest samples kept from
// StreamingFilterBank output: bands[m][channel] is an array of n samples.
export function fbccaScoresFiltered(bands, freqs, fs, opts = {}) {
  const o = { ...FBCCA_DEFAULTS, ...opts };
  const n = bands[0][0].length;
  const refs = freqs.map((f) => referenceSignals(f, fs, n, o.nHarmonics));
  const scores = new Array(freqs.length).fill(0);
  bands.forEach((sub, i) => {
    const w = Math.pow(i + 1, -o.a) + o.b;
    for (let k = 0; k < freqs.length; k++) {
      const rho = canonicalCorrelations(sub, refs[k])[0];
      scores[k] += w * rho * rho;
    }
  });
  return scores;
}

// ---------- classifiers ----------

// Standard CCA: score each candidate frequency by its largest canonical
// correlation. Uses the same line-noise notch and a single broad band-pass
// (6 to 88 Hz) so comparisons with FBCCA are fair.
// history: leading samples used only to settle the filters, then dropped before scoring.
// It helps a little; for a live stream, StreamingFilterBank (causal, running state) is better.
export function ccaScores(epoch, freqs, fs, { nHarmonics = 5, lineHz = 60, band = [6, 88], history = 0 } = {}) {
  const n = epoch[0].length - history;
  const secs = [...(lineHz ? notchSections(lineHz, fs) : []), ...(band ? bandpassSections(band[0], Math.min(band[1], fs / 2 - 1), fs) : [])];
  const x = epoch.map((ch) => filtfilt(ch, secs).slice(history));
  return freqs.map((f) => canonicalCorrelations(x, referenceSignals(f, fs, n, nHarmonics))[0]);
}

// FBCCA defaults from Chen et al. 2015: sub-band m passes [8m, 88] Hz,
// weights w(m) = m^-1.25 + 0.25, five sub-bands, five harmonics.
export const FBCCA_DEFAULTS = Object.freeze({
  nBands: 5,
  bandStepHz: 8,
  upperHz: 88,
  a: 1.25,
  b: 0.25,
  nHarmonics: 5,
  lineHz: 60,
  history: 0,
});

export function fbccaScores(epoch, freqs, fs, opts = {}) {
  const o = { ...FBCCA_DEFAULTS, ...opts };
  const n = epoch[0].length - o.history;
  const notch = o.lineHz ? notchSections(o.lineHz, fs) : [];
  const cleaned = epoch.map((ch) => filtfilt(ch, notch));
  const refs = freqs.map((f) => referenceSignals(f, fs, n, o.nHarmonics));
  const scores = new Array(freqs.length).fill(0);
  for (let m = 1; m <= o.nBands; m++) {
    const low = o.bandStepHz * m;
    const high = Math.min(o.upperHz, fs / 2 - 1);
    if (low >= high) break;
    const secs = bandpassSections(low, high, fs);
    const sub = cleaned.map((ch) => filtfilt(ch, secs).slice(o.history));
    const w = Math.pow(m, -o.a) + o.b;
    for (let k = 0; k < freqs.length; k++) {
      const rho = canonicalCorrelations(sub, refs[k])[0];
      scores[k] += w * rho * rho;
    }
  }
  return scores;
}

// Pick a target, or decline. The margin rule is a simple idle-state guard:
// commit only when the best score clearly beats the runner-up.
export function decide(scores, { minRatio = 1.0 } = {}) {
  let best = 0, second = -1;
  for (let k = 1; k < scores.length; k++) {
    if (scores[k] > scores[best]) { second = best; best = k; }
    else if (second < 0 || scores[k] > scores[second]) second = k;
  }
  const ratio = second >= 0 && scores[second] > 0 ? scores[best] / scores[second] : Infinity;
  return { index: ratio >= minRatio ? best : null, best, ratio };
}

// ---------- information transfer rate ----------

// Wolpaw ITR in bits per minute. secondsPerSelection should include the
// gaze-shift interval, not only the analysis window.
export function itrBitsPerMinute(nTargets, accuracy, secondsPerSelection) {
  const n = nTargets;
  const p = Math.min(Math.max(accuracy, 0), 1);
  let bits;
  if (p <= 1 / n) bits = 0;
  else if (p === 1) bits = Math.log2(n);
  else bits = Math.log2(n) + p * Math.log2(p) + (1 - p) * Math.log2((1 - p) / (n - 1));
  return (bits * 60) / secondsPerSelection;
}
