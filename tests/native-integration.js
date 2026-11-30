// Integration tests: unified viewport (layout sync), scene synchronisation with stable ids, native command routing.
const assert=require('assert');const A='../app/src/main/assets/';
const eq=(a,b,m)=>assert.ok(Math.abs(a-b)<1e-9,(m||'')+' '+a+' != '+b);
// ---------------------------------------------------------------- host environment mocks
const win={innerWidth:1000,innerHeight:500,listeners:{},addEventListener(t,f){(this.listeners[t]=this.listeners[t]||[]).push(f)}};
let vpRect={left:100,top:50,width:600,height:300};
const els={vpframe:{getBoundingClientRect:()=>vpRect}};
global.document={getElementById:id=>els[id]||null,documentElement:{classList:{add(c){this.last=c}}}};
global.innerWidth=win.innerWidth;global.innerHeight=win.innerHeight;global.addEventListener=(t,f)=>win.addEventListener(t,f);
global.setInterval=()=>0;
class Vector2{constructor(){this.x=0;this.y=0}}
class MeshBasicMaterial{constructor(o){Object.assign(this,o);this.isHole=true}}
global.THREE={Vector2,MeshBasicMaterial,NoBlending:0,FrontSide:0,DoubleSide:2};
const IDM=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
const std=(o={})=>Object.assign({isMeshStandardMaterial:true,side:0,opacity:1,transparent:false,wireframe:false,flatShading:false,alphaTest:0,visible:true},o);
let nextId=0;
const mkMesh=(o={})=>{const p={itemSize:3,count:3,version:0,getX:i=>i,getY:()=>0,getZ:()=>0};
 return Object.assign({uuid:'mesh-'+(nextId++),isMesh:true,visible:true,parent:null,renderOrder:0,matrixWorld:{elements:IDM.slice()},material:std(),userData:{},geometry:{uuid:'g'+nextId,attributes:{position:p}}},o)};
const camera={matrixWorld:{elements:IDM.slice()},projectionMatrix:{elements:[1.5,0,0,0, 0,2,0,0, 0,0,-1.1,-1, 0,0,-1.1,0]},near:.1,far:1000};
const scene={};
const log=[];
const renderer={getSize(v){v.x=1000;v.y=500;return v},render(sc,cam){log.push(this.snapshot?this.snapshot():null)},setClearAlpha(){}};
let objs=[];
global.BX={renderer,cam:camera,scene};
global.BXHost={get BX(){return global.BX},get objs(){return objs},get selected(){return null}};
let bridgeCalls={command:[],viewport:[],frame:[]},viewportOk=true;
global.BXNativeBridge={
 command(name,args){bridgeCalls.command.push([name,JSON.parse(args)]);
  if(name==='native.caps')return JSON.stringify({ok:true,result:{viewport:true,backend:'Vulkan',geometry:true}});
  if(name==='geometry.normals'){const a=JSON.parse(args);return JSON.stringify({ok:true,result:new Array(a.positions.length).fill(0).map((_,i)=>i%3===2?1:0)})}
  if(name==='bad-json')return '<<<';
  return JSON.stringify({ok:false,error:'unknown command'})},
 viewport(raw){bridgeCalls.viewport.push(JSON.parse(raw));return viewportOk},
 frame(raw){bridgeCalls.frame.push(JSON.parse(raw));return true}};
require(A+'bx-scene-sync.js');require(A+'bx-mesh-sync.js');require(A+'bx-native.js');
const N=BXNative,T=N._test;

// ---------------------------------------------------------------- 1. native command routing
assert.deepStrictEqual(N.exec('native.caps'),{ok:true,result:{viewport:true,backend:'Vulkan',geometry:true}});
assert.strictEqual(N.exec('nope').ok,false);
assert.strictEqual(N.exec('bad-json').ok,false);                       // malformed reply never throws into the UI
const saved=global.BXNativeBridge;delete global.BXNativeBridge;assert.strictEqual(N.exec('native.caps').ok,false);global.BXNativeBridge=saved;
// Recalculate Normals goes through the router (JS -> Kotlin -> C++) and falls back when the router refuses
require(A+'bx-geometry.js');global.THREE.BufferAttribute=class{constructor(a,n){this.array=a;this.itemSize=n}};
let fb=0;const g={attributes:{position:{array:[0,0,0,1,0,0,0,1,0],count:3,itemSize:3}},computeVertexNormals(){fb++},setAttribute(k,v){this.attributes[k]=v}};
assert.strictEqual(BXRecalculateNormals(g),'native');assert.strictEqual(bridgeCalls.command.at(-1)[0],'geometry.normals');assert.deepStrictEqual(Array.from(g.attributes.normal.array),[0,0,1,0,0,1,0,0,1]);
const realCmd=saved.command;saved.command=()=>JSON.stringify({ok:false,error:'x'});assert.strictEqual(BXRecalculateNormals(g),'three');saved.command=realCmd;assert.strictEqual(fb,1);

// ---------------------------------------------------------------- 2. viewport layout sync
assert.deepStrictEqual(T.viewportRect(document,win),{x:100,y:50,w:600,h:300,ww:1000,wh:500});
vpRect={left:-20,top:-5,width:5000,height:5000};
assert.deepStrictEqual(T.viewportRect(document,win),{x:0,y:0,w:1000,h:500,ww:1000,wh:500});   // clamped to the window
vpRect={left:10,top:10,width:2,height:2};assert.deepStrictEqual(T.viewportRect(document,win),{x:0,y:0,w:1000,h:500,ww:1000,wh:500}); // degenerate frame => whole window
delete els.vpframe;assert.strictEqual(T.viewportRect(document,win).w,1000);els.vpframe={getBoundingClientRect:()=>vpRect};
// cropped projection: rect centre -> NDC centre, rect edges -> +-1, full window rect => unchanged
const P=camera.projectionMatrix.elements.slice();
const clip=(M,v)=>{const o=[0,0,0,0];for(let r=0;r<4;r++)for(let c=0;c<4;c++)o[r]+=M[c*4+r]*v[c];return o};
const ndc=(M,v)=>{const c=clip(M,v);return [c[0]/c[3],c[1]/c[3]]};
const full={x:0,y:0,w:1000,h:500,ww:1000,wh:500};
P.forEach((v,i)=>eq(T.cropProjection(P,full)[i],v,'identity'));
const r={x:100,y:50,w:600,h:300,ww:1000,wh:500};
const C=T.cropProjection(P,r);
// a point that Three projects to the window pixel (px,py) must land on the same pixel inside the cropped surface
for(const [px,py] of [[100,50],[700,350],[400,200],[250,300]]){
 const nx=px/1000*2-1,ny=1-py/500*2;                                   // desired full-window NDC
 const z=-5,x=nx*(-z*1)/1.5,y=ny*(-z*1)/2;                              // world point (view space) projecting to it (w=-z)
 const [cx,cy]=ndc(C,[x,y,z,1]);
 eq((cx+1)/2*r.w+r.x,px,'x px');eq((1-cy)/2*r.h+r.y,py,'y px');
}
// layout events: bridge receives the rectangle only when it changes
bridgeCalls.viewport.length=0;vpRect={left:100,top:50,width:600,height:300};
assert.ok(N.start());assert.strictEqual(document.documentElement.classList.last,'bxn');
assert.deepStrictEqual(bridgeCalls.viewport.at(-1),{x:100,y:50,w:600,h:300,ww:1000,wh:500});
const n0=bridgeCalls.viewport.length;T.syncRect(true);assert.strictEqual(bridgeCalls.viewport.length,n0);            // unchanged => no call
vpRect={left:0,top:40,width:800,height:400};T.syncRect(true);assert.deepStrictEqual(bridgeCalls.viewport.at(-1),{x:0,y:40,w:800,h:400,ww:1000,wh:500}); // panel resized
global.innerWidth=win.innerWidth=500;global.innerHeight=win.innerHeight=1000;vpRect={left:0,top:40,width:500,height:600};T.syncRect(true);        // orientation change
assert.deepStrictEqual(bridgeCalls.viewport.at(-1),{x:0,y:40,w:500,h:600,ww:500,wh:1000});
global.innerWidth=win.innerWidth=1000;global.innerHeight=win.innerHeight=500;vpRect={left:100,top:50,width:600,height:300};T.syncRect(true);
viewportOk=false;vpRect={left:101,top:50,width:600,height:300};T.syncRect(true);const nFail=bridgeCalls.viewport.length;T.syncRect(true);
assert.strictEqual(bridgeCalls.viewport.length,nFail+1,'rejected rectangle is retried');viewportOk=true;T.syncRect(true);

// ---------------------------------------------------------------- 3. single scene, stable ids, native acknowledgement, no double drawing
assert.ok(N.install());
const a=mkMesh(),b=mkMesh();objs=[a,b];
const seen=[];renderer.snapshot=()=>objs.map(o=>o.material.isHole?(o.material.side===2?'holeD':'hole'):'own');
// before native acknowledges anything, Three.js draws every mesh itself (nothing disappears while native boots)
renderer.render(scene,camera);assert.deepStrictEqual(log.pop(),['own','own']);
// ids: the same uuid names the object in the scene snapshot, the mesh payload, the ack table and the frame deltas
const puts=[];global.BXMeshMirror={putTagged(id,raw,tag){puts.push({id,tag});return true},remove(){return true}};
BXSyncMeshes(objs);assert.deepStrictEqual(puts.map(p=>p.id),[a.uuid,b.uuid]);
const snap=JSON.parse(BXSceneSnapshot(objs,{matrixWorld:camera.matrixWorld},null));assert.deepStrictEqual(snap.meshes.map(m=>m.id),[a.uuid,b.uuid]);
assert.strictEqual(new Set(snap.meshes.map(m=>m.id)).size,2,'no duplicated objects');
// native acknowledges exactly those tags
const ack={};puts.forEach(p=>ack[p.id]={t:p.tag,x:true});N._ack(ack);
renderer.render(scene,camera);assert.deepStrictEqual(log.pop(),['hole','hole']);                  // native owns them now
assert.strictEqual(a.material.isHole,undefined,'original material restored after the frame');assert.strictEqual(a.renderOrder,0);
// geometry edit => signature changes => Three.js draws it again until native confirms the new geometry
a.geometry.attributes.position.version++;renderer.render(scene,camera);assert.deepStrictEqual(log.pop(),['own','hole']);
BXSyncMeshes(objs);const last=puts.at(-1);assert.strictEqual(last.id,a.uuid);N._ack({...ack,[a.uuid]:{t:last.tag,x:true}});
renderer.render(scene,camera);assert.deepStrictEqual(log.pop(),['hole','hole']);
// shading modes and unsupported cases stay with Three.js
const cases=[['wireframe',m=>m.wireframe=true],['flat',m=>m.flatShading=true],['x-ray',m=>{m.transparent=true;m.opacity=.35}],['alphaTest',m=>m.alphaTest=.5],['backside',m=>m.side=1]];
for(const [name,f] of cases){const keep=b.material;b.material=std();f(b.material);renderer.render(scene,camera);assert.deepStrictEqual(log.pop(),['hole','own'],name);b.material=keep}
b.material=std({isMeshStandardMaterial:false,isMeshLambertMaterial:true});renderer.render(scene,camera);assert.deepStrictEqual(log.pop(),['hole','own'],'non-PBR material');b.material=std();
b.material=[std(),std()];renderer.render(scene,camera);assert.deepStrictEqual(log.pop(),['hole','own'],'multi-material');b.material=std();
b.isSkinnedMesh=true;renderer.render(scene,camera);assert.deepStrictEqual(log.pop(),['hole','own'],'skinned');delete b.isSkinnedMesh;
b.userData={ov:1};renderer.render(scene,camera);assert.deepStrictEqual(log.pop(),['hole','own'],'edit overlay');b.userData={};
const parent={visible:false,parent:null};b.parent=parent;renderer.render(scene,camera);assert.deepStrictEqual(log.pop(),['hole','own'],'hidden parent');b.parent=null;
b.material=std({map:{uuid:'tx'}});N._ack({...ack,[a.uuid]:{t:last.tag,x:true},[b.uuid]:{t:BXGeoSig(b)==ack[b.uuid].t?ack[b.uuid].t:BXGeoSig(b),x:false}});
renderer.render(scene,camera);assert.deepStrictEqual(log.pop(),['hole','own'],'texture not uploaded yet');b.material=std();
// mirrored objects keep both faces; offscreen renders and explicit full renders are never hole-punched
N._ack({[a.uuid]:{t:BXGeoSig(a),x:true},[b.uuid]:{t:BXGeoSig(b),x:true}});
a.matrixWorld.elements=[-1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];renderer.render(scene,camera);assert.deepStrictEqual(log.pop(),['holeD','hole']);a.matrixWorld.elements=IDM.slice();
renderer.getSize=v=>{v.x=128;v.y=128;return v};renderer.render(scene,camera);assert.deepStrictEqual(log.pop(),['own','own'],'thumbnail size');
renderer.getSize=v=>{v.x=1000;v.y=500;return v};
BXNative.full(()=>renderer.render(scene,camera));assert.deepStrictEqual(log.pop(),['own','own'],'screenshot/export');
renderer.render(scene,camera);assert.deepStrictEqual(log.pop(),['hole','hole']);
// a throwing GL frame must still restore the real materials
const snapKeep=renderer.snapshot;renderer.snapshot=()=>{throw Error('gl lost')};
assert.throws(()=>renderer.render(scene,camera),/gl lost/);assert.strictEqual(a.material.isHole,undefined);assert.strictEqual(b.material.isHole,undefined);assert.strictEqual(a.renderOrder,0);renderer.snapshot=snapKeep;
// ---------------------------------------------------------------- 4. per-frame fast path (camera, transforms, visibility)
bridgeCalls.frame.length=0;T.S.camSent=null;T.S.sent.clear();
renderer.render(scene,camera);assert.strictEqual(bridgeCalls.frame.length,1);
let f=bridgeCalls.frame[0];
// payload must satisfy the Kotlin-side validation (NativeBridge.parseFrame)
assert.strictEqual(f.c.length,16);assert.strictEqual(f.p.length,16);assert.ok(f.c.every(Number.isFinite)&&f.p.every(Number.isFinite));assert.ok(f.n>0&&f.f>f.n);assert.ok(f.ch.length<=512);
f.ch.forEach(e=>{assert.ok(typeof e[0]==='string'&&e[0].length<=80);assert.ok(e[1]===0||e[1]===1);assert.strictEqual(e[2].length,16)});
assert.deepStrictEqual(f.ch.map(e=>e[0]).sort(),[a.uuid,b.uuid].sort());
renderer.render(scene,camera);assert.strictEqual(bridgeCalls.frame.length,1,'nothing changed => nothing sent');
camera.matrixWorld.elements[12]=3;renderer.render(scene,camera);assert.strictEqual(bridgeCalls.frame.length,2);assert.strictEqual(bridgeCalls.frame[1].ch.length,0,'camera only');
a.matrixWorld.elements[13]=2;renderer.render(scene,camera);f=bridgeCalls.frame[2];assert.deepStrictEqual(f.ch.map(e=>e[0]),[a.uuid]);assert.strictEqual(f.ch[0][2][13],2);
a.visible=false;renderer.render(scene,camera);f=bridgeCalls.frame[3];assert.deepStrictEqual([f.ch[0][0],f.ch[0][1]],[a.uuid,0]);a.visible=true;renderer.render(scene,camera);
// the cropped projection follows the viewport rectangle (panel resize) even if the camera does not move
const nf=bridgeCalls.frame.length;vpRect={left:0,top:40,width:800,height:400};T.syncRect(true);renderer.render(scene,camera);assert.strictEqual(bridgeCalls.frame.length,nf+1);
// a re-built native asset (new ack) gets its transform resent
const nf2=bridgeCalls.frame.length;N._ack({[a.uuid]:{t:BXGeoSig(a),x:true},[b.uuid]:{t:'rebuilt',x:true}});renderer.render(scene,camera);
assert.strictEqual(bridgeCalls.frame.length,nf2+1);assert.deepStrictEqual(bridgeCalls.frame.at(-1).ch.map(e=>e[0]),[b.uuid]);
// pausing the app clears the ack table: JS takes the meshes back immediately
N._ack({});renderer.render(scene,camera);assert.deepStrictEqual(log.pop(),['own','own']);
N._ack(null);N._ack('junk');N._ack({x:{t:5}});assert.strictEqual(Object.keys(T.S.ack).length,0,'malformed acks ignored');
console.log('native integration tests passed');
