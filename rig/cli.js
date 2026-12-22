#!/usr/bin/env node
// Re-analyze a saved capture: node cli.js capture.json [--json results.json]
// Or grade a simulated display: node cli.js --demo oled240|lcd60|lcd144pwm|vrr120
import { readFileSync, writeFileSync } from 'node:fs';
import { analyzeCapture, summaryLines } from './web/analyze.js';
import { base64ToU16 } from './web/protocol.js';
import { simulateRun, DISPLAYS } from './web/simulate.js';

const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : null; };
const jsonOut = flag('--json');
const demo = flag('--demo');

let cap;
if (demo) {
  if (!DISPLAYS[demo]) { console.error(`Unknown display "${demo}". Choose: ${Object.keys(DISPLAYS).join(', ')}`); process.exit(2); }
  cap = simulateRun('standard', DISPLAYS[demo]);
} else if (args[0]) {
  cap = JSON.parse(readFileSync(args[0], 'utf8'));
  if (cap.format !== 'ssvep-rig-capture') { console.error('Not a rig capture file.'); process.exit(2); }
  cap.samples = base64ToU16(cap.samples);
} else {
  console.error('Usage: node cli.js capture.json [--json results.json]\n       node cli.js --demo oled240');
  process.exit(2);
}

const res = analyzeCapture(cap);
console.log(summaryLines(res).join('\n'));
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(res, null, 2));
process.exit(res.errors.length ? 1 : 0);
