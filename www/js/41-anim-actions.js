
/* ===== Animation Actions + JSON export/import (Phase 5) ===== */
(function(){
const S=()=>window.BXStudio;
const ser=()=>[...S().keys].sort((a,b)=>a[0]-b[0]).map(([f,q])=>[f,q.map(x=>x.toArray())]);
function load(o,name){const A=o.userData.actions,K=S().keys;K.clear();(A[name]||[]).forEach(([f,q])=>K.set(f,q.map(a=>new THREE.Quaternion().fromArray(a))));o.userData.actionName=name;S().clip.set("Keys");try{S().tabs()}catch(e){}const k=[...K.keys()];if(k.length)S().apply(o,Math.min(...k))}
function ctx(){const o=selObj;if(!o||!o.isMesh||!o.userData.R||!o.userData.R.B.length){toast("Select a rigged mesh first (Humanoid rig)");return null}const A=o.userData.actions||(o.userData.actions={Default:ser()});if(!o.userData.actionName)o.userData.actionName="Default";return{o,A}}
function save(o){o.userData.actions[o.userData.actionName]=ser()}
function exportJSON(){const out={fps:window.ANI?ANI.fps:24,objects:{},rigs:{}};
 Object.keys(window.ANIM||{}).forEach(n=>out.objects[n]=ANIM[n]);
 objs.forEach(o=>{const R=o.userData&&o.userData.R;if(!R||!R.B.length)return;const A=o.userData.actions||{Default:o.userData.actionName?{}:ser()};if(o===selObj&&o.userData.actions)save(o);out.rigs[o.name]={bones:R.B.map(b=>b.n),actions:o.userData.actions||{Default:ser()}}});
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(out)],{type:"application/json"}));a.download="blendx3d_animation.json";a.click();toast("Animation exported")}
function importJSON(){const i=document.createElement("input");i.type="file";i.accept=".json,application/json";i.onchange=()=>{const f=i.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{const j=JSON.parse(r.result);let n=0;Object.keys(j.objects||{}).forEach(k=>{if(objs.find(o=>o.name===k)){ANIM[k]=j.objects[k];n++}});
 Object.keys(j.rigs||{}).forEach(k=>{const o=objs.find(x=>x.name===k);if(o&&o.userData.R&&o.userData.R.B.length===j.rigs[k].bones.length){o.userData.actions=j.rigs[k].actions;n++;load(o,Object.keys(o.userData.actions)[0])}});toast("Imported animation for "+n+" object(s)");open()}catch(e){toast("Bad animation file")}};r.readAsText(f)};i.click()}
function open(){const old=document.getElementById("actPanel");if(old)old.remove();
 const p=document.createElement("div");p.id="actPanel";p.style.cssText="position:fixed;left:8px;right:8px;bottom:8px;max-height:60vh;overflow:auto;z-index:9999;background:#181a20;color:#eceef3;border:1px solid #353a47;border-radius:14px;padding:12px;font:13px system-ui;box-shadow:0 8px 30px #0008";
 const B=(t,f,k)=>{const x=document.createElement("button");x.textContent=t;x.style.cssText="padding:8px 11px;border:0;border-radius:9px;margin:3px 4px 3px 0;font-weight:600;background:"+(k||"#2a2e38")+";color:"+(k?"#111":"#eceef3");x.onclick=f;return x};
 p.append(Object.assign(document.createElement("b"),{textContent:"Animation Actions",style:"display:block;font-size:15px;margin-bottom:6px"}));
 const c=ctx();if(c){const{o,A}=c,cur=o.userData.actionName;p.append(Object.assign(document.createElement("div"),{textContent:o.name+" · active: "+cur,style:"color:#9aa1b2;margin-bottom:4px"}));
  Object.keys(A).forEach(n=>p.append(B(n+(n===cur?" ●":""),()=>{save(o);load(o,n);open()},n===cur?"#ffb067":null)));p.append(document.createElement("br"));
  const nm=()=>{let b="Action",i=1;while(A[b+"."+String(i).padStart(2,"0")])i++;return b+"."+String(i).padStart(2,"0")};
  p.append(B("+ New",()=>{save(o);const n=nm();A[n]=[];load(o,n);open()}),B("Duplicate",()=>{save(o);const n=nm();A[n]=JSON.parse(JSON.stringify(A[cur]));load(o,n);open()}),
   B("Rename",()=>{const v=prompt("Action name",cur);if(!v||A[v])return;save(o);A[v]=A[cur];delete A[cur];o.userData.actionName=v;open()}),
   B("Delete",()=>{const ks=Object.keys(A);if(ks.length<2)return toast("Keep at least one action");delete A[cur];load(o,Object.keys(A)[0]);open()}))}
 p.append(document.createElement("hr"),B("Export animation (JSON)",exportJSON),B("Import animation",importJSON),B("Close",()=>p.remove(),"#ff8a3d"));
 p.append(Object.assign(document.createElement("div"),{textContent:"Insert keys on the Anim tab; each action keeps its own keys. JSON holds object keyframes plus every rig action.",style:"color:#9aa1b2;margin-top:6px"}));document.body.append(p)}
const t=setInterval(()=>{if(window.BXStudio&&BXStudio.keys){clearInterval(t);MENUS.Add=(f=>()=>[...f(),SEP,mi("Animation Actions…",open)])(MENUS.Add)}},300);
window.BXActions={open,exportJSON,importJSON};
})();
