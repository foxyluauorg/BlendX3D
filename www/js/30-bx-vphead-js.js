
(function(){
var S=function(p,c){return '<svg class="ic '+(c||'')+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>'};
var CH=S('<path d="m6 9 6 6 6-6"/>','sm');
function el(c,h,cls){var d=document.createElement('span');d.className=cls||'';d.innerHTML=h;return d}
function go(){
 var h=document.getElementById('hdr2'),od=document.getElementById('ddOrient');
 if(!h||!od||!document.getElementById('vpframe'))return false;
 if(h.dataset.bx)return true;h.dataset.bx=1;
 var ed=h.querySelector('.bxed');
 if(ed)ed.innerHTML=S('<path d="M3 17 8 7h13l-5 10z"/><path d="m12 11 3 3m0-3-3 3" opacity="0"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>')+CH;
 var mode=[].slice.call(h.querySelectorAll(':scope>.dd')).find(function(x){return /Object Mode/.test(x.textContent)});
 if(mode){mode.classList.add('bxmode');mode.innerHTML='<span class="mi">'+S('<path d="m5 4 14 7-6 2-2 6z"/>')+'</span>Object Mode'+CH}
 var oi=document.createElement('span');oi.innerHTML=S('<path d="M5 19V5m0 14h14M5 19l6-6"/>');od.insertBefore(oi.firstChild,od.firstChild);
 var pv=el('', S('<circle cx="9" cy="12" r="3.5"/><circle cx="15" cy="12" r="3.5"/>')+CH,'dd');
 pv.style.marginLeft='6px';
 var mg=el('', '', 'bxg'),sn=el('',S('<path d="M5 14V8a7 7 0 0 1 14 0v6M5 11h4m6 0h4M5 14l4 4m10-4-4 4"/>'),'t'),sd=el('',S('<path d="M4 12h3m10 0h3M9 12h6"/>')+CH);
 mg.appendChild(sn);mg.appendChild(sd);
 var pg=el('','', 'bxg'),pt=el('',S('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/>'),'t on'),pf=el('',S('<path d="M3 18c8 0 6-12 18-12"/>'));
 pg.appendChild(pt);pg.appendChild(pf);pf.style.opacity='.55';
 [sn,pt].forEach(function(b){b.onclick=function(){b.classList.toggle('on')}});
 var ref=od.nextSibling;
 h.appendChild(pv);h.appendChild(mg);h.appendChild(pg);
 return true}
var n=0,iv=setInterval(function(){if(go()||++n>160)clearInterval(iv)},150);
})();
