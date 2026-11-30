(function(root){
'use strict';
/* BlendX3D unified viewport bridge  (JavaScript -> Kotlin -> C++)
 *
 * One scene: the HTML/Three.js scene is the only authoritative scene state; objects keep their Three.js uuid as stable id.
 * One viewport: the Filament surface sits directly under the transparent WebView at the rectangle of the HTML viewport.
 *   - Three.js keeps drawing background, grid, gizmos, selection and edit overlays, and keeps ALL touch/mouse handling.
 *   - Native draws the meshes. A mesh is only "punched out" of the Three.js frame (alpha-0 depth-writing hole) after
 *     native has acknowledged exactly that geometry; anything native cannot draw (or has not built yet) is drawn by Three.js.
 *   - Camera, projection, per-object transforms and visibility travel on a per-frame fast path (no 500 ms lag).
 */
const S={active:false,backend:'',ack:Object.create(null),rectKey:'',lastRectT:0,sent:new Map(),camSent:null,bypass:0,hole:null,holeD:null,masked:0,frames:0,rect:null};
const B=()=>root.BXNativeBridge;
const effVisible=o=>{for(let p=o;p;p=p.parent)if(p.visible===false)return false;return true};
const hasMaps=m=>!!(m&&(m.map||m.normalMap||m.roughnessMap||m.metalnessMap||m.emissiveMap||m.aoMap));

/* ---------------- command router: every native call from the UI goes through exec() ---------------- */
function exec(name,args){
 const b=B();if(!b||typeof b.command!=='function')return {ok:false,error:'native bridge unavailable'};
 try{const r=JSON.parse(b.command(String(name),JSON.stringify(args||{})));return r&&typeof r==='object'?r:{ok:false,error:'bad reply'}}
 catch(e){return {ok:false,error:String(e&&e.message||e)}}
}

/* ---------------- viewport rectangle -> native surface ---------------- */
function viewportRect(doc,win){
 const W=win.innerWidth,H=win.innerHeight;
 const el=doc.getElementById('vpframe')||doc.getElementById('vpf');
 let x=0,y=0,w=W,h=H;
 if(el){const b=el.getBoundingClientRect();if(b&&b.width>=8&&b.height>=8){x=b.left;y=b.top;w=b.width;h=b.height}}
 x=Math.max(0,Math.min(W-1,Math.round(x)));y=Math.max(0,Math.min(H-1,Math.round(y)));
 w=Math.max(1,Math.min(W-x,Math.round(w)));h=Math.max(1,Math.min(H-y,Math.round(h)));
 return {x,y,w,h,ww:W,wh:H};
}
// Three's full-window projection, cropped to the viewport rectangle (column-major 4x4, GL clip conventions).
function cropProjection(P,r){
 const x0=2*r.x/r.ww-1,x1=2*(r.x+r.w)/r.ww-1,yt=1-2*r.y/r.wh,yb=1-2*(r.y+r.h)/r.wh;
 const cx=(x0+x1)/2,cy=(yt+yb)/2,hx=(x1-x0)/2,hy=(yt-yb)/2,o=new Array(16);
 for(let c=0;c<4;c++){const w3=P[c*4+3];o[c*4]=(P[c*4]-cx*w3)/hx;o[c*4+1]=(P[c*4+1]-cy*w3)/hy;o[c*4+2]=P[c*4+2];o[c*4+3]=w3}
 return o;
}
function syncRect(force){
 if(!S.active||typeof document==='undefined')return;
 const t=Date.now();if(!force&&t-S.lastRectT<80)return;S.lastRectT=t;
 const r=viewportRect(document,root);S.rect=r;
 const key=[r.x,r.y,r.w,r.h,r.ww,r.wh].join();if(key===S.rectKey)return;
 const b=B();if(b&&b.viewport&&b.viewport(JSON.stringify(r)))S.rectKey=key;
}

/* ---------------- which meshes native is allowed to take over ---------------- */
function maskable(o){
 if(!o||!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh||o.morphTargetInfluences)return false;
 if(o.userData&&o.userData.ov)return false;
 const a=S.ack[String(o.uuid).slice(0,80)];if(!a)return false;
 const m=o.material;if(!m||Array.isArray(m))return false;
 if(!(m.isMeshStandardMaterial||m.isMeshPhysicalMaterial))return false;          // native renders glTF PBR
 if(m.wireframe||m.flatShading||m.transparent||m.opacity<1||m.alphaTest>0||m.visible===false||m.side===1)return false; // wire/flat/x-ray shading stays Three.js
 if(!effVisible(o))return false;
 if(!root.BXGeoSig||a.t!==root.BXGeoSig(o))return false;                         // native has not built THIS geometry yet
 if(hasMaps(m)&&!a.x)return false;                                                // textures not uploaded yet
 return true;
}
function holeMaterials(T){
 if(S.hole)return;
 const mk=side=>new T.MeshBasicMaterial({color:0,transparent:true,opacity:0,blending:T.NoBlending,depthWrite:true,depthTest:true,side,fog:false,toneMapped:false});
 S.hole=mk(T.FrontSide);S.holeD=mk(T.DoubleSide);
}
const det3=e=>e[0]*(e[5]*e[10]-e[9]*e[6])-e[4]*(e[1]*e[10]-e[9]*e[2])+e[8]*(e[1]*e[6]-e[5]*e[2]);

/* ---------------- per-frame fast path: camera + transforms + visibility ---------------- */
function pushFrame(cam,objects){
 const b=B();if(!b||!b.frame||!S.rect)return;
 const c=cam.matrixWorld.elements,p=cam.projectionMatrix.elements;
 const camKey=S.rectKey;
 const camChanged=!S.camSent||S.camSent.k!==camKey||S.camSent.n!==cam.near||S.camSent.f!==cam.far||c.some((v,i)=>v!==S.camSent.c[i])||p.some((v,i)=>v!==S.camSent.p[i]);
 const ch=[];
 for(const o of objects){
  if(!o||!o.isMesh)continue;const id=String(o.uuid).slice(0,80);if(!S.ack[id])continue;
  const e=o.matrixWorld.elements,vis=effVisible(o)?1:0,last=S.sent.get(id);
  if(last&&last.v===vis&&e.every((v,i)=>v===last.m[i]))continue;
  S.sent.set(id,{v:vis,m:Array.from(e)});ch.push([id,vis,Array.from(e)]);
 }
 if(!camChanged&&!ch.length)return;
 S.camSent={k:camKey,n:cam.near,f:cam.far,c:Array.from(c),p:Array.from(p)};
 b.frame(JSON.stringify({c:Array.from(c),p:cropProjection(Array.from(p),S.rect),n:cam.near,f:cam.far,ch}));
}

/* ---------------- renderer hook: Three.js draws everything native does not ---------------- */
function install(){
 const H=root.BXHost||{},BX=H.BX,T=root.THREE;
 if(!BX||!BX.renderer||!BX.cam||!BX.scene||!T)return false;
 const r=BX.renderer;if(r.__bxn)return true;r.__bxn=true;
 const r0=r.render.bind(r),sz=new T.Vector2();
 r.render=function(scene,camera){
  if(!S.active||S.bypass>0||scene!==BX.scene||camera!==BX.cam)return r0(scene,camera);
  r.getSize(sz);if(Math.round(sz.x)!==root.innerWidth||Math.round(sz.y)!==root.innerHeight)return r0(scene,camera); // offscreen renders (export, thumbnails) are full Three.js
  holeMaterials(T);syncRect(false);
  const objs=(root.BXHost&&root.BXHost.objs)||[],swapped=[];
  for(const o of objs){
   if(!maskable(o))continue;
   swapped.push([o,o.material,o.renderOrder]);
   o.material=(o.material.side===T.DoubleSide||det3(o.matrixWorld.elements)<0)?S.holeD:S.hole;
   o.renderOrder=-1e6;       // after opaque helpers, before blended overlays
  }
  S.masked=swapped.length;
  try{r0(scene,camera)}finally{for(const [o,m,ro] of swapped){o.material=m;o.renderOrder=ro}}
  S.frames++;
  try{pushFrame(camera,objs)}catch(e){}
 };
 return true;
}
function full(fn){S.bypass++;try{return fn()}finally{S.bypass--}}

/* ---------------- native -> JS notifications ---------------- */
function onAck(table){ // full table of meshes native currently draws: {id:{t:geometryTag,x:texturesReady}}
 const next=Object.create(null);
 if(table&&typeof table==='object')for(const id of Object.keys(table)){const a=table[id];if(a&&typeof a.t==='string')next[id]={t:a.t,x:!!a.x}}
 for(const id of S.sent.keys())if(!next[id]||!S.ack[id]||S.ack[id].t!==next[id].t)S.sent.delete(id); // resend transform after (re)build
 S.ack=next;
}

function start(){
 const caps=exec('native.caps');
 if(!caps.ok||!caps.result||!caps.result.viewport)return false;
 S.backend=String(caps.result.backend||'');S.active=true;
 root.BXNativeSyncMs=120;
 if(typeof document!=='undefined'){
  document.documentElement.classList.add('bxn');
  const kick=()=>syncRect(true);
  root.addEventListener('resize',kick);root.addEventListener('orientationchange',kick);
  if(root.ResizeObserver)try{new root.ResizeObserver(kick).observe(document.documentElement)}catch(e){}
  setInterval(()=>syncRect(false),250);
 }
 syncRect(true);
 return true;
}
function status(){return {active:S.active,backend:S.backend,acknowledged:Object.keys(S.ack).length,maskedLastFrame:S.masked,frames:S.frames,rect:S.rect}}

root.BXNative={exec,start,install,full,status,_ack:onAck,
 loadHdri:()=>exec('hdri.pick'),clearHdri:()=>exec('hdri.clear'),
 _test:{S,viewportRect,cropProjection,maskable,syncRect,pushFrame}};
})(globalThis);
