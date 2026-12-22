import {Decoder, SelectionGate, makeSimulator, FREQUENCIES} from "./decoder.mjs";

const el = id => document.getElementById(id);
const decoder = new Decoder();
const gate = new SelectionGate();
const apps = ["Notes","Inbox","Display"];
let generate, buffer, pending, paused, guided, token = 0;
let mode, focus, opened, view, letters, draft, lastMessage, count, events;
const action = (name, run) => ({name, run});
const home = () => { view = "home"; letters = ""; };
const add = text => { draft += text; home(); };
function actions() {
  if (mode === "desktop") return [
    action("Previous", () => { focus = (focus+2)%3; opened = false; }),
    action("Next", () => { focus = (focus+1)%3; opened = false; }),
    action("Select", () => { opened = true; }),
    action("Back", () => { opened = false; })
  ];
  if (view === "review") return [
    action("Confirm message", () => {
      lastMessage = draft;
      if (!guided && window.speechSynthesis && draft) window.speechSynthesis.speak(new SpeechSynthesisUtterance(draft));
      home();
    }), action("Back to draft", home), null, null
  ];
  if (view === "spell") {
    const size = Math.ceil(letters.length / 3);
    const groups = Array.from({length:3}, (_,i) => letters.slice(i*size,(i+1)*size));
    return [...groups.map(group => !group ? null : action(group.length===1 ? group : group[0]+"–"+group.at(-1), () => {
      if (group.length===1) add(group); else letters=group;
    })), action("Back",home)];
  }
  return [action("I need water.", () => add((draft ? " " : "")+"I need water.")),
    action("Review",draft.trim() ? () => { view="review"; } : null),
    action("Spell by letter", () => { view="spell"; letters="ABCDEFGHIJKLMNOPQRSTUVWXYZ "; }),
    action("Delete character",draft ? () => { draft=draft.slice(0,-1); } : null)];
}
function draw() {
  el("desktop").setAttribute("aria-pressed",String(mode==="desktop"));
  el("composer").setAttribute("aria-pressed",String(mode==="composer"));
  el("view").textContent = mode==="desktop" ? (opened ? apps[focus]+" open" : "Desktop navigation") :
    view==="review" ? "Review message" : view==="spell" ? "Choose a letter" : "Compose a message";
  el("context").textContent = mode==="desktop" ? "Focused app · "+apps[focus] : lastMessage ? "Last confirmed message · "+lastMessage : "Choose a phrase, spell a word, or type a draft.";
  el("writing").hidden=mode!=="composer"; el("draft").value=draft; el("draft").readOnly=guided||view==="review";
  el("targets").replaceChildren(...actions().map((item,i) => {
    const b=document.createElement("button"), meta=document.createElement("small");
    b.textContent=item?.name||"Unavailable"; meta.textContent=(i+1)+" · "+FREQUENCIES[i]+" Hz"; b.append(meta);
    b.disabled=paused||guided||!item?.run; b.onclick=()=>select(i); return b;
  }));
  for (const id of ["desktop","composer","guide"]) el(id).disabled=guided;
  el("pause").textContent=paused?"Resume":"Pause"; el("total").textContent=String(count); el("export").disabled=!events.length;
}
function clearEvidence() { gate.reset(); buffer=[]; generate=makeSimulator(); }
function cancelPending() { pending?.resolve(false); pending=null; }
function reset() {
  token++; guided=false; cancelPending(); clearEvidence(); paused=false; mode="desktop"; focus=0;
  opened=false; home(); draft=""; lastMessage=""; count=0; events=[]; el("events").replaceChildren();
  el("notice").textContent="Ready"; draw();
}
function switchMode(next) { cancelPending(); clearEvidence(); mode=next; draw(); }
function select(index) {
  if (pending||paused||!actions()[index]?.run) return Promise.resolve(false);
  return new Promise(resolve => { pending={index,resolve,started:performance.now()}; });
}
const meters=FREQUENCIES.map(hz=>{
  const label=document.createElement("label"), meter=document.createElement("meter");
  label.textContent=hz+" Hz"; meter.min=0; meter.max=1; label.append(meter); el("scores").append(label); return meter;
});
function tick() {
  if (paused) return;
  const target=pending && !gate.latched ? pending.index : -1;
  buffer=buffer.concat(generate(41,target)).slice(-decoder.size);
  const result=decoder.score(buffer);
  meters.forEach((meter,i)=>{meter.value=result?.scores[i]||0;});
  const decision=gate.update(result);
  el("state").textContent=({warming:"Warming up",idle:"Waiting for focus",candidate:"Checking target",release:"Waiting for release",quality:"Check signal",commit:"Selection made"})[decision.state];
  if (decision.state==="commit") {
    const i=decision.index, item=actions()[i], active=pending;
    pending=null;
    if (item?.run) {
      item.run(); count++;
      events.push([new Date().toISOString(),mode,item.name,FREQUENCIES[i],result.scores[i].toFixed(4)]);
      const li=document.createElement("li"); li.textContent=item.name; el("events").append(li);
      el("notice").textContent="Selected "+item.name; draw();
    }
    active?.resolve(i===active.index && Boolean(item?.run));
  } else if (pending && performance.now()-pending.started>6200) cancelPending();
}
async function guide() {
  reset(); guided=true; const current=token; draw();
  el("notice").textContent="Guided demo · waiting while idle";
  await new Promise(resolve=>setTimeout(resolve,1600));
  for (const [step,index] of [1,2,0,1,0].entries()) {
    if (current!==token) return;
    if (step===2) switchMode("composer");
    if (!await select(index)) {
      if (current===token) { guided=false; el("notice").textContent="Demo interrupted"; draw(); }
      return;
    }
  }
  if (current===token) { guided=false; el("notice").textContent="Demo complete"; draw(); }
}
function pause() {
  token++; guided=false; cancelPending(); clearEvidence(); paused=!paused;
  el("state").textContent=paused?"Paused":"Warming up"; draw();
}
el("guide").onclick=guide; el("pause").onclick=pause; el("reset").onclick=reset;
el("desktop").onclick=()=>switchMode("desktop"); el("composer").onclick=()=>switchMode("composer");
el("draft").oninput=()=>{cancelPending(); draft=el("draft").value; draw();};
el("export").onclick=()=>{
  const csv=[["time","mode","action","frequency_hz","score"],...events].map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(",")).join("\r\n");
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv"})); const a=document.createElement("a");
  a.href=url; a.download="ssvep-bci-headband-activity.csv"; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
};
window.addEventListener("keydown", e=>{
  if (e.key==="Escape"&&!e.repeat) {pause();return;}
  if (!guided&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.target.tagName!=="TEXTAREA"&&/^[1-4]$/.test(e.key)) select(Number(e.key)-1);
});
reset(); setInterval(tick,160);
if (new URLSearchParams(location.search).get("guided")==="1") void guide();
