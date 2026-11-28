
(function(){
var S=function(p){return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>'};
var CH=S('<path d="m6 9 6 6 6-6"/>');
var CUBE=S('<path d="M12 3 4 7.500v9L12 21l8-4.500v-9z"/><path d="m4 7.500 8 4.500 8-4.500M12 12v9"/>');
var TL=S('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>');
var MOUSE=S('<rect x="6" y="3" width="12" height="18" rx="6"/><path d="M12 3v7"/>');
function dd(h){var d=document.createElement('span');d.className='dd';d.innerHTML=h;return d}
function cyc(label,vals){var f=document.createElement('span');f.className='fld';var i=0;f.innerHTML='<span class="lb">'+label+'</span><span class="v">'+vals[0]+'</span>'+CH;
  f.onclick=function(){i=(i+1)%vals.length;f.querySelector('.v').textContent=vals[i]};return f}
function go(){
  var h2=document.getElementById('hdr2'),od=document.getElementById('ddOrient'),bt=document.getElementById('bottom');
  if(!h2||!od||!bt)return false;
  if(document.getElementById('vpframe'))return true;
  var ed=dd(CUBE+CH);ed.classList.add('bxed');h2.insertBefore(ed,h2.firstChild);
  var hd=document.getElementById('hdr'),ref=h2.children[1]?h2.children[1].nextSibling:null;
  ['View','Select','Add','Object'].forEach(function(t){var m=[].slice.call(hd.querySelectorAll('.mn')).find(function(x){return x.textContent.trim()===t});if(m)h2.insertBefore(m,ref)});
  h2.appendChild(od);
  var tl=dd(TL+CH);tl.style.cssText='background:#424242;height:26px;margin-right:4px';bt.insertBefore(tl,bt.firstChild);
  var pb=bt.querySelector('.pb');
  if(pb){var r=document.createElement('span');r.className='tk rec';r.innerHTML='<i></i>';var k=document.createElement('span');k.className='tk key';k.innerHTML='<i></i>';bt.insertBefore(r,pb);bt.insertBefore(k,pb)}
  var fr=document.createElement('div');fr.id='vpframe';document.body.appendChild(fr);
  var st=document.createElement('div');st.id='stat';
  var K=function(t){return '<kbd>'+t+'</kbd>'};
  st.innerHTML='<span class="kb">'+S('<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>')+'KEYBOARD</span><span class="g1"><span class="k">'+MOUSE+'Select</span><span class="k">'+MOUSE+'Rotate View</span><span class="k">'+MOUSE+'Options</span><span class="ver">1.1</span></span><span class="g2"><span class="k">'+MOUSE+'Confirm</span><span class="k">'+MOUSE+'Cancel</span><span class="k">'+K('X')+K('Y')+K('Z')+'Axis</span><span class="k">'+K('\u21e7')+K('X')+K('Y')+K('Z')+'Plane</span><span class="k">'+K('C')+'Clear Constraints</span><span class="k">'+K('B')+'Set Snap Base</span></span>';
  document.body.appendChild(st);
  return true}
var n=0,iv=setInterval(function(){if(go()||++n>120)clearInterval(iv)},150);
})();
