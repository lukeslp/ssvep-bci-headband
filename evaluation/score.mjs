import {createInterface} from "node:readline";
import {Decoder, SelectionGate} from "../web/decoder.mjs";

const tags = [9.25, 10.75, 12.25, 13.75];
const rate = 256, onset = 38, latency = 38, hop = 41;
const decoder = new Decoder(rate,tags);
console.log("subject,trial,cue_hz,on_menu,first_window_hz,accepted_hz,selection_ms");
for await (const line of createInterface({input:process.stdin})) {
  const {subject, hz, trial, rows} = JSON.parse(line);
  const gate = new SelectionGate();
  let forced = "", accepted = "", ms = "";
  const first = onset + latency + decoder.size;
  for (let end = first; end <= onset + 4*rate; end += hop) {
    const result = decoder.score(rows.slice(end-decoder.size,end));
    if (end === first && result.usable >= 2) forced = tags[result.scores.indexOf(Math.max(...result.scores))];
    const decision = gate.update(result);
    if (decision.state === "commit") {
      accepted = tags[decision.index]; ms = (end-onset)*1000/rate; break;
    }
  }
  console.log([subject,trial,hz,tags.includes(hz),forced,accepted,ms].join(","));
}
