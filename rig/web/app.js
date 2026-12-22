// Display timing rig page: drives the sensor over Web Serial, plays the test plan on a
// full-screen canvas, logs every frame, then analyzes the capture and shows the verdicts.

import { buildPlan, segmentIndexAt, valueAt, isToggle, toGray, planSeconds, TARGETS_12 } from './plan.js';
import { PacketParser, SampleStore, CMD, encodePing, u16ToBase64, base64ToU16 } from './protocol.js';
import { analyzeCapture } from './analyze.js';
import { simulateCapture, DISPLAYS } from './simulate.js';
import { median } from './dsp.js';

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const ctx = stage.getContext('2d', { alpha: false });
const progress = $('progress');

// ---------- settings (per-viewer convenience only) ----------
const SETTINGS_KEY = 'ssvep-rig-settings';
const settings = { corner: 'bl', size: 120, intended: '' };
try { Object.assign(settings, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')); } catch { /* storage unavailable */ }
const saveSettings = () => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* ignore */ } };
$('corner').value = settings.corner;
$('size').value = settings.size;
$('corner').addEventListener('change', (e) => { settings.corner = e.target.value; saveSettings(); });
$('intended').value = settings.intended;
$('intended').addEventListener('change', (e) => { settings.intended = e.target.value; saveSettings(); });
$('size').addEventListener('change', (e) => {
  settings.size = Math.max(60, Math.min(300, Number(e.target.value) || 120));
  e.target.value = settings.size;
  saveSettings();
});

for (const [key, d] of Object.entries(DISPLAYS)) $('demo-display').append(new Option(d.label, key));

// ---------- refresh measurement ----------
function measureRefresh(ms) {
  return new Promise((resolve) => {
    const ts = [];
    const step = (t) => {
      ts.push(t);
      if (t - ts[0] < ms) requestAnimationFrame(step);
      else resolve(estimateRefresh(ts));
    };
    requestAnimationFrame(step);
  });
}

function estimateRefresh(ts) {
  const d = ts.slice(1).map((t, i) => t - ts[i]);
  const med = median(d);
  const ks = [0];
  for (const x of d) ks.push(ks[ks.length - 1] + Math.max(1, Math.round(x / med)));
  const n = ts.length, mk = ks.reduce((a, b) => a + b) / n, mt = ts.reduce((a, b) => a + b) / n;
  let sxx = 0, sxy = 0;
  for (let i = 0; i < n; i++) { sxx += (ks[i] - mk) ** 2; sxy += (ks[i] - mk) * (ts[i] - mt); }
  const periodMs = sxy / sxx;
  const single = d.filter((x) => Math.round(x / med) === 1).sort((a, b) => a - b);
  const q = (p) => single[Math.min(single.length - 1, Math.floor(p * single.length))];
  return { hz: 1000 / periodMs, periodMs, spreadMs: single.length ? q(0.95) - q(0.05) : NaN, skipped: ks[n - 1] - (n - 1) };
}

async function showDisplayFacts() {
  if (document.visibilityState !== 'visible') return;
  const m = await measureRefresh(1500);
  const facts = [
    ['Refresh', `${m.hz.toFixed(3)} Hz, from requestAnimationFrame`],
    ['Frame-to-frame spread', `${m.spreadMs.toFixed(2)} ms (5th to 95th percentile)`],
    ['Screen', `${screen.width} × ${screen.height} CSS px at ${devicePixelRatio}× pixel ratio`],
  ];
  if (m.spreadMs > 1 || m.skipped > 2) facts.push(['Note', 'Frame times vary. Variable refresh may be on, or the browser is busy. The test will say which.']);
  $('display-facts').replaceChildren(...facts.flatMap(([k, v]) => [Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: v })]));
  $('standard-length').textContent = `about ${Math.round(planSeconds(buildPlan('standard', m.hz)) + 3)} seconds`;
}
showDisplayFacts();

// ---------- sensor ----------
const S = {
  port: null, reader: null, writer: null, parser: new PacketParser(), info: null, status: null,
  awaitInfo: false, capture: null, pongs: [], pending: new Map(), pingId: 0, pingTimer: null,
  level: { recent: [], peak: 0 }, recording: null, recorded: null, recordBusy: false,
  flags: { adcLost: 0, queueDrop: 0, fifoOver: 0 },
  // session counts connections and losses: a capture is only good if it began and ended in the same one.
  session: 0, runUsesSensor: false,
};
const LOST_MSG = 'The sensor disconnected during the test, so nothing was analyzed. Check the cable, connect again and rerun.';
const RECORD_LABEL = 'Record only, for a test on another device';

const setSensorStatus = (text) => { $('sensor-status').textContent = text; };

async function connect() {
  if (!('serial' in navigator)) {
    setSensorStatus('This browser cannot read USB serial devices. Use Chrome or Edge on a computer, or use the demo and stimulus-only modes.');
    return;
  }
  if (S.port) { await disconnect(); return; }
  try {
    const port = await navigator.serial.requestPort();
    await port.open({ baudRate: 115200, bufferSize: 1 << 20 }); // a small buffer overflows at 40 kB/s
    S.port = port;
    const session = ++S.session;
    S.writer = port.writable.getWriter();
    S.parser = new PacketParser();
    S.info = null;
    readLoop(port);
    await restartStream();
    $('connect').textContent = 'Disconnect sensor';
    $('meter').hidden = false;
    setSensorStatus('Connected. Waiting for the sensor to report…');
    // Something that is not the rig never answers. Say so instead of waiting forever.
    await waitFor(() => S.session !== session || !S.awaitInfo, 3000);
    if (S.session === session && S.awaitInfo) {
      await disconnect();
      setSensorStatus('That device did not answer as the rig. Choose the Pico that runs the rig firmware, or unplug it, plug it back in and connect again.');
    }
  } catch (e) {
    if (e.name !== 'NotFoundError') setSensorStatus(`Could not open the sensor: ${e.message}`);
  }
}

async function disconnect() {
  try { await send([CMD.STOP]); } catch { /* already gone */ }
  try { await S.reader?.cancel(); } catch { /* ignore */ }
  try { S.writer?.releaseLock(); } catch { /* ignore */ }
  try { await S.port?.close(); } catch { /* ignore */ }
  lostSensor('Disconnected.');
}

function lostSensor(text) {
  S.port = null; S.writer = null; S.info = null;
  S.session++;
  S.level.recent = [];
  if (S.recording) S.recording.lost = true;
  if (S.runUsesSensor) aborted = true; // stop the flicker now, not at the end of the plan
  $('connect').textContent = 'Connect sensor';
  $('meter').hidden = true;
  setSensorStatus(text);
}

async function readLoop(port) {
  const reader = port.readable.getReader();
  S.reader = reader;
  let failed = null;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      const t = performance.now();
      for (const pk of S.parser.push(value)) onPacket(pk, t);
    }
  } catch (e) {
    failed = e;
  } finally {
    try { reader.releaseLock(); } catch { /* ignore */ }
    if (S.reader === reader) S.reader = null;
  }
  if (failed && S.port === port) {
    // A read error that is not an unplug leaves the port open and its writer locked. Release
    // both, or the next connect fails with "the port is already open".
    try { S.writer?.releaseLock(); } catch { /* ignore */ }
    try { await port.close(); } catch { /* ignore */ }
    if (S.port === port) lostSensor(`The sensor stopped responding (${failed.message}). Check the cable and connect again.`);
  }
}

function onPacket(pk, t) {
  switch (pk.type) {
    case 'info':
      S.info = pk;
      S.awaitInfo = false;
      setSensorStatus(`Connected: firmware ${pk.fw} on ${pk.board}, ${(pk.adcRate / pk.decim / 1000).toFixed(0)} thousand samples per second.`);
      break;
    case 'data':
      if (S.awaitInfo) return; // bytes from before a restart
      S.capture?.add(pk.first, pk.samples);
      if (S.capture && pk.flags) {
        if (pk.flags & 1) S.flags.adcLost++;
        if (pk.flags & 2) S.flags.queueDrop++;
        if (pk.flags & 4) S.flags.fifoOver++;
      }
      onLevel(pk.samples);
      break;
    case 'pong': {
      const sent = S.pending.get(pk.id);
      if (sent != null) { S.pending.delete(pk.id); S.pongs.push({ id: pk.id, send: sent, recv: t, raw: pk.raw }); }
      break;
    }
    case 'status':
      S.status = pk;
      break;
  }
}

async function send(bytes) { if (S.writer) await S.writer.write(Uint8Array.from(bytes)); }

async function restartStream() {
  S.awaitInfo = true;
  await send([CMD.START]);
}

function startPings() {
  S.pongs = [];
  S.pending.clear();
  S.pingTimer = setInterval(() => {
    const id = (S.pingId = (S.pingId + 1) & 0xff);
    S.pending.set(id, performance.now());
    S.writer?.write(encodePing(id)).catch(() => {});
  }, 250);
}
const stopPings = () => { clearInterval(S.pingTimer); S.pingTimer = null; };

// Live level meter.
function onLevel(samples) {
  const fsc = 4095 * (S.info?.decim || 5);
  let sum = 0;
  for (const v of samples) sum += v;
  S.level.recent.push(sum / samples.length / fsc);
  if (S.level.recent.length > 40) S.level.recent.shift();
}
function levelNow() {
  if (!S.port || !S.level.recent.length) return null;
  const now = S.level.recent[S.level.recent.length - 1];
  const peak = Math.max(...S.level.recent);
  return { now, text: `Level: ${(100 * now).toFixed(1)}% of full scale (peak in the last 0.2 s: ${(100 * peak).toFixed(1)}%)${peak > 0.97 ? '. Saturating: turn the gain down.' : ''}` };
}
setInterval(() => {
  const lv = $('meter').hidden ? null : levelNow();
  if (!lv) return;
  $('meter-fill').style.width = `${Math.min(100, 100 * lv.now).toFixed(1)}%`;
  $('meter-read').textContent = lv.text;
}, 100);

navigator.serial?.addEventListener('disconnect', (e) => { if (e.target === S.port) lostSensor('The sensor was unplugged.'); });

// ---------- full-screen stage ----------
let W = 0, H = 0, dpr = 1, aborted = false, running = false;

function sizeStage() {
  dpr = devicePixelRatio || 1;
  W = Math.round(window.innerWidth * dpr);
  H = Math.round(window.innerHeight * dpr);
  stage.width = W;
  stage.height = H;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
}

function patchRect() {
  const s = Math.round(settings.size * dpr), inset = Math.round(24 * dpr);
  const x = settings.corner.endsWith('l') ? inset : W - inset - s;
  const y = settings.corner.startsWith('t') ? inset : H - inset - s;
  return { x, y, s };
}

function gridRects() {
  const cols = 4, rows = 3;
  const cell = Math.round(Math.min(W / 7, H / 5.5));
  const gap = Math.round(cell * 0.35);
  const gw = cols * cell + (cols - 1) * gap, gh = rows * cell + (rows - 1) * gap;
  const x0 = Math.round((W - gw) / 2), y0 = Math.round((H - gh) / 2);
  const out = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push({ x: x0 + c * (cell + gap), y: y0 + r * (cell + gap), s: cell });
  return { rects: out, box: { x: x0, y: y0, w: gw, h: gh } };
}

async function enterStage() {
  aborted = false;
  running = true;
  $('ui').inert = true;
  stage.classList.add('on');
  try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch { /* not available: run in the window */ }
  await new Promise((r) => setTimeout(r, 400));
  sizeStage();
}

async function leaveStage() {
  running = false;
  stage.classList.remove('on');
  progress.classList.remove('on');
  $('ui').inert = false;
  if (document.fullscreenElement) { try { await document.exitFullscreen(); } catch { /* ignore */ } }
}

document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && running) aborted = true; });
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && running) aborted = true; });
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible' && running) aborted = true; });

// Show the white patch so the sensor can be placed; any key or click ends it.
$('show-patch').addEventListener('click', async () => {
  if (running) return;
  await enterStage();
  const { x, y, s } = patchRect();
  ctx.fillStyle = '#fff';
  ctx.fillRect(x, y, s, s);
  const hint = 'Tape the sensor over the white square. Press any key or click when done.';
  const showLevel = () => {
    const lv = levelNow();
    progress.textContent = lv ? `${lv.text}${lv.text.endsWith('.') ? '' : '.'} Aim for 60 to 85%. ${hint}` : `${hint}${S.port ? '' : ' Connect the sensor to see its level here.'}`;
  };
  showLevel();
  const levelTimer = setInterval(showLevel, 200);
  progress.classList.add('on');
  stage.style.cursor = 'default';
  await new Promise((resolve) => {
    const done = () => { window.removeEventListener('keydown', done); stage.removeEventListener('click', done); document.removeEventListener('fullscreenchange', onFs); resolve(); };
    const onFs = () => { if (!document.fullscreenElement) done(); };
    window.addEventListener('keydown', done);
    stage.addEventListener('click', done);
    document.addEventListener('fullscreenchange', onFs);
  });
  clearInterval(levelTimer);
  stage.style.cursor = '';
  await leaveStage();
});

// ---------- playing a plan ----------
function busyWait(ms) {
  const end = performance.now() + ms;
  while (performance.now() < end) { /* the positive control: hold the main thread */ }
}

function playPlan(plan) {
  const log = { ts: [], f: [], v: [], dur: [], stall: [] };
  const periodMs = 1000 / plan.refreshHz;
  const patch = patchRect();
  const grid = gridRects();
  const targets = TARGETS_12;
  let worker = null;
  if (plan.segments.some((s) => s.worker)) {
    try { worker = new Worker(new URL('./load-worker.js', import.meta.url), { type: 'module' }); } catch { worker = null; }
  }
  const total = planSeconds(plan);
  const t0 = performance.now();
  progress.textContent = '';
  progress.classList.add('on');
  const tick = setInterval(() => {
    progress.textContent = `Testing: ${Math.round((performance.now() - t0) / 1000)} of ${Math.round(total)} s. Esc stops.`;
  }, 1000);

  return new Promise((resolve, reject) => {
    let lastTs = null, lastF = 0, segIdx = 0, curSeg = -1, toggle = false, nextStall = 0;
    const finish = (ok) => {
      clearInterval(tick);
      worker?.terminate();
      if (ok) resolve(log);
      else reject(new Error('stopped'));
    };
    const frame = (ts) => {
      if (aborted) { finish(false); return; }
      const start = performance.now();
      const f = lastTs === null ? 0 : lastF + Math.max(1, Math.round((ts - lastTs) / periodMs));
      lastTs = ts;
      lastF = f;
      segIdx = segmentIndexAt(plan, f, segIdx);
      if (segIdx < 0) { finish(true); return; }
      const seg = plan.segments[segIdx];
      if (seg.i !== curSeg) {
        const prev = plan.segments[curSeg];
        curSeg = seg.i;
        toggle = false;
        nextStall = 0;
        if (prev?.grid && !seg.grid) { ctx.fillStyle = '#000'; ctx.fillRect(grid.box.x, grid.box.y, grid.box.w, grid.box.h); }
        if (worker) worker.postMessage(seg.worker ? { cmd: 'start', freqs: targets.map((t) => t.freq) } : { cmd: 'stop' });
      }
      let v;
      if (isToggle(seg)) { toggle = !toggle; v = toggle ? 1 : 0; }
      else v = valueAt(plan, seg, f - seg.start);
      const g = toGray(v);
      ctx.fillStyle = `rgb(${g},${g},${g})`;
      ctx.fillRect(patch.x, patch.y, patch.s, patch.s);
      if (seg.grid) {
        // Full-layout redraw for realistic load, at low contrast (about 3%) so it barely flickers.
        for (let i = 0; i < grid.rects.length; i++) {
          const t = targets[i % targets.length];
          const gg = 118 + Math.round(8 * Math.sin((2 * Math.PI * t.freq * f) / plan.refreshHz + t.phase));
          const r = grid.rects[i];
          ctx.fillStyle = `rgb(${gg},${gg},${gg})`;
          ctx.fillRect(r.x, r.y, r.s, r.s);
        }
      }
      let stall = 0;
      if (seg.kind === 'control' && nextStall < seg.stalls.length && f - seg.start >= seg.stalls[nextStall]) {
        nextStall++;
        stall = 1;
        busyWait(seg.stallFrames * periodMs);
      }
      log.ts.push(ts);
      log.f.push(f);
      log.v.push(v);
      log.dur.push(performance.now() - start);
      log.stall.push(stall);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(cond, ms) {
  const end = performance.now() + ms;
  while (!cond() && performance.now() < end) await sleep(20);
  return cond();
}

function meta(extra = {}) {
  return {
    userAgent: navigator.userAgent,
    screen: { width: screen.width, height: screen.height, dpr: devicePixelRatio },
    patch: { corner: settings.corner, sizePx: settings.size },
    ...extra,
  };
}

let wakeLock = null;
async function holdWake() { try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { wakeLock = null; } }
function releaseWake() { try { wakeLock?.release(); } catch { /* ignore */ } wakeLock = null; }

// mode: 'sensor' | 'demo' | 'stimulus'
async function run(kind, mode, options = {}) {
  if (running) return;
  if (mode === 'sensor' && !S.port) {
    setSensorStatus('Connect the sensor first, or use the demo.');
    $('sensor-status').scrollIntoView({ block: 'center' });
    return;
  }
  if (mode === 'sensor' && (S.recording || S.recordBusy)) {
    // A sensor test would replace the recording's samples. The notice stays in the recording's status line.
    if (S.recording) S.recording.notice = ' Stop this recording before running a test with the sensor.';
    setFileStatus('Stop the recording before running a test with the sensor.');
    return;
  }
  setFileStatus('');
  await enterStage();
  await holdWake();
  let log = null, plan = null, refresh = null, store = null, info = null;
  const session = S.session;
  const lost = () => mode === 'sensor' && S.session !== session;
  try {
    refresh = await measureRefresh(2000);
    const intendedHz = Number($('intended').value) || null;
    const stimAmp = Number($('depth').value) || 1;
    plan = buildPlan(kind, refresh.hz, { ...(kind === 'endurance' ? { minutes: options.minutes } : { stimAmp }), intendedHz });
    if (mode === 'sensor') {
      if (lost()) throw new Error(LOST_MSG);
      store = S.capture = new SampleStore();
      S.flags = { adcLost: 0, queueDrop: 0, fifoOver: 0 };
      S.runUsesSensor = true;
      await restartStream();
      const ok = await waitFor(() => lost() || (!S.awaitInfo && store.count > 4000), 3000);
      if (lost()) throw new Error(LOST_MSG);
      if (!ok) throw new Error('The sensor sent no data. Unplug it, plug it back in and connect again.');
      info = S.info;
      startPings();
    }
    log = await playPlan(plan);
    if (mode === 'sensor') {
      await sleep(400); // the last frames' light
      if (lost()) throw new Error(LOST_MSG);
    }
  } catch (e) {
    stopPings();
    if (mode === 'sensor') { S.capture = null; S.runUsesSensor = false; }
    releaseWake();
    await leaveStage();
    setFileStatus(lost() ? LOST_MSG : e.message === 'stopped' ? 'Stopped. Nothing was analyzed.' : e.message);
    return;
  }
  stopPings();
  // Take everything the capture needs now. The sensor may be unplugged while the page leaves full screen.
  let cap = null;
  if (mode === 'sensor') {
    const { samples, gaps, firstIndex } = store.toArray();
    cap = {
      format: 'ssvep-rig-capture', version: 1, createdAt: new Date().toISOString(),
      samples, gaps, firstIndex, adcRate: info.adcRate, decim: info.decim, fullScale: 4095 * info.decim,
      info, pongs: S.pongs.slice(), plan, frameLog: log,
      meta: meta({ refresh, parser: { ...S.parser.stats }, deviceStatus: S.status, packetFlags: { ...S.flags } }),
    };
    S.capture = null;
    S.runUsesSensor = false;
  }
  releaseWake();
  await leaveStage();
  if (mode === 'sensor' && store.restarts) {
    setFileStatus('The sensor restarted its stream during the test, so nothing was analyzed. Unplug it, plug it back in, connect and rerun.');
    return;
  }

  if (mode === 'stimulus') {
    download(`rig-framelog-${stamp()}.json`, { format: 'ssvep-rig-framelog', version: 1, createdAt: new Date().toISOString(), plan, frameLog: log, meta: meta({ refresh }) });
    setFileStatus('Frame log saved. Open it on the computer that recorded the sensor.');
    return;
  }
  if (mode === 'demo') {
    const key = $('demo-display').value;
    cap = { ...simulateCapture(plan, log, { display: DISPLAYS[key] }), simulated: DISPLAYS[key].label };
    delete cap.truth;
  }
  cap.meta = cap.meta || meta({ refresh });
  analyzeAndShow(cap);
}

$('connect').addEventListener('click', connect);
// Without a sensor these refuse with a message (see run); the demo covers the no-sensor case.
$('run-standard').addEventListener('click', () => run('standard', 'sensor'));
$('run-endurance').addEventListener('click', () => run('endurance', 'sensor', { minutes: Number($('minutes').value) }));
$('run-demo').addEventListener('click', () => run('standard', 'demo'));
$('run-stimulus').addEventListener('click', () => run('standard', 'stimulus'));

// Record only: for a display on another device. The frame log comes back as a file.
$('record-only').addEventListener('click', async () => {
  const btn = $('record-only');
  if (S.recordBusy) return; // a second click while the first is still starting
  if (!S.recording) {
    if (!S.port) { setSensorStatus('Connect the sensor first.'); return; }
    if (S.runUsesSensor) return; // a test with the sensor is running
    S.recordBusy = true;
    S.recorded = null; // an earlier recording must never be paired with a later frame log
    const store = S.capture = new SampleStore();
    S.flags = { adcLost: 0, queueDrop: 0, fifoOver: 0 };
    const session = S.session;
    const rec = S.recording = { started: performance.now(), startedAt: new Date().toISOString(), session, lost: false, store, timer: null, notice: '' };
    btn.textContent = 'Stop recording';
    setFileStatus('Starting the recording…');
    let problem = null;
    try {
      await restartStream();
      const ok = await waitFor(() => rec.lost || S.session !== session || (!S.awaitInfo && store.count > 4000), 3000);
      if (rec.lost || S.session !== session) problem = 'The sensor disconnected before the recording began. Connect it and record again.';
      else if (!ok) problem = 'The sensor sent no data. Unplug it, plug it back in, connect and record again.';
    } catch (e) {
      problem = `The recording could not start: ${e.message}`;
    }
    S.recordBusy = false;
    if (problem) {
      S.recording = null;
      if (S.capture === store) S.capture = null;
      btn.textContent = RECORD_LABEL;
      setFileStatus(problem);
      return;
    }
    rec.timer = setInterval(() => setFileStatus(`Recording: ${Math.round((performance.now() - rec.started) / 1000)} s. Run "Stimulus only" once on the other device, then stop here.${rec.notice}`), 1000);
    return;
  }
  const rec = S.recording;
  clearInterval(rec.timer);
  S.recording = null;
  btn.textContent = RECORD_LABEL;
  const store = rec.store, info = S.info;
  if (S.capture === store) S.capture = null;
  // A recording that lost its sensor, even briefly, cannot be trusted to hold the whole test.
  if (rec.lost || S.session !== rec.session || !info) { setFileStatus('The sensor disconnected during the recording, so it was discarded. Connect it and record again.'); return; }
  if (store.restarts) { setFileStatus('The sensor restarted its stream during the recording, so it was discarded. Unplug it, plug it back in, connect and record again.'); return; }
  if (!store.count) { setFileStatus('The sensor sent no data. Unplug it, plug it back in, connect and record again.'); return; }
  const { samples, gaps, firstIndex } = store.toArray();
  S.recorded = {
    samples, gaps, firstIndex, adcRate: info.adcRate, decim: info.decim, fullScale: 4095 * info.decim, info, createdAt: new Date().toISOString(),
    startedAt: rec.startedAt, packetFlags: { ...S.flags }, parser: { ...S.parser.stats },
  };
  setFileStatus(`Recorded ${(samples.length * info.decim / info.adcRate).toFixed(0)} s. Now open the frame log from the device under test.`);
});

// ---------- analysis and results ----------
let lastCapture = null, lastResult = null;

function analyzeAndShow(cap) {
  setFileStatus('Analyzing…');
  setTimeout(() => {
    let res;
    try { res = analyzeCapture(cap); }
    catch (e) {
      lastCapture = null;
      lastResult = null;
      $('results').hidden = true;
      setFileStatus(`Analysis failed, so nothing is shown. The capture may be damaged (${e.message}).`);
      return;
    }
    lastCapture = cap;
    lastResult = res;
    showResults(res, cap);
    setFileStatus('');
  }, 30);
}

const ICON = { pass: '✓', fail: '✗', warn: '!', info: 'i' };
const WORD = { pass: 'Pass', fail: 'Fail', warn: 'Check', info: 'Info' };
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

function showResults(res, cap) {
  $('results').hidden = false;
  const gate = $('gate');
  gate.className = `gate ${res.gate?.status === 'pass' ? 'pass' : 'fail'}`;
  const sim = cap.simulated ? ` Simulated display: ${cap.simulated}. This shows how the rig grades a display; it says nothing about this screen.` : '';
  const two = cap.meta?.twoDevice ? ' Recorded on one device, shown on another: no latency measurement.' : '';
  const warns = res.verdicts.filter((v) => v.status === 'warn').length;
  const met = res.gate?.status === 'pass';
  gate.replaceChildren(
    `${met ? 'Gate part met' : 'Gate part not met'}: ${res.gate?.part ?? 'analysis incomplete'}${met && warns ? `. ${warns} ${warns === 1 ? 'check' : 'checks'} below still ${warns === 1 ? 'needs' : 'need'} a look` : ''}`,
    el('small', { textContent: `${cap.plan?.kind === 'endurance' ? 'Endurance run.' : 'Standard run.'} The gate needs both a standard run and a 10-minute endurance run on the chosen display path.${sim}${two}` }),
  );
  const tbody = $('verdicts').tBodies[0];
  tbody.replaceChildren(...res.errors.map((e) => el('tr', {}, el('td', {}, badge('fail')), el('td', { textContent: 'Analysis' }), el('td', { textContent: '' }), el('td', { className: 'detail', textContent: e }))),
    ...res.verdicts.map((v) => el('tr', {}, el('td', {}, badge(v.status)), el('td', { textContent: v.label }), el('td', { className: 'num', textContent: v.value }), el('td', { className: 'detail', textContent: v.detail }))));
  const charts = $('charts');
  charts.replaceChildren();
  if (res.toggles?.some((t) => t && !t.error)) charts.append(timelineChart(res));
  // With variable refresh on, the frequency and gamma results are withheld, so their charts are too.
  const withheld = res.verdicts.some((v) => v.id === 'fixed' && v.status === 'fail');
  if (res.stimuli && !withheld) charts.append(freqChart(res));
  if (res.gamma && !withheld) charts.append(gammaChart(res));
  $('notes').replaceChildren(...res.warnings.map((w) => el('li', { textContent: w })));
  $('h-results').tabIndex = -1;
  $('h-results').focus();
}

function badge(status) {
  const b = el('span', { className: `badge ${status}` });
  b.append(el('span', { textContent: ICON[status], ariaHidden: 'true' }), WORD[status]);
  return b;
}

const NS = 'http://www.w3.org/2000/svg';
function svg(w, h, label) {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', `0 0 ${w} ${h}`);
  s.setAttribute('class', 'chart');
  s.setAttribute('role', 'img');
  s.setAttribute('aria-label', label);
  return s;
}
function sv(parent, tag, attrs, text) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text != null) e.textContent = text;
  parent.append(e);
  return e;
}
function tip(node, text) { sv(node, 'title', {}, text); return node; }
function tableTwin(headers, rows) {
  const t = el('table', {}, el('thead', {}, el('tr', {}, ...headers.map((h) => el('th', { scope: 'col', textContent: h })))), el('tbody', {}, ...rows.map((r) => el('tr', {}, ...r.map((c) => el('td', { className: 'num', textContent: c }))))));
  return el('details', {}, el('summary', { textContent: 'Show as a table' }), el('div', { className: 'scroll' }, t));
}

const SEG_LABEL = { toggle: 'Idle', control: 'Deliberate stalls', load: 'Under load' };
function timelineChart(res) {
  const rows = res.toggles.filter((t) => t && !t.error);
  const w = 720, left = 150, right = 120, rowH = 46, top = 12;
  const h = top + rows.length * rowH + 8;
  const s = svg(w, h, 'Missed-frame events along each toggle segment');
  rows.forEach((t, i) => {
    const y = top + i * rowH + 18;
    const x = (sec) => left + (Math.max(0, Math.min(t.seconds, sec)) / t.seconds) * (w - left - right);
    sv(s, 'text', { x: 0, y: y + 4 }, `${SEG_LABEL[t.kind] ?? t.kind}`);
    sv(s, 'line', { x1: left, x2: w - right, y1: y, y2: y, class: 'axis', 'stroke-width': 2 });
    sv(s, 'text', { x: left, y: y + 20 }, '0 s');
    sv(s, 'text', { x: w - right, y: y + 20, 'text-anchor': 'end' }, t.seconds >= 120 ? `${(t.seconds / 60).toFixed(1)} min` : `${t.seconds.toFixed(0)} s`);
    const P = t.periodMs / 1000;
    for (const st of t.stalls || []) {
      const cx = x((st.frame - t.fit.F0) * P);
      tip(sv(s, 'path', { d: `M${cx} ${y - 15} l6 6 l-6 6 l-6 -6 z`, class: 'stall' }), `Deliberate stall at ${((st.frame - t.fit.F0) * P).toFixed(2)} s: ${st.detected ? 'caught' : 'missed'}`);
    }
    // Stalls in the control row are expected, so their events are drawn in the neutral mark color.
    const expected = t.kind === 'control';
    for (const e of t.events) {
      tip(sv(s, 'circle', { cx: x(e.t - t.fit.c0), cy: y, r: 6, class: expected ? 'mark' : 'event' }), `${e.missed} missed refresh(es) at ${(e.t - t.fit.c0).toFixed(2)} s${e.pageSaw ? '' : ', invisible to the page'}`);
    }
    const caught = (t.stalls || []).filter((x) => x.detected).length;
    const label = expected ? `${caught} of ${t.stalls.length} caught` : t.eventCount ? `${t.eventCount} event${t.eventCount > 1 ? 's' : ''}` : 'none missed';
    sv(s, 'text', { x: w - right + 12, y: y + 4, style: 'fill: var(--ink)' }, label);
  });
  const fig = el('figure', {}, el('figcaption', { textContent: 'Missed frames. Red dots are refreshes where the patch failed to change. Diamonds mark the deliberate stalls the rig must catch; the dots under them are those catches.' }));
  fig.append(s, tableTwin(['Segment', 'Seconds', 'Transitions', 'Events', 'Refreshes missed', 'Invisible to page'],
    rows.map((t) => [SEG_LABEL[t.kind] ?? t.kind, t.seconds.toFixed(1), String(t.transitions), String(t.eventCount), String(t.missedRefreshes), String(t.invisibleToPage)])));
  return fig;
}

function freqChart(res) {
  const st = res.stimuli;
  const w = 720, h = 260, l = 64, r = 20, t = 16, b = 44;
  const lim = Math.max(12, 1.2 * Math.max(...st.map((x) => Math.abs(1000 * x.freqErr))));
  const f0 = Math.min(...st.map((x) => x.freq)) - 0.5, f1 = Math.max(...st.map((x) => x.freq)) + 0.5;
  const X = (f) => l + ((f - f0) / (f1 - f0)) * (w - l - r);
  const Y = (mhz) => t + ((lim - mhz) / (2 * lim)) * (h - t - b);
  const s = svg(w, h, 'Delivered minus intended frequency for each target, in millihertz');
  sv(s, 'rect', { x: l, y: Y(10), width: w - l - r, height: Y(-10) - Y(10), class: 'band' });
  for (const m of [-10, 0, 10]) {
    sv(s, 'line', { x1: l, x2: w - r, y1: Y(m), y2: Y(m), class: m === 0 ? 'axis' : 'gridline' });
    sv(s, 'text', { x: l - 8, y: Y(m) + 4, 'text-anchor': 'end' }, `${m}`);
  }
  for (const x of st) sv(s, 'text', { x: X(x.freq), y: h - b + 18, 'text-anchor': 'middle' }, x.freq.toFixed(2));
  sv(s, 'text', { x: (l + w - r) / 2, y: h - 6, 'text-anchor': 'middle' }, 'Target frequency (Hz)');
  sv(s, 'text', { x: 12, y: t + (h - t - b) / 2, transform: `rotate(-90 12 ${t + (h - t - b) / 2})`, 'text-anchor': 'middle' }, 'Error (mHz)');
  for (const x of st) tip(sv(s, 'circle', { cx: X(x.freq), cy: Y(1000 * x.freqErr), r: 5, class: 'mark' }), `${x.freq.toFixed(2)} Hz: ${(1000 * x.freqErr).toFixed(2)} mHz, phase ${x.phaseResidDeg.toFixed(1)}°`);
  const fig = el('figure', {}, el('figcaption', { textContent: 'Stimulus frequencies. Each dot is one target\'s delivered frequency minus the intended one; the shaded band is the gate (±10 mHz).' }));
  fig.append(s, tableTwin(['Target (Hz)', 'Measured (Hz)', 'Error (mHz)', 'Phase after common delay (°)', 'Second harmonic (%)'],
    st.map((x) => [x.freq.toFixed(2), x.measFreq.toFixed(4), (1000 * x.freqErr).toFixed(2), x.phaseResidDeg.toFixed(1), x.h2Pct.toFixed(0)])));
  return fig;
}

function gammaChart(res) {
  const pts = res.gamma.points, gm = res.gamma.gamma;
  const w = 720, h = 260, l = 64, r = 20, t = 16, b = 44;
  const X = (g) => l + (g / 255) * (w - l - r);
  const Y = (v) => t + (1 - Math.max(0, Math.min(1.05, v)) / 1.05) * (h - t - b);
  const s = svg(w, h, 'Measured luminance against gray level, with the fitted gamma curve');
  for (const v of [0, 0.25, 0.5, 0.75, 1]) {
    sv(s, 'line', { x1: l, x2: w - r, y1: Y(v), y2: Y(v), class: v === 0 ? 'axis' : 'gridline' });
    sv(s, 'text', { x: l - 8, y: Y(v) + 4, 'text-anchor': 'end' }, v.toFixed(2));
  }
  for (const g of [0, 64, 128, 192, 255]) sv(s, 'text', { x: X(g), y: h - b + 18, 'text-anchor': 'middle' }, String(g));
  sv(s, 'text', { x: (l + w - r) / 2, y: h - 6, 'text-anchor': 'middle' }, 'Gray level drawn');
  sv(s, 'text', { x: 12, y: t + (h - t - b) / 2, transform: `rotate(-90 12 ${t + (h - t - b) / 2})`, 'text-anchor': 'middle' }, 'Light (white = 1)');
  let d = '';
  for (let g = 0; g <= 255; g += 5) d += `${g ? 'L' : 'M'}${X(g).toFixed(1)} ${Y(Math.pow(g / 255, gm)).toFixed(1)}`;
  sv(s, 'path', { d, class: 'fitline' });
  for (const p of pts) tip(sv(s, 'circle', { cx: X(p.gray), cy: Y(p.lum), r: 5, class: 'mark' }), `Gray ${p.gray}: ${p.lum.toFixed(3)}`);
  const fig = el('figure', {}, el('figcaption', { textContent: `Luminance response. Dots are measured; the line is the fitted curve, gamma ${gm.toFixed(2)}.` }));
  fig.append(s, tableTwin(['Gray level', 'Light (white = 1)', 'Fitted curve'], pts.map((p) => [String(p.gray), p.lum.toFixed(3), Math.pow(p.gray / 255, gm).toFixed(3)])));
  return fig;
}

// ---------- files ----------
const setFileStatus = (text) => { $('file-status').textContent = text; };
const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '').replace('T', '-');

function download(name, obj) {
  const blob = new Blob([JSON.stringify(obj)], { type: 'application/json' });
  const a = el('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

$('save').addEventListener('click', () => {
  if (!lastCapture) return;
  const { verdicts, gate } = lastResult;
  download(`rig-capture-${stamp()}.json`, { ...lastCapture, samples: u16ToBase64(lastCapture.samples), result: { verdicts, gate } });
});

// How far apart two devices' clocks may be before a frame log and a recording are refused as a pair.
const CLOCK_SLACK_MS = 120000;
const clock = (ms) => new Date(ms).toLocaleTimeString();

$('load').addEventListener('change', async (e) => {
  const input = e.target;
  const file = input.files?.[0];
  if (!file) return;
  let text = null;
  try { text = await file.text(); } catch { /* reported below */ }
  input.value = ''; // so the same file can be chosen again
  let obj;
  try { obj = JSON.parse(text); }
  catch { setFileStatus('That file is not JSON.'); return; }
  if (obj?.format === 'ssvep-rig-capture') {
    if (typeof obj.samples !== 'string') { setFileStatus('That capture file has no samples in it.'); return; }
    try { obj.samples = base64ToU16(obj.samples); }
    catch { setFileStatus('That capture file is damaged: its samples cannot be read.'); return; }
    analyzeAndShow(obj);
  } else if (obj?.format === 'ssvep-rig-framelog') {
    if (S.recording) { S.recording.notice = ' Stop this recording before opening the frame log.'; setFileStatus('Stop the recording first, then open this frame log.'); return; }
    if (!S.recorded) { setFileStatus('Record with the sensor first ("Record only"), then open this frame log.'); return; }
    const { packetFlags, parser, startedAt, ...rec } = S.recorded;
    // The test must have run while this recording was running. Without this check an old
    // recording pairs with a new frame log and gives results that look fine and are wrong.
    const t1 = Date.parse(obj.createdAt), r0 = Date.parse(startedAt), r1 = Date.parse(rec.createdAt);
    const t0 = t1 - 1000 * (obj.plan ? planSeconds(obj.plan) : 0);
    if (Number.isFinite(t1) && Number.isFinite(r0) && (t0 < r0 - CLOCK_SLACK_MS || t1 > r1 + CLOCK_SLACK_MS)) {
      setFileStatus(`This frame log's test ran from ${clock(t0)} to ${clock(t1)}, but the recording covers ${clock(r0)} to ${clock(r1)}, so they do not belong together. Record again while the test plays. If the two devices' clocks differ by more than two minutes, set them first.`);
      return;
    }
    S.recorded = null; // one recording, one frame log
    // Different devices, different clocks: the pings say nothing about the other device's clock.
    analyzeAndShow({ format: 'ssvep-rig-capture', version: 1, ...rec, pongs: [], plan: obj.plan, frameLog: obj.frameLog, meta: { ...obj.meta, twoDevice: true, recorder: meta({ parser, recordingStartedAt: startedAt }), packetFlags } });
  } else {
    setFileStatus('Not a rig capture or frame log.');
  }
});
