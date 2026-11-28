
(function(){
var S=function(p,c){return '<svg class="ic '+(c||'')+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>'};
var CH=S('<path d="m6 9 6 6 6-6"/>','sm');
function el(h,c){var d=document.createElement('span');d.className=c||'';d.innerHTML=h;return d}
function go(){
 var b=document.getElementById('bottom'),fr=document.getElementById('frame');
 if(!b||!fr||!document.getElementById('vpframe')||!document.getElementById('stat')||!b.querySelector('.bxg')===false&&b.dataset.bx)return false;
 if(b.dataset.bx)return true;
 var mns=[].slice.call(b.querySelectorAll(':scope>.mn')),by=function(t){return mns.find(function(m){return m.textContent.trim()===t})};
 var pbs=[].slice.call(b.querySelectorAll(':scope>.pb'));
 if(pbs.length<4||!by('Playback'))return false;
 b.dataset.bx=1;
 var tl=b.querySelector(':scope>.dd'),view=by('View'),mk=by('Marker'),pl=by('Playback'),ky=by('Keying');
 pl.classList.add('pbk');
 [].slice.call(b.querySelectorAll(':scope>.tk')).forEach(function(x){x.remove()});
 var frame=function(d){return function(){fr.value=Math.max(0,(parseInt(fr.value,10)||0)+d);fr.dispatchEvent(new Event('input',{bubbles:true}));fr.dispatchEvent(new Event('change',{bubbles:true}))}};
 var play=document.getElementById('play');
 /* auto-key + keying dropdown */
 var ak=el('<i class="ring"></i>','on'),kd=el('<i class="dia"></i>'+CH,'dr');
 kd.onclick=function(e){e.stopPropagation();if(ky)ky.click()};
 ak.onclick=function(){ak.classList.toggle('on')};
 var g1=el('','bxg');g1.appendChild(ak);g1.appendChild(kd);
 /* transport */
 var prevF=el(S('<path d="M16 5v14L5 12z" fill="currentColor"/><path d="M19 5v14"/>'),'pb'),
     prevK=el(S('<path d="m4 12 4-4 4 4-4 4zM20 6v12L12 12z" fill="currentColor"/>'),'pb'),
     nextK=el(S('<path d="m20 12-4-4-4 4 4 4zM4 6v12l8-6z" fill="currentColor"/>'),'pb'),
     nextF=el(S('<path d="M8 5v14l11-7z" fill="currentColor"/><path d="M5 5v14"/>'),'pb');
 prevF.onclick=frame(-1);nextF.onclick=frame(1);
 var g2=el('','bxg');
 [pbs[0],prevF,prevK,pbs[1],play||pbs[2],nextK,nextF,pbs[3]].forEach(function(x){g2.appendChild(x)});
 var tdd=el(CH,'dr');g2.appendChild(tdd);
 /* auto-snap */
 var g3=el('','bxg'),sn=el(S('<path d="M5 14V8a7 7 0 0 1 14 0v6M5 11h4m6 0h4M5 14l4 4m10-4-4 4"/>'),'on'),sd=el(CH,'dr');
 sn.onclick=function(){sn.classList.toggle('on')};
 g3.appendChild(sn);g3.appendChild(sd);
 /* order */
 var st=document.getElementById('stat');
 [pl,mk,view,tl].forEach(function(x){if(x)(st||b).insertBefore(x,st?st.firstChild:fr)});
pl.after(g1);g1.after(g2);g2.after(fr);fr.after(g3);
 if(ky)ky.classList.add('bxhide');
 return true}
var n=0,iv=setInterval(function(){if(go()||++n>200)clearInterval(iv)},150);
})();
