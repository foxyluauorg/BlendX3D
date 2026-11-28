
/* ===== High-quality render (Phase 6): accumulated samples (AA), depth of field, denoise, transparent background, shadow quality ===== */
(function(){
const R={samples:16,dof:0,aperture:.06,focus:5,denoise:0,trans:0,shadowQ:2048,soft:0,exposure:1,tone:"ACESFilmicToneMapping",hideGrid:1,width:1920,height:1080,format:"png",quality:.92};
let busy=false;
function shadowQ(){const r=BX.renderer;r.shadowMap.enabled=true;r.shadowMap.type=R.soft?THREE.VSMShadowMap:THREE.PCFSoftShadowMap;BX.scene.traverse(l=>{if(l.isLight&&l.shadow){l.castShadow=true;l.shadow.mapSize.set(R.shadowQ,R.shadowQ);l.shadow.radius=R.soft?6:1;if(l.shadow.map){l.shadow.map.dispose();l.shadow.map=null}}if(l.material){[].concat(l.material).forEach(m=>m.needsUpdate=true)}});toast("Shadows: "+R.shadowQ+"px"+(R.soft?" soft":""))}
function denoise(img){const W=img.width,H=img.height,s=img.data,o=new Uint8ClampedArray(s.length),k=R.denoise>1?2:1,sg=2*(R.denoise*14)**2;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;let r=0,g=0,b=0,w=0;for(let dy=-k;dy<=k;dy++){const yy=y+dy;if(yy<0||yy>=H)continue;for(let dx=-k;dx<=k;dx++){const xx=x+dx;if(xx<0||xx>=W)continue;const j=(yy*W+xx)*4,d=(s[j]-s[i])**2+(s[j+1]-s[i+1])**2+(s[j+2]-s[i+2])**2,f=Math.exp(-d/sg);r+=s[j]*f;g+=s[j+1]*f;b+=s[j+2]*f;w+=f}}o[i]=r/w;o[i+1]=g/w;o[i+2]=b/w;o[i+3]=s[i+3]}img.data.set(o)}
async function render(){if(busy)return toast("Render already running");const ANI=window.ANI||{},r=BX.renderer,cam=BX.cam,sc=BX.scene,c=r.domElement,pr=r.getPixelRatio(),w=c.clientWidth,h=c.clientHeight,W=Math.max(16,Math.min(4096,Math.round(R.width))),H=Math.max(16,Math.min(4096,Math.round(R.height))),png=R.format==="png",N=R.samples;
 if(W*H>8e6)return toast("Resolution too large for high-quality render (max ~8 MP)");
 const mk=()=>{const t=document.createElement("canvas");t.width=W;t.height=H;return t},A=mk(),Ax=A.getContext("2d"),M=R.trans?mk():null,Mx=M?M.getContext("2d"):null;
 const sp=cam.position.clone(),sq=cam.quaternion.clone(),ca=cam.aspect,bg=sc.background,per=!!cam.isPerspectiveCamera,fw=new THREE.Vector3();cam.getWorldDirection(fw);const tg=sp.clone().addScaledVector(fw,R.focus),up=new THREE.Vector3(0,1,0),rt=new THREE.Vector3().crossVectors(fw,up).normalize(),u2=new THREE.Vector3().crossVectors(rt,fw).normalize();
 const oldTone=r.toneMapping,oldExposure=r.toneMappingExposure,oldOverride=sc.overrideMaterial,hidden=[];busy=true;
 try{r.toneMapping=THREE[R.tone];r.toneMappingExposure=R.exposure;if(R.hideGrid)sc.traverse(o=>{if(o.userData.isGrid&&o.visible){hidden.push(o);o.visible=false}});r.setPixelRatio(1);r.setSize(W,H,false);if(per){cam.aspect=W/H;cam.updateProjectionMatrix()}
  for(let i=0;i<N;i++){const a=i*2.39996,rad=Math.sqrt((i+.5)/N),jx=(((i*.754877)%1)-.5),jy=(((i*.569840)%1)-.5);
   cam.setViewOffset(W,H,jx,jy,W,H);
   if(R.dof&&per){const d=R.aperture;cam.position.copy(sp).addScaledVector(rt,Math.cos(a)*rad*d).addScaledVector(u2,Math.sin(a)*rad*d);cam.lookAt(tg)}
   r.render(sc,cam);Ax.globalAlpha=1/(i+1);Ax.drawImage(c,0,0);
   if(M){const om=sc.overrideMaterial,ob=sc.background;const maskMat=new THREE.MeshBasicMaterial({color:0xffffff});sc.overrideMaterial=maskMat;sc.background=new THREE.Color(0);r.render(sc,cam);sc.overrideMaterial=om;sc.background=ob;maskMat.dispose();Mx.globalAlpha=1/(i+1);Mx.drawImage(c,0,0)}
   if(i%2===1||i===N-1){toast("Rendering "+(i+1)+" / "+N);}}
 }finally{cam.clearViewOffset();cam.position.copy(sp);cam.quaternion.copy(sq);sc.overrideMaterial=oldOverride;sc.background=bg;r.toneMapping=oldTone;r.toneMappingExposure=oldExposure;hidden.forEach(o=>o.visible=true);busy=false;r.setPixelRatio(pr);r.setSize(w,h,false);if(per){cam.aspect=ca;cam.updateProjectionMatrix()}r.render(sc,cam)}
 let img=Ax.getImageData(0,0,W,H);if(M){const m=Mx.getImageData(0,0,W,H);for(let i=0;i<img.data.length;i+=4)img.data[i+3]=m.data[i]}
 if(R.denoise&&W*H<=4e6)denoise(img);Ax.putImageData(img,0,0);
 const out=mk(),ox=out.getContext("2d");if(!(png&&R.trans)){ox.fillStyle="#000";ox.fillRect(0,0,W,H)}if(window.FIL&&"filter" in ox)ox.filter=window.FIL;ox.drawImage(A,0,0);
 try{window.BXCompositor?.capture(out)}catch(e){console.warn(e)}
 out.toBlob(b=>{if(!b)return toast("Render failed");const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=(ANI.name||"blendx3d_render")+(png?".png":".jpg");a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);toast("Rendered "+W+"×"+H+" · "+N+" samples"+(R.trans?(png?" · transparent":" · JPEG has no alpha, so black background"):""))},png?"image/png":"image/jpeg",R.quality)}
function open(){const old=document.getElementById("rndPanel");if(old)old.remove();
 const p=document.createElement("div");p.id="rndPanel";p.style.cssText="position:fixed;left:8px;right:8px;bottom:8px;max-height:64vh;overflow:auto;z-index:9999;background:#181a20;color:#eceef3;border:1px solid #353a47;border-radius:14px;padding:12px;font:13px system-ui;box-shadow:0 8px 30px #0008";
 p.append(Object.assign(document.createElement("b"),{textContent:"Render Settings",style:"display:block;font-size:15px;margin-bottom:6px"}));
 const row=(l,el)=>{const d=document.createElement("label");d.style.cssText="display:flex;align-items:center;gap:8px;margin:5px 0";d.append(Object.assign(document.createElement("span"),{textContent:l,style:"width:100px;color:#9aa1b2"}),el);p.append(d)};
 const sld=(l,k,a,b,st)=>{const i=document.createElement("input");i.type="range";i.min=a;i.max=b;i.step=st;i.value=R[k];i.style.flex=1;const v=document.createElement("span");v.textContent=R[k];v.style.width="38px";i.oninput=()=>{R[k]=+i.value;v.textContent=R[k]};const d=document.createElement("div");d.style.cssText="display:flex;flex:1;gap:6px";d.append(i,v);row(l,d)};
 const chk=(l,k)=>{const i=document.createElement("input");i.type="checkbox";i.checked=!!R[k];i.onchange=()=>R[k]=i.checked?1:0;row(l,i)};
 const B=(t,f,k)=>{const x=document.createElement("button");x.textContent=t;x.style.cssText="padding:10px 13px;border:0;border-radius:9px;margin:4px 6px 4px 0;font-weight:600;background:"+(k||"#2a2e38")+";color:"+(k?"#111":"#eceef3");x.onclick=f;return x};
 const choice=(label,key,values)=>{const e=document.createElement("select");values.forEach(v=>e.add(new Option(v,v)));e.value=R[key];e.onchange=()=>R[key]=e.value;row(label,e)};
 const num=(label,key)=>{const e=document.createElement("input");e.type="number";e.min=16;e.max=4096;e.value=R[key];e.onchange=()=>{R[key]=Math.max(16,Math.min(4096,Math.round(+e.value||16)));e.value=R[key]};row(label,e)};
 num("Width", "width");num("Height","height");choice("Format","format",["png","jpeg"]);choice("Tone mapping","tone",["NoToneMapping","LinearToneMapping","ReinhardToneMapping","ACESFilmicToneMapping"]);sld("Exposure","exposure",.1,4,.1);sld("JPEG quality","quality",.1,1,.05);chk("Hide grid","hideGrid");
 sld("Samples","samples",1,64,1);chk("Depth of field","dof");sld("Aperture","aperture",.005,.5,.005);sld("Focus distance","focus",.5,40,.1);sld("Denoise","denoise",0,3,1);chk("Transparent bg","trans");chk("Soft shadows","soft");
 const q=document.createElement("select");[1024,2048,4096].forEach(v=>q.add(new Option(v+"px",v)));q.value=R.shadowQ;q.onchange=()=>R.shadowQ=+q.value;row("Shadow quality",q);
 p.append(B("Focus on selected",()=>{if(!selObj)return toast("Select an object first");R.focus=+BX.cam.position.distanceTo(selObj.getWorldPosition(new THREE.Vector3())).toFixed(1);open()}),B("Apply shadows",shadowQ),document.createElement("br"),B("Render image",()=>{p.style.display="none";render().catch(e=>toast("Render failed: "+e.message)).finally(()=>{p.style.display=""})},"#ff8a3d"),B("Close",()=>p.remove()));
 p.append(Object.assign(document.createElement("div"),{textContent:"Uses the resolution and format above, and the Output tab's file name. Grid hiding applies only during rendering.",style:"color:#9aa1b2;margin-top:6px"}));document.body.append(p)}
MENUS.Add=(f=>()=>[...f(),SEP,mi("Render Settings…",open)])(MENUS.Add);
window.BXRender={open,render,settings:R};
})();
