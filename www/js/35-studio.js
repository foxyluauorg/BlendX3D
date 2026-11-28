
/* ===== BlendX3D Studio: Mesh edit / Sculpt / Rig / Anim / Material+Paint+UV / Render ===== */
(function(){
const T=THREE,V3=(x,y,z)=>new T.Vector3(x,y,z),$$=id=>document.getElementById(id),tt=m=>{try{toast(m)}catch(e){}};
let mode="none",sm="f",S={fs:new Set,vs:new Set,es:new Set},act=0,br={t:"Draw",r:.3,s:.5,sub:0,falloff:2,sym:{x:false,y:false,z:false}},pt={c:"#e0483c",r:20,a:1},tex=null,clip="Walk",fr=1,play=0,fps=24,legacyKeys=new Map,cutAx="y",cutT=.5,P={d:.2,i:.25,st:.1,mg:.001},tab0="Mesh",drag=null,tap=null,fl=null;
const O=()=>{const o=typeof selObj!=="undefined"?selObj:null;return o&&o.isMesh&&o.geometry&&o.geometry.attributes.position?o:null};
const kk=(a,b)=>a<b?a+"_"+b:b+"_"+a;
function mdl(o){let M=o.userData.M;if(M&&M.g===o.geometry)return M;const g=o.geometry,p=g.attributes.position,ix=g.index,V=[],F=[],mp=new Map;
 const id=i=>{const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=Math.round(x*1e4)+","+Math.round(y*1e4)+","+Math.round(z*1e4);let r=mp.get(k);if(r==null){r=V.length;V.push(V3(x,y,z));mp.set(k,r)}return r};
 const n=ix?ix.count:p.count,ga=i=>ix?ix.getX(i):i;for(let i=0;i<n;i+=3){const a=id(ga(i)),b=id(ga(i+1)),c=id(ga(i+2));if(a!=b&&b!=c&&a!=c)F.push([a,b,c])}
 const out=o.userData.M=Object.assign(M||{},{V,F,g:g,sm:M?M.sm:false,uvm:M?M.uvm:"box",c:null});
 rebuildPolyFaces(out);return out}
const fnorm=(M,i)=>{const f=M.F[i],a=M.V[f[0]];return M.V[f[1]].clone().sub(a).cross(M.V[f[2]].clone().sub(a)).normalize()};
function fill(M,o,Pp,N,C){const{V,F}=M,vn=V.map(()=>V3(0,0,0)),fn=[];F.forEach(f=>{const a=V[f[0]],x=V[f[1]].clone().sub(a).cross(V[f[2]].clone().sub(a));f.forEach(j=>vn[j].add(x));fn.push(x.normalize())});vn.forEach(v=>v.normalize());M.vn=vn;M.fn=fn;const R=o.userData.R;
 F.forEach((f,i)=>f.forEach((vi,k)=>{const j=(i*3+k)*3,v=V[vi],q=M.sm?vn[vi]:fn[i];Pp[j]=v.x;Pp[j+1]=v.y;Pp[j+2]=v.z;N[j]=q.x;N[j+1]=q.y;N[j+2]=q.z;let c=1,d=1,e=1;
  if(M.wm&&R){const w=(R.W[vi]||{})[act]||0;c=Math.min(1,Math.max(0,2*w-1));d=1-Math.abs(2*w-1);e=Math.min(1,Math.max(0,1-2*w))}else if(M.ao&&M.ao[vi]!=null)c=d=e=M.ao[vi];C[j]=c;C[j+1]=d;C[j+2]=e}))}
function uvs(M,U){const m=M.uvm,b=new T.Box3().setFromPoints(M.V),s=b.getSize(V3(0,0,0)).max(V3(1e-6,1e-6,1e-6)),c=b.min;
 M.F.forEach((f,i)=>{const n=M.fn[i],ax=Math.abs(n.x)>Math.abs(n.y)&&Math.abs(n.x)>Math.abs(n.z)?0:Math.abs(n.y)>Math.abs(n.z)?1:2,cell=ax*2+(n.getComponent(ax)<0?1:0);
  f.forEach((vi,k)=>{const v=M.V[vi],r=v.clone().sub(c).divide(s);let u,w;
   if(m=="box"){const a=[r.y,r.x,r.x][ax],bb=[r.z,r.z,r.y][ax];u=(cell%3+a*.96+.02)/3;w=(Math.floor(cell/3)+bb*.96+.02)/2}
   else if(m=="planar"){u=r.x;w=r.y}
   else{const d=v.clone().sub(c).sub(s.clone().multiplyScalar(.5));u=Math.atan2(d.x,d.z)/6.2832+.5;w=m=="cyl"?r.y:Math.asin(Math.max(-1,Math.min(1,d.y/(d.length()||1))))/3.1416+.5}
   U[(i*3+k)*2]=u;U[(i*3+k)*2+1]=w})})}
function build(o){const M=mdl(o),n=M.F.length*3,g=new T.BufferGeometry(),Pp=new Float32Array(n*3),N=new Float32Array(n*3),C=new Float32Array(n*3),U=new Float32Array(n*2);
 fill(M,o,Pp,N,C);uvs(M,U);g.setAttribute("position",new T.BufferAttribute(Pp,3));g.setAttribute("normal",new T.BufferAttribute(N,3));g.setAttribute("uv",new T.BufferAttribute(U,2));g.setAttribute("color",new T.BufferAttribute(C,3));
 g.computeBoundingSphere();g.computeBoundingBox();const old=o.geometry;o.geometry=g;M.g=g;M.c=null;rebuildPolyFaces(M);if(old&&old!==g)old.dispose();vcol(o);try{dirty=true}catch(e){}}
function vcol(o){const M=o.userData.M;if(!M)return;const v=!!(M.wm||M.ao);if(o.material.vertexColors!==v){o.material.vertexColors=v;o.material.needsUpdate=true}}
function fin(o){const M=mdl(o),g=o.geometry,a=g.attributes;fill(M,o,a.position.array,a.normal.array,a.color.array);["position","normal","color"].forEach(k=>a[k].needsUpdate=true);g.computeBoundingSphere();g.computeBoundingBox();try{dirty=true}catch(e){}}

/* Polygon topology layer: retain the renderer's triangles, but expose connected
   coplanar regions as editable polygon faces (ngons/quads) with boundary loops. */
function rebuildPolyFaces(M){
 if(M.explicitPolygonSignature===JSON.stringify(M.F)&&M.P)return M.P;
 const adj=adjm(M),seen=new Set(),polys=[],triToPoly=new Array(M.F.length);
 const normals=M.F.map((f,i)=>fnorm(M,i));
 const planeTol=1e-5,normalTol=.99999;
 for(let seed=0;seed<M.F.length;seed++){
  if(seen.has(seed))continue;
  const group=[],stack=[seed];seen.add(seed);const n=normals[seed],p0=M.V[M.F[seed][0]];
  while(stack.length){
   const i=stack.pop();group.push(i);const f=M.F[i];
   for(let k=0;k<3;k++){
    const q=adj.get(kk(f[k],f[(k+1)%3]))||[];
    q.forEach(j=>{
     if(seen.has(j)||normals[j].dot(n)<normalTol)return;
     const pj=M.V[M.F[j][0]];
     if(Math.abs(pj.clone().sub(p0).dot(n))>planeTol)return;
     seen.add(j);stack.push(j);
    });
   }
  }
  const edgeUse=new Map(),directed=[];
  group.forEach(fi=>{
   const f=M.F[fi];
   for(let k=0;k<3;k++){
    const a=f[k],b=f[(k+1)%3],key=kk(a,b);
    const entry=edgeUse.get(key)||{count:0,a,b};
    entry.count++;edgeUse.set(key,entry);
   }
  });
  edgeUse.forEach(e=>{if(e.count===1)directed.push([e.a,e.b]);});
  const next=new Map();directed.forEach(([a,b])=>{
   if(!next.has(a))next.set(a,[]);next.get(a).push(b);
  });
  const loops=[],used=new Set();
  directed.forEach(([start,end])=>{
   const key=start+"_"+end;if(used.has(key))return;
   const loop=[start];let a=start,b=end,guard=directed.length+2;used.add(key);
   while(guard-->0){
    loop.push(b);if(b===start)break;
    const opts=next.get(b)||[],c=opts.find(x=>!used.has(b+"_"+x));
    if(c===undefined)break;
    used.add(b+"_"+c);a=b;b=c;
   }
   if(loop.length>=4&&loop[loop.length-1]===start){loop.pop();loops.push(loop);}
  });
  // A single closed boundary is a polygon face; ambiguous patches stay triangles.
  if(group.length>1&&loops.length===1&&loops[0].length>=4){
   const pi=polys.length;polys.push({vertices:loops[0],triangles:group.slice(),normal:n.clone()});
   group.forEach(fi=>triToPoly[fi]=pi);
  }else{
   group.forEach(fi=>{const pi=polys.length;polys.push({vertices:M.F[fi].slice(),triangles:[fi],normal:normals[fi].clone()});triToPoly[fi]=pi;});
  }
 }
 M.P=polys;M.triToPoly=triToPoly;M.polyVersion=1;return polys;
}
const nbr=M=>M.c||(M.c=(()=>{const c=M.V.map(()=>new Set);M.F.forEach(f=>{for(let k=0;k<3;k++)c[f[k]].add(f[(k+1)%3]).add(f[(k+2)%3])});return c})());
/* ---------- selection + overlay ---------- */
const adjm=M=>{const m=new Map;M.F.forEach((f,i)=>{for(let k=0;k<3;k++){const q=kk(f[k],f[(k+1)%3]);(m.get(q)||m.set(q,[]).get(q)).push(i)}});return m};
function flood(M,s,ok,a){a=a||adjm(M);const g=[],st=[s],seen=new Set([s]);while(st.length){const c=st.pop();g.push(c);const f=M.F[c],n0=fnorm(M,c);for(let k=0;k<3;k++)(a.get(kk(f[k],f[(k+1)%3]))||[]).forEach(n=>{if(!seen.has(n)&&ok(n)&&fnorm(M,n).dot(n0)>.999){seen.add(n);st.push(n)}})}return g}
function grp(M,fs){const a=adjm(M),seen=new Set,out=[];fs.forEach(s=>{if(!seen.has(s)){const g=flood(M,s,n=>fs.has(n)&&!seen.has(n),a);g.forEach(x=>seen.add(x));out.push(g)}});return out}
function effV(M){const s=new Set(S.vs);S.es.forEach(q=>q.split("_").forEach(x=>s.add(+x)));S.fs.forEach(i=>M.F[i]&&M.F[i].forEach(x=>s.add(x)));return s}
function effF(M){const f=new Set([...S.fs].filter(i=>M.F[i])),sv=new Set(S.vs);S.es.forEach(q=>q.split("_").forEach(x=>sv.add(+x)));if(sv.size)M.F.forEach((t,i)=>{if(t.every(x=>sv.has(x)))f.add(i)});return f}
function clr(){const o=O()||{children:[]};[...(o.children||[])].forEach(c=>{if(c.userData&&c.userData.ov){o.remove(c);c.traverse(x=>{if(x.geometry)x.geometry.dispose()})}})}
function polyEdges(M){const e=new Map();for(const p of M.P){const f=p.vertices;for(let i=0;i<f.length;i++){const a=f[i],b=f[(i+1)%f.length];e.set(kk(a,b),[a,b])}}return e}
let boxArmed=false,boxOp="replace",boxXray=true,boxDrag=null;
function boxSelect(o,r){const M=mdl(o),cam=BX.cam,rect=$$("view").getBoundingClientRect();o.updateMatrixWorld(true);cam.updateMatrixWorld(true);
 const hit=v=>{const w=o.localToWorld(v.clone()),p=w.clone().project(cam),x=rect.left+(p.x+1)*rect.width/2,y=rect.top+(1-p.y)*rect.height/2;if(p.z< -1||p.z>1||x<r[0]||x>r[2]||y<r[1]||y>r[3])return false;if(boxXray)return true;rc.setFromCamera(new T.Vector2(p.x,p.y),cam);const h=rc.intersectObject(o,false)[0];return !h||h.point.distanceTo(w)<.001*Math.max(1,h.distance)};
 const apply=(set,ids)=>{if(boxOp==="replace")set.clear();for(const i of ids){if(boxOp==="subtract")set.delete(i);else if(boxOp==="toggle")tog(set,i);else set.add(i)}};
 if(sm==="v")apply(S.vs,M.V.map((v,i)=>hit(v)?i:-1).filter(i=>i>=0));else if(sm==="e")apply(S.es,[...polyEdges(M)].filter(([k,[a,b]])=>hit(M.V[a].clone().lerp(M.V[b],.5))).map(x=>x[0]));else{const ids=[];for(const p of M.P){const c=V3(0,0,0);p.vertices.forEach(i=>c.add(M.V[i]));c.divideScalar(p.vertices.length);if(hit(c))ids.push(...p.triangles)}apply(S.fs,ids)}ov()}
function ov(){clr();const o=O();if(!o||mode!="edit")return;const M=mdl(o),g=new T.Group;g.userData.ov=1;const sv=effV(M),pa=[],pb=[],la=[],lb=[],fa=[],seen=new Set;
 M.V.forEach((v,i)=>(sv.has(i)?pb:pa).push(v.x,v.y,v.z));
 polyEdges(M).forEach(([a,b],q)=>{const A=M.V[a],B=M.V[b];(S.es.has(q)?lb:la).push(A.x,A.y,A.z,B.x,B.y,B.z)});
 S.fs.forEach(i=>{if(M.F[i])M.F[i].forEach(x=>{const v=M.V[x];fa.push(v.x,v.y,v.z)})});
 const mk=(C,a,m,o2)=>{if(!a.length)return;const G=new T.BufferGeometry();G.setAttribute("position",new T.Float32BufferAttribute(a,3));const x=new C(G,m);x.raycast=()=>{};x.renderOrder=998;if(o2)x.onBeforeRender=()=>{};g.add(x)};
 mk(T.LineSegments,la,new T.LineBasicMaterial({color:0x6fa8ff,transparent:true,opacity:.55,depthTest:false}));mk(T.LineSegments,lb,new T.LineBasicMaterial({color:0xff9a1f,depthTest:false}));
 mk(T.Points,pa,new T.PointsMaterial({size:6,sizeAttenuation:false,color:0xdddddd,depthTest:false}));mk(T.Points,pb,new T.PointsMaterial({size:10,sizeAttenuation:false,color:0xff9a1f,depthTest:false}));
 mk(T.Mesh,fa,new T.MeshBasicMaterial({color:0xff9a1f,transparent:true,opacity:.45,depthTest:false,side:T.DoubleSide}));o.add(g)}
const rc=new T.Raycaster(),ndc=e=>{const r=$$("view").getBoundingClientRect();return new T.Vector2((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1)};
function ray(e,o){rc.setFromCamera(ndc(e),BX.cam);return rc.intersectObject(o,false)[0]||null}
const tog=(s,k)=>s.has(k)?s.delete(k):s.add(k);
function pick(e){const o=O();if(!o||mode!="edit")return;const h=ray(e,o);if(!h)return;const M=mdl(o),fi=h.faceIndex,f=M.F[fi];if(!f)return;const p=o.worldToLocal(h.point.clone());
 if(sm=="f"){const pi=M.triToPoly&&M.triToPoly[fi],poly=M.P&&M.P[pi],tris=poly?poly.triangles:[fi],on=tris.some(i=>S.fs.has(i));tris.forEach(i=>on?S.fs.delete(i):S.fs.add(i))}
 else if(sm=="v"){let b=0,bd=1e9;f.forEach(i=>{const d=M.V[i].distanceTo(p);if(d<bd){bd=d;b=i}});tog(S.vs,b)}
 else{let b="",bd=1e9;const poly=M.P[M.triToPoly[fi]],loop=poly?poly.vertices:f;for(let k=0;k<loop.length;k++){const a=loop[k],c=loop[(k+1)%loop.length],q=new T.Line3(M.V[a],M.V[c]).closestPointToPoint(p,true,V3(0,0,0)).distanceTo(p);if(q<bd){bd=q;b=kk(a,c)}}if(b)tog(S.es,b)}
 ov()}
/* ---------- topology selection helpers ---------- */
function selectLinked(){
 const o=O();if(!o)return;const M=mdl(o),a=adjm(M);
 let seed=S.fs.values().next().value;
 if(seed===undefined&&S.es.size){const q=S.es.values().next().value;seed=(a.get(q)||[])[0]}
 if(seed===undefined&&S.vs.size){const v=S.vs.values().next().value;seed=M.F.findIndex(f=>f.includes(v))}
 if(seed===undefined||seed<0)return tt("Select a face, edge or vertex first");
 const stack=[seed],seen=new Set([seed]);
 while(stack.length){const i=stack.pop(),f=M.F[i];for(let k=0;k<3;k++)(a.get(kk(f[k],f[(k+1)%3]))||[]).forEach(j=>{if(!seen.has(j)){seen.add(j);stack.push(j)}})}
 if(sm==="f"){S.fs.clear();seen.forEach(i=>S.fs.add(i))}
 else if(sm==="v"){S.vs.clear();seen.forEach(i=>M.F[i].forEach(v=>S.vs.add(v)))}
 else{S.es.clear();seen.forEach(i=>{const f=M.F[i];for(let k=0;k<3;k++)S.es.add(kk(f[k],f[(k+1)%3]))})}
 ov();
}
function selectEdgeClass(kind){
 const o=O();if(!o)return;const M=mdl(o),a=adjm(M);S.vs.clear();S.fs.clear();S.es.clear();
 a.forEach((faces,key)=>{if((kind==="boundary"&&faces.length===1)||(kind==="nonmanifold"&&faces.length>2))S.es.add(key)});
 sm="e";tabs("Mesh");ov();
}
/* ---------- modeling ops ---------- */
function region(fn){const o=O();if(!o)return;const M=mdl(o),fs=effF(M);if(!fs.size)return tt("Select faces first (Face mode)");
 grp(M,fs).forEach(g=>{const map=new Map,es=new Map,dir=[],cen=V3(0,0,0),nm=V3(0,0,0);g.forEach(i=>{M.F[i].forEach(v=>cen.add(M.V[v]));nm.add(M.fn?M.fn[i]:fnorm(M,i))});cen.divideScalar(g.length*3);nm.normalize();
  g.forEach(i=>{const f=M.F[i];for(let k=0;k<3;k++){const a=f[k],b=f[(k+1)%3],q=kk(a,b);es.set(q,(es.get(q)||0)+1);dir.push([a,b,q])}});
  const nv=i=>{let r=map.get(i);if(r==null){r=M.V.length;M.V.push(fn(M.V[i],cen,nm));map.set(i,r)}return r};
  g.forEach(i=>{M.F[i]=M.F[i].map(nv)});dir.forEach(([a,b,q])=>{if(es.get(q)==1){const na=map.get(a),nb=map.get(b);M.F.push([a,b,nb],[a,nb,na])}})});
 build(o);ov()}
const extrude=()=>region((v,c,n)=>v.clone().addScaledVector(n,P.d)),inset=()=>region((v,c)=>v.clone().lerp(c,P.i)),bevel=()=>region((v,c,n)=>v.clone().lerp(c,P.i).addScaledVector(n,-P.st));
function tidy(M){const u=new Map,V=[];M.F=M.F.filter(f=>f[0]!=f[1]&&f[1]!=f[2]&&f[0]!=f[2]).map(f=>f.map(i=>{let r=u.get(i);if(r==null){r=V.length;V.push(M.V[i]);u.set(i,r)}return r}));M.V=V;S.vs.clear();S.es.clear();S.fs.clear()}
function subdiv(o,all){const M=mdl(o),sel=all?null:effF(M),mid=new Map,m=(a,b)=>{const q=kk(a,b);let r=mid.get(q);if(r==null){r=M.V.length;M.V.push(M.V[a].clone().add(M.V[b]).multiplyScalar(.5));mid.set(q,r)}return r},nf=[],all2=all||!sel.size;
 M.F.forEach((f,i)=>{if(all2||sel.has(i)){const[a,b,c]=f,ab=m(a,b),bc=m(b,c),ca=m(c,a);nf.push([a,ab,ca],[ab,b,bc],[ca,bc,c],[ab,bc,ca])}else nf.push(f)});M.F=nf;S.fs.clear();S.vs.clear();S.es.clear();build(o);ov()}
function loopcut(){const o=O();if(!o)return;const M=mdl(o),b=new T.Box3().setFromPoints(M.V),p=b.min[cutAx]+(b.max[cutAx]-b.min[cutAx])*cutT,mid=new Map,d=i=>M.V[i][cutAx]-p,E=1e-7;
 const X=(a,c)=>{const q=kk(a,c);let r=mid.get(q);if(r==null){const da=d(a),dc=d(c);r=M.V.length;M.V.push(M.V[a].clone().lerp(M.V[c],da/(da-dc)));mid.set(q,r)}return r},nf=[];
 M.F.forEach(f=>{if(f.every(i=>Math.abs(d(i))<E))return nf.push(f);const Pp=[],N=[];for(let i=0;i<3;i++){const u=f[i],w=f[(i+1)%3],du=d(u),dw=d(w);if(du>=-E)Pp.push(u);if(du<=E)N.push(u);if((du>E&&dw<-E)||(du<-E&&dw>E)){const m=X(u,w);Pp.push(m);N.push(m)}}
  [Pp,N].forEach(q=>{for(let i=1;i<q.length-1;i++)nf.push([q[0],q[i],q[i+1]])})});
 M.F=nf;S.fs.clear();S.es.clear();S.vs=new Set(mid.values());sm="v";build(o);ov();tt("Loop cut: "+mid.size+" new verts selected")}
function merge(by){const o=O();if(!o)return;const M=mdl(o),mp=new Map;
 if(by){const h=new Map;M.V.forEach((v,i)=>{const k=[v.x,v.y,v.z].map(x=>Math.round(x/P.mg)).join();if(h.has(k))mp.set(i,h.get(k));else h.set(k,i)})}
 else{const sv=[...effV(M)];if(sv.length<2)return tt("Select 2+ vertices");const c=V3(0,0,0);sv.forEach(i=>c.add(M.V[i]));c.divideScalar(sv.length);M.V[sv[0]].copy(c);sv.slice(1).forEach(i=>mp.set(i,sv[0]))}
 const n0=M.V.length;M.F=M.F.map(f=>f.map(i=>mp.has(i)?mp.get(i):i));tidy(M);build(o);ov();tt("Merged "+(n0-M.V.length)+" vertices")}
function move(x,y,z,nrm){const o=O();if(!o)return;const M=mdl(o),sv=effV(M);if(!sv.size)return tt("Nothing selected");const n=V3(0,0,0);if(nrm){effF(M).forEach(i=>n.add(M.fn?M.fn[i]:fnorm(M,i)));n.normalize()}
 sv.forEach(i=>nrm?M.V[i].addScaledVector(n,x):M.V[i].add(V3(x,y,z)));build(o);ov()}
/* ---------- sculpt ---------- */
const sculptHistory=new WeakMap(), sculptMasks=new WeakMap();
function sculptMask(o){const M=mdl(o);let q=sculptMasks.get(o);if(!q||q.g!==o.geometry||q.a.length!==M.V.length){q={g:o.geometry,a:new Float32Array(M.V.length)};sculptMasks.set(o,q)}return q.a}
function sculptFalloff(q,r,p){return Math.pow(Math.max(0,1-q/r),p)}
function sculptStack(o){if(!sculptHistory.has(o))sculptHistory.set(o,{undo:[],redo:[]});return sculptHistory.get(o)}
function sculptSnapshot(o){const M=mdl(o);return {g:o.geometry,v:M.V.map(v=>v.clone())}}
function sculptRecord(o){const h=sculptStack(o);h.undo.push(sculptSnapshot(o));if(h.undo.length>12)h.undo.shift();h.redo.length=0}
function sculptRestore(redo){const o=O();if(!o)return;const h=sculptStack(o),a=redo?h.redo:h.undo,b=redo?h.undo:h.redo,M=mdl(o),q=a[a.length-1];if(!q)return tt("No sculpt history");if(q.g!==o.geometry||q.v.length!==M.V.length){a.length=0;b.length=0;return tt("Topology changed; sculpt history cleared")};a.pop();b.push(sculptSnapshot(o));M.V.forEach((v,i)=>v.copy(q.v[i]));fin(o)}
function sculptCenters(p){let out=[p.clone()];for(const a of ["x","y","z"])if(br.sym[a])out=out.concat(out.filter(v=>Math.abs(v[a])>1e-8).map(v=>{const q=v.clone();q[a]*=-1;return q}));return out}
function sculpt(d,e,first,h){const o=d.o,M=mdl(o),V=M.V,sc=Math.max(1e-6,Math.abs(o.scale.x)),r=br.r/sc,g=br.sub?-1:1;
 const mask=sculptMask(o);
 if(br.t==="Mask"){if(!h)return;const centers=sculptCenters(o.worldToLocal(h.point.clone()));V.forEach((v,i)=>{let f=0;for(const p of centers)f=Math.max(f,sculptFalloff(v.distanceTo(p),r,br.falloff));mask[i]=Math.max(0,Math.min(1,mask[i]+g*br.s*f*.25))});return}
 if(first)sculptRecord(o);
 if(br.t=="Grab"){if(first){const p=o.worldToLocal(d.h.point.clone());d.gi=[];V.forEach((v,i)=>{const q=v.distanceTo(p);if(q<r)d.gi.push([i,sculptFalloff(q,r,br.falloff)*(1-mask[i]),v.clone()])});d.pl=new T.Plane().setFromNormalAndCoplanarPoint(BX.cam.getWorldDirection(V3(0,0,0)),d.h.point);d.w0=d.h.point.clone();return}
  rc.setFromCamera(ndc(e),BX.cam);const w=V3(0,0,0);if(!rc.ray.intersectPlane(d.pl,w))return;const dl=o.worldToLocal(w).sub(o.worldToLocal(d.w0.clone()));d.gi.forEach(([i,f,v0])=>V[i].copy(v0).addScaledVector(dl,f));fin(o);return}
 if(!h)return;const centers=sculptCenters(o.worldToLocal(h.point.clone()));const original=V.map(v=>v.clone()),best=new Float32Array(V.length),result=original.map(v=>v.clone());for(const p of centers){const ix=[],n=V3(0,0,0),c=V3(0,0,0);let ws=0;
 V.forEach((v,i)=>{const q=v.distanceTo(p);if(q<r){const f=sculptFalloff(q,r,br.falloff)*(1-mask[i]);if(f<=0)return;ix.push([i,f]);n.addScaledVector(M.vn[i],f);c.addScaledVector(v,f);ws+=f}});if(!ix.length)continue;n.normalize();c.divideScalar(ws);const st=br.s*r*.12*g,nb=nbr(M);
 const nw=ix.map(([i,f])=>{const v=V[i],t=br.t;if(t=="Draw")return v.clone().addScaledVector(n,st*f);if(t=="Inflate")return v.clone().addScaledVector(M.vn[i],st*f);
  if(t=="Flatten")return v.clone().addScaledVector(n,-v.clone().sub(c).dot(n)*Math.min(1,br.s)*f);if(t=="Pinch")return v.clone().addScaledVector(p.clone().sub(v),f*br.s*.25*g);if(t=="Clay")return v.clone().addScaledVector(n,-v.clone().sub(c).dot(n)*Math.min(1,br.s)*f*.6+st*.3*f);if(t=="Crease")return v.clone().addScaledVector(n,-Math.abs(st)*f*g).addScaledVector(p.clone().sub(v),f*.12*br.s);
  const a=V3(0,0,0);nb[i].forEach(j=>a.add(V[j]));a.divideScalar(nb[i].size||1);return v.clone().lerp(a,f*Math.min(1,br.s)*.6)});
 ix.forEach(([i,f],k)=>{if(f>best[i]){best[i]=f;result[i].copy(nw[k])}})}V.forEach((v,i)=>v.copy(result[i]));fin(o)}
function prep(o){const M=mdl(o);let n=0;while(!o.userData.R&&!o.isSkinnedMesh&&!Array.isArray(o.material)&&!o.material.map&&M.F.length<1500&&n<3){subdiv(o,true);n++}M.sm=true;if(n)tt("Subdivided "+n+"x for sculpting");build(o)}
/* ---------- rig / weights / pose / IK ---------- */
const rigOf=o=>o.userData.R||(o.userData.R={B:[],W:[],rest:mdl(o).V.map(v=>v.clone()),show:true});
function mats(R){const B=R.B,P2=[];B.forEach((b,i)=>{const m=new T.Matrix4().makeTranslation(b.h.x,b.h.y,b.h.z).multiply(new T.Matrix4().makeRotationFromQuaternion(b.q)).multiply(new T.Matrix4().makeTranslation(-b.h.x,-b.h.y,-b.h.z));P2[i]=b.p>=0?P2[b.p].clone().multiply(m):m});R.P=P2}
function pose(o){const R=o.userData.R;if(!R||!R.B.length)return;const M=mdl(o);mats(R);if(R.rest.length==M.V.length){const t=V3(0,0,0);M.V.forEach((v,i)=>{const r=R.rest[i],w=R.W[i]||{},ks=Object.keys(w);if(!ks.length)return v.copy(r);v.set(0,0,0);ks.forEach(k=>{t.copy(r).applyMatrix4(R.P[k]);v.addScaledVector(t,w[k])})});if(o.geometry.index||!o.geometry.attributes.color||o.geometry.attributes.position.count!==M.F.length*3)build(o);else fin(o)}bones(o)}
function bones(o){o=o||O();if(!o)return;const R=o.userData.R;if(!R)return;if(R.vis){o.remove(R.vis);R.vis.traverse(x=>x.geometry&&x.geometry.dispose());R.vis=null}if(!R.B.length||!R.show)return;if(!R.P)mats(R);
 const L=[],Cc=[],J=[];R.B.forEach((b,i)=>{const h=b.h.clone().applyMatrix4(R.P[i]),t=b.t.clone().applyMatrix4(R.P[i]),c=i==act?[1,.9,.2]:[.3,.8,1];L.push(h.x,h.y,h.z,t.x,t.y,t.z);Cc.push(...c,...c);J.push(t.x,t.y,t.z)});
 const g=new T.Group;g.userData.ov=1;const G=new T.BufferGeometry();G.setAttribute("position",new T.Float32BufferAttribute(L,3));G.setAttribute("color",new T.Float32BufferAttribute(Cc,3));const l=new T.LineSegments(G,new T.LineBasicMaterial({vertexColors:true,depthTest:false}));
 const G2=new T.BufferGeometry();G2.setAttribute("position",new T.Float32BufferAttribute(J,3));const p=new T.Points(G2,new T.PointsMaterial({size:8,sizeAttenuation:false,color:0xffffff,depthTest:false}));[l,p].forEach(x=>{x.raycast=()=>{};x.renderOrder=999;g.add(x)});R.vis=g;o.add(g)}
function autoW(o){const R=rigOf(o);R.W=R.rest.map(v=>{const d=R.B.map((b,i)=>{const ab=b.t.clone().sub(b.h),t=Math.max(0,Math.min(1,v.clone().sub(b.h).dot(ab)/(ab.lengthSq()||1)));return[i,v.distanceTo(b.h.clone().addScaledVector(ab,t))]}).sort((x,y)=>x[1]-y[1]).slice(0,3),w={};let s=0;d.forEach(([i,L])=>{const k=1/(L**4+1e-6);w[i]=k;s+=k});for(const i in w)w[i]/=s;return w})}
function humanoid(o){const M=mdl(o),b=new T.Box3().setFromPoints(M.V),H=b.max.y-b.min.y,y0=b.min.y,cx=(b.min.x+b.max.x)/2,cz=(b.min.z+b.max.z)/2,p=(x,f)=>V3(cx+x*H,y0+f*H,cz);delete o.userData.R;const R=rigOf(o);
 const A=(n,pr,h,t)=>R.B.push({n,p:pr,h,t,q:new T.Quaternion})-1,hp=A("Hips",-1,p(0,.52),p(0,.62)),sp=A("Spine",hp,p(0,.62),p(0,.8));A("Head",sp,p(0,.8),p(0,1));
 [["L",1],["R",-1]].forEach(([s,k])=>{const au=A("ArmU."+s,sp,p(.1*k,.82),p(.15*k,.62));A("ArmL."+s,au,p(.15*k,.62),p(.17*k,.44));const lu=A("LegU."+s,hp,p(.05*k,.52),p(.05*k,.28));A("LegL."+s,lu,p(.05*k,.28),p(.05*k,.04))});
 autoW(o);act=0;pose(o);tt("Humanoid rig: "+R.B.length+" bones + auto weights")}
function wpaint(d,h){if(!h)return;const o=d.o,R=o.userData.R,M=mdl(o);if(!R||!R.B.length)return tt("Create bones first");const p=o.worldToLocal(h.point.clone()),r=br.r/(o.scale.x||1);
 M.V.forEach((v,i)=>{const q=R.rest[i]?R.rest[i].distanceTo(p):9e9;if(q<r){const f=(1-q/r)**2*br.s*.35*(br.sub?-1:1),w=R.W[i]||(R.W[i]={});w[act]=Math.max(0,Math.min(1,(w[act]||0)+f));let s=0;for(const k in w)s+=w[k];if(s>0)for(const k in w)w[k]/=s}});pose(o)}
function ik(o,tg){const R=o.userData.R,B=R.B,ch=[];if(!B[act])return;for(let j=act;j>=0&&ch.length<(R.ikLength||2);j=B[j].p)ch.push(j);for(let it=0;it<20;it++)ch.forEach(j=>{mats(R);const tip=B[act].t.clone().applyMatrix4(R.P[act]),hd=B[j].h.clone().applyMatrix4(R.P[j]),a=tip.sub(hd).normalize(),b=tg.clone().sub(hd).normalize();if(a.angleTo(b)<1e-4)return;
  const qd=new T.Quaternion().setFromUnitVectors(a,b),qp=B[j].p>=0?new T.Quaternion().setFromRotationMatrix(R.P[B[j].p]):new T.Quaternion;B[j].q.copy(qp.clone().invert().multiply(qd).multiply(qp).multiply(B[j].q))});pose(o)}
/* ---------- animation ---------- */
const E3=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x||0,y||0,z||0)),kn=x=>Math.max(0,x);
const CL={Walk:f=>{const p=f/24*6.2832,s=Math.sin(p);return{"LegU.L":E3(-.7*s),"LegU.R":E3(.7*s),"LegL.L":E3(.9*kn(Math.sin(p-1.2))),"LegL.R":E3(.9*kn(-Math.sin(p-1.2))),"ArmU.L":E3(.5*s),"ArmU.R":E3(-.5*s),"ArmL.L":E3(-.4-.3*kn(s)),"ArmL.R":E3(-.4-.3*kn(-s)),Spine:E3(.04,-.12*s),Hips:E3(0,.1*s)}},
 Idle:f=>{const p=f/48*6.2832,s=Math.sin(p);return{Spine:E3(.03*s),Head:E3(.03*Math.sin(p-.6),.05*Math.sin(p/2)),"ArmU.L":E3(0,0,.05+.02*s),"ArmU.R":E3(0,0,-.05-.02*s),"ArmL.L":E3(-.08-.03*s),"ArmL.R":E3(-.08-.03*s),Hips:E3(0,.02*Math.sin(p/2)),"LegL.L":E3(.04*kn(s)),"LegL.R":E3(.04*kn(s))}}};
const keysFor=o=>{const R=o&&o.userData.R;return R?(R.keys||(R.keys=new Map)):legacyKeys};
const keys= {keys:()=>keysFor(O()).keys(),get:k=>keysFor(O()).get(k),set:(k,v)=>keysFor(O()).set(k,v),delete:k=>keysFor(O()).delete(k),clear:()=>keysFor(O()).clear(),get size(){return keysFor(O()).size},[Symbol.iterator]:()=>keysFor(O())[Symbol.iterator]()};
const clen=()=>clip=="Walk"?24:clip=="Idle"?48:Math.max(2,...keys.keys());
function apply(o,f){const R=o.userData.R;if(!R)return;const keys=keysFor(o);if(clip=="Keys"){const ks=[...keys.keys()].sort((a,b)=>a-b);if(!ks.length)return;let a=ks[0],b=ks[ks.length-1];ks.forEach(k=>{if(k<=f)a=k;});b=ks.find(k=>k>f);if(b==null)b=a;const t=b==a?0:Math.max(0,Math.min(1,(f-a)/(b-a)));R.B.forEach((bn,i)=>{bn.q.copy(keys.get(a)[i]||bn.q).slerp(keys.get(b)[i]||bn.q,t)})}
 else{const m=CL[clip](f);R.B.forEach(b=>b.q.copy(m[b.n]||new T.Quaternion))}pose(o)}
let lt=0;function tick(t){const o=O();if(play&&o&&o.userData.R){fr+=(t-lt)/1000*fps;const L=clen();if(fr>L+1)fr=1+(fr-1)%L;apply(o,fr);if(fl)fl.textContent="Frame "+Math.round(fr)}lt=t;requestAnimationFrame(tick)}requestAnimationFrame(tick);
/* ---------- materials / paint / UV ---------- */
function newTex(o,img){const M=mdl(o),c=document.createElement("canvas");c.width=c.height=512;const x=c.getContext("2d");x.fillStyle="#"+o.material.color.getHexString();x.fillRect(0,0,512,512);if(img)x.drawImage(img,0,0,512,512);
 tex=o.userData.tex=new T.CanvasTexture(c);tex.anisotropy=4;o.material.map=tex;o.material.color.set(0xffffff);o.material.needsUpdate=true}
function paint(d,h){if(!h||!h.uv)return;if(!tex)newTex(d.o);const c=tex.image,x=c.getContext("2d"),u=h.uv.x*c.width,v=(1-h.uv.y)*c.height;x.globalAlpha=pt.a;x.fillStyle=pt.c;const L=d.pl,n=L&&Math.hypot(u-L[0],v-L[1])<c.width/4?Math.ceil(Math.hypot(u-L[0],v-L[1])/(pt.r/3))||1:1;
 for(let i=1;i<=n;i++){const px=L&&n>1?L[0]+(u-L[0])*i/n:u,py=L&&n>1?L[1]+(v-L[1])*i/n:v;x.beginPath();x.arc(px,py,pt.r,0,7);x.fill()}d.pl=[u,v];tex.needsUpdate=true}
function uvPrev(cv,o){const x=cv.getContext("2d");x.fillStyle="#1a1a1a";x.fillRect(0,0,cv.width,cv.height);const u=o.geometry.attributes.uv.array,W=cv.width,H=cv.height;x.strokeStyle="#6fa8ff";x.lineWidth=1;x.beginPath();for(let i=0;i<u.length;i+=6){x.moveTo(u[i]*W,(1-u[i+1])*H);x.lineTo(u[i+2]*W,(1-u[i+3])*H);x.lineTo(u[i+4]*W,(1-u[i+5])*H);x.closePath()}x.stroke()}
/* ---------- render ---------- */
const lights=()=>{const a=[];BX.scene.traverse(x=>{if(x.isLight)a.push(x)});return a};
function sun(){let s=lights().find(l=>l.isDirectionalLight);if(!s){s=new T.DirectionalLight(0xffffff,1);s.name="Sun";s.position.set(4,6,3);BX.scene.add(s)}return s}
function ground(on){let g=BX.scene.getObjectByName("__catch");if(!g){g=new T.Mesh(new T.PlaneGeometry(60,60),new T.ShadowMaterial({opacity:.4}));g.rotation.x=-Math.PI/2;g.position.y=-.002;g.name="__catch";g.userData.catch=1;g.raycast=()=>{};BX.scene.add(g)}g.visible=on;g.receiveShadow=true}
function shadows(on){const r=BX.renderer;r.shadowMap.enabled=on;r.shadowMap.type=T.PCFSoftShadowMap;if(on)sun();lights().forEach(l=>{if(l.shadow){l.castShadow=on;l.shadow.mapSize.set(2048,2048);if(l.isDirectionalLight){const c=l.shadow.camera;c.left=c.bottom=-8;c.right=c.top=8;c.far=60;c.updateProjectionMatrix()}}});
 BX.scene.traverse(m=>{if(m.isMesh&&!m.userData.catch&&!(m.userData&&m.userData.ov)){m.castShadow=on;m.receiveShadow=on}if(m.material&&m.material.isMaterial)m.material.needsUpdate=true});ground(on)}
function env(on){const sc=BX.scene;if(!on){sc.environment=null;BX.renderer.toneMapping=T.NoToneMapping}else{const c=document.createElement("canvas");c.width=256;c.height=128;const x=c.getContext("2d"),g=x.createLinearGradient(0,0,0,128);g.addColorStop(0,"#bcd4ff");g.addColorStop(.5,"#f4f1ea");g.addColorStop(.52,"#6b6660");g.addColorStop(1,"#2b2a28");x.fillStyle=g;x.fillRect(0,0,256,128);x.fillStyle="#fff";x.beginPath();x.arc(60,30,14,0,7);x.fill();
 const t=new T.CanvasTexture(c);t.mapping=T.EquirectangularReflectionMapping;sc.environment=new T.PMREMGenerator(BX.renderer).fromEquirectangular(t).texture;BX.renderer.toneMapping=T.ACESFilmicToneMapping}sc.traverse(m=>{if(m.material&&m.material.isMaterial)m.material.needsUpdate=true})}
function bakeAO(o,k){const M=mdl(o);if(M.V.length>1800)return tt("AO bake: use fewer than 1800 verts");o.updateMatrixWorld(true);const r2=new T.Raycaster(),size=new T.Box3().setFromObject(o).getSize(V3(0,0,0)).length();r2.far=size*.25;M.ao=M.V.map((v,i)=>{const n=M.vn[i].clone().transformDirection(o.matrixWorld),p=v.clone().applyMatrix4(o.matrixWorld).addScaledVector(n,size*.002);let hit=0;for(let j=0;j<12;j++){const d=V3(Math.random()-.5,Math.random()-.5,Math.random()-.5).normalize();if(d.dot(n)<0)d.negate();r2.set(p,d);if(r2.intersectObject(o,false).length)hit++}return 1-k*hit/12});vcol(o);fin(o);tt("Ambient occlusion baked into vertex colors")}
function png(){const r=BX.renderer;r.render(BX.scene,BX.cam);const a=document.createElement("a");a.href=r.domElement.toDataURL("image/png");a.download="blendx3d_render.png";a.click()}
/* Polygon kernel bridge: retain explicit loops until another legacy tool changes triangles. */
const polygonSessions=new WeakMap();
function polygonAction(action){
 const o=O();if(!o)return tt("Select a mesh first");
 if(o.isSkinnedMesh||o.userData.R||Array.isArray(o.material)||o.material.map||o.material.normalMap||o.material.roughnessMap||o.material.metalnessMap||o.geometry.morphAttributes.position?.length)return tt("Polygon tools currently require an unrigged, single-material, untextured mesh");
 try{
 const M=mdl(o);let entry=polygonSessions.get(o);
 const signature=()=>JSON.stringify([M.V.map(v=>v.toArray()),M.F]);
 if(!entry||entry.signature!==signature()){
 const editor=new window.BXPolygonEditor(M.V.map(v=>v.toArray()),M.P.map(p=>p.vertices));entry={editor,signature:signature()};polygonSessions.set(o,entry);
 }
 const ed=entry.editor;
 ed.select("vertex",[...S.vs]);ed.select("edge",[...S.es].map(k=>k.replace("_",":")));ed.select("face",M.P.map((p,i)=>p.triangles.some(t=>S.fs.has(t))?i:-1).filter(i=>i>=0));
 if(action==="extrude"){if(ed.selection.face.size!==1)throw Error("Select exactly one polygon");ed.extrudeFace([...ed.selection.face][0],P.d);}
 else if(action==="split"){if(ed.selection.edge.size!==1)throw Error("Select exactly one edge");ed.splitEdge([...ed.selection.edge][0]);}
 else if(action==="bridge"){ed.bridgeEdges([...ed.selection.edge]);}
 else if(action==="loopcut"){if(ed.selection.edge.size!==1)throw Error("Select one edge");ed.loopCut([...ed.selection.edge][0]);}
 else if(action==="inset"){if(ed.selection.face.size!==1)throw Error("Select one polygon");ed.insetFace([...ed.selection.face][0]);}
 else if(action==="merge"){ed.mergeVertices([...ed.selection.vertex]);}
 else if(action==="dissolve"){if(ed.selection.edge.size!==1)throw Error("Select one edge");ed.dissolveEdge([...ed.selection.edge][0]);}
 else if(action==="cut"){const a=[...ed.selection.vertex];if(a.length!==2)throw Error("Select two nonadjacent vertices");const ids=ed.mesh.faces.map((f,i)=>a.every(v=>f.includes(v))?i:-1).filter(i=>i>=0);if(ids.length!==1)throw Error("Vertices must share exactly one face");ed.cutFace(ids[0],...a);}
 else if(action==="delete"){if(!ed.selection.face.size)throw Error("Select faces first");ed.deleteFaces([...ed.selection.face]);}
 else if(action==="fill"){const loop=[...ed.selection.vertex];if(loop.length<3)throw Error("Tap boundary vertices in winding order");ed.fill(loop);}
 else if(action==="undo"||action==="redo"){if(!ed[action]())throw Error("No polygon history");}
 const faces=ed.mesh.faces.map(f=>f.slice());M.V=ed.mesh.vertices.map(v=>V3(...v));M.F=window.BXTopology.triangulate(ed.mesh);M.c=null;M.ao=null;
 M.explicitPolygonSignature=null;build(o);let offset=0;M.P=faces.map(f=>{const triangles=Array.from({length:f.length-2},()=>offset++);return {vertices:f,triangles,normal:fnorm(M,triangles[0])};});M.triToPoly=[];M.P.forEach((p,i)=>p.triangles.forEach(t=>M.triToPoly[t]=i));
 M.explicitPolygonSignature=JSON.stringify(M.F);entry.signature=signature();S.vs=new Set(ed.selection.vertex);S.es=new Set([...ed.selection.edge].map(k=>k.replace(":","_")));S.fs=new Set([...ed.selection.face].flatMap(i=>M.P[i]?.triangles||[]));ov();tabs();tt("Polygon "+action+" complete");
 }catch(e){tt(e.message);console.error(e);}
}
/* ---------- UI ---------- */
const E=(t,h,c)=>{const e=document.createElement(t);if(h!=null)e.innerHTML=h;if(c)e.style.cssText=c;return e};
const bs="flex:1;min-width:62px;margin:2px;padding:9px 6px;border:0;border-radius:6px;background:#3a3a3a;color:#e6e6e6;font:600 12px Inter,system-ui,sans-serif";
const btns=(h,a)=>{const r=E("div",0,"display:flex;flex-wrap:wrap");a.forEach(([l,f,on])=>{const b=E("button",l,bs+(on?";background:#4772b3;color:#fff":""));b.onclick=()=>f(b);r.appendChild(b)});h.appendChild(r)};
const hd=(h,t)=>h.appendChild(E("div",t,"font:700 10.5px Inter,sans-serif;letter-spacing:.07em;color:#8d8d8d;margin:10px 2px 3px;text-transform:uppercase"));
const note=(h,t)=>h.appendChild(E("div",t,"font:12px/1.4 Inter,sans-serif;color:#9a9aa2;margin:4px 2px"));
function sld(h,l,mn,mx,st,v,f){const r=E("label",0,"display:flex;align-items:center;gap:8px;margin:4px 2px;font:12px Inter,sans-serif;color:#bbb"),i=E("input");i.type="range";i.min=mn;i.max=mx;i.step=st;i.value=v;i.style.cssText="flex:1;min-width:0";const s=E("span",v,"width:44px;text-align:right;color:#fff");r.append(E("span",l,"width:74px"),i,s);i.oninput=()=>{s.textContent=i.value;f(+i.value)};h.appendChild(r);return i}
function col(h,l,v,f){const r=E("label",0,"display:flex;align-items:center;gap:8px;margin:4px 2px;font:12px Inter,sans-serif;color:#bbb"),i=E("input");i.type="color";i.value=v;i.style.cssText="flex:1;height:34px;border:0;background:none";i.oninput=()=>f(i.value);r.append(E("span",l,"width:74px"),i);h.appendChild(r)}
const mesh=()=>{const o=O();if(!o)tt("Select a mesh object first");return o};
const seg=(h,a,cur,f)=>btns(h,a.map(([l,v])=>[l,()=>{f(v);tabs()},cur==v]));
const TABS={
Mesh(h){const o=O();hd(h,"Select mode");seg(h,[["Vertex","v"],["Edge","e"],["Face","f"]],sm,v=>{sm=v;S.vs.clear();S.es.clear();S.fs.clear();ov()});
 btns(h,[["All",()=>{const M=mdl(O());S.vs.clear();S.es.clear();S.fs.clear();if(sm=="v")M.V.forEach((v,i)=>S.vs.add(i));else if(sm=="f"){rebuildPolyFaces(M);M.P.forEach(p=>p.triangles.forEach(i=>S.fs.add(i)))}else polyEdges(M).forEach((a,q)=>S.es.add(q));ov()}],["Clear",()=>{S.vs.clear();S.es.clear();S.fs.clear();ov()}],["Linked",selectLinked],["Boundary",()=>selectEdgeClass("boundary")],["Non-manifold",()=>selectEdgeClass("nonmanifold")],["Smooth shade",()=>{const x=mesh();if(x){const M=mdl(x);M.sm=!M.sm;build(x);ov()}}]]);
 if(o){const M=mdl(o);rebuildPolyFaces(M);note(h,"Topology: "+M.V.length+" vertices · "+adjm(M).size+" edges · "+M.P.length+" polygon faces · "+M.F.length+" render triangles");}
 hd(h,"Polygon engine · Phase 5");note(h,"Select a face or edge in the viewport, then use these tools. Fill uses vertex tap order. Untextured, unrigged meshes only.");btns(h,[["Polygon extrude",()=>polygonAction("extrude")],["Split edge",()=>polygonAction("split")],["Delete faces",()=>polygonAction("delete")],["Fill loop",()=>polygonAction("fill")],["Bridge edges",()=>polygonAction("bridge")],["Quad loop cut",()=>polygonAction("loopcut")],["Inset 20%",()=>polygonAction("inset")],["Merge center",()=>polygonAction("merge")],["Dissolve edge",()=>polygonAction("dissolve")],["Cut between vertices",()=>polygonAction("cut")],["Polygon undo",()=>polygonAction("undo")],["Polygon redo",()=>polygonAction("redo")]]);
 hd(h,"Box selection");seg(h,[["Replace","replace"],["Add","add"],["Subtract","subtract"],["Toggle","toggle"]],boxOp,v=>boxOp=v);btns(h,[[boxXray?"X-ray ON":"X-ray OFF",()=>{boxXray=!boxXray;tabs()}],["Draw box",()=>{boxArmed=true;tt("Drag a rectangle in the viewport")}]]);note(h,"Edges and faces use their center for box selection.");
 note(h,"Face selection now selects reconstructed coplanar polygon regions. The viewport continues rendering triangulated geometry.");hd(h,"Extrude / Inset / Bevel");sld(h,"Distance",-2,2,.05,P.d,v=>P.d=v);sld(h,"Inset",.02,.9,.02,P.i,v=>P.i=v);sld(h,"Bevel depth",0,1,.01,P.st,v=>P.st=v);
 btns(h,[["Extrude",extrude],["Inset",inset],["Bevel",bevel],["Subdivide",()=>{const x=mesh();if(x)subdiv(x,false)}]]);
 hd(h,"Loop cut");seg(h,[["X","x"],["Y","y"],["Z","z"]],cutAx,v=>cutAx=v);sld(h,"Position",.02,.98,.01,cutT,v=>cutT=v);btns(h,[["Loop cut",loopcut]]);
 hd(h,"Merge");btns(h,[["At center",()=>merge(0)],["By distance",()=>merge(1)]]);sld(h,"Threshold",.0005,.1,.0005,P.mg,v=>P.mg=v);
 hd(h,"Move selection");sld(h,"Step",.01,1,.01,P.d>0?P.d:.1,v=>P.mv=v);const st=()=>P.mv||.1;btns(h,[["−X",()=>move(-st(),0,0)],["+X",()=>move(st(),0,0)],["−Y",()=>move(0,-st(),0)],["+Y",()=>move(0,st(),0)],["−Z",()=>move(0,0,-st())],["+Z",()=>move(0,0,st())],["Normal −",()=>move(-st(),0,0,1)],["Normal +",()=>move(st(),0,0,1)]])},
Sculpt(h){hd(h,"Brush");seg(h,["Draw","Grab","Smooth","Inflate","Clay","Crease","Flatten","Pinch","Mask"].map(b=>[b,b]),br.t,v=>br.t=v);sld(h,"Radius",.05,1.5,.01,br.r,v=>br.r=v);sld(h,"Strength",.05,1,.01,br.s,v=>br.s=v);
 sld(h,"Falloff",.5,4,.1,br.falloff,v=>br.falloff=v);btns(h,[["Clear mask",()=>{const x=mesh();if(x){sculptMask(x).fill(0);tt("Mask cleared")}}],["Invert mask",()=>{const x=mesh();if(x){const a=sculptMask(x);for(let i=0;i<a.length;i++)a[i]=1-a[i];tt("Mask inverted")}}]]);note(h,"Mask brush protects vertices; Subtract removes mask. Mask is not visually shaded and resets when geometry changes.");
 hd(h,"Symmetry (local axes; except Grab)");btns(h,[...Object.keys(br.sym).map(a=>[a.toUpperCase()+ (br.sym[a]?" ON":" OFF"),()=>{br.sym[a]=!br.sym[a];tabs()},br.sym[a]]),["Undo stroke",()=>sculptRestore(false)],["Redo stroke",()=>sculptRestore(true)]]);
 btns(h,[[br.sub?"Subtract ON":"Subtract OFF",()=>{br.sub=br.sub?0:1;tabs()},br.sub],["More detail",()=>{const x=mesh();if(x){if(x.userData.R||x.isSkinnedMesh||Array.isArray(x.material)||x.material.map)return tt("Subdivision unavailable for rigged or textured meshes");if(mdl(x).F.length>15000)return tt("Mobile subdivision limit");subdiv(x,true);mdl(x).sm=true;build(x)}}],["Smooth shading",()=>{const x=mesh();if(x){const M=mdl(x);M.sm=!M.sm;build(x)}}]]);note(h,"Drag on the mesh to sculpt; drag the background to orbit. Grab pulls the area under your finger.")},
Rig(h){const o=O(),R=o&&o.userData.R;hd(h,"Armature");btns(h,[["Humanoid rig",()=>{const x=mesh();if(x)humanoid(x);tabs()}],["Add bone",()=>{const x=mesh();if(!x)return;const R2=rigOf(x),a=R2.B[act],hh=a?a.t.clone():V3(0,0,0);R2.B.push({n:"Bone."+R2.B.length,p:a?act:-1,h:hh,t:hh.clone().add(V3(0,.3,0)),q:new T.Quaternion});act=R2.B.length-1;pose(x);tabs()}],["Auto weights",()=>{const x=mesh();if(x&&x.userData.R){autoW(x);pose(x);tt("Weights computed")}}],[R&&R.show?"Hide bones":"Show bones",()=>{if(R){R.show=!R.show;bones(o);tabs()}}],["Remove rig",()=>{if(o&&R){mdl(o).V.forEach((v,i)=>v.copy(R.rest[i]||v));bones.call(0,o);if(R.vis)o.remove(R.vis);delete o.userData.R;build(o);tabs()}}]]);
 if(!R||!R.B.length)return note(h,"Select a mesh (e.g. Add > Humanoid) and press Humanoid rig, or add bones one by one.");
 hd(h,"Bones (active = "+(R.B[act]?R.B[act].n:"-")+")");btns(h,R.B.map((b,i)=>[b.n,()=>{act=i;bones(o);tabs();if(mode=="weight")fin(o)},i==act]));
 const B=R.B[act];if(!B)return;hd(h,"Pose (FK) in degrees");const e=new T.Euler().setFromQuaternion(B.q),D=57.2958;["x","y","z"].forEach(a=>sld(h,"Rot "+a.toUpperCase(),-180,180,1,Math.round(e[a]*D),v=>{const q=new T.Euler().setFromQuaternion(B.q);q[a]=v/D;B.q.setFromEuler(q);pose(o)}));
 btns(h,[["Reset bone",()=>{B.q.identity();pose(o);tabs()}],["Reset pose",()=>{R.B.forEach(b=>b.q.identity());pose(o);tabs()}]]);
 hd(h,"IK target (active bone tip)");sld(h,"Chain length",1,Math.min(12,R.B.length),1,R.ikLength||2,v=>R.ikLength=v);mats(R);const tg=B.t.clone().applyMatrix4(R.P[act]);["x","y","z"].forEach(a=>sld(h,"Target "+a.toUpperCase(),-2,2,.01,+tg[a].toFixed(2),v=>{tg[a]=v;ik(o,tg)}));
 hd(h,"Weight painting");btns(h,[[mode=="weight"?"Weight paint ON":"Weight paint OFF",()=>{setMode(mode=="weight"?"none":"weight");tabs()},mode=="weight"]]);sld(h,"Radius",.05,1,.01,br.r,v=>br.r=v);sld(h,"Strength",.05,1,.01,br.s,v=>br.s=v);note(h,"Drag on the mesh to paint weight for the active bone (red=1). Subtract in the Sculpt tab erases.")},
Anim(h){const o=O();hd(h,"Clip");seg(h,[["Walk","Walk"],["Idle","Idle"],["Keys","Keys"]],clip,v=>{clip=v});fl=E("div","Frame "+Math.round(fr),"color:#fff;font:700 13px Inter;margin:6px 2px");h.appendChild(fl);
 btns(h,[[play?"Pause":"Play",()=>{play=play?0:1;lt=performance.now();tabs()},play],["Stop",()=>{play=0;fr=1;if(o&&o.userData.R)apply(o,1);tabs()}],["Step +1",()=>{fr=fr%clen()+1;if(o&&o.userData.R)apply(o,fr);fl.textContent="Frame "+Math.round(fr)}]]);
 sld(h,"FPS",6,60,1,fps,v=>fps=v);sld(h,"Frame",1,Math.max(2,clen()),1,Math.round(fr),v=>{fr=v;if(o&&o.userData.R)apply(o,v);fl.textContent="Frame "+v});
 hd(h,"Keyframes (custom poses)");btns(h,[["Insert key",()=>{const R=o&&o.userData.R;if(!R)return tt("Create a rig first");keys.set(Math.round(fr),R.B.map(b=>b.q.clone()));clip="Keys";tt("Key at frame "+Math.round(fr)+" ("+keys.size+" keys)");tabs()}],["Delete key",()=>{keys.delete(Math.round(fr));tabs()}],["Clear keys",()=>{keys.clear();tabs()}]]);note(h,"Walk and Idle are procedural cycles for the Humanoid rig. Pose bones in Rig, move the frame slider, Insert key, then play the Keys clip. Object keyframes still use the main timeline.")},
Material(h){const o=O();if(!o)return note(h,"Select a mesh.");const m=o.material;hd(h,"PBR material");col(h,"Base color","#"+m.color.getHexString(),v=>{m.color.set(v)});if(m.metalness!=null){sld(h,"Metallic",0,1,.01,+m.metalness.toFixed(2),v=>m.metalness=v);sld(h,"Roughness",0,1,.01,+m.roughness.toFixed(2),v=>m.roughness=v)}
 hd(h,"UV unwrap");seg(h,[["Box","box"],["Planar","planar"],["Cylinder","cyl"],["Sphere","sph"]],mdl(o).uvm,v=>{mdl(o).uvm=v;build(o)});const cv=E("canvas",0,"width:100%;max-width:200px;aspect-ratio:1;border:1px solid #000;margin:6px 2px;display:block");cv.width=cv.height=200;h.appendChild(cv);uvPrev(cv,o);
 hd(h,"Texture paint");btns(h,[[mode=="paint"?"Paint ON":"Paint OFF",()=>{if(!tex)newTex(o);setMode(mode=="paint"?"none":"paint");tabs()},mode=="paint"],["New texture",()=>{newTex(o);tt("512px paint texture created")}],["Load image",()=>{const f=E("input");f.type="file";f.accept="image/*";f.onchange=()=>{const r=new FileReader;r.onload=()=>{const im=new Image;im.onload=()=>newTex(o,im);im.src=r.result};r.readAsDataURL(f.files[0])};f.click()}],["Remove tex",()=>{m.map=null;tex=o.userData.tex=null;m.needsUpdate=true}]]);
 col(h,"Brush",pt.c,v=>pt.c=v);sld(h,"Size",2,100,1,pt.r,v=>pt.r=v);sld(h,"Opacity",.05,1,.05,pt.a,v=>pt.a=v);note(h,"Image textures use the current UV layout.")},
Render(h){hd(h,"Lighting");const s=sun();col(h,"Sun color","#"+s.color.getHexString(),v=>s.color.set(v));sld(h,"Intensity",0,4,.05,s.intensity,v=>s.intensity=v);const sp=new T.Spherical().setFromVector3(s.position);
 const set=(az,el)=>{const r=s.position.length()||8;s.position.setFromSphericalCoords(r,Math.PI/2-el,az)};let az=sp.theta,el=Math.PI/2-sp.phi;sld(h,"Azimuth",-180,180,1,Math.round(az*57.3),v=>{az=v/57.3;set(az,el)});sld(h,"Elevation",5,90,1,Math.round(el*57.3),v=>{el=v/57.3;set(az,el)});
 hd(h,"Shadows & shading");btns(h,[["Shadows ON",()=>shadows(true),BX.renderer.shadowMap.enabled],["Shadows OFF",()=>shadows(false),!BX.renderer.shadowMap.enabled],["Material preview",()=>{env(!BX.scene.environment);tabs()},!!BX.scene.environment]]);
 hd(h,"Ambient occlusion");let ak=.8;sld(h,"Strength",.1,1,.05,ak,v=>ak=v);btns(h,[["Bake AO",()=>{const o=mesh();if(o)bakeAO(o,ak)}],["Clear AO",()=>{const o=O();if(o){mdl(o).ao=null;vcol(o);fin(o)}}]]);
 hd(h,"Camera");const c=BX.cam;sld(h,"Focal mm",14,200,1,Math.round(12/Math.tan(c.fov*Math.PI/360)),v=>{c.fov=2*Math.atan(12/v)*180/Math.PI;c.updateProjectionMatrix()});sld(h,"Clip far",20,2000,10,c.far,v=>{c.far=v;c.updateProjectionMatrix()});
 hd(h,"Image export");btns(h,[["Export PNG",png]])}};
const studioTap=window.BXTapTracker();
function setMode(m){studioTap.reset();const o=O();if(o){const M=o.userData.M;if(M&&M.wm&&m!="weight"){M.wm=false;vcol(o);fin(o)}if(m=="weight"&&o.userData.R){const M2=mdl(o);M2.wm=true;vcol(o);fin(o)}}if(mode=="edit"&&m!="edit")clr();mode=m;if(m=="edit")ov();if(m=="sculpt"&&o)prep(o)}
const PANEL=E("div",0,"position:fixed;z-index:60;display:none;left:calc(84px*var(--ui,1));top:calc(var(--tb,100px) + 6px);width:min(350px,calc(100vw - 96px));max-height:calc(100vh - var(--tb,100px) - 90px);overflow:auto;background:#232323;border:1px solid #000;border-radius:8px;box-shadow:0 10px 30px rgba(0,0,0,.6);color:#e6e6e6;touch-action:pan-y;padding-bottom:10px");PANEL.id="stu";
const TH=E("div",0,"position:sticky;top:0;background:#1d1d1d;display:flex;align-items:center;padding:4px;z-index:2;overflow-x:auto"),BD=E("div",0,"padding:4px 8px");PANEL.append(TH,BD);document.body.appendChild(PANEL);
function tabs(t){if(t)tab0=t;const y=BD.parentNode.scrollTop;TH.innerHTML="";BD.innerHTML="";Object.keys(TABS).forEach(n=>{const b=E("button",n,"flex:none;border:0;padding:9px 11px;border-radius:5px;margin-right:2px;background:"+(n==tab0?"#4772b3":"transparent")+";color:"+(n==tab0?"#fff":"#bbb")+";font:600 12.5px Inter,sans-serif");b.onclick=()=>{setMode(n=="Mesh"?"edit":n=="Sculpt"?"sculpt":"none");tabs(n)};TH.appendChild(b)});
 const x=E("button","✕","border:0;background:none;color:#bbb;font-size:16px;margin-left:auto;padding:6px 10px");x.onclick=()=>{setMode("none");PANEL.style.display="none"};TH.appendChild(x);
 try{TABS[tab0](BD)}catch(e){console.error("studio: "+e.message)}PANEL.scrollTop=y}
function open(t){PANEL.style.display="block";setMode(t=="Mesh"?"edit":t=="Sculpt"?"sculpt":"none");tabs(t)}
setInterval(()=>{if(PANEL.style.display=="block"&&tab0!="Anim"&&mode=="edit"){const o=O();if(o&&!o.children.some(c=>c.userData.ov))ov()}},800);
/* pointer routing: strokes on the mesh block orbit; taps select; drags elsewhere pass through */
addEventListener("pointerdown",e=>{if(e.target!==$$("view")||PANEL.style.display!="block")return;const o=O();if(!o)return;
 if(mode=="edit"&&boxArmed){e.stopImmediatePropagation();e.preventDefault();const el=E("div",0,"position:fixed;pointer-events:none;z-index:9999;border:1px dashed #ff9a1f;background:#ff9a1f22");document.body.appendChild(el);boxDrag={x:e.clientX,y:e.clientY,el,o,id:e.pointerId};try{e.target.setPointerCapture(e.pointerId)}catch(_){}return}
 if(mode=="edit"){studioTap.down(e);return}
 if(mode=="sculpt"||mode=="weight"||mode=="paint"){const h=ray(e,o);if(!h)return;e.stopImmediatePropagation();e.preventDefault();drag={o,h};if(mode=="sculpt")sculpt(drag,e,true,h);else if(mode=="weight")wpaint(drag,h);else paint(drag,h)}},true);
addEventListener("pointermove",e=>{studioTap.move(e);if(boxDrag){if(e.pointerId!==boxDrag.id)return;e.stopImmediatePropagation();const d=boxDrag;Object.assign(d.el.style,{left:Math.min(d.x,e.clientX)+"px",top:Math.min(d.y,e.clientY)+"px",width:Math.abs(d.x-e.clientX)+"px",height:Math.abs(d.y-e.clientY)+"px"});return}if(!drag)return;e.stopImmediatePropagation();const h=ray(e,drag.o);if(mode=="sculpt")sculpt(drag,e,false,h);else if(mode=="weight")wpaint(drag,h);else paint(drag,h)},true);
const up=e=>{if(boxDrag){if(e.pointerId!==boxDrag.id)return;const d=boxDrag;boxDrag=null;boxArmed=false;d.el.remove();e.stopImmediatePropagation();if(e.type==="pointerup"&&O()===d.o)boxSelect(d.o,[Math.min(d.x,e.clientX),Math.min(d.y,e.clientY),Math.max(d.x,e.clientX),Math.max(d.y,e.clientY)]);return}if(drag){drag=null;try{e.stopImmediatePropagation()}catch(x){}return}if(studioTap.end(e,e.type!=="pointerup")&&mode==="edit"&&PANEL.style.display==="block")pick(e);tap=null};addEventListener("pointerup",up,true);addEventListener("pointercancel",up,true);
/* ribbon entry */
function ribbon(){const rib=$$("rib");if(!rib||$$("rib-studio"))return;const g=E("div"),row=E("div");g.className="rg";g.id="rib-studio";row.className="rbs";
 [["Mesh","cube"],["Sculpt","hand"],["Rig","dot"],["Anim","play"],["Material","photo"],["Render","camera"]].forEach(([l,ico])=>{const b=E("button",(typeof ic==="function"&&IC[ico]?ic(ico):"")+"<span>"+l+"</span>");b.className="rb";b.type="button";b.onclick=ev=>{ev.stopPropagation();open(l)};row.appendChild(b)});
 const lb=E("div","Studio");lb.className="rgl";g.append(row,lb);rib.appendChild(g)}
ribbon();setTimeout(ribbon,1500);window.BXStudio={open,mdl,build,subdiv,humanoid,pose,rigOf,autoW,bones,tabs,act:{get:()=>act,set:v=>{act=v}},keys,apply,clip:{get:()=>clip,set:v=>{clip=v}}};
})();
