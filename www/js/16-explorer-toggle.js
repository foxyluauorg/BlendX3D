
/* Explorer full size toggle */
(function(){
  const KEY="bx_outl_full",body=document.body;
  const EXP='<svg viewBox="0 0 24 24"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg>',
        COL='<svg viewBox="0 0 24 24"><path d="M20 10h-6V4M4 14h6v6M14 10l7-7M10 14l-7 7"/></svg>';
  let full=false;try{full=localStorage.getItem(KEY)==="1"}catch(_){}
  function paint(){body.classList.toggle("outl-full",full);const b=document.getElementById("outfull");if(b){b.innerHTML=full?COL:EXP;b.title=full?"Restore Explorer size":"Explorer full size"}}
  function ensure(){
    const h=document.querySelector("#outl>.dh");if(!h)return;
    if(document.getElementById("outfull")&&document.getElementById("outfull").parentNode===h)return;
    const b=document.createElement("button");b.id="outfull";b.type="button";
    b.addEventListener("pointerdown",e=>e.stopPropagation());
    b.addEventListener("dblclick",e=>e.stopPropagation());
    b.onclick=e=>{e.stopPropagation();full=!full;try{localStorage.setItem(KEY,full?"1":"0")}catch(_){}paint();window.dispatchEvent(new Event("resize"))};
    h.appendChild(b);paint();
  }
  ensure();paint();setInterval(ensure,1000);
})();
