/* Pure animation helpers, shared by the existing animator and project loader. */
(function(root){
const modes=[t=>t*t*(3-2*t),t=>t,()=>0,t=>t*t,t=>1-(1-t)**2,t=>{const n=7.5625,d=2.75;return t<1/d?n*t*t:t<2/d?n*(t-=1.5/d)*t+.75:t<2.5/d?n*(t-=2.25/d)*t+.9375:n*(t-=2.625/d)*t+.984375},t=>t<=0||t>=1?t:2**(-10*t)*Math.sin((t*10-.75)*2.0944)+1];
function sample(k,frames,f,i){if(!frames.length)return undefined;if(f<=frames[0])return k[frames[0]][i];if(f>=frames.at(-1))return k[frames.at(-1)][i];let lo=0,hi=frames.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(frames[m]<=f)lo=m;else hi=m}const a=k[frames[lo]],b=k[frames[hi]],ease=modes[a[9]]||modes[1];return a[i]+(b[i]-a[i])*ease((f-frames[lo])/(frames[hi]-frames[lo]));}
function clean(track){const out=Object.create(null);for(const [f,a] of Object.entries(track||{})){if(!Number.isSafeInteger(+f)||+f<1||!Array.isArray(a)||a.length<9||!a.slice(0,9).every(Number.isFinite))continue;out[+f]=a.slice(0,9).concat(Number.isInteger(a[9])&&modes[a[9]]?a[9]:1)}return out;}
function canMove(tracks,items,delta){const selected=new Set(items.map(t=>JSON.stringify([t.n,t.f])));return items.every(t=>{const f=t.f+delta;return f>=1&&(!Object.prototype.hasOwnProperty.call(tracks[t.n]||{},f)||selected.has(JSON.stringify([t.n,f])))})}
const api={sample,clean,canMove};if(typeof module!=='undefined')module.exports=api;else root.BXAnimationCore=api;
})(globalThis);
