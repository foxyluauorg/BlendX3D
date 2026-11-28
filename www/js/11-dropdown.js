
/* custom dropdown replacing native <select> in dialogs and property panels */
(function(){
  const SCOPE="#objx select,#rbxp select,#wcard select,#pph select,#pworld select,#pbody select,#aip select";
  const D=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value");
  const CH='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
  let menu=null,cur=null,hi=-1;
  const mk=()=>{if(menu)return menu;menu=document.createElement("div");menu.id="csmenu";document.body.appendChild(menu);return menu};
  function close(){if(menu)menu.classList.remove("on");if(cur){cur.btn.classList.remove("open");cur=null}hi=-1}
  function pick(sel,i){const o=sel.options[i];if(!o)return;D.set.call(sel,o.value);sel.dispatchEvent(new Event("input",{bubbles:true}));sel.dispatchEvent(new Event("change",{bubbles:true}));cur&&cur.upd();close()}
  function open(sel,btn,upd){
    if(cur&&cur.sel===sel){close();return}
    close();const m=mk();m.innerHTML="";
    [...sel.options].forEach((o,i)=>{const d=document.createElement("div");d.className="ci"+(i===sel.selectedIndex?" on":"");d.textContent=o.text;d.onclick=e=>{e.stopPropagation();pick(sel,i)};m.appendChild(d)});
    cur={sel,btn,upd};btn.classList.add("open");m.classList.add("on");
    const r=btn.getBoundingClientRect(),vh=innerHeight,vw=innerWidth;
    m.style.minWidth=Math.max(r.width,160)+"px";m.style.maxWidth=Math.min(vw-16,360)+"px";m.style.maxHeight="";m.style.left="0px";m.style.top="0px";
    const mh=Math.min(m.scrollHeight+8,Math.round(vh*.5)),below=vh-r.bottom-8,above=r.top-8;
    const up=below<mh&&above>below,h=Math.min(mh,up?above:below);
    m.style.maxHeight=Math.max(120,h)+"px";
    const mw=m.offsetWidth;let x=Math.min(Math.max(8,r.left),vw-mw-8);
    m.style.left=x+"px";m.style.top=(up?Math.max(8,r.top-Math.min(mh,above)-2):r.bottom+2)+"px";
    hi=sel.selectedIndex;const on=m.querySelector(".ci.on");if(on)on.scrollIntoView({block:"nearest"});
  }
  function enhance(sel){
    if(sel._cs||sel.closest(".fake")||sel.style.opacity==="0"||sel.id==="prot")return;sel._cs=1;
    const btn=document.createElement("button");btn.type="button";btn.className="csb";
    const upd=()=>{const o=sel.options[sel.selectedIndex];btn.innerHTML="<span></span>"+CH;btn.firstChild.textContent=o?o.text:""};
    upd();sel.style.display="none";sel.after(btn);
    Object.defineProperty(sel,"value",{get(){return D.get.call(this)},set(v){D.set.call(this,v);upd()},configurable:true});
    sel.addEventListener("change",upd);
    btn.addEventListener("click",e=>{e.stopPropagation();open(sel,btn,upd)});
    btn.addEventListener("keydown",e=>{
      if(!cur||cur.sel!==sel){if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();open(sel,btn,upd)}return}
      const n=sel.options.length;
      if(e.key==="ArrowDown"){hi=Math.min(n-1,hi+1)}else if(e.key==="ArrowUp"){hi=Math.max(0,hi-1)}
      else if(e.key==="Enter"||e.key===" "){e.preventDefault();pick(sel,hi<0?sel.selectedIndex:hi);return}
      else if(e.key==="Escape"||e.key==="Tab"){close();return}else return;
      e.preventDefault();menu.querySelectorAll(".ci").forEach((c,i)=>{c.classList.toggle("hi",i===hi);if(i===hi)c.scrollIntoView({block:"nearest"})})});
    new MutationObserver(upd).observe(sel,{childList:true,subtree:true,attributes:true,attributeFilter:["selected"]});
  }
  const scan=()=>{try{document.querySelectorAll(SCOPE).forEach(enhance)}catch(e){console.error("select: "+e.message)}};
  let q=0;const sched=()=>{if(q)return;q=requestAnimationFrame(()=>{q=0;scan()})};
  new MutationObserver(sched).observe(document.body,{childList:true,subtree:true});
  document.addEventListener("pointerdown",e=>{if(cur&&!e.target.closest("#csmenu,.csb"))close()},true);
  addEventListener("resize",close);addEventListener("orientationchange",close);
  document.addEventListener("keydown",e=>{if(e.key==="Escape")close()});
  document.addEventListener("scroll",e=>{if(cur&&!(menu&&menu.contains(e.target)))close()},true);
  scan();
})();
