
/* ===== Physics (simple built-in engine): active/passive bodies as spheres or boxes, gravity, floor, bounce, friction ===== */
(function(){
const P={g:-9.81,e:.45,f:.5,ts:1,floorOn:1,floorY:0};let bodies=[],built=false,playing=false,last=0,skipped=0,acc=0,raf=0; const clock={step:1/120,max:12};
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
function build(){acc=0;bodies=[];skipped=0;objs.forEach(o=>{const ph=o.userData.phys;if(!ph||ph.type==="none"||!o.isMesh)return;if(o.parent!==BX.scene){skipped++;return}
 o.updateWorldMatrix(true,true);const bx=new THREE.Box3().setFromObject(o),sz=bx.getSize(V(0,0,0)),c=bx.getCenter(V(0,0,0));
 if(bodies.length>=128){skipped++;return} if(![sz.x,sz.y,sz.z].every(Number.isFinite))return;
 bodies.push({o,shape:ph.shape,inv:ph.type==="active"?1/Math.max(.05,ph.mass):0,pos:c.clone(),off:c.clone().sub(o.position),vel:V(0,0,0),w:V(0,0,0),r:Math.max(.001,Math.max(sz.x,sz.y,sz.z)/2),half:sz.clone().multiplyScalar(.5),p0:o.position.clone(),q0:o.quaternion.clone(),ground:false})});built=true}
function collide(a,b){let n,d;const sa=a.shape==="sphere",sb=b.shape==="sphere";
 if(sa&&sb){const dl=b.pos.clone().sub(a.pos),L=dl.length();d=a.r+b.r-L;if(d<=0)return;n=L>1e-6?dl.divideScalar(L):V(0,1,0)}
 else if(sa||sb){const S=sa?a:b,B=sa?b:a,lo=B.pos.clone().sub(B.half),hi=B.pos.clone().add(B.half),cp=S.pos.clone().clamp(lo,hi),dl=S.pos.clone().sub(cp),L=dl.length();if(L>S.r)return;let nn;if(L<1e-6){const q=S.pos.clone().sub(B.pos), distances=[B.half.x-Math.abs(q.x),B.half.y-Math.abs(q.y),B.half.z-Math.abs(q.z)];const k=distances.indexOf(Math.min(...distances));nn=V(0,0,0);nn.setComponent(k,Math.sign(q.getComponent(k))||1);d=S.r+distances[k]}else{nn=dl.divideScalar(L);d=S.r-L}n=sa?nn.negate():nn}
 else{const dl=b.pos.clone().sub(a.pos),ox=a.half.x+b.half.x-Math.abs(dl.x),oy=a.half.y+b.half.y-Math.abs(dl.y),oz=a.half.z+b.half.z-Math.abs(dl.z);if(ox<=0||oy<=0||oz<=0)return;if(ox<oy&&ox<oz){d=ox;n=V(Math.sign(dl.x)||1,0,0)}else if(oy<oz){d=oy;n=V(0,Math.sign(dl.y)||1,0)}else{d=oz;n=V(0,0,Math.sign(dl.z)||1)}}
 const is=a.inv+b.inv;if(!is)return;a.pos.addScaledVector(n,-d*.8*a.inv/is);b.pos.addScaledVector(n,d*.8*b.inv/is);
 const rv=b.vel.clone().sub(a.vel).dot(n);if(rv<0){const j=-(1+P.e)*rv/is;a.vel.addScaledVector(n,-j*a.inv);b.vel.addScaledVector(n,j*b.inv)}}
function sub(dt){bodies.forEach(b=>{b.ground=false;if(!b.inv)return;b.vel.y+=P.g*dt;b.vel.x+=(P.windX||0)*dt;b.vel.z+=(P.windZ||0)*dt;b.pos.addScaledVector(b.vel,dt)});
 if(P.floorOn)bodies.forEach(b=>{if(!b.inv)return;const bt=b.pos.y-(b.shape==="sphere"?b.r:b.half.y);if(bt<P.floorY){b.pos.y+=P.floorY-bt;if(b.vel.y<0)b.vel.y=-b.vel.y*P.e;if(Math.abs(b.vel.y)<.4)b.vel.y=0;const k=Math.max(0,1-P.f*dt*4);b.vel.x*=k;b.vel.z*=k;b.ground=true}});
 for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++){const a=bodies[i],b=bodies[j];if(a.inv||b.inv)collide(a,b)}}
function loop(t){if(!playing)return; if(bodies.some(b=>!objs.includes(b.o)||b.o.parent!==BX.scene)){pause();built=false;toast("Scene changed; simulation stopped");return} const elapsed=Math.max(0,Math.min(.1,(t-last)/1000))*P.ts;last=t;acc=Math.min(acc+elapsed,clock.step*clock.max);let dt=0;while(acc+1e-9>=clock.step){sub(clock.step);acc-=clock.step;dt+=clock.step;}
 bodies.forEach(b=>{if(!b.inv)return;b.o.position.copy(b.pos).sub(b.off);if(b.shape==="sphere"){if(b.ground)b.w.set(b.vel.z/b.r,0,-b.vel.x/b.r);else b.w.multiplyScalar(.995);const L=b.w.length();if(L>1e-4)b.o.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(b.w.clone().divideScalar(L),L*dt))}});
 raf=requestAnimationFrame(loop)}
function pause(){playing=false;cancelAnimationFrame(raf);raf=0;}
function play(){if(playing){pause();toast("Physics paused");open();return}if(!built)build();if(!bodies.length)return toast("Tag objects first: select one and set Type to Active or Passive");if(skipped)toast(skipped+" unsupported or over-limit object(s) skipped");playing=true;last=performance.now();raf=requestAnimationFrame(loop);open()}
function reset(){pause();acc=0;bodies.forEach(b=>{b.o.position.copy(b.p0);b.o.quaternion.copy(b.q0)});bodies=[];built=false;try{refresh()}catch(e){}toast("Physics reset");open()}
function open(){const old=document.getElementById("phyPanel");if(old)old.remove();const o=selObj;
 const p=document.createElement("div");p.id="phyPanel";p.style.cssText="position:fixed;left:8px;right:8px;bottom:8px;max-height:64vh;overflow:auto;z-index:9999;background:#181a20;color:#eceef3;border:1px solid #353a47;border-radius:14px;padding:12px;font:13px system-ui;box-shadow:0 8px 30px #0008";
 const B=(t,f,k)=>{const x=document.createElement("button");x.textContent=t;x.style.cssText="padding:10px 13px;border:0;border-radius:9px;margin:3px 6px 3px 0;font-weight:600;background:"+(k?"#ff8a3d":"#2a2e38")+";color:"+(k?"#111":"#eceef3");x.onclick=f;return x};
 const row=(l,el)=>{const d=document.createElement("label");d.style.cssText="display:flex;align-items:center;gap:8px;margin:5px 0";d.append(Object.assign(document.createElement("span"),{textContent:l,style:"width:96px;color:#9aa1b2"}),el);p.append(d)};
 const sld=(l,get,set,a,b,s)=>{const i=document.createElement("input");i.type="range";i.min=a;i.max=b;i.step=s;i.value=get();i.style.flex=1;const v=document.createElement("span");v.textContent=get();v.style.width="40px";i.oninput=()=>{set(+i.value);v.textContent=i.value};const d=document.createElement("div");d.style.cssText="display:flex;flex:1;gap:6px";d.append(i,v);row(l,d)};
 const sel=(l,get,set,opts)=>{const s=document.createElement("select");s.style.cssText="padding:7px;background:#2a2e38;color:#eceef3;border:0;border-radius:8px";opts.forEach(x=>s.add(new Option(x[0],x[1])));s.value=get();s.onchange=()=>{set(s.value)};row(l,s)};
 p.append(Object.assign(document.createElement("b"),{textContent:"Physics · "+(playing?"running":"stopped"),style:"display:block;font-size:15px;margin-bottom:6px"}),B(playing?"Pause":"Play",play,1),B("Reset",reset),B("Close",()=>p.remove()));
 p.append(Object.assign(document.createElement("div"),{textContent:o&&o.isMesh?"Selected: "+o.name:"Select a mesh to set its body type",style:"color:#9aa1b2;margin:8px 0 2px"}));
 if(o&&o.isMesh){const ph=o.userData.phys||(o.userData.phys={type:"none",shape:"sphere",mass:1});const ch=()=>{pause();built=false;dirty=true};
  sel("Type",()=>ph.type,v=>{ph.type=v;ch()},[["None","none"],["Active (falls)","active"],["Passive (fixed)","passive"]]);sel("Shape",()=>ph.shape,v=>{ph.shape=v;ch()},[["Sphere","sphere"],["Box","box"]]);sld("Mass",()=>ph.mass,v=>{ph.mass=v;ch()},.1,20,.1)}
 p.append(Object.assign(document.createElement("div"),{textContent:"World",style:"color:#9aa1b2;margin:8px 0 2px"}));
 sld("Wind X",()=>P.windX||0,v=>P.windX=v,-20,20,.1);sld("Wind Z",()=>P.windZ||0,v=>P.windZ=v,-20,20,.1);
 sld("Gravity",()=>P.g,v=>P.g=v,-30,0,.1);sld("Bounce",()=>P.e,v=>P.e=v,0,1,.01);sld("Friction",()=>P.f,v=>P.f=v,0,1,.01);sld("Speed",()=>P.ts,v=>P.ts=v,.1,3,.1);sld("Floor height",()=>P.floorY,v=>P.floorY=v,-5,5,.1);
 const c=document.createElement("input");c.type="checkbox";c.checked=!!P.floorOn;c.onchange=()=>P.floorOn=c.checked?1:0;row("Floor",c);
 p.append(Object.assign(document.createElement("div"),{textContent:"Simplified engine: spheres roll, boxes stay axis-aligned and never rotate. Top-level objects only. Press Reset to put everything back.",style:"color:#9aa1b2;margin-top:6px"}));document.body.append(p)}
MENUS.Add=(f=>()=>[...f(),SEP,mi("Physics…",open)])(MENUS.Add);
window.BXPhysics={open,play,reset,settings:P,pause};
})();
