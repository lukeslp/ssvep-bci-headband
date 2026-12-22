const slides=[...document.querySelectorAll(".slide")];
const previous=document.querySelector("#previous"), next=document.querySelector("#next");
let current=0;
function render(index) {
  current=Math.min(Math.max(index,0),slides.length-1);
  slides.forEach((s,i)=>{s.hidden=i!==current;});
  previous.disabled=current===0; next.disabled=current===slides.length-1;
  document.querySelector("#counter").textContent=(current+1)+" / "+slides.length;
}
previous.onclick=()=>render(current-1); next.onclick=()=>render(current+1);
window.addEventListener("keydown",e=>{
  const i={ArrowLeft:current-1,ArrowRight:current+1,Home:0,End:slides.length-1}[e.key];
  if(i!==undefined) {e.preventDefault();render(i);}
});
render(0);
