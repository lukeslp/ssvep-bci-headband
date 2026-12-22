// Decoder load for the "under load" segments: the kit's FBCCA on synthetic 8-channel EEG,
// four times a second, as a live system would run it in a worker.
import { fbccaScores } from '../../kit/src/decoder.js';
import { synthEpoch } from '../../kit/src/synth.js';

let timer = null;
let k = 0;

self.onmessage = (e) => {
  if (e.data?.cmd === 'start' && !timer) {
    const freqs = e.data.freqs;
    timer = setInterval(() => {
      const epoch = synthEpoch({ freq: freqs[k % freqs.length], nChannels: 8, seconds: 1, seed: ++k });
      const t0 = performance.now();
      fbccaScores(epoch, freqs, 250);
      self.postMessage({ ms: performance.now() - t0 });
    }, 250);
  } else if (e.data?.cmd === 'stop') {
    clearInterval(timer);
    timer = null;
  }
};
