// Page harness: runs web/app.js unmodified in Node against a fake DOM, a virtual clock and a
// fake Pico that speaks the real packet format over a fake Web Serial port. The fake Pico
// "sees" whatever gray level the page last drew on the patch, so a whole test runs end to end
// in about a second. The scenarios exercise the sensor-handling states of the page.
//
// One page per process: app.js keeps its state in module scope, and this file replaces global
// timers. test/page.test.js runs each scenario from page-scenarios.mjs in its own process.
import { encodePacket, encodeData, PKT } from '../web/protocol.js';

const realSetImmediate = setImmediate;
const flush = () => new Promise((r) => realSetImmediate(r));

export async function boot({ refreshHz = 60, latencyMs = 8, gamma = 2.2, exitFullscreenMs = 0 } = {}) {
  const H = { now: 0, events: [], seq: 0, log: [], draws: [{ t: -1, g: 0 }], downloads: [], rejections: [], errors: [], frameTs: null, nextPort: null };
  const P = 1000 / refreshHz;

  // ---------------------------------------------------------------- virtual time
  const sched = (t, fn, tag) => { const ev = { t, fn, id: ++H.seq, tag }; H.events.push(ev); return ev; };
  H.sched = sched;
  Object.defineProperty(globalThis, 'performance', { value: { now: () => (H.now += 1e-4) }, configurable: true, writable: true });
  // Wall-clock time follows the virtual clock too, so timestamps in saved files are consistent with it.
  const RealDate = Date, epoch = RealDate.UTC(2026, 10, 30, 20, 0, 0);
  globalThis.Date = class extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(epoch + H.now); }
    static now() { return epoch + H.now; }
  };
  globalThis.setTimeout = (fn, ms = 0, ...a) => sched(H.now + ms, () => fn(...a), 'timeout').id;
  globalThis.clearTimeout = (id) => { H.events = H.events.filter((e) => e.id !== id); };
  globalThis.setInterval = (fn, ms) => {
    const id = ++H.seq;
    const arm = (t) => H.events.push({ t, id, tag: 'interval', fn: () => { arm(t + ms); fn(); } });
    arm(H.now + ms);
    return id;
  };
  globalThis.clearInterval = (id) => { H.events = H.events.filter((e) => e.id !== id); };
  globalThis.requestAnimationFrame = (cb) => {
    const t = (Math.floor(H.now / P + 1e-9) + 1) * P;
    sched(t, () => { H.frameTs = t; try { cb(t); } finally { H.frameTs = null; } }, 'raf');
  };
  H.advance = async (ms, until = null) => {
    const end = H.now + ms;
    for (;;) {
      if (until && until()) return true;
      let best = null;
      for (const e of H.events) if (e.t <= end && (!best || e.t < best.t || (e.t === best.t && e.id < best.id))) best = e;
      if (!best) break;
      H.events.splice(H.events.indexOf(best), 1);
      if (best.t > H.now) H.now = best.t;
      try { best.fn(); } catch (err) { H.errors.push({ t: H.now, tag: best.tag, err }); }
      await flush();
    }
    if (end > H.now) H.now = end;
    await flush();
    return until ? until() : true;
  };
  process.on('unhandledRejection', (err) => H.rejections.push({ t: H.now, where: 'process', err }));

  // ---------------------------------------------------------------- fake DOM
  const parseGray = (s) => (s === '#000' ? 0 : s === '#fff' ? 255 : Number(/rgb\((\d+)/.exec(s)?.[1] ?? 0));
  const ctx = {
    fillStyle: '#000',
    fillRect(x, y, w, h) {
      const patch = x === 24 && w === 120 && h === 120, full = x === 0 && y === 0 && w >= 1000;
      if (!patch && !full) return;
      const t = H.frameTs != null ? H.frameTs + P + latencyMs : H.now + latencyMs;
      const last = H.draws[H.draws.length - 1];
      H.draws.push({ t: Math.max(t, last.t), g: parseGray(ctx.fillStyle) });
    },
  };
  const els = new Map();
  const mkEl = (tag, id) => {
    const handlers = {};
    let text = '';
    const el = {
      tag, id, value: '', hidden: false, inert: false, className: '', tabIndex: 0, children: [], style: {}, attrs: {},
      classList: { add() {}, remove() {} },
      addEventListener(t, f) { (handlers[t] ||= []).push(f); },
      removeEventListener(t, f) { handlers[t] = (handlers[t] || []).filter((x) => x !== f); },
      fire(t, ev = {}) {
        ev.target ??= el;
        for (const f of (handlers[t] || []).slice()) {
          try {
            const r = f(ev);
            if (r && r.catch) r.catch((e) => H.rejections.push({ t: H.now, where: `${id}:${t}`, err: e }));
          } catch (e) { H.errors.push({ t: H.now, tag: `${id}:${t}`, err: e }); }
        }
      },
      append(...k) { el.children.push(...k); },
      replaceChildren(...k) { el.children = k; },
      setAttribute(k, v) { el.attrs[k] = v; },
      scrollIntoView() {}, focus() {}, remove() {}, click() { el.clicked = true; },
      getContext() { return ctx; },
    };
    Object.defineProperty(el, 'textContent', {
      get: () => text,
      set: (v) => { text = String(v); if (id === 'file-status' || id === 'sensor-status') H.log.push([+(H.now / 1000).toFixed(2), id, text]); },
      enumerable: true,
    });
    return el;
  };
  const $ = (id) => { if (!els.has(id)) els.set(id, mkEl('div', id)); return els.get(id); };
  H.el = $;
  $('results').hidden = true;
  $('meter').hidden = true;
  $('verdicts').tBodies = [mkEl('tbody')];
  $('depth').value = '1';
  $('minutes').value = '10';
  $('connect').textContent = 'Connect sensor';
  $('record-only').textContent = 'Record only, for a test on another device';
  const docHandlers = {}, winHandlers = {};
  const fireList = (list, ev) => { for (const f of (list || []).slice()) { try { f(ev); } catch (e) { H.errors.push({ t: H.now, tag: 'doc', err: e }); } } };
  globalThis.document = {
    getElementById: $, createElement: (tag) => mkEl(tag), createElementNS: (ns, tag) => mkEl(tag),
    body: mkEl('body'), fullscreenElement: null, visibilityState: 'visible',
    documentElement: { requestFullscreen: async () => { document.fullscreenElement = {}; } },
    exitFullscreen: () => new Promise((res) => {
      const done = () => { document.fullscreenElement = null; fireList(docHandlers.fullscreenchange, {}); res(); };
      if (exitFullscreenMs) setTimeout(done, exitFullscreenMs); else done();
    }),
    addEventListener: (t, f) => (docHandlers[t] ||= []).push(f),
    removeEventListener: (t, f) => { docHandlers[t] = (docHandlers[t] || []).filter((x) => x !== f); },
  };
  globalThis.window = globalThis;
  globalThis.innerWidth = 1280; globalThis.innerHeight = 800; globalThis.devicePixelRatio = 1;
  globalThis.screen = { width: 1280, height: 800 };
  globalThis.addEventListener = (t, f) => (winHandlers[t] ||= []).push(f);
  globalThis.removeEventListener = (t, f) => { winHandlers[t] = (winHandlers[t] || []).filter((x) => x !== f); };
  globalThis.Option = function Option(label, value) { this.label = label; this.value = value; };
  const store = {};
  Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } }, configurable: true });
  URL.createObjectURL = (blob) => { H.downloads.push(blob); return 'blob:harness'; };
  URL.revokeObjectURL = () => {};
  H.key = (key) => { fireList(docHandlers.keydown, { key }); fireList(winHandlers.keydown, { key }); };
  H.click = (id) => $(id).fire('click', {});
  H.loadFile = (text, name = 'file.json') => { const input = $('load'); input.value = `C:\\fakepath\\${name}`; input.files = [{ name, text: async () => text }]; input.fire('change', { target: input }); };
  H.status = (id) => $(id).textContent;
  H.verdicts = () => $('verdicts').tBodies[0].children.map((tr) => { const [b, l, v, d] = tr.children; return { status: b.children[0]?.children?.[1] ?? '', label: l.textContent, value: v.textContent, detail: d.textContent }; });
  H.gate = () => $('gate').children.map((c) => (typeof c === 'string' ? c : c.textContent)).join(' | ');
  H.notes = () => $('notes').children.map((c) => c.textContent);
  H.charts = () => $('charts').children.map((fig) => fig.children[0]?.textContent?.slice(0, 40));

  // ---------------------------------------------------------------- fake Web Serial + fake Pico
  const serialHandlers = {};
  const serial = {
    requestPort: async () => { if (!H.nextPort) throw new DOMException('No port selected by the user.', 'NotFoundError'); return H.nextPort; },
    addEventListener: (t, f) => (serialHandlers[t] ||= []).push(f),
  };
  Object.defineProperty(globalThis, 'navigator', { value: { serial, userAgent: 'page-harness' }, configurable: true });
  const raw12 = Float64Array.from({ length: 256 }, (_, g) => 70 + 2830 * Math.pow(g / 255, gamma));
  let lcg = 12345;
  const noise = () => { lcg = (Math.imul(lcg, 1664525) + 1013904223) >>> 0; return (lcg >>> 30) - 1.5; };

  class Device {
    constructor({ answers = true } = {}) { this.answers = answers; this.streaming = false; this.gen = 0; this.wantId = false; this.port = null; this.di = 0; this.flagNext = 0; this.starts = 0; this.bytesIn = []; }
    hostBytes(bytes) {
      for (const b of bytes) {
        this.bytesIn.push(b);
        if (this.wantId) { this.wantId = false; this.pong(b); continue; }
        if (b === 0x53) this.start(); else if (b === 0x58) this.stop(); else if (b === 0x49) this.sendInfo(); else if (b === 0x50) this.wantId = true;
      }
    }
    start() {
      if (!this.answers) return;
      this.starts++;
      const gen = ++this.gen;
      this.T0 = H.now; this.k = 0; this.streaming = true; this.di = 0;
      this.sendInfo();
      this.armData(gen);
      this.armStatus(gen);
    }
    stop() { this.streaming = false; this.gen++; }
    send(pkt, delay = 1) { const port = this.port; if (port) sched(H.now + delay, () => port.deliver(pkt), 'usb-in'); }
    sendInfo() {
      const p = new Uint8Array(28); const dv = new DataView(p.buffer);
      p[0] = 1; p[1] = 1; p[2] = 0; p[3] = 5; dv.setUint32(4, 100000, true); dv.setUint16(8, 100, true); p[10] = 12;
      'rp2040'.split('').forEach((c, i) => { p[12 + i] = c.charCodeAt(0); });
      this.send(encodePacket(PKT.INFO, p));
    }
    armData(gen) {
      sched(this.T0 + (this.k + 100) / 20, () => { if (gen !== this.gen || !this.streaming) return; this.emit(); this.armData(gen); }, 'dev-data');
    }
    armStatus(gen) {
      sched(H.now + 1000, () => { if (gen !== this.gen || !this.streaming) return; const p = new Uint8Array(12); new DataView(p.buffer).setUint32(8, this.k, true); this.send(encodePacket(PKT.STATUS, p)); this.armStatus(gen); }, 'dev-status');
    }
    emit() {
      const s = new Uint16Array(100), d = H.draws;
      for (let i = 0; i < 100; i++) {
        let acc = 0;
        for (let j = 0; j < 5; j++) {
          const t = this.T0 + (5 * (this.k + i) + j) / 100;
          while (this.di + 1 < d.length && d[this.di + 1].t <= t) this.di++;
          acc += Math.max(0, Math.min(4095, Math.round(raw12[d[this.di].g] + noise())));
        }
        s[i] = acc;
      }
      this.send(encodeData(this.k, this.flagNext, s));
      this.flagNext = 0;
      this.k += 100;
    }
    pong(id) {
      const raw = this.streaming ? Math.floor((H.now - this.T0) * 100) : 0;
      const p = new Uint8Array(6); p[0] = id; new DataView(p.buffer).setUint32(2, raw >>> 0, true);
      this.send(encodePacket(PKT.PONG, p), 0.4);
    }
  }

  class Port {
    constructor(dev) { this.dev = dev; this.state = 'closed'; this.gone = false; this.rLocked = false; this.wLocked = false; this.rx = []; this.pending = null; this.cancelled = false; this.err = null; this.opens = 0; }
    async open() {
      if (this.state !== 'closed') throw new DOMException("Failed to execute 'open' on 'SerialPort': The port is already open.", 'InvalidStateError');
      if (this.gone) throw new DOMException('Failed to open serial port.', 'NetworkError');
      this.state = 'opened'; this.rx = []; this.cancelled = false; this.err = null; this.dev.port = this; this.opens++;
    }
    deliver(pkt) {
      if (this.state !== 'opened' || this.gone || this.err) return;
      if (this.pending) { const p = this.pending; this.pending = null; p.res({ value: pkt, done: false }); } else this.rx.push(pkt);
    }
    get readable() {
      const port = this;
      return { getReader() {
        if (port.rLocked) throw new TypeError('ReadableStream is locked');
        port.rLocked = true;
        return {
          read: () => new Promise((res, rej) => {
            if (port.err) return rej(port.err);
            if (port.rx.length) return res({ value: port.rx.shift(), done: false });
            if (port.cancelled) return res({ value: undefined, done: true });
            port.pending = { res, rej };
          }),
          cancel: async () => { port.cancelled = true; if (port.pending) { port.pending.res({ value: undefined, done: true }); port.pending = null; } },
          releaseLock: () => { port.rLocked = false; },
        };
      } };
    }
    get writable() {
      const port = this;
      return { getWriter() {
        if (port.wLocked) throw new TypeError('WritableStream is locked');
        port.wLocked = true;
        return {
          write: async (bytes) => {
            if (port.gone || port.state !== 'opened') throw new DOMException('The device has been lost.', 'NetworkError');
            const b = Uint8Array.from(bytes), dev = port.dev;
            sched(H.now + 0.3, () => dev.hostBytes(b), 'usb-out');
          },
          releaseLock: () => { port.wLocked = false; },
        };
      } };
    }
    async close() {
      if (this.rLocked || this.wLocked) throw new TypeError('Cannot close a port whose streams are locked');
      this.state = 'closed'; this.dev.stop(); this.dev.port = null;
    }
    // A read error that is not a lost device (for example BufferOverrunError): the port stays open.
    fail(err) { this.err = err; if (this.pending) { this.pending.rej(err); this.pending = null; } }
    unplug({ eventFirst = true } = {}) {
      this.gone = true;
      this.dev.stop();
      const err = new DOMException('The device has been lost.', 'NetworkError');
      const ev = () => { for (const f of serialHandlers.disconnect || []) f({ target: this }); };
      if (eventFirst) { ev(); this.fail(err); } else { this.fail(err); sched(H.now + 1, ev, 'disconnect'); }
      this.state = 'closed';
    }
  }
  H.Device = Device; H.Port = Port;
  H.plug = (opts) => { const dev = new Device(opts); const port = new Port(dev); H.nextPort = port; return { dev, port }; };

  await import('../web/app.js');
  $('demo-display').value = 'oled240';
  await H.advance(2000); // the page measures the refresh rate on load
  return H;
}

export const fmtErr = (e) => `${e?.name ?? 'Error'}: ${e?.message ?? e}`;
export function report(H, title) {
  console.log(`\n=== ${title}`);
  for (const [t, id, text] of H.log) if (text) console.log(`  [${String(t).padStart(7)} s] ${id}: ${text}`);
  if (H.errors.length) console.log('  uncaught errors:', H.errors.slice(0, 5).map((e) => `[${(e.t / 1000).toFixed(2)} s, ${e.tag}] ${fmtErr(e.err)}`), H.errors.length > 5 ? `(+${H.errors.length - 5} more)` : '');
  if (H.rejections.length) console.log('  unhandled rejections:', H.rejections.map((e) => `[${(e.t / 1000).toFixed(2)} s, ${e.where}] ${fmtErr(e.err)}`));
}
export function showResults(H, label = 'results') {
  console.log(`  ${label}: results hidden=${H.el('results').hidden}; gate: ${H.gate()}`);
  for (const v of H.verdicts()) console.log(`     ${String(v.status).padEnd(5)} ${v.label}: ${v.value}${v.status !== 'Pass' && v.status !== 'Info' ? ' -- ' + v.detail.slice(0, 150) : ''}`);
  const n = H.notes();
  if (n.length) console.log('     notes:', n);
}
