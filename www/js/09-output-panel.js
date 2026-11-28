
/* Output panel: no Clear button, filter tabs, drag-to-resize */
(function(){
  const out=document.getElementById("output");if(!out)return;
  const dh=out.querySelector(".dh"),clr=document.getElementById("clr"),xo=document.getElementById("xo");
  if(clr)clr.remove();
  const sp=dh.querySelector("span");
  const F=[["all","All"],["warn","Warnings"],["error","Errors"]],B={};
  F.forEach(([k,l])=>{const b=document.createElement("button");b.type="button";b.textContent=l;b.onclick=()=>set(k);B[k]=b;sp.insertBefore(b,xo)});
  function set(k){out.dataset.f=k;F.forEach(([x])=>B[x].classList.toggle("on",x===k))}
  set("all");
  /* resize handle */
  const rz=document.createElement("div");rz.id="outrz";out.appendChild(rz);
  const KEY="bx_outh";
  const clamp=h=>Math.max(90,Math.min(h,Math.round(innerHeight*.85)));
  const setH=h=>out.style.setProperty("height",clamp(h)+"px","important");
  try{const v=parseInt(localStorage.getItem(KEY));if(v)setH(v)}catch(e){}
  let d=null;
  rz.addEventListener("pointerdown",e=>{d={id:e.pointerId};rz.classList.add("drag");try{rz.setPointerCapture(e.pointerId)}catch(_){}e.preventDefault()});
  rz.addEventListener("pointermove",e=>{if(!d)return;const r=out.getBoundingClientRect();setH(r.bottom-e.clientY);e.preventDefault()});
  const end=()=>{if(!d)return;d=null;rz.classList.remove("drag");try{localStorage.setItem(KEY,String(Math.round(out.getBoundingClientRect().height)))}catch(e){}};
  rz.addEventListener("pointerup",end);rz.addEventListener("pointercancel",end);
  addEventListener("resize",()=>{const h=out.getBoundingClientRect().height;if(h>innerHeight*.85)setH(h)});
})();
