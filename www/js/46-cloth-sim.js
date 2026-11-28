
/* ===== Cloth simulation (Verlet): capes, skirts, scarves; pins follow the object, wind, floor, ellipsoid body colliders ===== */
(function(){
const S={pin:.08,side:"top",stiff:.6,drag:.985,g:-9.8,wind:0,wdir:0,col:1.05,floor:0,floorOn:1};let sims=[],built=false,playing=false,last=0,acc=0,T=0;
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
function mk(o){let g=o.geometry;if(g.index)g=g.toNonIndexed();g=g.clone();const P=g.attributes.position,n=P.count,key=new Map,uid=[],rest=[];
 for(let i=0;i<n;i++){const k=Math.round(P.getX(i)*1e4)+","+Math.round(P.getY(i)*1e4)+","+Math.round(P.getZ(i)*1e4);let j=key.get(k);if(j===undefined){j=rest.length;key.set(k,j);rest.push(V(P.getX(i),P.getY(i),P.getZ(i)))}uid[i]=j}
 if(rest.length>3500)return null;
 const es=new Map,opp=new Map,E=[],Bn=[],ek=(a,b)=>a<b?a+"_"+b:b+"_"+a;
 for(let i=0;i<n;i+=3){const t=[uid[i],uid[i+1],uid[i+2]];for(let k=0;k<3;k++){const a=t[k],b=t[(k+1)%3],c=t[(k+2)%3];if(a===b)continue;const q=ek(a,b);if(!es.has(q)){es.set(q,1);E.push([a,b,rest[a].distanceTo(rest[b])])}(opp.get(q)||opp.set(q,[]).get(q)).push(c)}}
 opp.forEach(l=>{if(l.length===2&&l[0]!==l[1])Bn.push([l[0],l[1],rest[l[0]].distanceTo(rest[l[1]])])});
 const bb=new THREE.Box3().setFromPoints(rest),H=bb.max.y-bb.min.y||1,W=bb.max.x-bb.min.x||1,inv=rest.map(r=>{if(S.side==="none")return 1;if(S.side==="top")return r.y>bb.max.y-S.pin*H?0:1;return r.y<bb.min.y+S.pin*H?0:1});
 o.updateWorldMatrix(true,false);const p=rest.map(r=>r.clone().applyMatrix4(o.matrixWorld));
 return{o,g,uid,rest,E,Bn,inv,p,pr:p.map(v=>v.clone()),orig:new Float32Array(P.array),oldGeo:o.geometry}}
function boxes(){return objs.filter(o=>o.userData.clothCol&&o.isMesh&&o.geometry).map(o=>{o.updateWorldMatrix(true,false);if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();const b=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);return{c:b.getCenter(V(0,0,0)),r:b.getSize(V(0,0,0)).multiplyScalar(.5*S.col)}})}
function step(dt){T+=dt;const cols=boxes(),a=V(0,S.g,0),wv=V(Math.sin(S.wdir*Math.PI/180),0,Math.cos(S.wdir*Math.PI/180)).multiplyScalar(S.wind);
 sims.forEach(s=>{const o=s.o;o.updateWorldMatrix(true,false);const mw=o.matrixWorld;
  s.p.forEach((p,i)=>{if(!s.inv[i]){p.copy(s.rest[i]).applyMatrix4(mw);s.pr[i].copy(p);return}
   const v=p.clone().sub(s.pr[i]).multiplyScalar(S.drag);s.pr[i].copy(p);const w=wv.clone().multiplyScalar(.6+.4*Math.sin(T*3+p.y*2+p.x*3));p.add(v).addScaledVector(a,dt*dt).addScaledVector(w,dt*dt)});
  for(let it=0;it<6;it++){const rl=(A,k)=>A.forEach(([x,y,r])=>{const pa=s.p[x],pb=s.p[y],d=pb.clone().sub(pa),L=d.length();if(L<1e-9)return;const wa=s.inv[x],wb=s.inv[y],ws=wa+wb;if(!ws)return;const f=(L-r)/L*k;pa.addScaledVector(d,f*wa/ws);pb.addScaledVector(d,-f*wb/ws)});rl(s.E,1);rl(s.Bn,S.stiff*.5);
   s.p.forEach((p,i)=>{if(!s.inv[i])return;cols.forEach(c=>{const q=p.clone().sub(c.c);q.x/=c.r.x;q.y/=c.r.y;q.z/=c.r.z;const L=q.length();if(L<1&&L>1e-6){q.divideScalar(L);p.set(c.c.x+q.x*c.r.x,c.c.y+q.y*c.r.y,c.c.z+q.z*c.r.z)}});if(S.floorOn&&p.y<S.floor)p.y=S.floor})}})}
function write(){sims.forEach(s=>{const o=s.o,inv=new THREE.Matrix4().copy(o.matrixWorld).invert(),L=s.p.map(p=>p.clone().applyMatrix4(inv)),A=s.g.attributes.position,N=L.map(()=>V(0,0,0)),n=A.count;
 for(let i=0;i<n;i++){const u=s.uid[i];A.setXYZ(i,L[u].x,L[u].y,L[u].z)}
 for(let i=0;i<n;i+=3){const a=L[s.uid[i]],b=L[s.uid[i+1]],c=L[s.uid[i+2]],f=b.clone().sub(a).cross(c.clone().sub(a));[s.uid[i],s.uid[i+1],s.uid[i+2]].forEach(u=>N[u].add(f))}
 const NA=s.g.attributes.normal;if(NA)for(let i=0;i<n;i++){const v=N[s.uid[i]].clone().normalize();NA.setXYZ(i,v.x,v.y,v.z)}A.needsUpdate=true;if(NA)NA.needsUpdate=true;s.g.computeBoundingSphere();s.g.boundingBox=null})}
function loop(t){if(!playing)return;acc+=Math.min(.1,(t-last)/1000);last=t;let n=0;while(acc>=1/60&&n<3){step(1/60);acc-=1/60;n++}write();requestAnimationFrame(loop)}
function build(){sims=[];objs.forEach(o=>{if(!o.userData.cloth||!o.isMesh)return;const s=mk(o);if(!s){toast(o.name+": too many vertices for cloth (max 3500)");return}o.geometry=s.g;sims.push(s)});built=true}
function play(){if(playing){playing=false;toast("Cloth paused");open();return}if(!built)build();if(!sims.length)return toast("Turn Cloth on for a mesh first (e.g. Char Cape)");playing=true;last=performance.now();acc=0;requestAnimationFrame(loop);open()}
function reset(){playing=false;sims.forEach(s=>{const A=s.g.attributes.position;A.array.set(s.orig);A.needsUpdate=true;s.g.computeVertexNormals()});sims=[];built=false;toast("Cloth reset");open()}
function open(){const old=document.getElementById("clPanel");if(old)old.remove();const o=selObj;
 const p=document.createElement("div");p.id="clPanel";p.style.cssText="position:fixed;left:8px;right:8px;bottom:8px;max-height:66vh;overflow:auto;z-index:9999;background:#181a20;color:#eceef3;border:1px solid #353a47;border-radius:14px;padding:12px;font:13px system-ui;box-shadow:0 8px 30px #0008";
 const B=(t,f,k)=>{const x=document.createElement("button");x.textContent=t;x.style.cssText="padding:10px 13px;border:0;border-radius:9px;margin:3px 6px 3px 0;font-weight:600;background:"+(k?"#ff8a3d":"#2a2e38")+";color:"+(k?"#111":"#eceef3");x.onclick=f;return x};
 const row=(l,el)=>{const d=document.createElement("label");d.style.cssText="display:flex;align-items:center;gap:8px;margin:5px 0";d.append(Object.assign(document.createElement("span"),{textContent:l,style:"width:100px;color:#9aa1b2"}),el);p.append(d)};
 const sld=(l,k,a,b,s,rb)=>{const i=document.createElement("input");i.type="range";i.min=a;i.max=b;i.step=s;i.value=S[k];i.style.flex=1;const v=document.createElement("span");v.textContent=S[k];v.style.width="40px";i.oninput=()=>{S[k]=+i.value;v.textContent=i.value;if(rb)built=false};const d=document.createElement("div");d.style.cssText="display:flex;flex:1;gap:6px";d.append(i,v);row(l,d)};
 const chk=(l,get,set)=>{const c=document.createElement("input");c.type="checkbox";c.checked=!!get();c.onchange=()=>set(c.checked);row(l,c)};
 p.append(Object.assign(document.createElement("b"),{textContent:"Cloth · "+(playing?"running":"stopped"),style:"display:block;font-size:15px;margin-bottom:6px"}),B(playing?"Pause":"Play",play,1),B("Reset",reset),B("Close",()=>p.remove()));
 p.append(Object.assign(document.createElement("div"),{textContent:o&&o.isMesh?"Selected: "+o.name:"Select a mesh (cape, skirt, scarf…)",style:"color:#9aa1b2;margin:8px 0 2px"}));
 if(o&&o.isMesh){chk("Cloth on",()=>o.userData.cloth,v=>{o.userData.cloth=v;built=false});chk("Is body collider",()=>o.userData.clothCol,v=>{o.userData.clothCol=v})}
 const sel=document.createElement("select");sel.style.cssText="padding:7px;background:#2a2e38;color:#eceef3;border:0;border-radius:8px";[["Pin top edge","top"],["Pin bottom edge","bottom"],["No pins (free fall)","none"]].forEach(x=>sel.add(new Option(x[0],x[1])));sel.value=S.side;sel.onchange=()=>{S.side=sel.value;built=false};row("Pinning",sel);
 sld("Pin band","pin",.02,.4,.01,1);sld("Stiffness","stiff",0,1,.05);sld("Air drag","drag",.9,1,.005);sld("Gravity","g",-20,0,.1);sld("Wind","wind",0,40,.5);sld("Wind direction°","wdir",0,360,5);sld("Collider size","col",.6,1.6,.01);sld("Floor height","floor",-5,5,.1);chk("Floor",()=>S.floorOn,v=>S.floorOn=v?1:0);
 p.append(Object.assign(document.createElement("div"),{textContent:"Tip: turn Cloth on for the cape, then set the character's Body to “Is body collider” so the cape rests on it. Pin changes apply after Reset, then Play.",style:"color:#9aa1b2;margin-top:6px"}));document.body.append(p)}
MENUS.Add=(f=>()=>[...f(),SEP,mi("Cloth…",open)])(MENUS.Add);
window.BXCloth={open,play,reset,settings:S};
})();
