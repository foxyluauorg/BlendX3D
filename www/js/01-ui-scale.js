
/* BlendX3D UI scale: every UI size in the stylesheets is multiplied by --ui.
   Auto mode picks --ui from the device (screen size + touch/mouse); the user can override it from Window > UI size. */
(function(){
  var KEY="bx_ui_scale",root=document.documentElement,cur=1,pref="auto";
  var MIN=.6,MAX=2,BASE=440;
  try{var p=localStorage.getItem(KEY);if(p&&p!=="auto"&&isFinite(+p))pref=Math.min(MAX,Math.max(MIN,+p))}catch(e){}
  function coarse(){try{return matchMedia("(pointer:coarse)").matches}catch(e){return false}}
  function auto(){
    var w=innerWidth||360,h=innerHeight||640,s=Math.min(w,h);
    var k=Math.sqrt(s/BASE);                 /* grows slowly with screen size */
    k=Math.min(k,coarse()?1.6:1.3);          /* mouse UIs don't need huge targets */
    k=Math.min(k,w/380);                     /* very narrow screens shrink the UI */
    k=Math.max(.75,k);
    return Math.round(k*20)/20;              /* steps of 0.05 */
  }
  function value(){return pref==="auto"?auto():pref}
  function apply(force){
    var n=value();
    if(!force&&pref==="auto"&&Math.abs(n-cur)<.07)return;   /* ignore tiny changes (mobile address bar) */
    cur=n;root.style.setProperty("--ui",String(n));
    try{dispatchEvent(new CustomEvent("bxuiscale",{detail:n}))}catch(e){}
  }
  function save(){try{localStorage.setItem(KEY,String(pref))}catch(e){}}
  function relayout(){setTimeout(function(){try{dispatchEvent(new Event("resize"))}catch(e){}},30)}
  window.BXUI={
    value:function(){return cur},
    isAuto:function(){return pref==="auto"},
    set:function(v){pref=(v==="auto")?"auto":Math.min(MAX,Math.max(MIN,+v||1));save();apply(true);relayout();return cur},
    step:function(d){var n=Math.round((cur+d*.1)*20)/20;return this.set(n)}
  };
  apply(true);
  var t=0;function onr(){cancelAnimationFrame(t);t=requestAnimationFrame(function(){apply(false)})}
  addEventListener("resize",onr);addEventListener("orientationchange",function(){setTimeout(function(){apply(true)},120)});
})();
