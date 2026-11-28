
/* quick bar (shading / grid / frame / home) sits right under the "User Perspective" card and follows it */
(function(){
  const hud=document.getElementById("hud"),vb=document.getElementById("vbar"),body=document.body;if(!hud||!vb)return;
  let lastTop=null;
  function attach(){
    if(vb.classList.contains("wm-lift"))return;
    const r=hud.getBoundingClientRect();if(!(r.width>0))return;
    const hs=hud.style.getPropertyValue("--hs")||"1";vb.style.setProperty("--hs",hs);
    let x,y;
    if(body.classList.contains("hudh")){
      const tl=document.getElementById("tools"),l=tl?tl.getBoundingClientRect().right:0;
      x=l+30;y=lastTop!=null?lastTop:r.top;
    }else{x=r.left;y=r.bottom+6;lastTop=r.top}
    vb.style.right="auto";vb.style.bottom="auto";vb.style.transform="none";
    vb.style.left=Math.round(x)+"px";vb.style.top=Math.round(y)+"px";
  }
  attach();setInterval(attach,200);addEventListener("resize",attach);
})();
