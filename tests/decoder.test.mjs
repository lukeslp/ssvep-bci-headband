import test from "node:test";
import assert from "node:assert/strict";
import {Decoder,SelectionGate,makeSimulator} from "../web/decoder.mjs";
const decoder=new Decoder();
test("each simulated tag is correctly identified",()=>{
  for (let i=0;i<4;i++) {
    const {scores,usable}=decoder.score(makeSimulator()(550,i));
    assert.equal(usable,3);
    assert.equal(scores.indexOf(Math.max(...scores)),i);
  }
});
test("idle and bad-quality inputs do not select",()=>{
  const gate=new SelectionGate(), generate=makeSimulator();
  let rows=[];
  for(let step=0;step<100;step++){
    rows=rows.concat(generate(41)).slice(-decoder.size);
    assert.notEqual(gate.update(decoder.score(rows)).state,"commit");
  }
  assert.equal(gate.update(decoder.score(Array.from({length:320},()=>[0,0,0]))).state,"quality");
});
test("two affirmative windows commit once until release",()=>{
  const g=new SelectionGate(), good={usable:3,scores:[0,.8,0,0]}, quiet={usable:3,scores:[.2,.2,.2,.2]};
  assert.equal(g.update(good).state,"candidate"); assert.equal(g.update(good).state,"commit");
  assert.equal(g.update(good).state,"release"); g.update(quiet); g.update(quiet);
  assert.equal(g.update(good).state,"candidate"); assert.equal(g.update(good).index,1);
});
test("invalid target frequencies fail early",()=>{
  for(const tags of [[0,9],[9,9],[10,45]]) assert.throws(()=>new Decoder(256,tags));
});
