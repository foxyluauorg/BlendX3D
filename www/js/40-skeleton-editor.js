
/* ===== Skeleton Editor (Phase 4): rename, reparent, delete, mirror, face bones, rig import/export ===== */
(function(){
const S=()=>window.BXStudio,V3=(x,y,z)=>new THREE.Vector3(x,y,z);
function ctx(){const o=selObj;if(!o||!o.isMesh||!o.userData.prim){toast("Select a mesh first");return null}return{o,R:S().rigOf(o)}}
function refreshRig(o){const R=o.userData.R;S().pose(o);S().bones(o);try{S().tabs()}catch(e){}}
function del(o,R,d){const b=R.B[d],tp=b.p;R.B.forEach(x=>{if(x.p===d)x.p=tp;else if(x.p>d)x.p--});R.B.splice(d,1);if(R.keys)for(const q of R.keys.values())q.splice(d,1);delete o.userData.actions;
 R.W=(R.W||[]).map(w=>{const n={};let s=0;for(const k in w){let i=+k;if(i===d){if(tp<0)continue;i=tp}else if(i>d)i--;n[i]=(n[i]||0)+w[k];s+=w[k]}if(s>0)for(const k in n)n[k]/=s;return n});
 const a=S().act;if(a.get()>=R.B.length)a.set(R.B.length-1)}
function mirror(o,R,root){const idx=[];const kids=i=>R.B.map((b,k)=>b.p===i?k:-1).filter(k=>k>=0);const st=[root];while(st.length){const i=st.pop();idx.push(i);st.push(...kids(i))}idx.sort((a,b)=>a-b);
 const map={};idx.forEach(i=>{const b=R.B[i],n={n:b.n.replace(/\.L$/,".R").replace(/\.R$/,".L")+(/\.[LR]$/.test(b.n)?"":".mirror"),p:i===root?b.p:map[b.p],h:b.h.clone().multiply(V3(-1,1,1)),t:b.t.clone().multiply(V3(-1,1,1)),q:new THREE.Quaternion()};R.B.push(n);map[i]=R.B.length-1})}
function face(o,R){const bb=new THREE.Box3().setFromPoints(R.rest),H=bb.max.y-bb.min.y,cx=(bb.min.x+bb.max.x)/2,cz=(bb.min.z+bb.max.z)/2;let hp=R.B.findIndex(b=>/head/i.test(b.n));if(hp<0)hp=S().act.get();
 const y=bb.max.y-.06*H,add=(n,hx,hy,hz,tx,ty,tz)=>R.B.push({n,p:hp,h:V3(cx+hx*H,y+hy*H,cz+hz*H),t:V3(cx+tx*H,y+ty*H,cz+tz*H),q:new THREE.Quaternion()});
 add("Jaw",0,-.025,.01,0,-.055,.04);[["L",1],["R",-1]].forEach(([n,s])=>{add("Eye."+n,s*.022,.01,.04,s*.022,.01,.065);add("Brow."+n,s*.025,.035,.04,s*.045,.04,.04)})}
function exp(o,R){const j={bones:R.B.map(b=>({n:b.n,p:b.p,h:b.h.toArray(),t:b.t.toArray(),q:b.q.toArray()}))};const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(j)],{type:"application/json"}));a.download=o.name+"_rig.json";a.click();toast("Rig exported")}
function imp(o,R){const i=document.createElement("input");i.type="file";i.accept=".json,application/json";i.onchange=()=>{const f=i.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{const j=JSON.parse(r.result);if(!Array.isArray(j.bones)||j.bones.length>512||!j.bones.every((b,i)=>typeof b.n==="string"&&Number.isInteger(b.p)&&b.p>=-1&&b.p<i&&[b.h,b.t,b.q].every((a,k)=>Array.isArray(a)&&a.length===(k===2?4:3)&&a.every(Number.isFinite))&&Math.hypot(...b.q)>1e-8))throw Error("Invalid hierarchy");R.B=j.bones.map(b=>({n:b.n,p:b.p,h:new THREE.Vector3().fromArray(b.h),t:new THREE.Vector3().fromArray(b.t),q:new THREE.Quaternion().fromArray(b.q).normalize()}));if(R.keys)R.keys.clear();delete o.userData.actions;S().autoW(o);S().act.set(0);refreshRig(o);toast("Rig imported: "+R.B.length+" bones");open()}catch(e){toast("Bad rig file")}};r.readAsText(f)};i.click()}
function open(){const old=document.getElementById("rigPanel");if(old)old.remove();const c=ctx();if(!c)return;const{o,R}=c,act=S().act;
 const p=document.createElement("div");p.id="rigPanel";p.style.cssText="position:fixed;left:8px;right:8px;bottom:8px;max-height:64vh;overflow:auto;z-index:9999;background:#181a20;color:#eceef3;border:1px solid #353a47;border-radius:14px;padding:12px;font:13px system-ui;box-shadow:0 8px 30px #0008";
 const B=(t,f,k)=>{const x=document.createElement("button");x.textContent=t;x.style.cssText="padding:8px 11px;border:0;border-radius:9px;margin:3px 4px 3px 0;font-weight:600;background:"+(k||"#2a2e38")+";color:"+(k?"#111":"#eceef3");x.onclick=f;return x};
 p.append(Object.assign(document.createElement("b"),{textContent:"Skeleton Editor · "+o.name+" · "+R.B.length+" bones",style:"display:block;font-size:15px;margin-bottom:6px"}));
 const sel=document.createElement("select");sel.style.cssText="width:100%;padding:8px;margin:4px 0;background:#2a2e38;color:#eceef3;border:0;border-radius:9px";
 R.B.forEach((b,i)=>sel.add(new Option(i+": "+b.n+(b.p>=0?"  (child of "+R.B[b.p].n+")":"  (root)"),i)));
 if(R.B.length){sel.value=Math.min(act.get(),R.B.length-1);sel.onchange=()=>{act.set(+sel.value);S().bones(o);open()}}else p.append("No bones yet. Create a Humanoid rig or add bones in the Rig tab.");p.append(sel);
 const a=R.B[act.get()];
 if(a){const n=document.createElement("input");n.value=a.n;n.style.cssText="width:100%;padding:8px;box-sizing:border-box;margin:4px 0;background:#2a2e38;color:#eceef3;border:0;border-radius:9px";n.onchange=()=>{a.n=n.value||a.n;open()};p.append(n);
  const par=document.createElement("select");par.style.cssText=sel.style.cssText;par.add(new Option("Parent: none (root)",-1));R.B.forEach((b,i)=>{if(i<act.get())par.add(new Option("Parent: "+b.n,i))});par.value=a.p;par.onchange=()=>{a.p=+par.value;refreshRig(o);open()};p.append(par);
  p.append(B("Delete bone",()=>{del(o,R,act.get());refreshRig(o);open()}),B("Mirror bone + children",()=>{mirror(o,R,act.get());S().autoW(o);refreshRig(o);toast("Mirrored; weights recomputed");open()}))}
 p.append(document.createElement("hr"));
 p.append(B("Add face bones",()=>{face(o,R);S().autoW(o);refreshRig(o);toast("Face bones added; weights recomputed");open()}),B("Auto weights",()=>{S().autoW(o);refreshRig(o);toast("Weights computed")}),B("Export rig",()=>exp(o,R)),B("Import rig",()=>imp(o,R)),B("Close",()=>p.remove(),"#ff8a3d"));document.body.append(p)}
const t=setInterval(()=>{if(window.BXStudio&&BXStudio.rigOf){clearInterval(t);MENUS.Add=(f=>()=>[...f(),SEP,mi("Skeleton Editor…",open)])(MENUS.Add)}},300);
window.BXSkel={open};
})();
