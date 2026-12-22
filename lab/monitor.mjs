import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { Decoder, SelectionGate, FREQUENCIES } from "../web/decoder.mjs";

async function main(path, rate) {
  if (!path) throw Error("Usage: node lab/monitor.mjs recording.csv sampling_rate_hz");
  const decoder = new Decoder(rate), gate = new SelectionGate();
  const hop = Math.round(rate * .16);
  const window = [];
  let columns, samples = 0, contiguous = 0;
  const input = path === "-" ? process.stdin : createReadStream(path);
  console.log("samples,state,accepted_hz");
  for await (const line of createInterface({input, crlfDelay:Infinity})) {
    if (!line.trim()) continue;
    if (line.trim() === "# gap") {
      window.length=0; contiguous=0; gate.reset();
      console.log([samples,"gap",""].join(","));
      continue;
    }
    const fields=line.trim().split(",").map(value=>value.trim());
    if (!columns) {
      columns=["O1","Oz","O2"].map(name=>fields.indexOf(name));
      if (columns.includes(-1)) throw Error("Missing posterior channel heading");
      continue;
    }
    const row=columns.map(i => fields[i] ? Number(fields[i]) : NaN);
    if (!row.every(Number.isFinite)) throw Error("Invalid data at sample "+(samples+1));
    window.push(row); samples++; contiguous++;
    if (window.length>decoder.size) window.shift();
    if (contiguous>=decoder.size && (contiguous-decoder.size)%hop===0) {
      const decision=gate.update(decoder.score(window));
      console.log([samples,decision.state,FREQUENCIES[decision.index]??""].join(","));
    }
  }
  if (samples<decoder.size) throw Error("Recording shorter than one decoder window");
}
main(process.argv[2],Number(process.argv[3])).catch(error=>{console.error(error.message);process.exitCode=1;});
