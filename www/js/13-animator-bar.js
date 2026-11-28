
/* Animator bottom bar: close / open */
(function(){
  const KEY="bx_abar_closed",body=document.body;
  const b=document.createElement("button");b.id="abtgl";b.type="button";
  b.innerHTML='<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg><span>Animator</span>';
  body.appendChild(b);
  const vis=e=>{if(!e)return null;const r=e.getBoundingClientRect();return(r.height>0&&getComputedStyle(e).display!=="none")?r:null};
  function place(){
    const sb=parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--sb"))||0;
    if(body.classList.contains("bcol")){b.style.bottom=sb+"px";return}
    const t=[vis(document.getElementById("bottom")),vis(document.getElementById("tl"))].filter(Boolean).map(r=>r.top);
    b.style.bottom=t.length?Math.max(0,innerHeight-Math.min.apply(null,t))+"px":sb+"px";
  }
  function set(c,save){
    body.classList.toggle("bcol",c);b.title=c?"Open Animator bar":"Close Animator bar";
    if(save){try{localStorage.setItem(KEY,c?"1":"0")}catch(_){}}
    place();setTimeout(place,60);
    try{window.dispatchEvent(new Event("resize"))}catch(_){}
  }
  b.onclick=e=>{e.stopPropagation();set(!body.classList.contains("bcol"),true)};
  b.addEventListener("pointerdown",e=>e.stopPropagation());
  let init=false;try{init=localStorage.getItem(KEY)==="1"}catch(_){}
  set(false,true);
  addEventListener("resize",place);addEventListener("orientationchange",()=>setTimeout(place,200));
  setInterval(place,600);
})();
