// Page scenarios for test/page.test.js. Each one drives web/app.js through the harness and
// prints one line, "RESULT <json>", that the test asserts on. Usage: node page-scenarios.mjs <name>
import { boot, fmtErr } from './page-harness.mjs';

const settled = (H) => () => !H.el('results').hidden || (H.status('file-status') && !/Analyzing|Recording|Testing|Starting/.test(H.status('file-status')));
const connect = async (H, opts) => { const d = H.plug(opts); H.click('connect'); await H.advance(600); return d; };
const lastJson = async (H) => JSON.parse(await H.downloads.at(-1).text());
const failed = (H) => H.verdicts().filter((v) => v.status === 'Fail').map((v) => v.label);
const problems = (H) => [...H.errors.map((e) => fmtErr(e.err)), ...H.rejections.map((e) => fmtErr(e.err))];
// Record on this page while the same page plays the stimulus-only run: the two-device path with one clock.
const recordAndPlay = async (H) => {
  H.click('record-only');
  await H.advance(1500);
  H.click('run-stimulus');
  await H.advance(140000, () => H.downloads.length > 0);
  await H.advance(1500);
  return lastJson(H);
};

const scenarios = {
  // The whole sensor path: connect, standard test, results.
  async 'sensor-run'() {
    const H = await boot({});
    await connect(H);
    H.click('run-standard');
    await H.advance(140000, settled(H));
    await H.advance(300);
    return { gate: H.gate(), failed: failed(H), verdicts: H.verdicts().length, charts: H.charts().length, problems: problems(H) };
  },
  // Unplugged while the page is still leaving full screen after a finished test: the capture is complete.
  async 'late-unplug'() {
    const H = await boot({ exitFullscreenMs: 700 });
    const { port } = await connect(H);
    H.click('run-standard');
    await H.advance(5000);
    await H.advance(140000, () => H.el('ui').inert === false && document.fullscreenElement);
    await H.advance(300);
    port.unplug();
    await H.advance(5000);
    return { resultsShown: !H.el('results').hidden, gate: H.gate(), problems: problems(H) };
  },
  // Unplugged in the middle of a test: the flicker stops at once and the page says why.
  async 'unplug-mid-run'() {
    const H = await boot({});
    const { port } = await connect(H);
    H.click('run-standard');
    await H.advance(40000);
    const at = H.now;
    port.unplug();
    await H.advance(60000, () => H.el('ui').inert === false);
    const stoppedAfterMs = H.now - at;
    await H.advance(1000);
    return { status: H.status('file-status'), stoppedAfterMs, resultsShown: !H.el('results').hidden, uiInert: H.el('ui').inert, problems: problems(H) };
  },
  // Two devices as intended, then a second frame log that no recording covers.
  async 'two-device'() {
    const H = await boot({});
    await connect(H);
    const logA = await recordAndPlay(H);
    H.click('record-only');
    await H.advance(500);
    const recorded = H.status('file-status');
    H.loadFile(JSON.stringify(logA), 'a.json');
    await H.advance(1000);
    const first = { gate: H.gate(), failed: failed(H), shown: !H.el('results').hidden };
    H.el('results').hidden = true;
    H.click('run-stimulus');
    await H.advance(140000, () => H.downloads.length > 1);
    await H.advance(1500);
    const logB = await lastJson(H);
    H.loadFile(JSON.stringify(logB), 'b.json');
    await H.advance(1000);
    return { recorded, first, secondStatus: H.status('file-status'), secondShown: !H.el('results').hidden, problems: problems(H) };
  },
  // A recording that was never paired must not pair with a test played ten minutes later.
  async 'stale-recording'() {
    const H = await boot({});
    await connect(H);
    await recordAndPlay(H);
    H.click('record-only');
    await H.advance(600000);
    H.click('run-stimulus');
    await H.advance(140000, () => H.downloads.length > 1);
    await H.advance(1500);
    const logB = await lastJson(H);
    H.loadFile(JSON.stringify(logB), 'b.json');
    await H.advance(1000);
    return { status: H.status('file-status'), shown: !H.el('results').hidden, problems: problems(H) };
  },
  // Unplug and reconnect while recording: the recording is discarded, not stitched together.
  async 'reconnect-during-recording'() {
    const H = await boot({});
    const { port } = await connect(H);
    H.click('record-only');
    await H.advance(1500);
    H.click('run-stimulus');
    await H.advance(40000);
    port.unplug();
    await H.advance(5000);
    await connect(H);
    await H.advance(140000, () => H.downloads.length > 0);
    await H.advance(1500);
    const log = await lastJson(H);
    H.click('record-only');
    await H.advance(500);
    const afterStop = H.status('file-status');
    H.loadFile(JSON.stringify(log), 'log.json');
    await H.advance(1000);
    return { afterStop, afterLoad: H.status('file-status'), shown: !H.el('results').hidden, problems: problems(H) };
  },
  // Opening the frame log before pressing Stop: the page keeps saying what to do, and the same file can be chosen again.
  async 'load-during-recording'() {
    const H = await boot({});
    await connect(H);
    const log = await recordAndPlay(H);
    H.loadFile(JSON.stringify(log), 'log.json');
    await H.advance(100);
    const atOnce = H.status('file-status');
    const inputValue = H.el('load').value;
    await H.advance(2500);
    const later = H.status('file-status');
    H.click('record-only');
    await H.advance(500);
    H.loadFile(JSON.stringify(log), 'log.json');
    await H.advance(1000);
    return { atOnce, inputValue, later, shown: !H.el('results').hidden, gate: H.gate(), problems: problems(H) };
  },
  // A sensor test is refused during a recording, and a demo stopped with Esc leaves the recording intact.
  async 'run-during-recording'() {
    const H = await boot({});
    await connect(H);
    H.click('record-only');
    await H.advance(5000);
    H.click('run-standard');
    await H.advance(1500);
    const refused = { uiInert: H.el('ui').inert, status: H.status('file-status') };
    H.click('run-demo');
    await H.advance(8000);
    H.key('Escape');
    await H.advance(3000);
    H.click('record-only');
    await H.advance(500);
    return { refused, afterStop: H.status('file-status'), problems: problems(H) };
  },
  // Something that is not the rig: connect gives up and says so.
  async 'silent-device'() {
    const H = await boot({});
    await connect(H, { answers: false });
    await H.advance(5000);
    const status = H.status('sensor-status'), button = H.el('connect').textContent;
    H.click('record-only');
    await H.advance(500);
    return { status, button, recordStatus: H.status('sensor-status'), recordButton: H.el('record-only').textContent, problems: problems(H) };
  },
  // A read error that is not an unplug: the port is released so the next connect works.
  async 'read-error'() {
    const H = await boot({});
    const { port } = await connect(H);
    await H.advance(2000);
    port.fail(new DOMException('Buffer overrun', 'BufferOverrunError'));
    await H.advance(500);
    const after = { status: H.status('sensor-status'), state: port.state, readerLocked: port.rLocked, writerLocked: port.wLocked };
    H.nextPort = port;
    H.click('connect');
    await H.advance(1000);
    return { after, reconnected: H.status('sensor-status'), button: H.el('connect').textContent, problems: problems(H) };
  },
  // Variable refresh: the withheld results get no charts.
  async 'vrr-demo'() {
    const H = await boot({});
    H.el('demo-display').value = 'vrr120';
    H.click('run-demo');
    await H.advance(140000, () => !H.el('results').hidden);
    return { gate: H.gate(), charts: H.charts().length, notes: H.notes(), problems: problems(H) };
  },
  // A capture the analyzer cannot use: a clear message, and Save never writes the previous one.
  async 'bad-captures'() {
    const H = await boot({});
    H.click('run-demo');
    await H.advance(140000, () => !H.el('results').hidden);
    await H.advance(100);
    H.click('save');
    await H.advance(50);
    const good = await lastJson(H);
    const noWhite = { ...good, plan: { ...good.plan, segments: good.plan.segments.filter((s) => s.name !== 'white') } };
    H.loadFile(JSON.stringify(noWhite), 'nowhite.json');
    await H.advance(500);
    const incomplete = { shown: !H.el('results').hidden, gate: H.gate(), rows: H.verdicts().map((v) => `${v.label}: ${v.detail}`) };
    const broken = { ...good, createdAt: 'BROKEN', frameLog: { f: good.frameLog.f } };
    H.loadFile(JSON.stringify(broken), 'broken.json');
    await H.advance(500);
    const n = H.downloads.length;
    H.click('save');
    await H.advance(50);
    // Whatever Save writes now must be the capture on screen, never the earlier good one.
    const saved = H.downloads.length > n ? (await lastJson(H)).createdAt : null;
    const damaged = { status: H.status('file-status'), shown: !H.el('results').hidden, gate: H.gate(), rows: H.verdicts().map((v) => `${v.label}: ${v.detail}`), saved };
    H.loadFile(JSON.stringify({ format: 'ssvep-rig-capture' }), 'empty.json');
    await H.advance(200);
    return { incomplete, damaged, noSamples: H.status('file-status'), inputValue: H.el('load').value, problems: problems(H) };
  },
  // Two clicks on Record before the first has started: one recording, no stray timer.
  async 'double-record-click'() {
    const H = await boot({});
    const { dev } = await connect(H);
    H.click('record-only');
    H.click('record-only');
    await H.advance(5000);
    const during = { button: H.el('record-only').textContent, status: H.status('file-status'), starts: dev.starts };
    H.click('record-only');
    await H.advance(5000);
    return { during, afterStop: H.status('file-status'), problems: problems(H) };
  },
  // The level has to be readable while the white patch covers the page.
  async 'show-patch-level'() {
    const H = await boot({});
    await connect(H);
    H.click('show-patch');
    await H.advance(2000);
    const shown = { uiInert: H.el('ui').inert, progress: H.el('progress').textContent };
    H.key('a');
    await H.advance(1000);
    return { shown, uiInertAfter: H.el('ui').inert, problems: problems(H) };
  },
  // A lost reading flagged by the firmware must fail the two-device analysis too.
  async 'fifo-flag-two-device'() {
    const H = await boot({});
    const { dev } = await connect(H);
    H.click('record-only');
    await H.advance(1500);
    H.click('run-stimulus');
    await H.advance(30000);
    dev.flagNext = 4;
    await H.advance(140000, () => H.downloads.length > 0);
    await H.advance(1500);
    const log = await lastJson(H);
    H.click('record-only');
    await H.advance(500);
    H.loadFile(JSON.stringify(log), 'log.json');
    await H.advance(1000);
    return { timing: H.verdicts().filter((v) => /Sample timing/.test(v.label)).map((v) => v.status), gate: H.gate(), problems: problems(H) };
  },
};

const name = process.argv[2];
if (!scenarios[name]) {
  console.log('scenarios:', Object.keys(scenarios).join(' '));
  process.exit(2);
}
const result = await scenarios[name]();
console.log('RESULT ' + JSON.stringify(result));
process.exit(0);
