export const FREQUENCIES = [8, 9.5, 11.5, 13];
export const RATE = 256;
const bands = [[6.5, .62], [14, .25], [22, .13]];

function dot(a, b) {
  let total = 0;
  for (let i = 0; i < a.length; i++) total += a[i] * b[i];
  return total;
}

function center(values) {
  const mean = values.reduce((sum, x) => sum + x, 0) / values.length;
  return Float64Array.from(values, x => x - mean);
}

function orthonormal(vectors) {
  const basis = [];
  for (const vector of vectors) {
    const next = center(vector);
    for (const axis of basis) {
      const projection = dot(next, axis);
      for (let i = 0; i < next.length; i++) next[i] -= projection * axis[i];
    }
    const norm = Math.sqrt(dot(next, next));
    if (norm >= 1e-7) basis.push(next.map(value => value / norm));
  }
  return basis;
}

function filter(samples, cutoff, rate, highPass) {
  const omega = 2 * Math.PI * cutoff / rate;
  const cosine = Math.cos(omega);
  const alpha = Math.sin(omega) / Math.SQRT2;
  const denominator = 1 + alpha;
  const b0 = (1 + (highPass ? cosine : -cosine)) / (2 * denominator);
  const b1 = (highPass ? -2 : 2) * b0;
  const a1 = -2 * cosine / denominator;
  const a2 = (1 - alpha) / denominator;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return samples.map(value => {
    const output = b0 * value + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = value; y2 = y1; y1 = output;
    return output;
  });
}

function bandpass(samples, lower, upper, rate) {
  const pass = values => filter(filter(values, lower, rate, true), upper, rate, false);
  return pass(pass(center(samples)).reverse()).reverse();
}

// Power iteration on the cross-correlation Gram matrix estimates squared CCA.
function canonicalScore(signal, reference) {
  const cross = signal.map(a => reference.map(b => dot(a, b)));
  const gram = cross.map(a => cross.map(b => dot(a, b)));
  if (!gram.length) return 0;
  let strongest = 0;
  for (let i = 1; i < gram.length; i++) {
    if (gram[i][i] > gram[strongest][strongest]) strongest = i;
  }
  let axis = gram.map((_, i) => Number(i === strongest));
  for (let step = 0; step < 12; step++) {
    const product = gram.map(row => dot(row, axis));
    const norm = Math.sqrt(dot(product, product));
    if (norm < 1e-9) return 0;
    axis = product.map(value => value / norm);
  }
  return Math.min(1, dot(axis, gram.map(row => dot(row, axis))));
}

export class Decoder {
  constructor(rate = RATE, frequencies = FREQUENCIES) {
    if (!Number.isFinite(rate) || rate < 100 || rate > 2000) throw Error("Supported sampling rate is 100–2000 Hz");
    if (frequencies.length < 2 || new Set(frequencies).size !== frequencies.length ||
        frequencies.some(hz => !Number.isFinite(hz) || hz < 6.5 || hz > 42)) throw Error("Invalid frequency tags");
    this.rate = rate;
    this.size = Math.round(rate * 1.25);
    this.bases = frequencies.map(hz => {
      const vectors = [];
      for (let h = 1; h * hz <= 42; h++) {
        for (const fn of [Math.sin, Math.cos]) {
          vectors.push(Float64Array.from({length: this.size}, (_, i) => fn(2 * Math.PI * h * hz * i / rate)));
        }
      }
      return orthonormal(vectors);
    });
  }
  score(rows) {
    if (rows.length < this.size) return null;
    const window = rows.slice(-this.size);
    const channels = window[0].map((_, i) => Float64Array.from(window, row => row[i]));
    const usable = channels.filter(channel => {
      if (!channel.every(Number.isFinite)) return false;
      const middle = center(channel);
      const rms = Math.sqrt(dot(middle, middle) / middle.length);
      return rms >= .15 && rms <= 100 && middle.every(x => Math.abs(x) < 250);
    });
    const scores = this.bases.map(() => 0);
    if (usable.length >= 2) {
      for (const [lower, weight] of bands) {
        const signal = orthonormal(usable.map(x => bandpass(x, lower, 42, this.rate)));
        this.bases.forEach((basis, i) => { scores[i] += weight * canonicalScore(signal, basis); });
      }
    }
    return {scores, usable: usable.length};
  }
}

export class SelectionGate {
  constructor() { this.reset(); }
  reset() { this.candidate = -1; this.streak = 0; this.quiet = 0; this.latched = false; }
  update(result) {
    if (!result) return {state: "warming"};
    if (result.usable < 2) {
      this.candidate = -1; this.streak = 0; this.quiet = 0;
      return {state: "quality"};
    }
    const [first, second] = result.scores.map((score,index) => ({score,index})).sort((a,b) => b.score-a.score);
    if (first.score < .32 || first.score - second.score < .11) {
      this.streak = 0; this.candidate = -1; this.quiet++;
      if (this.quiet >= 2) this.latched = false;
      return {state: this.latched ? "release" : "idle"};
    }
    this.quiet = 0;
    if (this.latched) return {state: "release"};
    this.streak = this.candidate === first.index ? this.streak + 1 : 1;
    this.candidate = first.index;
    if (this.streak < 2) return {state: "candidate"};
    this.latched = true;
    return {state: "commit", index:first.index};
  }
}

export function makeSimulator(seed = 2628) {
  let index = 0, envelope = 0, active = 0;
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296 - .5;
  };
  return (count, target = -1) => Array.from({length: count}, () => {
    const t = index++ / RATE;
    if (target >= 0) active = target;
    envelope += ((target >= 0 ? 1 : 0) - envelope) * .035;
    const phase = 2 * Math.PI * FREQUENCIES[active] * t;
    return [0,1,2].map(c => {
      const drift = 2.5*Math.sin(2*Math.PI*2.1*t+c) + 1.6*Math.sin(2*Math.PI*10.2*t+c*.55);
      const carrier = 6.2*Math.sin(phase+c*.36) + 3.7*Math.sin(phase*2+c*.43) + 2.1*Math.sin(phase*3);
      return drift + 6*(random()+random()) + carrier*envelope*[.9,1.2,.83][c];
    });
  });
}
