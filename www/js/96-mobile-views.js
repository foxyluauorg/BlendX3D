(()=>{'use strict';
const quick=document.getElementById('bxMobileQuick');if(!quick)return;
const toggle=document.createElement('button'),panel=document.createElement('div');
toggle.type='button';toggle.textContent='Views';toggle.setAttribute('aria-expanded','false');panel.hidden=true;panel.style.cssText='background:#252525;padding:6px;max-width:280px;border-radius:8px';
function close(){panel.hidden=true;toggle.setAttribute('aria-expanded','false')}
toggle.onclick=()=>{if(!panel.hidden)return close();panel.hidden=false;toggle.setAttribute('aria-expanded','true')};
for(const name of ['front','back','left','right','top','bottom','frame','reset']){const b=document.createElement('button');b.type='button';b.textContent=name[0].toUpperCase()+name.slice(1);b.style.cssText='min-height:44px;min-width:64px;margin:2px';b.onclick=()=>{try{if(name==='frame'){if(!selObj)throw Error('Select an object first');BX.frameSel()}else if(name==='reset'){BX.s.target.set(0,0,0);BX.s.r=11.3;BX.s.theta=.816;BX.s.phi=1.115}else BX.snapView(name);close()}catch(e){toast(e.message)}};panel.append(b)}
quick.append(toggle,panel);document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
})();
