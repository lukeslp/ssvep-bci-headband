// The page itself (web/app.js) under a fake DOM, a virtual clock and a fake Pico. Each
// scenario runs in its own process because the page keeps its state in module scope; see
// test-support/page-harness.mjs. These cover the sensor-handling states an independent review
// found broken on 2026-11-30, none of which the analyzer tests can reach.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const scenarios = join(dirname(fileURLToPath(import.meta.url)), '..', 'test-support', 'page-scenarios.mjs');
function play(name) {
  const out = execFileSync(process.execPath, [scenarios, name], { encoding: 'utf8', timeout: 120000 });
  const line = out.split('\n').find((l) => l.startsWith('RESULT '));
  assert.ok(line, `scenario ${name} printed no result:\n${out}`);
  const r = JSON.parse(line.slice(7));
  assert.deepEqual(r.problems, [], `scenario ${name} threw inside the page`);
  return r;
}
const MET = /^Gate part met/, NOT_MET = /^Gate part not met/, RECORDED = /^Recorded \d+ s\./;

test('page: connect, standard test and results against a fake Pico', () => {
  const r = play('sensor-run');
  assert.match(r.gate, MET);
  assert.deepEqual(r.failed, []);
  assert.ok(r.verdicts >= 12);
  assert.equal(r.charts, 3);
});

test('page: a sensor unplugged after the test finished still gets its results', () => {
  const r = play('late-unplug');
  assert.equal(r.resultsShown, true);
  assert.match(r.gate, MET);
});

test('page: a sensor unplugged mid-test stops the flicker at once and says why', () => {
  const r = play('unplug-mid-run');
  assert.match(r.status, /disconnected during the test/);
  assert.ok(r.stoppedAfterMs < 500, `flicker went on for ${r.stoppedAfterMs} ms`);
  assert.equal(r.resultsShown, false);
  assert.equal(r.uiInert, false);
});

test('page: two devices pair once, and a second frame log needs its own recording', () => {
  const r = play('two-device');
  assert.match(r.recorded, RECORDED);
  assert.equal(r.first.shown, true);
  assert.match(r.first.gate, MET);
  assert.match(r.first.gate, /no latency measurement/);
  assert.deepEqual(r.first.failed, []);
  assert.equal(r.secondShown, false);
  assert.match(r.secondStatus, /Record with the sensor first/);
});

test('page: a recording is refused for a test that ran ten minutes after it', () => {
  const r = play('stale-recording');
  assert.equal(r.shown, false);
  assert.match(r.status, /do not belong together/);
});

test('page: unplugging and reconnecting during a recording discards it', () => {
  const r = play('reconnect-during-recording');
  assert.match(r.afterStop, /discarded/);
  assert.equal(r.shown, false);
  assert.match(r.afterLoad, /Record with the sensor first/);
});

test('page: a frame log opened before Stop is refused clearly and can be chosen again', () => {
  const r = play('load-during-recording');
  assert.match(r.atOnce, /Stop the recording first/);
  assert.equal(r.inputValue, '');
  assert.match(r.later, /Stop this recording before opening the frame log/);
  assert.equal(r.shown, true);
  assert.match(r.gate, MET);
});

test('page: a recording survives a refused sensor test and a demo stopped with Esc', () => {
  const r = play('run-during-recording');
  assert.equal(r.refused.uiInert, false);
  assert.match(r.refused.status, /Stop this recording before running a test with the sensor/);
  assert.match(r.afterStop, RECORDED);
});

test('page: a device that never answers is reported and released', () => {
  const r = play('silent-device');
  assert.match(r.status, /did not answer as the rig/);
  assert.equal(r.button, 'Connect sensor');
  assert.equal(r.recordStatus, 'Connect the sensor first.');
  assert.equal(r.recordButton, 'Record only, for a test on another device');
});

test('page: a read error releases the port so the next connect works', () => {
  const r = play('read-error');
  assert.match(r.after.status, /stopped responding/);
  assert.equal(r.after.state, 'closed');
  assert.equal(r.after.readerLocked, false);
  assert.equal(r.after.writerLocked, false);
  assert.match(r.reconnected, /^Connected: firmware/);
  assert.equal(r.button, 'Disconnect sensor');
});

test('page: variable refresh shows no charts for the results it withholds', () => {
  const r = play('vrr-demo');
  assert.match(r.gate, NOT_MET);
  assert.equal(r.charts, 1);
});

test('page: unusable capture files get a clear message and Save never writes an earlier capture', () => {
  const r = play('bad-captures');
  assert.equal(r.incomplete.shown, true);
  assert.match(r.incomplete.gate, NOT_MET);
  assert.match(r.incomplete.rows[0], /incomplete/);
  assert.match(r.damaged.rows[0], /frame log is missing or damaged/);
  assert.equal(r.damaged.saved, 'BROKEN');
  assert.match(r.noSamples, /no samples/);
  assert.equal(r.inputValue, '');
});

test('page: two quick clicks on Record start one recording', () => {
  const r = play('double-record-click');
  assert.equal(r.during.starts, 2); // one from connecting, one from recording
  assert.equal(r.during.button, 'Stop recording');
  assert.match(r.afterStop, RECORDED);
});

test('page: the level is readable while the white patch is shown', () => {
  const r = play('show-patch-level');
  assert.equal(r.shown.uiInert, true);
  assert.match(r.shown.progress, /Level: \d+\.\d% of full scale/);
  assert.match(r.shown.progress, /Aim for 60 to 85%/);
  assert.equal(r.uiInertAfter, false);
});

test('page: a firmware overflow flag fails the two-device analysis too', () => {
  const r = play('fifo-flag-two-device');
  assert.deepEqual(r.timing, ['Fail']);
  assert.match(r.gate, NOT_MET);
});
