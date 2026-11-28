
/* "User Perspective" info card: hide to the left / open again + resize (drag the corner grip) */
(function(){
  const hud=document.getElementById("hud");if(!hud)return;
  const KEY="bx_hud_ui",body=document.body;let st={hide:false,sc:1};
  try{Object.assign(st,JSON.parse(localStorage.getItem(KEY)||"{}"))}catch(_){}
  const css=document.createElement("style");
  css.textContent="#hud{transform-origin:0 0;scale:var(--hs,1);translate:0 0;transition:translate .22s ease,opacity .22s}"
  +"body.hudh #hud{translate:calc(-100% * var(--hs,1) - calc(140px*var(--ui))) 0;opacity:0;pointer-events:none!important}"
  +"#hudt,#hudr{position:fixed;z-index:26;display:flex;align-items:center;justify-content:center;border:1px solid #3a3a42;background:rgba(36,36,42,.92);color:#e6e6ea;padding:0;touch-action:none;cursor:pointer;-webkit-user-select:none;user-select:none;pointer-events:auto}"
  +"#hudt{width:calc(24px*var(--ui));height:calc(24px*var(--ui));border-radius:calc(8px*var(--ui))}#hudr{width:calc(20px*var(--ui));height:calc(20px*var(--ui));border-radius:calc(6px*var(--ui));cursor:nwse-resize}"
  +"#hudt svg,#hudr svg{width:calc(14px*var(--ui));height:calc(14px*var(--ui));fill:none;stroke:currentColor;stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round}"
  +"body.hudh #hudr{display:none!important}"
  +"body.hudh #hudt{width:calc(22px*var(--ui));height:calc(46px*var(--ui));border-radius:0 calc(10px*var(--ui)) calc(10px*var(--ui)) 0;border-left:0;background:#4772b3;border-color:#4772b3;color:#fff}"
  +"body.hudh #hudt svg{transform:rotate(180deg)}#hudt:active,#hudr:active{filter:brightness(.85)}";
  document.head.appendChild(css);
  const t=document.createElement("button");t.id="hudt";t.type="button";
  t.innerHTML='<svg viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg>';
  const rs=document.createElement("button");rs.id="hudr";rs.type="button";rs.title="Drag to resize";
  rs.innerHTML='<svg viewBox="0 0 24 24"><path d="M20 10 10 20M20 16l-4 4"/></svg>';
  body.append(t,rs);
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(_){}};
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  let hideTop=null;
  function apply(){hud.style.setProperty("--hs",st.sc);body.classList.toggle("hudh",!!st.hide);t.title=st.hide?"Show info":"Hide info"}
  function place(){
    const r=hud.getBoundingClientRect(),vis=r.width>0&&getComputedStyle(hud).display!=="none";
    if(!vis){t.style.display=rs.style.display="none";return}
    t.style.display="flex";rs.style.display="";
    if(body.classList.contains("hudh")){
      const tl=document.getElementById("tools"),l=tl?tl.getBoundingClientRect().right:0;
      t.style.left=l+"px";t.style.top=(hideTop!=null?hideTop:r.top)+"px";
    }else{
      hideTop=r.top;
      t.style.left=(r.right-30)+"px";t.style.top=(r.top+6)+"px";
      rs.style.left=(r.right-22)+"px";rs.style.top=(r.bottom-22)+"px";
    }
  }
  t.addEventListener("pointerdown",e=>e.stopPropagation());
  t.onclick=e=>{e.stopPropagation();place();st.hide=!st.hide;apply();save();place();setTimeout(place,260)};
  let d=null;
  rs.addEventListener("pointerdown",e=>{e.preventDefault();e.stopPropagation();rs.setPointerCapture(e.pointerId);
    const r=hud.getBoundingClientRect();d={x:e.clientX,y:e.clientY,w:r.width,h:r.height,s:st.sc}});
  rs.addEventListener("pointermove",e=>{if(!d)return;
    const k=((d.w+e.clientX-d.x)/d.w+(d.h+e.clientY-d.y)/d.h)/2;
    st.sc=+clamp(d.s*k,.6,2.4).toFixed(3);hud.style.setProperty("--hs",st.sc);place()});
  const end=()=>{if(d){d=null;save();place()}};
  rs.addEventListener("pointerup",end);rs.addEventListener("pointercancel",end);
  rs.addEventListener("dblclick",()=>{st.sc=1;apply();save();place()});
  apply();place();
  addEventListener("resize",place);addEventListener("orientationchange",()=>setTimeout(place,200));
  setInterval(place,250);
})();
