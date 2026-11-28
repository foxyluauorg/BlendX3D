
/* ===== Live modifier stack: Subsurf, Solidify, Mirror X, Decimate, Merge; ordered, non-destructive until Apply ===== */
(function(){
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
const load=b=>{const m=new Map(),V=[],T=[],P=b.p,n=b.i?b.i.length:P.length/3,id=i=>{const x=P[i*3],y=P[i*3+1],z=P[i*3+2],k=Math.round(x*1e4)+","+Math.round(y*1e4)+","+Math.round(z*1e4);let j=m.get(k);if(j===undefined){j=V.length;m.set(k,j);V.push([x,y,z])}return j};
 for(let i=0;i<n;i+=3){const a=id(b.i?b.i[i]:i),c=id(b.i?b.i[i+1]:i+1),d=id(b.i?b.i[i+2]:i+2);if(a!==c&&c!==d&&a!==d)T.push([a,c,d])}
 let c0=[0,0,0];V.forEach(v=>c0=add(c0,v));c0=mul(c0,1/(V.length||1));let s=0;V.forEach(v=>{const d=sub(v,c0);s=Math.max(s,Math.hypot(d[0],d[1],d[2]))});return{V,T,s:s||1}};
const norms=M=>{const N=M.V.map(()=>[0,0,0]);M.T.forEach(t=>{const a=sub(M.V[t[1]],M.V[t[0]]),b=sub(M.V[t[2]],M.V[t[0]]),f=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];t.forEach(i=>N[i]=add(N[i],f))});return N.map(n=>{const l=Math.hypot(n[0],n[1],n[2])||1;return mul(n,1/l)})};
const cluster=(M,d,avg)=>{const cell=new Map(),map=[],nv=[],cnt=[],q=x=>Math.round(x/d);M.V.forEach((v,i)=>{const k=q(v[0])+","+q(v[1])+","+q(v[2]);let j=cell.get(k);if(j===undefined){j=nv.length;cell.set(k,j);nv.push(v.slice());cnt.push(1)}else if(avg){const c=cnt[j];nv[j]=mul(add(mul(nv[j],c),v),1/(c+1));cnt[j]++}map[i]=j});
 const T=[];M.T.forEach(t=>{const a=map[t[0]],b=map[t[1]],c=map[t[2]];if(a!==b&&b!==c&&a!==c)T.push([a,b,c])});M.V=nv;M.T=T};
const FN={
 "Array":{o:{count:3,offset:2,offsetY:0,offsetZ:0},run(M,o){const V=M.V.slice(),T=M.T.slice(),n=V.length;for(let j=1;j<o.count;j++){V.forEach(v=>M.V.push([v[0]+j*o.offset*M.s,v[1]+j*(o.offsetY||0)*M.s,v[2]+j*(o.offsetZ||0)*M.s]));T.forEach(t=>M.T.push(t.map(i=>i+j*n)))}}},
 "Smooth":{o:{factor:.5},run(M,o){const A=M.V.map(()=>new Set());M.T.forEach(t=>t.forEach((a,k)=>{A[a].add(t[(k+1)%3]);A[a].add(t[(k+2)%3])}));M.V=M.V.map((v,i)=>A[i].size?add(mul(v,1-o.factor),mul([...A[i]].reduce((s,j)=>add(s,M.V[j]),[0,0,0]),o.factor/A[i].size)):v)}},
 "Displace":{o:{strength:.1},run(M,o){const N=norms(M);M.V=M.V.map((v,i)=>add(v,mul(N[i],o.strength*M.s))) }},
 "Subdivision Surface":{o:{levels:1},run(M,o){for(let l=0;l<o.levels&&M.T.length<=30000;l++){const m=new Map(),T=[],mid=(a,b)=>{const k=a<b?a+"_"+b:b+"_"+a;let j=m.get(k);if(j===undefined){M.V.push(mul(add(M.V[a],M.V[b]),.5));j=M.V.length-1;m.set(k,j)}return j};
  M.T.forEach(t=>{const a=mid(t[0],t[1]),b=mid(t[1],t[2]),c=mid(t[2],t[0]);T.push([t[0],a,c],[a,t[1],b],[c,b,t[2]],[a,b,c])});M.T=T;
  const S=M.V.map(()=>[0,0,0]),C=M.V.map(()=>0);T.forEach(t=>{for(let k=0;k<3;k++){const a=t[k],b=t[(k+1)%3];S[a]=add(S[a],M.V[b]);S[b]=add(S[b],M.V[a]);C[a]++;C[b]++}});
  M.V=M.V.map((v,i)=>C[i]?add(mul(v,.5),mul(S[i],.5/C[i])):v)}}},
 "Solidify":{o:{thickness:.04},run(M,o){const N=norms(M),n=M.V.length,t=o.thickness*M.s;M.V.forEach((v,i)=>M.V.push(add(v,mul(N[i],-t))));const T=M.T.slice(),edges=new Map();M.T.forEach(f=>{T.push([f[0]+n,f[2]+n,f[1]+n]);f.forEach((a,k)=>{const b=f[(k+1)%3],key=[a,b].sort((x,y)=>x-y).join(',');const e=edges.get(key);if(e)e.count++;else edges.set(key,{a,b,count:1})})});edges.forEach(({a,b,count})=>{if(count===1)T.push([b,a,a+n],[b,a+n,b+n])});M.T=T}},
 "Mirror X":{o:{axis:0},run(M,o){const n=M.V.length,T=M.T.slice();M.V.slice().forEach(v=>{const q=v.slice();q[o.axis||0]*=-1;M.V.push(q)});M.T.forEach(f=>T.push([f[2]+n,f[1]+n,f[0]+n]));M.T=T;cluster(M,Math.max(M.s*.01,1e-4),true)}},
 "Decimate":{o:{ratio:.06},run(M,o){cluster(M,M.s*o.ratio,true)}},
 "Merge by Distance":{o:{},run(M){cluster(M,Math.max(M.s*.01,1e-4),true)}}
};
function evalMods(o){const st=o.userData.mods;if(!st)return;const b=o.userData.modBase;if(!b)return;const M=load(b);for(const m of st){if(!m.on||!FN[m.t])continue;const factor=m.t==="Array"?m.o.count:m.t==="Solidify"?8:m.t==="Mirror X"?2:1;if(M.T.length*factor>120000){toast("Modifier exceeds mobile mesh limit");return false}FN[m.t].run(M,m.o);if(M.T.length>120000){toast("Modifier exceeds mobile mesh limit");return false}}
 const p=new Float32Array(M.T.length*9);M.T.forEach((t,i)=>t.forEach((v,k)=>{p[i*9+k*3]=M.V[v][0];p[i*9+k*3+1]=M.V[v][1];p[i*9+k*3+2]=M.V[v][2]}));
 const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.BufferAttribute(p,3));g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();g.setAttribute("uv",new THREE.BufferAttribute(new Float32Array(M.T.length*6),2));const old=o.geometry;o.geometry=g;if(old&&old.dispose)old.dispose();dirty=true;
 if(typeof refresh==="function")refresh();toast("Modifiers: "+M.T.length+" triangles");return true}
function target(){const o=selObj;if(!o||!o.isMesh||!o.userData.prim){toast("Select a mesh first");return null}if(o.isSkinnedMesh||Array.isArray(o.material)||Object.keys(o.material||{}).some(k=>o.material[k]?.isTexture)||o.userData.mc?.length){toast("Use an untextured, unrigged mesh without legacy modifiers");return null}return o}
function addMod(t){const o=target();if(!o)return;if(!o.userData.mods){const g=o.geometry,P=g.attributes.position;o.userData.modBase={p:Array.from(P.array),i:g.index?Array.from(g.index.array):null};o.userData.mods=[]}
 o.userData.mods.push({t,on:1,o:JSON.parse(JSON.stringify(FN[t].o))});if(!evalMods(o))o.userData.mods.pop();open()}
function apply(){const o=target();if(!o)return;if(!evalMods(o))return;delete o.userData.mods;delete o.userData.modBase;toast("Modifiers applied");open()}
function open(){const old=document.getElementById("modPanel");if(old)old.remove();const o=selObj,st=o&&o.userData.mods||[];
 const p=document.createElement("div");p.id="modPanel";p.style.cssText="position:fixed;left:8px;right:8px;bottom:8px;max-height:60vh;overflow:auto;z-index:9999;background:#181a20;color:#eceef3;border:1px solid #353a47;border-radius:14px;padding:12px;font:13px system-ui;box-shadow:0 8px 30px #0008";
 const B=(t,f,c)=>{const x=document.createElement("button");x.textContent=t;x.style.cssText="padding:8px 11px;border:0;border-radius:9px;margin:3px 4px 3px 0;font-weight:600;background:"+(c||"#2a2e38")+";color:"+(c?"#111":"#eceef3");x.onclick=f;return x};
 const h=document.createElement("b");h.textContent="Modifier Stack"+(o?" · "+o.name:"");h.style.cssText="display:block;font-size:15px;margin-bottom:6px";p.append(h);
 st.forEach((m,i)=>{const r=document.createElement("div");r.style.cssText="border:1px solid #353a47;border-radius:10px;padding:8px;margin:6px 0";
  const t=document.createElement("div");t.style.cssText="display:flex;align-items:center;gap:6px;flex-wrap:wrap";const c=document.createElement("input");c.type="checkbox";c.checked=!!m.on;c.onchange=()=>{const prev=m.on;m.on=c.checked?1:0;if(!evalMods(o)){m.on=prev;c.checked=!!prev}};t.append(c,Object.assign(document.createElement("b"),{textContent:m.t}));
  t.append(B("↑",()=>{if(i){[st[i-1],st[i]]=[st[i],st[i-1]];if(!evalMods(o))[st[i-1],st[i]]=[st[i],st[i-1]];open()}}),B("↓",()=>{if(i<st.length-1){[st[i+1],st[i]]=[st[i],st[i+1]];if(!evalMods(o))[st[i+1],st[i]]=[st[i],st[i+1]];open()}}),B("✕",()=>{const removed=st.splice(i,1)[0];if(!evalMods(o))st.splice(i,0,removed);open()}));r.append(t);
  Object.keys(m.o).forEach(k=>{const l=document.createElement("label");l.style.cssText="display:flex;gap:8px;margin-top:6px;align-items:center";const s=document.createElement("span");s.textContent=k==="axis"?"Axis (0=X,1=Y,2=Z)":k;s.style.cssText="width:80px;color:#9aa1b2";const x=document.createElement("input");x.type="range";x.style.flex=1;const R=k==="count"?[1,12,1]:k==="axis"?[0,2,1]:k.startsWith("offset")?[-4,4,.1]:k==="factor"?[0,1,.05]:k==="strength"?[-.5,.5,.01]:k==="levels"?[1,3,1]:k==="ratio"?[.01,.3,.01]:[.005,.2,.005];x.min=R[0];x.max=R[1];x.step=R[2];x.value=m.o[k];x.onchange=()=>{const prev=m.o[k];m.o[k]=+x.value;if(!evalMods(o)){m.o[k]=prev;x.value=prev}};l.append(s,x);r.append(l)});p.append(r)});
 if(!st.length)p.append(Object.assign(document.createElement("div"),{textContent:"No modifiers yet. Add one:",style:"color:#9aa1b2;margin:4px 0"}));
 Object.keys(FN).forEach(t=>p.append(B("+ "+t,()=>addMod(t))));const f=document.createElement("div");f.style.marginTop="8px";f.append(B("Apply all",apply,"#ff8a3d"),B("Close",()=>p.remove()));p.append(f);document.body.append(p)}
if(typeof MENUS!=="undefined")MENUS.Add=(f=>()=>[...f(),SEP,mi("Modifier Stack…",open)])(MENUS.Add);
if(typeof window!=="undefined")window.BXModStack={open,addMod,apply,eval:evalMods};
if(typeof module!=="undefined")module.exports=FN;
})();
