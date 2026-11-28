
/* ===== Asset Browser: save/reuse models (with hierarchy + rig bones) and materials, categories, previews ===== */
(function(){
const KEY="bx_assets_v1";let cat="All";
const lib=()=>{try{return JSON.parse(localStorage.getItem(KEY))||{assets:[]}}catch(e){return{assets:[]}}};
const store=L=>{try{localStorage.setItem(KEY,JSON.stringify(L));return true}catch(e){toast("Storage full: export your library, then delete old assets");return false}};
const f2b=a=>{const u=new Uint8Array(new Float32Array(a).buffer);let s="";for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)};
const b2f=b=>{const s=atob(b),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return new Float32Array(u.buffer)};
const kids=o=>o.children.filter(c=>objs.includes(c));
const fam=(o,l=[])=>{l.push(o);kids(o).forEach(k=>fam(k,l));return l};
function snap(draw){const r=BX.renderer,c=r.domElement,pr=r.getPixelRatio(),w=c.clientWidth,h=c.clientHeight,sc=new THREE.Scene();sc.background=new THREE.Color(0x2a2e38);sc.add(new THREE.AmbientLight(0xffffff,.75));const d=new THREE.DirectionalLight(0xffffff,1);d.position.set(2,3,4);sc.add(d);
 const cam=new THREE.PerspectiveCamera(35,1,.01,1000),box=new THREE.Box3();draw(sc);sc.updateMatrixWorld(true);box.setFromObject(sc.children.find(x=>x.isMesh)||sc);sc.children.forEach(x=>{if(x.isMesh)box.expandByObject(x)});
 const ce=box.getCenter(new THREE.Vector3()),rad=box.getSize(new THREE.Vector3()).length()/2||1;cam.position.copy(ce).add(new THREE.Vector3(1,.6,1.4).normalize().multiplyScalar(rad/Math.sin(.305)*1.05));cam.lookAt(ce);
 try{r.setPixelRatio(1);r.setSize(128,128,false);r.render(sc,cam);const t=document.createElement("canvas");t.width=t.height=128;t.getContext("2d").drawImage(c,0,0);return t.toDataURL("image/jpeg",.8)}catch(e){return""}finally{r.setPixelRatio(pr);r.setSize(w,h,false);r.render(BX.scene,BX.cam)}}
const matData=m=>({c:m.color.getHex(),r:m.roughness,m:m.metalness,e:m.emissive.getHex(),ei:m.emissiveIntensity,o:m.opacity,t:m.transparent,s:m.side,w:m.wireframe,f:m.flatShading});
const matSet=(m,d)=>{m.color.setHex(d.c);m.roughness=d.r;m.metalness=d.m;m.emissive.setHex(d.e);m.emissiveIntensity=d.ei;m.opacity=d.o;m.transparent=d.t;m.side=d.s;m.wireframe=d.w;m.flatShading=d.f;m.needsUpdate=true};
function saveModel(){const o=selObj;if(!o||!o.isMesh)return toast("Select a mesh (or a parent) first");const l=fam(o);if(l.length>60)return toast("Too many parts (max 60)");
 const n=prompt("Asset name",o.name);if(!n)return;const c=prompt("Category (Models, Characters, Props…)","Models")||"Models";
 const parts=l.map(x=>{if(!x.isMesh)return null;let g=x.geometry.index?x.geometry.toNonIndexed():x.geometry;if(!g.attributes.normal){g=g.clone();g.computeVertexNormals()}
  const R=x.userData.R;return{n:x.name,p:l.indexOf(x.parent),pos:x.position.toArray(),rot:[x.rotation.x,x.rotation.y,x.rotation.z],sc:x.scale.toArray(),pg:f2b(g.attributes.position.array),ng:f2b(g.attributes.normal.array),ug:g.attributes.uv?f2b(g.attributes.uv.array):null,mat:matData(x.material),
   rig:R&&R.B.length?R.B.map(b=>({n:b.n,p:b.p,h:b.h.toArray(),t:b.t.toArray(),q:b.q.toArray()})):null}}).filter(Boolean);
 const idx=l.filter(x=>x.isMesh);parts.forEach(p=>{p.p=p.p<0?-1:idx.indexOf(l[p.p])});
 const th=snap(sc=>idx.forEach(x=>{x.updateWorldMatrix(true,false);const m=new THREE.Mesh(x.geometry,x.material);m.matrixAutoUpdate=false;m.matrix.copy(x.matrixWorld);sc.add(m)}));
 const L=lib();L.assets.push({id:Date.now().toString(36),name:n,cat:c,type:"model",thumb:th,parts});if(store(L)){cat=c;toast("Saved asset: "+n);open()}}
function saveMaterial(){const o=selObj;if(!o||!o.isMesh||!o.material.isMeshStandardMaterial)return toast("Select a mesh with a standard material");
 const n=prompt("Material name",o.name+" material");if(!n)return;const c=prompt("Category","Materials")||"Materials";
 const th=snap(sc=>sc.add(new THREE.Mesh(new THREE.SphereGeometry(1,32,24),o.material)));const L=lib();L.assets.push({id:Date.now().toString(36),name:n,cat:c,type:"material",thumb:th,mat:matData(o.material)});if(store(L)){cat=c;toast("Saved material: "+n+" (colour values only, no textures)");open()}}
function addModel(a){const made=[],ts=Date.now().toString(36);
 a.parts.forEach((p,i)=>{const key="AS "+a.id+"_"+i+"_"+ts;Object.defineProperty(PRIMS,key,{value:()=>{const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.BufferAttribute(b2f(p.pg),3));g.setAttribute("normal",new THREE.BufferAttribute(b2f(p.ng),3));g.setAttribute("uv",new THREE.BufferAttribute(p.ug?b2f(p.ug):new Float32Array(p.pg.length?b2f(p.pg).length/3*2:0),2));return g},enumerable:false,configurable:true});
  const m=mk(key,uniq(p.n));matSet(m.material,p.mat);m.position.fromArray(p.pos);m.rotation.set(p.rot[0],p.rot[1],p.rot[2]);m.scale.fromArray(p.sc);addObj(m);made.push(m)});
 a.parts.forEach((p,i)=>{if(p.p>=0&&made[p.p])made[p.p].add(made[i])});
 a.parts.forEach((p,i)=>{if(p.rig&&window.BXStudio){const R=BXStudio.rigOf(made[i]);R.B=p.rig.map(b=>({n:b.n,p:b.p,h:new THREE.Vector3().fromArray(b.h),t:new THREE.Vector3().fromArray(b.t),q:new THREE.Quaternion().fromArray(b.q)}));BXStudio.autoW(made[i]);BXStudio.pose(made[i])}});
 if(made[0])select(made[0]);if(typeof buildTree==="function")buildTree();toast("Added "+a.name+" ("+made.length+" part"+(made.length>1?"s":"")+")")}
function act(a){const L=lib(),m=document.createElement("div");m.style.cssText="position:fixed;inset:0;z-index:10001;background:#0008;display:flex;align-items:flex-end";m.onclick=e=>{if(e.target===m)m.remove()};
 const p=document.createElement("div");p.style.cssText="width:100%;background:#181a20;color:#eceef3;border-radius:14px 14px 0 0;padding:12px;font:14px system-ui";p.append(Object.assign(document.createElement("b"),{textContent:a.name+" · "+a.cat,style:"display:block;margin-bottom:6px"}));
 const B=(t,f)=>{const x=document.createElement("button");x.textContent=t;x.style.cssText="display:block;width:100%;text-align:left;padding:11px;margin:3px 0;border:0;border-radius:9px;background:#2a2e38;color:#eceef3;font-size:14px";x.onclick=()=>{m.remove();f()};p.append(x)};
 if(a.type==="model")B("Add to scene",()=>addModel(a));else B("Apply to selected object",()=>{const o=selObj;if(!o||!o.isMesh||!o.material.isMeshStandardMaterial)return toast("Select a mesh first");matSet(o.material,a.mat);dirty=true;refresh();toast("Applied "+a.name)});
 B("Rename / change category",()=>{const n=prompt("Name",a.name),c=prompt("Category",a.cat);const A=L.assets.find(x=>x.id===a.id);if(n)A.name=n;if(c)A.cat=c;store(L);open()});
 B("Delete",()=>{if(!confirm("Delete "+a.name+"?"))return;L.assets=L.assets.filter(x=>x.id!==a.id);store(L);open()});m.append(p);document.body.append(m)}
function exp(){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(lib())],{type:"application/json"}));a.download="blendx3d_assets.json";a.click()}
function imp(){const i=document.createElement("input");i.type="file";i.accept=".json,application/json";i.onchange=()=>{const f=i.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{const j=JSON.parse(r.result),L=lib();j.assets.forEach(a=>{if(!L.assets.find(x=>x.id===a.id))L.assets.push(a)});if(store(L)){toast("Imported "+j.assets.length+" assets");open()}}catch(e){toast("Bad asset file")}};r.readAsText(f)};i.click()}
function open(){const old=document.getElementById("astPanel");if(old)old.remove();const L=lib(),cats=["All",...new Set(L.assets.map(a=>a.cat))];if(!cats.includes(cat))cat="All";
 const p=document.createElement("div");p.id="astPanel";p.style.cssText="position:fixed;left:8px;right:8px;bottom:8px;max-height:68vh;overflow:auto;z-index:9999;background:#181a20;color:#eceef3;border:1px solid #353a47;border-radius:14px;padding:12px;font:13px system-ui;box-shadow:0 8px 30px #0008";
 const B=(t,f,k)=>{const x=document.createElement("button");x.textContent=t;x.style.cssText="padding:8px 11px;border:0;border-radius:9px;margin:3px 4px 3px 0;font-weight:600;background:"+(k===1?"#ff8a3d":k===2?"#ffb067":"#2a2e38")+";color:"+(k?"#111":"#eceef3");x.onclick=f;return x};
 p.append(Object.assign(document.createElement("b"),{textContent:"Asset Browser · "+L.assets.length+" saved",style:"display:block;font-size:15px;margin-bottom:6px"}),B("Save selection",saveModel),B("Save material",saveMaterial),B("Export",exp),B("Import",imp),B("Close",()=>p.remove(),1),document.createElement("br"));
 cats.forEach(c=>p.append(B(c,()=>{cat=c;open()},c===cat?2:0)));const g=document.createElement("div");g.style.cssText="display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:8px;margin-top:8px";
 L.assets.filter(a=>cat==="All"||a.cat===cat).forEach(a=>{const d=document.createElement("div");d.style.cssText="background:#2a2e38;border-radius:10px;padding:6px;text-align:center";d.onclick=()=>act(a);const im=document.createElement("img");im.src=a.thumb;im.style.cssText="width:100%;border-radius:8px;aspect-ratio:1;object-fit:cover;background:#121317";d.append(im,Object.assign(document.createElement("div"),{textContent:a.name,style:"margin-top:4px;font-size:12px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis"}),Object.assign(document.createElement("div"),{textContent:a.type,style:"font-size:10px;color:#9aa1b2"}));g.append(d)});
 if(!L.assets.length)g.append(Object.assign(document.createElement("div"),{textContent:"Nothing saved yet. Select an object and press Save selection (a parent saves its children too).",style:"color:#9aa1b2;grid-column:1/-1"}));p.append(g);document.body.append(p)}
MENUS.Add=(f=>()=>[...f(),SEP,mi("Asset Browser…",open)])(MENUS.Add);
window.BXAssets={open,saveModel,saveMaterial,addModel};
})();
