
(function(){
  var f=document.createElement("div");f.id="vpf";document.body.appendChild(f);
  var last="";
  function box(id){var e=document.getElementById(id);if(!e)return null;var c=getComputedStyle(e);if(c.display==="none"||c.visibility==="hidden")return null;var r=e.getBoundingClientRect();return r.width>0&&r.height>0?r:null}
  function fit(){
    var W=innerWidth,H=innerHeight,l=0,t=0,r=W,b=H,x;
    if(x=box("hdr"))t=Math.max(t,x.bottom);
    if(x=box("rib"))t=Math.max(t,x.bottom);
    if((x=box("tl"))&&x.top>H*.6)b=Math.min(b,x.top);
    if((x=box("bottom"))&&x.top>H*.6)b=Math.min(b,x.top);
    if((x=box("output"))&&x.top>t+80)b=Math.min(b,x.top);
    ["dock","dockL"].forEach(function(id){var d=box(id);if(!d)return;
      if(d.width>W*.85){if(d.top>t+80&&d.bottom>H-90)b=Math.min(b,d.top)}
      else if(d.height>(H-t)*.55){if(d.right>W-14&&d.left>W*.35)r=Math.min(r,d.left);else if(d.left<l+14&&d.right<W*.65)l=Math.max(l,d.right)}});
    var g=4,s=[l+g,t+g,Math.max(0,r-l-2*g),Math.max(0,b-t-2*g)].map(Math.round),k=s.join();
    if(k===last)return;last=k;
    f.style.left=s[0]+"px";f.style.top=s[1]+"px";f.style.width=s[2]+"px";f.style.height=s[3]+"px";
  }
  addEventListener("resize",fit);setInterval(fit,150);fit();
})();
