
/* Draggable Move panel: drag it by its title bar; position is remembered */
(function(){
  var P=document.getElementById("mvp");if(!P)return;
  var T=P.querySelector(".t"),KEY="bx_mvp_pos",pos=null,d=null;
  try{pos=JSON.parse(localStorage.getItem(KEY)||"null")}catch(e){}
  function clamp(x,y){
    var w=P.offsetWidth||200,h=P.offsetHeight||120;
    return [Math.min(Math.max(0,x),Math.max(0,innerWidth-w)),Math.min(Math.max(0,y),Math.max(0,innerHeight-h))];
  }
  function place(){
    if(!pos||P.style.display==="none"||!P.offsetWidth)return;
    var c=clamp(pos.fx*innerWidth,pos.fy*innerHeight);
    var L=c[0]+"px",Tp=c[1]+"px";if(P.style.left!==L)P.style.left=L;if(P.style.top!==Tp)P.style.top=Tp;
  }
  T.addEventListener("pointerdown",function(e){
    if(e.button>0)return;
    var r=P.getBoundingClientRect();
    d={id:e.pointerId,ox:e.clientX-r.left,oy:e.clientY-r.top};
    try{T.setPointerCapture(e.pointerId)}catch(_){}
    P.classList.add("dragging");e.preventDefault();e.stopPropagation();
  });
  T.addEventListener("pointermove",function(e){
    if(!d||e.pointerId!==d.id)return;
    var c=clamp(e.clientX-d.ox,e.clientY-d.oy);
    P.style.left=c[0]+"px";P.style.top=c[1]+"px";
    pos={fx:c[0]/innerWidth,fy:c[1]/innerHeight};e.preventDefault();
  });
  function end(e){
    if(!d||(e&&e.pointerId!==d.id))return;
    d=null;P.classList.remove("dragging");
    try{if(pos)localStorage.setItem(KEY,JSON.stringify(pos))}catch(_){}
  }
  ["pointerup","pointercancel","lostpointercapture"].forEach(function(t){T.addEventListener(t,end)});
  T.addEventListener("dblclick",function(){   /* double-tap the title to put it back */
    pos=null;P.style.left=P.style.top="";try{localStorage.removeItem(KEY)}catch(_){}
  });
  new MutationObserver(function(){if(!d)place()}).observe(P,{attributes:true,attributeFilter:["style"]});
  addEventListener("resize",place);addEventListener("bxuiscale",function(){setTimeout(place,40)});
  place();
})();
