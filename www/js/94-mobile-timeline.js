(()=>{'use strict';
const frame=document.getElementById('frame'),play=document.getElementById('play');if(!frame||!play)return;
const root=document.createElement('section');root.id='bxTouchTimeline';const toggle=document.createElement('button');toggle.textContent='Timeline';toggle.type='button';toggle.setAttribute('aria-expanded','false');const panel=document.createElement('div');panel.hidden=true;
const slider=document.createElement('input');slider.type='range';slider.step='1';slider.setAttribute('aria-label','Animation frame');const readout=document.createElement('output');readout.setAttribute('aria-live','off');
const bounds=()=>{const a=window.ANI||{};const lo=Number.isFinite(a.start)?Math.max(1,Math.round(a.start)):1;return [lo,Number.isFinite(a.end)?Math.max(lo+1,Math.round(a.end)):250]};
const current=()=>Number(frame.value)||bounds()[0];
function sync(){const [lo,hi]=bounds();slider.min=String(lo);slider.max=String(hi);slider.value=String(Math.max(lo,Math.min(hi,current())));readout.textContent=`Frame ${current()} / ${hi}${keyframes().includes(current())?" • Key":""}`;}
function seek(n){if(!Number.isFinite(n))return;const [lo,hi]=bounds();if(typeof timer!=='undefined'&&timer)play.click();frame.value=String(Math.max(lo,Math.min(hi,Math.round(n))));frame.dispatchEvent(new Event('input',{bubbles:true}));frame.dispatchEvent(new Event('change',{bubbles:true}));sync();}
function keyframes(){const o=typeof selObj!=='undefined'?selObj:null;if(!o)return [];const keys=Object.keys((window.ANIM||{})[o.name]||{});for(const track of Object.values(o.userData?.morphTracks||{}))keys.push(...Object.keys(track||{}));const rig=o.userData?.R?.keys;if(rig&&typeof rig.keys==='function')for(const k of rig.keys())keys.push(k);const [lo,hi]=bounds();return [...new Set(keys.map(Number).filter(k=>Number.isInteger(k)&&k>=lo&&k<=hi))].sort((a,b)=>a-b);}
function jump(dir){const valid=keyframes();const next=dir>0?valid.find(k=>k>current()):valid.reverse().find(k=>k<current());if(next!==undefined)seek(next);}
const controls=document.createElement('div');const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;controls.append(b)};
button('Start',()=>seek(bounds()[0]));button('−1',()=>seek(current()-1));button('Play / pause',()=>play.click());button('+1',()=>seek(current()+1));button('End',()=>seek(bounds()[1]));button('Prev key',()=>jump(-1));button('Next key',()=>jump(1));
slider.oninput=()=>seek(Number(slider.value));let refresh=null;toggle.onclick=()=>{panel.hidden=!panel.hidden;toggle.setAttribute('aria-expanded',String(!panel.hidden));if(panel.hidden){clearInterval(refresh);refresh=null}else{sync();refresh=setInterval(sync,150)}};
panel.append(readout,slider,controls);root.append(toggle,panel);document.body.append(root);
})();
