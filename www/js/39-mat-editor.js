
/* ===== Material Editor + basic UV tools (Phase 2) ===== */
(function(){
const SL=[["Base color","map"],["Normal map","normalMap"],["Bump map","bumpMap"],["Roughness map","roughnessMap"],["Emissive map","emissiveMap"],["Alpha map","alphaMap"],["Metallic map","metalnessMap"],["Ambient occlusion","aoMap"],["Displacement","displacementMap"]];
const U=o=>o.userData.uvT||(o.userData.uvT={s:1,r:0,x:0,y:0});
function uvApply(o){const t=U(o),m=o.material;SL.forEach(([,k])=>{const x=m[k];if(!x)return;x.wrapS=x.wrapT=THREE.RepeatWrapping;x.repeat.set(t.s,t.s);x.center.set(.5,.5);x.rotation=t.r*Math.PI/180;x.offset.set(t.x,t.y);x.needsUpdate=true});m.needsUpdate=true}
function load(o,k){const i=document.createElement("input");i.type="file";i.accept="image/*";i.onchange=()=>{const f=i.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const t=new THREE.Texture(im);if(k==="map"||k==="emissiveMap")t.encoding=THREE.sRGBEncoding;else t.encoding=THREE.LinearEncoding;if(k==="aoMap"&&!o.geometry.attributes.uv2&&o.geometry.attributes.uv)o.geometry.setAttribute("uv2",o.geometry.attributes.uv.clone());t.needsUpdate=true;o.material[k]=t;if(k==="alphaMap")o.material.transparent=true;uvApply(o);toast(k+" set");open()};im.src=r.result};r.readAsDataURL(f)};i.click()}
function autoUV(o,mode){if(o.isSkinnedMesh||o.geometry.morphAttributes.position?.length){toast("UV projection disabled for rigged or morph meshes");return}if(!confirm("Replace existing UV coordinates?"))return;let g=o.geometry;if(g.index)g=g.toNonIndexed();g.computeBoundingBox();const b=g.boundingBox,sz=b.getSize(new THREE.Vector3()),c=b.getCenter(new THREE.Vector3()),P=g.attributes.position,uv=new Float32Array(P.count*2),A=new THREE.Vector3(),B=new THREE.Vector3(),C=new THREE.Vector3(),N=new THREE.Vector3(),L=Math.max(sz.x,sz.y,sz.z)||1;
 for(let i=0;i<P.count;i+=3){A.fromBufferAttribute(P,i);B.fromBufferAttribute(P,i+1);C.fromBufferAttribute(P,i+2);N.copy(B).sub(A).cross(C.clone().sub(A));const ax=Math.abs(N.x),ay=Math.abs(N.y),az=Math.abs(N.z);
  for(let k=0;k<3;k++){const v=[A,B,C][k];let u,w;
   if(mode==="cyl"){u=Math.atan2(v.x-c.x,v.z-c.z)/(Math.PI*2)+.5;w=(v.y-b.min.y)/(sz.y||1)}
   else if(ax>=ay&&ax>=az){u=(v.z-b.min.z)/L;w=(v.y-b.min.y)/L}else if(ay>=az){u=(v.x-b.min.x)/L;w=(v.z-b.min.z)/L}else{u=(v.x-b.min.x)/L;w=(v.y-b.min.y)/L}
   uv[(i+k)*2]=u;uv[(i+k)*2+1]=w}}
 g.setAttribute("uv",new THREE.BufferAttribute(uv,2));if(o.material.aoMap)g.setAttribute("uv2",g.attributes.uv.clone());if(g!==o.geometry){const old=o.geometry;o.geometry=g;old.dispose()}toast("UV unwrap: "+(mode==="cyl"?"cylinder":"box")+" projection")}
function open(){const old=document.getElementById("matPanel");if(old)old.remove();const o=selObj;
 const p=document.createElement("div");p.id="matPanel";p.style.cssText="position:fixed;left:8px;right:8px;bottom:8px;max-height:64vh;overflow:auto;z-index:9999;background:#181a20;color:#eceef3;border:1px solid #353a47;border-radius:14px;padding:12px;font:13px system-ui;box-shadow:0 8px 30px #0008";
 const h=document.createElement("b");h.style.cssText="display:block;font-size:15px;margin-bottom:6px";p.append(h);
 if(!o||!o.isMesh||!o.material||!o.material.isMeshStandardMaterial){h.textContent="Material Editor";p.append("Select a mesh with a standard material first.",Object.assign(document.createElement("div"),{style:"margin-top:8px"}));const x=document.createElement("button");x.textContent="Close";x.onclick=()=>p.remove();p.append(x);document.body.append(p);return}
 const m=o.material;h.textContent="Material · "+o.name;
 const row=(l,el)=>{const d=document.createElement("label");d.style.cssText="display:flex;align-items:center;gap:8px;margin:5px 0";const s=document.createElement("span");s.textContent=l;s.style.cssText="width:96px;color:#9aa1b2";d.append(s,el);p.append(d)};
 const sld=(l,get,set,a,b,st)=>{const i=document.createElement("input");i.type="range";i.min=a;i.max=b;i.step=st||.01;i.value=get();i.style.flex=1;i.oninput=()=>{set(+i.value);m.needsUpdate=true};row(l,i)};
 const col=(l,get,set)=>{const i=document.createElement("input");i.type="color";i.value=get();i.oninput=()=>set(i.value);row(l,i)};
 const B=(t,f,c)=>{const x=document.createElement("button");x.textContent=t;x.style.cssText="padding:8px 11px;border:0;border-radius:9px;margin:3px 4px 3px 0;font-weight:600;background:"+(c||"#2a2e38")+";color:"+(c?"#111":"#eceef3");x.onclick=f;return x};
 col("Color",()=>"#"+m.color.getHexString(),v=>m.color.set(v));sld("Roughness",()=>m.roughness,v=>m.roughness=v,0,1);sld("Metalness",()=>m.metalness,v=>m.metalness=v,0,1);
 col("Emissive",()=>"#"+m.emissive.getHexString(),v=>m.emissive.set(v));sld("Emit strength",()=>m.emissiveIntensity,v=>m.emissiveIntensity=v,0,3);
 sld("Opacity",()=>m.opacity,v=>{m.opacity=v;m.transparent=v<1||!!m.alphaMap},0,1);sld("Bump scale",()=>m.bumpScale,v=>m.bumpScale=v,0,5);sld("Normal scale",()=>m.normalScale.x,v=>m.normalScale.set(v,v),0,3);
 sld("AO strength",()=>m.aoMapIntensity,v=>m.aoMapIntensity=v,0,2);sld("Displacement",()=>m.displacementScale,v=>m.displacementScale=v,-1,1);sld("Displace bias",()=>m.displacementBias,v=>m.displacementBias=v,-1,1);
 const t=U(o);sld("UV scale",()=>t.s,v=>{t.s=v;uvApply(o)},.1,10,.05);sld("UV rotate °",()=>t.r,v=>{t.r=v;uvApply(o)},0,360,1);sld("UV offset X",()=>t.x,v=>{t.x=v;uvApply(o)},-1,1,.01);sld("UV offset Y",()=>t.y,v=>{t.y=v;uvApply(o)},-1,1,.01);
 const hd=document.createElement("b");hd.textContent="Texture slots";hd.style.cssText="display:block;margin:8px 0 2px";p.append(hd);
 SL.forEach(([l,k])=>{const d=document.createElement("div");d.style.cssText="display:flex;align-items:center;gap:6px";d.append(Object.assign(document.createElement("span"),{textContent:l+(m[k]?" ✓":""),style:"width:110px;color:#9aa1b2"}),B("Load",()=>load(o,k)),B("Clear",()=>{m[k]=null;m.needsUpdate=true;open()}));p.append(d)});
 const h2=document.createElement("b");h2.textContent="UV unwrap";h2.style.cssText="display:block;margin:8px 0 2px";p.append(h2);const cv=document.createElement("canvas");cv.width=cv.height=256;cv.style.cssText="width:100%;max-width:256px;display:block;background:#101218;margin:8px 0";p.append(cv);const ctx=cv.getContext("2d"),uv=o.geometry.attributes.uv,idx=o.geometry.index;if(uv){ctx.strokeStyle="#7caee8";ctx.lineWidth=.6;const count=idx?idx.count:uv.count;ctx.beginPath();for(let i=0;i+2<count;i+=3){for(let j=0;j<3;j++){const k=idx?idx.getX(i+j):i+j;const x=uv.getX(k)*256,y=(1-uv.getY(k))*256;j?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.closePath()}ctx.stroke()}else{ctx.fillStyle="#ddd";ctx.fillText("No UV coordinates",12,24)}
 p.append(B("Box unwrap",()=>{autoUV(o,"box");open()}),B("Cylinder unwrap",()=>{autoUV(o,"cyl");open()}),B("Close",()=>p.remove(),"#ff8a3d"));document.body.append(p)}
MENUS.Add=(f=>()=>[...f(),SEP,mi("Material Editor…",open)])(MENUS.Add);
window.BXMat={open,autoUV,uvApply};
})();
