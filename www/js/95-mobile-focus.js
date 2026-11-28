(()=>{'use strict';
const quick=document.getElementById('bxMobileQuick');if(!quick)return;
const button=document.createElement('button');button.type='button';button.textContent='Focus viewport';button.setAttribute('aria-pressed','false');
function setFocus(active){document.body.classList.toggle('bx-mobile-focus',active);button.setAttribute('aria-pressed',String(active));button.textContent=active?'Exit focus':'Focus viewport';window.dispatchEvent(new Event('resize'));}
button.onclick=()=>setFocus(button.getAttribute('aria-pressed')!=='true');quick.append(button);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&button.getAttribute('aria-pressed')==='true')setFocus(false)});
})();
