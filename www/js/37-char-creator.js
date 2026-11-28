
/* ===== Character Creator (Phase 3): parametric body + eyes, hair, cape, clothes as separate editable meshes ===== */
(function(){
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const merge=l=>{l=l.map(g=>g.index?g.toNonIndexed():g);let n=0;l.forEach(g=>n+=g.attributes.position.count);
 const p=new Float32Array(n*3),nm=new Float32Array(n*3);let o=0;l.forEach(g=>{p.set(g.attributes.position.array,o);nm.set(g.attributes.normal.array,o);o+=g.attributes.position.count*3});
 const out=new THREE.BufferGeometry();out.setAttribute("position",new THREE.BufferAttribute(p,3));out.setAttribute("normal",new THREE.BufferAttribute(nm,3));out.setAttribute("uv",new THREE.BufferAttribute(new Float32Array(n*2),2));return out};
const sp=(r,x,y,z,sx,sy,sz)=>{const g=new THREE.SphereGeometry(r,16,12);g.applyMatrix4(new THREE.Matrix4().makeScale(sx||1,sy||1,sz||1));g.translate(x,y,z);return g};
const limb=(a,b,r0,r1)=>{const d=b.clone().sub(a),L=d.length(),g=new THREE.CylinderGeometry(r1,r0,L,14,1);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()));const m=a.clone().add(b).multiplyScalar(.5);g.translate(m.x,m.y,m.z);return g};
const C={h:1,sh:1,bd:1,hd:1,skin:"#e0ac8a",hair:"#3a2a1e",style:"Short",cape:"#b3202a",shirt:"#3b6fd4",pants:"#2b2f3a",boots:"#4a3322",eyes:"#2a6ad0",acc:"#1c1c1c",lips:"#9b4a4a",sleeve:"Short",legs:"Long",on:{Eyes:1,Brows:1,Mouth:1,Hair:1,Cape:1,Shirt:1,Pants:1,Boots:1,Hat:0,Glasses:0,Belt:0,Gloves:0,Skirt:0,Scarf:0}};
const torso=(e)=>[sp(.17*C.bd+e,0,1.32,0,C.sh,1.1,.62),sp(.15*C.bd+e,0,1.12,0,C.sh,1,.62),sp(.165*C.bd+e,0,.96,0,1,.8,.65)];
const arm=(s,e,full)=>{const a=.35,sh=V(s*.2*C.sh,1.42,0),el=sh.clone().add(V(s*Math.sin(a),-Math.cos(a),0).multiplyScalar(.29)),wr=el.clone().add(V(s*Math.sin(a),-Math.cos(a),0).multiplyScalar(.26)),r=C.bd;
 const o=[sp(.055*r+e,sh.x,sh.y,sh.z),limb(sh,el,.052*r+e,.04*r+e),sp(.04*r+e,el.x,el.y,el.z)];if(full)o.push(limb(el,wr,.04*r+e,.03*r+e),sp(.032*r+e,wr.x,wr.y,wr.z),sp(.042*r+e,wr.x+s*.01,wr.y-.05,wr.z,.9,1.3,.5));return o};
const leg=(s,e,part)=>{const x=s*.09*C.sh,hip=V(x,.92,0),kn=V(x,.5,.012),an=V(s*.085*C.sh,.09,0),r=C.bd;
 if(part==="boots")return[limb(V(an.x,.3,0),an,.052*r+e,.038*r+e),sp(.046*r+e,s*.085*C.sh,.035,.05,1,.62,2.3)];
 const o=[sp(.075*r+e,x,.92,0),limb(hip,kn,.075*r+e,.056*r+e),sp(.056*r+e,kn.x,kn.y,kn.z),limb(kn,an,.056*r+e,.038*r+e)];if(!part)o.push(sp(.042*r,s*.085*C.sh,.035,.05,1,.62,2.3));return o};
const head=()=>[sp(.105*C.hd,0,1.66,.005,.95,1.2,1.05),sp(.07*C.hd,0,1.6,.04*C.hd,1,.8,.9),sp(.022*C.hd,0,1.65,.11*C.hd,1,1.3,1.4),sp(.025*C.hd,-.1*C.hd,1.66,0,.5,1,1),sp(.025*C.hd,.1*C.hd,1.66,0,.5,1,1),limb(V(0,1.5,0),V(0,1.6,0),.05*C.bd,.048*C.bd)];
const G={
 Body:()=>merge([].concat(torso(0),head(),arm(1,0,1),arm(-1,0,1),leg(1,0),leg(-1,0))),
 Eyes:()=>merge([-1,1].map(s=>sp(.02*C.hd,s*.04*C.hd,1.675,.088*C.hd,1,1,.6))),
 Pupils:()=>merge([-1,1].map(s=>sp(.011*C.hd,s*.04*C.hd,1.675,.098*C.hd,1,1,.5))),
 Hair:()=>{const h=C.hd,o=[sp(.112*h,0,1.7,-.01*h,1,1.02,1.08)];
  if(C.style==="Long"){o.push(sp(.11*h,0,1.5,-.07*h,1,3.4,.5),limb(V(0,1.66,-.1*h),V(0,1.2,-.1*h),.07*h,.03*h))}
  else if(C.style==="Spiky"){for(let i=0;i<9;i++){const a=i/9*Math.PI*2,r=.07*h,g=new THREE.ConeGeometry(.03*h,.1*h,6);g.translate(0,.05*h,0);g.rotateZ(-Math.cos(a)*.7);g.rotateX(Math.sin(a)*.7);g.translate(Math.cos(a)*r,1.76,Math.sin(a)*r);o.push(g)}}
  else if(C.style==="Bun"){o.push(sp(.118*h,0,1.68,-.03*h,1,.9,1),sp(.045*h,0,1.79,-.06*h))}
  else if(C.style==="Ponytail"){o.push(sp(.118*h,0,1.68,-.03*h,1,.9,1),sp(.03*h,0,1.7,-.115*h),limb(V(0,1.7,-.115*h),V(0,1.5,-.15*h),.035*h,.015*h))}
  else if(C.style==="Mohawk"){o.length=0;o.push(sp(.108*h,0,1.7,-.01*h,1,1,1.05));for(let i=0;i<8;i++){const a=-.9+i*.26;o.push(sp(.03*h,0,1.7+Math.cos(a)*.1*h+.02,Math.sin(a)*.1*h,.5,1.4,1))}}
  else o.push(sp(.118*h,0,1.68,-.03*h,1,.9,1));return merge(o)},
 Shirt:()=>{const a=s=>C.sleeve==="None"?[]:C.sleeve==="Long"?arm(s,.012,1).slice(0,5):arm(s,.012,0);return merge([].concat(torso(.012),a(1),a(-1)))},
 Pants:()=>{const l=s=>C.legs==="Shorts"?leg(s,.012,"p").slice(0,2):leg(s,.012,"p");return merge([].concat([sp(.165*C.bd+.012,0,.96,0,1,.8,.65)],l(1),l(-1)))},
 Boots:()=>merge([].concat(leg(1,.01,"boots"),leg(-1,.01,"boots"))),
 Brows:()=>{const h=C.hd;return merge([-1,1].map(s=>limb(V(s*.025*h,1.707,.097*h),V(s*.062*h,1.713,.086*h),.004,.004)))},
 Mouth:()=>{const h=C.hd;return merge([limb(V(-.022*h,1.6,.1*h),V(.022*h,1.6,.1*h),.004,.004)])},
 Gloves:()=>merge([1,-1].map(s=>arm(s,.01,1).slice(4)).reduce((a,b)=>a.concat(b),[])),
 Skirt:()=>{const g=new THREE.CylinderGeometry(.17*C.bd+.012,.3*C.bd,.36,24,1,true);g.applyMatrix4(new THREE.Matrix4().makeScale(C.sh,1,.8));g.translate(0,.82,0);return merge([g])},
 Scarf:()=>{const g=new THREE.TorusGeometry(.065*C.bd,.022,8,18);g.rotateX(Math.PI/2);g.translate(0,1.5,0);return merge([g,limb(V(.05,1.48,.07),V(.06,1.22,.08),.026,.02)])},
 Hat:()=>{const h=C.hd,cy=(r1,r2,ht,y)=>{const g=new THREE.CylinderGeometry(r1,r2,ht,24);g.translate(0,y,0);return g};return merge([cy(.19*h,.19*h,.012,1.755),cy(.1*h,.11*h,.1*h,1.8)])},
 Glasses:()=>{const h=C.hd,r=s=>{const g=new THREE.TorusGeometry(.028*h,.004,8,18);g.translate(s*.04*h,1.675,.108*h);return g};return merge([r(-1),r(1),limb(V(-.012*h,1.678,.11*h),V(.012*h,1.678,.11*h),.003,.003)])},
 Belt:()=>{const g=new THREE.TorusGeometry(.165*C.bd+.012,.011,8,28);g.rotateX(Math.PI/2);g.applyMatrix4(new THREE.Matrix4().makeScale(C.sh,1,.65));g.translate(0,1.03,0);return merge([g])},
 Cape:()=>{const g=new THREE.PlaneGeometry(.38*C.sh,.85,6,10),p=g.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i),t=(.425-y)/.85;p.setZ(i,-.12-.12*t+Math.sin(p.getX(i)*18)*.012*t);p.setX(i,p.getX(i)*(1+.5*t))}g.translate(0,1.0,0);g.computeVertexNormals();return merge([g])}
};
const COL={Body:"skin",Eyes:null,Pupils:"eyes",Hair:"hair",Shirt:"shirt",Pants:"pants",Boots:"boots",Cape:"cape",Brows:"hair",Mouth:"lips",Gloves:"boots",Skirt:"pants",Scarf:"cape",Hat:"acc",Glasses:"acc",Belt:"boots"};
function build(){
 const names=["Body"].concat(Object.keys(C.on).filter(k=>C.on[k]));if(C.on.Eyes)names.push("Pupils");
 names.forEach(n=>{const key="CC "+n;Object.defineProperty(PRIMS,key,{value:()=>{const g=G[n]();g.scale(C.h,C.h,C.h);return g},enumerable:false,configurable:true});
  const m=mk(key,uniq("Char "+n)),c=COL[n];m.material.color.set(c?C[c]:"#f4f4f4");m.material.roughness=.7;if(n==="Cape"||n==="Skirt")m.material.side=THREE.DoubleSide;addObj(m)});
 toast("Character created: "+names.length+" parts")}
function open(){let p=document.getElementById("ccPanel");if(p){p.remove();return}
 p=document.createElement("div");p.id="ccPanel";p.style.cssText="position:fixed;left:8px;right:8px;bottom:8px;max-height:62vh;overflow:auto;z-index:9999;background:#181a20;color:#eceef3;border:1px solid #353a47;border-radius:14px;padding:12px;font:13px system-ui;box-shadow:0 8px 30px #0008";
 const row=(l,el)=>{const d=document.createElement("label");d.style.cssText="display:flex;align-items:center;gap:8px;margin:6px 0";const s=document.createElement("span");s.textContent=l;s.style.cssText="width:92px;color:#9aa1b2";d.append(s,el);return d};
 const sld=(l,k,a,b)=>{const i=document.createElement("input");i.type="range";i.min=a;i.max=b;i.step=.01;i.value=C[k];i.style.flex=1;i.oninput=()=>C[k]=+i.value;return row(l,i)};
 const col=(l,k)=>{const i=document.createElement("input");i.type="color";i.value=C[k];i.oninput=()=>C[k]=i.value;return row(l,i)};
 const h=document.createElement("b");h.textContent="Character Creator";h.style.cssText="display:block;font-size:15px;margin-bottom:4px";p.append(h,sld("Height","h",.6,1.6),sld("Shoulders","sh",.7,1.5),sld("Build","bd",.7,1.5),sld("Head size","hd",.8,1.4),col("Skin","skin"),col("Eyes","eyes"),col("Hair","hair"),col("Shirt","shirt"),col("Pants","pants"),col("Boots","boots"),col("Cape","cape"),col("Accessory","acc"));
 const sel=document.createElement("select");["Short","Long","Spiky","Bun","Ponytail","Mohawk"].forEach(s=>sel.add(new Option(s)));sel.value=C.style;sel.onchange=()=>C.style=sel.value;p.append(row("Hair style",sel));[["Sleeves","sleeve",["Short","Long","None"]],["Legs","legs",["Long","Shorts"]]].forEach(([l,k,o])=>{const q=document.createElement("select");o.forEach(x=>q.add(new Option(x)));q.value=C[k];q.onchange=()=>C[k]=q.value;p.append(row(l,q))});
 const w=document.createElement("div");w.style.cssText="display:flex;flex-wrap:wrap;gap:10px;margin:8px 0";Object.keys(C.on).forEach(k=>{const l=document.createElement("label"),c=document.createElement("input");c.type="checkbox";c.checked=!!C.on[k];c.onchange=()=>C.on[k]=c.checked?1:0;l.append(c," "+k);w.append(l)});p.append(w);
 const b=(t,f,pr)=>{const x=document.createElement("button");x.textContent=t;x.style.cssText="padding:10px 14px;border:0;border-radius:10px;margin-right:8px;font-weight:600;background:"+(pr?"#ff8a3d":"#2a2e38")+";color:"+(pr?"#111":"#eceef3");x.onclick=f;return x};
 p.append(b("Create",build,1),b("Close",()=>p.remove()));document.body.append(p)}
MENUS.Add=(f=>()=>[...f(),SEP,mi("Character Creator…",open)].concat(window.BXMesh?[SEP,{h:"Mesh Tools"}].concat(Object.keys(BXMesh).map(k=>mi("Mesh › "+k,BXMesh[k]))):[]))(MENUS.Add);
window.BXChar={open,build,params:C};
})();
