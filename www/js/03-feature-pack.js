
/* ===== BlendX3D feature pack: Properties tabs, timeline + keyframes, workspaces, modifiers, render + compositing ===== */
(function(){
const T=f=>{try{f()}catch(e){console.error("pack: "+e.message)}};
const E=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e};
const S=window.ANI={start:1,end:250,step:1,fps:24,scale:1,fmt:"png",name:"blendx3d_render",rx:1920,ry:1080,pct:100,lock:0,color:"RGBA",q:90},ANIM=window.ANIM={};
let FIL="",rev=0,MK=[],shd="solid",last="";
const cur=()=>parseInt($("frame").value)||1,setF=f=>{$("frame").value=Math.min(S.end,Math.max(S.start,Math.round(f)))};
const pose=o=>[o.position.x,o.position.y,o.position.z,o.rotation.x,o.rotation.y,o.rotation.z,o.scale.x,o.scale.y,o.scale.z];
const note=t=>E("div",0,"<div style='padding:6px 8px;color:#8a8a8a'>"+t+"</div>");
const CSS="background:#2e2e32;color:#fff;border:0;border-radius:8px;padding:8px;font-size:15px;min-width:0;flex:1;width:100%;box-sizing:border-box";
const row=(h,l,el)=>{const r=E("div","fr","<label>"+l+"</label>");if(el.type!=="range")el.style.cssText+=";"+CSS;r.appendChild(el);h.appendChild(r);return el};
const num=(h,l,v,f)=>{const i=E("input");i.inputMode="decimal";i.value=+(+v).toFixed(4);i.onfocus=()=>i.select();i.onchange=()=>{const x=parseFloat(i.value);if(isNaN(x))i.value=v;else f(x)};return row(h,l,i)};
const sel=(h,l,o,v,f)=>{const s=E("select",0,o.map(x=>"<option>"+x+"</option>").join(""));s.value=v;s.onchange=()=>f(s.value);return row(h,l,s)};
const btn=(h,t,f)=>{const b=E("button","wbtn",t);b.type="button";b.onclick=f;h.appendChild(b);return b};
const chk=(h,t,v,f)=>{const l=E("label","ck","<input type=checkbox"+(v?" checked":"")+"> "+t);l.firstChild.onchange=e=>f(e.target.checked);h.appendChild(l)};
const AX=[["x","X"],["z","Y"],["y","Z"]];

/* ---- modifiers: Array + Mirror (live child meshes) ---- */
const MOD=o=>o.userData.mod||(o.userData.mod={a:{on:0,n:3,x:2.5,y:0,z:0},m:{x:0,y:0,z:0}});
window.applyMod=o=>{(o.userData.mc||[]).forEach(c=>o.remove(c));o.userData.mc=[];const m=o.userData.mod;if(!m||!o.isMesh)return;
  const P=[];for(let i=0;i<(m.a.on?m.a.n:1);i++)P.push([m.a.x*i,m.a.y*i,m.a.z*i]);
  const A=m.m.x?[1,-1]:[1],B=m.m.y?[1,-1]:[1],C=m.m.z?[1,-1]:[1];
  P.forEach((p,pi)=>A.forEach(a=>B.forEach(b=>C.forEach(c=>{if(!pi&&a===1&&b===1&&c===1)return;
    const q=new THREE.Mesh(o.geometry,o.material);q.raycast=()=>{};q.position.set(p[0]*a,p[1]*b,p[2]*c);q.scale.set(a,b,c);o.add(q);o.userData.mc.push(q)}))));dirty=true};

/* ---- viewport shading (Solid / Wire / Flat / X-ray) ---- */
function shade(m){objs.forEach(o=>{if(!o.isMesh)return;const u=o.userData,t=o.material;if(shd==="solid")Object.assign(u,{w0:t.wireframe,f0:t.flatShading,o0:t.opacity,t0:t.transparent});
  t.wireframe=m==="wire"?true:!!u.w0;t.flatShading=m==="flat"?true:!!u.f0;t.opacity=m==="xray"?.35:(u.o0===undefined?1:u.o0);t.transparent=m==="xray"?true:!!u.t0;t.needsUpdate=true});shd=m}

/* ---- compositing (live CSS filters, also baked into rendered images) ---- */
const COMP={b:1,c:1,s:1,h:0,bl:0};
const applyF=()=>{const id=COMP.b===1&&COMP.c===1&&COMP.s===1&&!COMP.h&&!COMP.bl;FIL=id?"":"brightness("+COMP.b+") contrast("+COMP.c+") saturate("+COMP.s+") hue-rotate("+COMP.h+"deg) blur("+COMP.bl+"px)";$("view").style.filter=FIL};
const rng=(h,l,k,mn,mx,st)=>{const i=E("input");i.type="range";i.min=mn;i.max=mx;i.step=st;i.value=COMP[k];i.oninput=()=>{COMP[k]=+i.value;applyF()};return row(h,l,i)};
const compCard=h=>{rng(h,"Exposure","b",.2,2.5,.05);rng(h,"Contrast","c",.5,2,.05);rng(h,"Color","s",0,2.5,.05);rng(h,"Hue","h",-180,180,5);rng(h,"Blur","bl",0,6,.5);btn(h,"Reset",()=>{Object.assign(COMP,{b:1,c:1,s:1,h:0,bl:0});applyF();showCard("Compositing",compCard)})};
const shadeCard=h=>sel(h,"Viewport",["solid","wire","flat","xray"],shd,shade);

/* ---- render image (uses Output settings + compositing filters) ---- */
const RES=()=>{const f=v=>Math.max(16,Math.min(8192,Math.round(v)));return[f(S.rx*S.pct/100),f(S.ry*S.pct/100)]};
function renderImage(){const r=BX.renderer,cam=BX.cam,c=$("view"),pr=r.getPixelRatio(),w=c.clientWidth,h=c.clientHeight,png=S.fmt==="png",mime=png?"image/png":"image/jpeg",[W,H]=RES(),ca=cam.aspect,pc=!!cam.isPerspectiveCamera,q=Math.max(.1,Math.min(1,S.q/100));
  try{r.setPixelRatio(1);r.setSize(W,H,false);if(pc){cam.aspect=W/H;cam.updateProjectionMatrix()}r.render(BX.scene,cam);
    const fin=b=>{if(!b)return toast("Render failed (size too large?)");dl(b,S.name+(png?".png":".jpg"));toast("Rendered "+W+" x "+H)};
    const f=[FIL,S.color==="BW"?"grayscale(1)":""].filter(Boolean).join(" ");
    if(f||S.color!=="RGBA"||!png){const t=E("canvas");t.width=W;t.height=H;const x=t.getContext("2d");
      if(S.color!=="RGBA"||!png){x.fillStyle="#000";x.fillRect(0,0,W,H)}
      if(f&&"filter" in CanvasRenderingContext2D.prototype)x.filter=f;else if(f)toast("Filters can't be baked on this browser");
      x.drawImage(c,0,0);t.toBlob(fin,mime,q)}
    else c.toBlob(fin,mime,q)
  }finally{r.setPixelRatio(pr);r.setSize(w,h,false);if(pc){cam.aspect=ca;cam.updateProjectionMatrix()}r.render(BX.scene,cam)}}

/* ---- animation: keyframes + timeline ---- */
const tl=E("div");tl.id="tl";document.body.appendChild(tl);
const X=f=>((f-S.start)/Math.max(1,S.end-S.start)*100)+"%";
function draw(){PD();const o=selObj,ks=o&&ANIM[o.name]?Object.keys(ANIM[o.name]):[];tl.innerHTML=ks.map(f=>"<i style='left:"+X(+f)+"'></i>").join("")+MK.map(f=>"<u style='left:"+X(f)+"'></u>").join("")+"<b style='left:"+X(cur())+"'></b>"}
function key(q){const o=selObj;if(!o)return q===true||toast("Select an object first");const k=ANIM[o.name]=ANIM[o.name]||{},f=cur(),old=k[f];k[f]=pose(o).map(v=>+v.toFixed(5)).concat(old&&old.length>9?old[9]:DI);if(q!==true){toast("Keyframe inserted @ "+f);rev++}dirty=true;AR++;draw()}
function unkey(all){const o=selObj;if(!o||!ANIM[o.name])return toast("No keyframes on this object");if(all)delete ANIM[o.name];else delete ANIM[o.name][cur()];toast(all?"Keyframes cleared":"Keyframe deleted");dirty=true;rev++;AR++;draw()}
let DI=0,AR=0,AUTO=0,LP="",PD=()=>{};
const IN=["Smooth","Linear","Constant","Ease In","Ease Out","Bounce","Elastic"];
const bo=t=>{const n=7.5625,d=2.75;return t<1/d?n*t*t:t<2/d?n*(t-=1.5/d)*t+.75:t<2.5/d?n*(t-=2.25/d)*t+.9375:n*(t-=2.625/d)*t+.984375};
const EZ=[t=>t*t*(3-2*t),t=>t,t=>0,t=>t*t,t=>1-(1-t)*(1-t),bo,t=>t<=0||t>=1?t:Math.pow(2,-10*t)*Math.sin((t*10-.75)*2.0944)+1];
const fr_=k=>Object.keys(k).map(Number).sort((a,b)=>a-b);
function smp(k,fr,f,i){return BXAnimationCore.sample(k,fr,f,i)}
function evalAt(f){window.BXConstraints?.restore();window.BXMorph?.evaluate(f);objs.forEach(o=>{const k=ANIM[o.name];if(!k)return;const fr=fr_(k);if(!fr.length)return;const v=[0,1,2,3,4,5,6,7,8].map(i=>smp(k,fr,f,i));o.position.set(v[0],v[1],v[2]);o.rotation.set(v[3],v[4],v[5]);o.scale.set(v[6],v[7],v[8])});window.BXNLA?.evaluate(f);window.BXConstraints?.evaluate()}
window.BXEvaluateFrame=evalAt;
T(()=>{
  const scrub=e=>{const r=tl.getBoundingClientRect();setF(S.start+(e.clientX-r.left)/r.width*(S.end-S.start))};
  tl.onpointerdown=e=>{tl.setPointerCapture(e.pointerId);scrub(e);tl.onpointermove=scrub};tl.onpointerup=tl.onpointercancel=()=>{tl.onpointermove=null};
  let lf=-1,ls="",lA=-1;(function tick(){const f=cur(),sg=f+"|"+(selObj?selObj.name:"")+"|"+rev+"|"+AR+"|"+JSON.stringify(ANIM).length+"|"+S.start+"|"+S.end+"|"+MK.length;
    if(f!==lf||AR!==lA){lf=f;lA=AR;evalAt(f);LP=selObj?selObj.uuid+pose(selObj).join():"";if(selBox&&selBox.update)selBox.update();if(selObj)refresh()}else if(AUTO&&selObj&&!window.BXSequenceBusy){const p=selObj.uuid+pose(selObj).join();if(p!==LP){const same=LP.startsWith(selObj.uuid);LP=p;if(same)key(true)}}
    if(sg!==ls){ls=sg;draw()}requestAnimationFrame(tick)})();
  addEventListener("keydown",e=>{if(/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)||e.ctrlKey||e.metaKey||e.altKey)return;if(e.key==="i"||e.key==="I")key()});
});

/* ---- Animator: dope sheet + graph editor ---- */
T(()=>{
const LOGO=id=>'<svg viewBox="0 0 24 24" style="width:22px;height:22px;flex:none"><defs><mask id="mk'+id+'"><rect width="24" height="24" fill="#fff"/><circle cx="14.6" cy="9.4" r="6.3" fill="#000"/></mask></defs><rect x="1" y="1" width="22" height="22" rx="4.5" fill="#b266ff"/><rect x="3" y="3" width="18" height="18" rx="3" fill="#191846"/><circle cx="11.4" cy="12.6" r="6.7" fill="#d27cff" mask="url(#mk'+id+')"/><circle cx="9" cy="14.5" r="1.1" fill="#8d5ae0" mask="url(#mk'+id+')"/><circle cx="12.2" cy="17" r="1.3" fill="#8d5ae0" mask="url(#mk'+id+')"/></svg>';
window.ANIM_LOGO=LOGO;
const P=E("div");P.id="anim";P.className="moon";P.innerHTML="<div class='mt'>"+LOGO("t")+"<span>Untitled * - BlendX3D Animator</span><b id='mtx'>\u2715</b></div><div class='mm'></div><div id='ah'></div><canvas id='ac'></canvas>";document.body.appendChild(P);
const H=P.querySelector("#ah"),C=P.lastChild,cx=C.getContext("2d"),RD=E("div","rd");RD.id="mrd";
const THEMES={"Moon Purple":{t1:"#8a3be0",t2:"#6f27c4",bd:"#9b4dff",mm:"#2a0f55",ah:"#1d0a3b",btn:"#3a1b78",btnb:"#5a2fb0",on:"#8a3be0",bg:"#14062b",grid:"#2c1658",lab:"#1e0c3d",ruler:"#1e0c3d",rtx:"#cdb7ff",ltx:"#d9c9ff",key:"#8d4dd8",ksel:"#ffd400",sel:"#a8a800",selt:"#111111",head:"#e8e000",bar1:"#7b3fd0",bar2:"#a8a800",hold:"rgba(160,110,255,.38)",rsel:"rgba(168,168,0,.10)"},
 "Midnight Blue":{t1:"#2f6fe0",t2:"#2455b8",bd:"#4d86e0",mm:"#0f2a55",ah:"#0a1c3b",btn:"#1b3d78",btnb:"#2f5fb0",on:"#2f6fe0",bg:"#071428",grid:"#16305a",lab:"#0c1f3d",ruler:"#0c1f3d",rtx:"#b7d0ff",ltx:"#c9dcff",key:"#4d86e0",ksel:"#ffd400",sel:"#c07a10",selt:"#111111",head:"#ffb020",bar1:"#2f6fe0",bar2:"#c07a10",hold:"rgba(77,134,224,.38)",rsel:"rgba(192,122,16,.10)"},
 "Charcoal":{t1:"#5a5a5a",t2:"#3e3e3e",bd:"#6a6a6a",mm:"#2a2a2a",ah:"#252525",btn:"#3a3a3a",btnb:"#555555",on:"#4772b3",bg:"#1b1b1f",grid:"#2a2a30",lab:"#232328",ruler:"#232328",rtx:"#8a8a92",ltx:"#d0d0d6",key:"#f0d060",ksel:"#ff9a1f",sel:"#4772b3",selt:"#ffffff",head:"#4d86e0",bar1:"#666666",bar2:"#4772b3",hold:"rgba(240,208,96,.35)",rsel:"rgba(70,100,140,.35)"}};
let TH=THEMES["Moon Purple"];
function applyTheme(n){TH=THEMES[n]||TH;for(const k in TH)P.style.setProperty("--m"+k,TH[k]);PD()}
applyTheme("Moon Purple");
function eye(x,y,on,col){cx.save();cx.strokeStyle=col;cx.lineWidth=1.6;cx.beginPath();cx.ellipse(x,y,6,3.6,0,0,6.3);cx.stroke();if(on){cx.fillStyle=col;cx.beginPath();cx.arc(x,y,1.9,0,6.3);cx.fill()}else{cx.beginPath();cx.moveTo(x-6,y+4);cx.lineTo(x+6,y-4);cx.stroke()}cx.restore()}
let mode="dope",MULTI=0,SK=new Set(),CB=[],GV={l:1,r:1,s:1},V={a:0,b:100},W=300,Hh=150,sy=0,dr=null,GR=null,pz=null;const PTR=new Map();
const G=118,RH=22,ROW=26,K=(n,f)=>n+"\t"+f,pf=s=>{const i=s.lastIndexOf("\t");return[s.slice(0,i),+s.slice(i+1)]};
const px=f=>G+(f-V.a)/(V.b-V.a)*(W-G),fx=x=>V.a+(x-G)/(W-G)*(V.b-V.a);
const CL=["#e0575a","#5b8fe8","#6cc46e"],UF=[1,1,1,57.2958,57.2958,57.2958,1,1,1];
const chs=()=>[0,1,2,3,4,5,6,7,8].filter(i=>GV["lrs"[i/3|0]]);
const rows=()=>{const r=objs.filter(o=>ANIM[o.name]&&Object.keys(ANIM[o.name]).length);if(selObj&&!r.includes(selObj))r.push(selObj);return r};
const rowAt=y=>Math.floor((y-RH+sy)/ROW);
const bump2=()=>{dirty=true;AR++};
function dope(w,h){cx.save();cx.beginPath();cx.rect(0,RH,w,h-RH-16);cx.clip();
  rows().forEach((o,i)=>{const y=RH+i*ROW-sy;if(y>h||y+ROW<RH)return;const s=o===selObj;
    cx.fillStyle=s?TH.rsel:(i%2?"rgba(255,255,255,.03)":"rgba(0,0,0,0)");cx.fillRect(0,y,w,ROW);
    {const A=ANIM[o.name]||{},fl=fr_(A);if(s&&fl.length>1){cx.fillStyle=TH.sel;cx.fillRect(px(fl[0]),y+ROW/2-1,px(fl[fl.length-1])-px(fl[0]),2)}for(let j=1;j<fl.length;j++){const a=A[fl[j-1]],b=A[fl[j]];if(a.slice(0,9).every((v,q)=>Math.abs(v-b[q])<1e-4)){cx.fillStyle=TH.hold;cx.fillRect(px(fl[j-1]),y+ROW/2-2,px(fl[j])-px(fl[j-1]),4)}}}
fr_(ANIM[o.name]||{}).forEach(f=>{const x=px(f),yy=y+ROW/2;const on=SK.has(K(o.name,f));cx.fillStyle=on?TH.ksel:TH.key;cx.fillRect(x-3.5,yy-3.5,7,7);if(on){cx.strokeStyle="#fff";cx.lineWidth=1;cx.strokeRect(x-3.5,yy-3.5,7,7)}});
    cx.fillStyle=s?TH.sel:TH.lab;cx.fillRect(0,y,G,ROW);cx.fillStyle=s?"#443d00":TH.key;cx.beginPath();cx.moveTo(6,y+ROW/2-3);cx.lineTo(14,y+ROW/2-3);cx.lineTo(10,y+ROW/2+4);cx.closePath();cx.fill();cx.fillStyle=s?TH.selt:TH.ltx;cx.save();cx.beginPath();cx.rect(0,y,G-28,ROW);cx.clip();cx.fillText(o.name,19,y+ROW/2);cx.restore();eye(G-14,y+ROW/2,o.visible!==false,s?TH.selt:TH.ltx)});
  cx.restore()}
function graph(w,h){const o=selObj,k=o&&ANIM[o.name];GR=null;
  if(!k||!Object.keys(k).length){cx.fillStyle="#8a8a92";cx.fillText("Select an object, then tap Key",G+8,RH+18);return}
  const fr=fr_(k),ch=chs();let mn=1e9,mx=-1e9;ch.forEach(i=>fr.forEach(f=>{const v=k[f][i]*UF[i];if(v<mn)mn=v;if(v>mx)mx=v}));
  if(!ch.length||mx-mn<1e-6){const c=ch.length?mn:0;mn=c-1;mx=c+1}const pd=(mx-mn)*.15;mn-=pd;mx+=pd;if(dr&&dr.lock){mn=dr.lock.mn;mx=dr.lock.mx}
  const hh=h-RH-32,vy=v=>RH+8+(1-(v-mn)/(mx-mn))*hh;GR={mn,mx,hh,vy,k,fr};
  cx.save();cx.beginPath();cx.rect(G,RH,w-G,h-RH-16);cx.clip();cx.lineWidth=1;
  for(let i=0;i<=4;i++){const y=vy(mn+(mx-mn)*i/4);cx.strokeStyle=TH.grid;cx.beginPath();cx.moveTo(G,y);cx.lineTo(w,y);cx.stroke()}
  ch.forEach(i=>{cx.strokeStyle=CL[i%3];cx.lineWidth=1.6;cx.setLineDash(i<3?[]:i<6?[6,3]:[2,3]);cx.beginPath();const n=Math.max(20,Math.ceil((w-G)/3));
    for(let j=0;j<=n;j++){const f=V.a+(V.b-V.a)*j/n,x=px(f),y=vy(smp(k,fr,f,i)*UF[i]);j?cx.lineTo(x,y):cx.moveTo(x,y)}cx.stroke();cx.setLineDash([]);cx.lineWidth=1;
    fr.forEach(f=>{const on=SK.has(K(o.name,f));cx.fillStyle=on?"#ff9a1f":CL[i%3];cx.strokeStyle=on?"#fff":"#111";cx.beginPath();cx.arc(px(f),vy(k[f][i]*UF[i]),on?5:4,0,6.3);cx.fill();cx.stroke()})});
  cx.restore();cx.fillStyle=TH.lab;cx.fillRect(0,RH,G,h-RH-16);cx.fillStyle=TH.rtx;
  for(let i=0;i<=4;i++){const v=mn+(mx-mn)*i/4;cx.fillText(v.toFixed(mx-mn>20?0:2),4,Math.min(h-22,Math.max(RH+6,vy(v))))}}
PD=()=>{if(P.style.display!=="block")return;
  RD.textContent=(selObj&&ANIM[selObj.name]?Object.keys(ANIM[selObj.name]).length:0)+" KEYFRAMES | "+(S.fps||60)+" FPS";
  const d=Math.min(2,devicePixelRatio||1),w=C.clientWidth,h=C.clientHeight;if(C.width!==Math.round(w*d)||C.height!==Math.round(h*d)){C.width=Math.round(w*d);C.height=Math.round(h*d)}
  W=w;Hh=h;cx.setTransform(d,0,0,d,0,0);cx.fillStyle=TH.bg;cx.fillRect(0,0,w,h);cx.fillStyle=TH.ruler;cx.fillRect(0,0,w,RH);cx.font="11px system-ui,sans-serif";cx.textBaseline="middle";cx.lineWidth=1;
  const step=[1,2,5,10,20,25,50,100,250].find(s=>s*(w-G)/(V.b-V.a)>=34)||250;
  for(let f=Math.ceil(V.a/step)*step;f<=V.b;f+=step){const x=px(f);cx.strokeStyle=TH.grid;cx.beginPath();cx.moveTo(x,RH);cx.lineTo(x,h);cx.stroke();cx.fillStyle=TH.rtx;cx.fillText(f,x+3,RH/2)}
  cx.fillStyle="rgba(0,0,0,.35)";if(px(S.start)>G)cx.fillRect(G,RH,px(S.start)-G,h);if(px(S.end)<w)cx.fillRect(px(S.end),RH,w-px(S.end),h);
  mode==="dope"?dope(w,h):graph(w,h);
  {const ta=Math.min(V.a,S.start),tb=Math.max(V.b,S.end),sx=f=>G+(f-ta)/Math.max(1,tb-ta)*(w-G-8);
    cx.fillStyle=TH.lab;cx.fillRect(0,h-16,w,16);cx.fillStyle=TH.bar1;cx.fillRect(sx(V.a),h-14,Math.max(6,sx(V.b)-sx(V.a)),5);cx.fillStyle=TH.bar2;cx.fillRect(sx(S.start),h-7,Math.max(4,sx(S.end)-sx(S.start)),5);
    cx.fillStyle=TH.ltx;cx.textAlign="center";cx.fillText("\u2212",10,h-8);cx.fillText("+",G-12,h-8);cx.textAlign="left";cx.fillStyle=TH.grid;cx.fillRect(22,h-9,G-44,2);cx.fillStyle=TH.key;cx.fillRect(G/2-3,h-12,6,8)}
  MK.forEach(m=>{const x=px(m);cx.fillStyle="#ea7600";cx.beginPath();cx.moveTo(x-4,h-16);cx.lineTo(x+4,h-16);cx.lineTo(x,h-24);cx.fill()});
  const x=px(cur());cx.fillStyle=TH.head;cx.fillRect(x-1,0,2,h-16);cx.fillRect(x-13,1,26,RH-3);cx.fillStyle="#111";cx.textAlign="center";cx.fillText(cur(),x,RH/2);cx.textAlign="left";
  if(dr&&dr.t==="box"&&dr.m&&dr.cur){const bx=Math.min(dr.x,dr.cur[0]),by=Math.min(dr.y,dr.cur[1]),bw=Math.abs(dr.cur[0]-dr.x),bh=Math.abs(dr.cur[1]-dr.y);cx.fillStyle="rgba(77,134,224,.18)";cx.strokeStyle="#4d86e0";cx.fillRect(bx,by,bw,bh);cx.strokeRect(bx,by,bw,bh)}};
function pick(x,y){if(x<G)return null;let b=null,bd=1e9;
  if(mode==="dope"){const o=rows()[rowAt(y)];if(!o||!ANIM[o.name])return null;fr_(ANIM[o.name]).forEach(f=>{const d=Math.abs(px(f)-x);if(d<14&&d<bd){bd=d;b={s:K(o.name,f),o}}});return b}
  if(!GR)return null;GR.fr.forEach(f=>chs().forEach(i=>{const d=Math.hypot(px(f)-x,GR.vy(GR.k[f][i]*UF[i])-y);if(d<18&&d<bd){bd=d;b={s:K(selObj.name,f),o:selObj,ch:i}}}));return b}
function moveKeys(df,dv){const it=dr.it;df=Math.max(df,1-Math.min(...it.map(t=>t.f)));
  const occupied=new Set([...SK]);if(it.some(t=>ANIM[t.n]?.[t.f+df]&&!occupied.has(K(t.n,t.f+df))))return;
  SK.forEach(s=>{const[n,f]=pf(s);if(ANIM[n])delete ANIM[n][f]});SK=new Set();
  it.forEach(t=>{const a=t.a.slice();if(dr.ch!=null&&dv)a[dr.ch]=+(a[dr.ch]+dv/UF[dr.ch]).toFixed(5);const nf=t.f+df;(ANIM[t.n]=ANIM[t.n]||{})[nf]=a;SK.add(K(t.n,nf))});bump2()}
const pos=e=>{const r=C.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
function keysIn(x1,y1,x2,y2){const a=Math.min(x1,x2),b=Math.max(x1,x2),c=Math.min(y1,y2),d=Math.max(y1,y2);
  if(mode==="dope"){rows().forEach((o,i)=>{const yy=RH+i*ROW-sy+ROW/2;if(yy<c||yy>d)return;fr_(ANIM[o.name]||{}).forEach(f=>{const x=px(f);if(x>=a&&x<=b)SK.add(K(o.name,f))})})}
  else if(GR&&selObj){GR.fr.forEach(f=>{const x=px(f);if(x<a||x>b)return;if(chs().some(i=>{const y=GR.vy(GR.k[f][i]*UF[i]);return y>=c&&y<=d}))SK.add(K(selObj.name,f))})}
  if(SK.size)toast(SK.size+" key(s) selected")}
function selAll(){SK=new Set();(mode==="dope"?rows():selObj?[selObj]:[]).forEach(o=>fr_(ANIM[o.name]||{}).forEach(f=>SK.add(K(o.name,f))));toast(SK.size+" key(s) selected");PD()}
function flip(){if(SK.size<2)return toast("Select 2+ keyframes");const l=[...SK].map(pf),mn=Math.min(...l.map(t=>t[1])),mx=Math.max(...l.map(t=>t[1])),it=l.map(([n,f])=>({n,f,a:ANIM[n][f].slice()}));
  it.forEach(t=>delete ANIM[t.n][t.f]);SK=new Set();it.forEach(t=>{const nf=mn+mx-t.f;ANIM[t.n][nf]=t.a;SK.add(K(t.n,nf))});toast("Keys reversed");rev++;bump2();PD()}
function setRange(){if(SK.size<2)return toast("Select 2+ keyframes");const f=[...SK].map(q=>pf(q)[1]);S.start=Math.max(1,Math.min(...f));S.end=Math.max(S.start+1,Math.max(...f));toast("Range "+S.start+" - "+S.end);bump2();PD()}
C.onpointerdown=e=>{C.setPointerCapture(e.pointerId);PTR.set(e.pointerId,pos(e));if(PTR.size===2){dr=null;const[p,q]=[...PTR.values()];pz={d:Math.hypot(p[0]-q[0],p[1]-q[1])||1,c:fx((p[0]+q[0])/2),a:V.a,b:V.b};PD();return}if(PTR.size>2)return;const[x,y]=pos(e);dr={x,y,m:0,t:"pan",a:V.a,b:V.b,sy};if(y>Hh-16&&x<G){dr=null;zoom(x<G/2?1.4:1/1.4);PD();return}
  if(y<RH){dr.t="scrub";setF(Math.round(fx(x)));PD();return}
  const hit=pick(x,y);
  if(hit){if(MULTI){if(SK.has(hit.s))dr.tog=hit.s;else SK.add(hit.s)}else if(!SK.has(hit.s)){SK.clear();SK.add(hit.s)}
    dr.t="key";dr.ch=hit.ch;dr.it=[...SK].map(s=>{const[n,f]=pf(s);return{n,f,a:ANIM[n][f].slice()}});if(GR&&hit.ch!=null)dr.lock={mn:GR.mn,mx:GR.mx};
    const[n,f]=pf(hit.s),a=ANIM[n][f];isel.value=IN[a.length>9?a[9]:1];if(hit.o!==selObj)select(hit.o)}
  else if(mode==="dope"&&x<G){const o=rows()[rowAt(y)];if(o){if(x>G-26){o.visible=!o.visible;if(selBox&&o===selObj)selBox.visible=o.visible;buildTree();dirty=true;AR++}else select(o)}}
  else if(MULTI&&x>=G)dr.t="box";
  PD()};
C.onpointermove=e=>{if(PTR.has(e.pointerId))PTR.set(e.pointerId,pos(e));if(pz&&PTR.size>=2){const[p,q]=[...PTR.values()],d=Math.hypot(p[0]-q[0],p[1]-q[1])||1,mid=(p[0]+q[0])/2,span=Math.max(6,(pz.b-pz.a)*pz.d/d);V.a=pz.c-(mid-G)/(W-G)*span;V.b=V.a+span;PD();return}if(!dr)return;const[x,y]=pos(e),dx=x-dr.x,dy=y-dr.y;if(Math.abs(dx)+Math.abs(dy)>5)dr.m=1;
  if(dr.t==="scrub")setF(Math.round(fx(x)));
  else if(dr.t==="box"){if(dr.m)dr.cur=[x,y]}
  else if(dr.t==="pan"&&dr.m){const df=-dx/(W-G)*(dr.b-dr.a);V.a=dr.a+df;V.b=dr.b+df;sy=Math.max(0,dr.sy-dy)}
  else if(dr.t==="key"&&dr.m)moveKeys(Math.round(dx/((W-G)/(V.b-V.a))),dr.lock&&GR?-dy/GR.hh*(dr.lock.mx-dr.lock.mn):0);
  PD()};
C.onpointerup=C.onpointercancel=e=>{PTR.delete(e.pointerId);if(pz){if(PTR.size<2)pz=null;dr=null;PD();return}if(dr){if(dr.t==="box"&&dr.m&&dr.cur)keysIn(dr.x,dr.y,dr.cur[0],dr.cur[1]);if(dr.t==="key"&&!dr.m&&dr.tog)SK.delete(dr.tog);else if(dr.t==="pan"&&!dr.m&&!MULTI)SK.clear()}dr=null;PD()};
C.addEventListener("wheel",e=>{e.preventDefault();const[x]=pos(e),c=fx(Math.max(G,x)),z=e.deltaY>0?1.15:1/1.15;V.a=c-(c-V.a)*z;V.b=c+(V.b-c)*z;PD()},{passive:false});
function delSel(){if(!SK.size)return unkey(0);SK.forEach(s=>{const[n,f]=pf(s);if(ANIM[n]){delete ANIM[n][f];if(!Object.keys(ANIM[n]).length)delete ANIM[n]}});SK.clear();toast("Keyframes deleted");rev++;bump2()}
function setInterp(c){DI=c;const t=SK.size?[...SK]:(selObj&&ANIM[selObj.name]&&ANIM[selObj.name][cur()]?[K(selObj.name,cur())]:[]);
  t.forEach(s=>{const[n,f]=pf(s);if(ANIM[n]&&ANIM[n][f])ANIM[n][f][9]=c});toast((t.length?t.length+" key(s): ":"New keys: ")+IN[c]);bump2()}
function copy(){if(!SK.size)return toast("Select keyframes first");const l=[...SK].map(pf),m=Math.min(...l.map(t=>t[1]));CB=l.map(([n,f])=>({n,r:f-m,a:ANIM[n][f].slice()}));toast(CB.length+" key(s) copied")}
function paste(){if(!CB.length)return toast("Nothing copied");SK=new Set();CB.forEach(t=>{if(!objs.some(o=>o.name===t.n))return;const f=cur()+t.r;(ANIM[t.n]=ANIM[t.n]||{})[f]=t.a.slice();SK.add(K(t.n,f))});toast("Pasted @ "+cur());bump2()}
function jump(d){if(!selObj||!ANIM[selObj.name])return toast("No keyframes on this object");const ks=fr_(ANIM[selObj.name]),t=d>0?ks.find(x=>x>cur()):[...ks].reverse().find(x=>x<cur());if(t!=null)setF(t);else toast("No more keyframes")}
function fit(){const fs=[];objs.forEach(o=>ANIM[o.name]&&fs.push(...Object.keys(ANIM[o.name]).map(Number)));let a=S.start,b=S.end;if(fs.length>1){a=Math.min(...fs);b=Math.max(...fs)}if(b-a<10)b=a+10;const p=(b-a)*.06+1;V.a=a-p;V.b=b+p;PD()}
function zoom(z){const c=cur();V.a=c-(c-V.a)*z;V.b=c+(V.b-c)*z;if(V.b-V.a<6)V.b=V.a+6;PD()}
const show=v=>{P.style.display=v?"block":"none";document.body.classList.toggle("anim",!!v);if(v)fit();PD()};
const ab=(t,f,c)=>{const b=E("button","ab"+(c?" "+c:""),t);b.type="button";b.onclick=f;H.appendChild(b);return b};
ab("\u23EE",()=>setF(S.start));ab("\u25B6 Play",()=>$("play").click());
const bm=ab("Dope Sheet",()=>setMode(mode==="dope"?"graph":"dope"),"on");
ab("+ Key",()=>key());ab("\u2715 Del",delSel);
const isel=E("select");isel.innerHTML=IN.map(x=>"<option>"+x+"</option>").join("");isel.onchange=()=>setInterp(IN.indexOf(isel.value));H.appendChild(isel);
const ba=ab("\u25CF Auto",()=>setAuto(!AUTO),"rec");
const bu=ab("Multi",()=>setMulti(!MULTI));
ab("\u22EF",e=>{e.stopPropagation();openMenu(e.currentTarget,MORE())});
H.appendChild(RD);
const setAuto=v=>{AUTO=v?1:0;ba.classList.toggle("on",!!AUTO);toast("Auto-key "+(AUTO?"on":"off"))};
const setMulti=v=>{MULTI=v?1:0;bu.classList.toggle("on",!!MULTI)};
const setMode=m=>{mode=m;bm.textContent=mode==="dope"?"Dope Sheet":"Graph Editor";PD()};
const zin=()=>zoom(1/1.4),zout=()=>zoom(1.4);
const chm=()=>[["l","Location"],["r","Rotation"],["s","Scale"]].map(([k,t])=>mi(t+" Channels",()=>{GV[k]^=1;PD()},!!GV[k]));
const MORE=()=>[mi("Copy  (Ctrl+C)",copy),mi("Paste  (Ctrl+V)",paste),mi("Select All  (Ctrl+A)",selAll),mi("Reverse Keys",flip),mi("Set Range from Keys",setRange),SEP,mi("Previous Keyframe",()=>jump(-1)),mi("Next Keyframe",()=>jump(1)),SEP,...chm(),SEP,mi("Zoom In",zin),mi("Zoom Out",zout),mi("Fit Timeline",fit)];
const MENU={
 File:()=>[mi("Clear Object Keys",()=>unkey(1)),mi("Clear All Animation",()=>{Object.keys(ANIM).forEach(k=>delete ANIM[k]);SK.clear();toast("All animation cleared");rev++;bump2();PD()}),SEP,mi("Close Animator",()=>show(0))],
 Edit:()=>[mi("Undo",()=>undo()),mi("Redo",()=>redo()),SEP,mi("Copy  (Ctrl+C)",copy),mi("Paste  (Ctrl+V)",paste),mi("Select All  (Ctrl+A)",selAll),mi("Delete Keys",delSel)],
 Item:()=>[mi("Previous Object",()=>cycle(-1)),mi("Next Object",()=>cycle(1)),SEP,mi("Toggle Visibility",()=>withSel(o=>{o.visible=!o.visible;if(selBox)selBox.visible=o.visible;buildTree();PD()}))],
 Keyframe:()=>[mi("Insert Keyframe  (I)",()=>key()),mi("Delete Keyframes",delSel),mi("Clear Object Keys",()=>unkey(1)),mi("Reverse Keys",flip),SEP,...IN.map((x,i)=>mi("Interpolation: "+x,()=>setInterp(i))),SEP,mi("Previous Keyframe",()=>jump(-1)),mi("Next Keyframe",()=>jump(1))],
 Frame:()=>[mi("Jump to Start",()=>setF(S.start)),mi("Jump to End",()=>setF(S.end)),mi("Next Frame",()=>setF(cur()+(S.step||1))),mi("Previous Frame",()=>setF(cur()-(S.step||1))),SEP,mi("Set Range from Keys",setRange),mi("Fit Timeline",fit),mi("Zoom In",zin),mi("Zoom Out",zout)],
 Camera:()=>[mi("Frame Selected",()=>BX.frameSel()),mi("Reset View",()=>{BX.s.target.set(0,0,0);BX.s.r=11.3;BX.s.theta=.816;BX.s.phi=1.115})],
 Options:()=>[mi("Reset Window Position",()=>window.resetPos()),SEP,mi("Auto-Key",()=>setAuto(!AUTO),!!AUTO),mi("Multi-Select",()=>setMulti(!MULTI),!!MULTI),mi(mode==="dope"?"Switch to Graph Editor":"Switch to Dope Sheet",()=>setMode(mode==="dope"?"graph":"dope")),SEP,...chm()],
 Theme:()=>Object.keys(THEMES).map(n=>mi(n,()=>applyTheme(n),TH===THEMES[n]))};
{const MM=P.querySelector(".mm");Object.keys(MENU).forEach(n=>{const u=document.createElement("u");u.textContent=n;if(n==="Theme")u.className="th";u.onclick=e=>{e.stopPropagation();openMenu(u,MENU[n]())};MM.appendChild(u)})}
P.querySelector("#mtx").onclick=()=>show(0);
{const T=P.querySelector(".mt");let d=null,moved=false;
  const clamp=()=>{if(!P.style.top)return;const r=P.getBoundingClientRect(),x=Math.min(innerWidth-60,Math.max(60-r.width,r.left)),y=Math.min(innerHeight-30,Math.max(0,r.top));P.style.left=x+"px";P.style.top=y+"px"};
  T.onpointerdown=e=>{if(e.target.id==="mtx")return;const r=P.getBoundingClientRect();
    P.style.width=r.width+"px";P.style.height=r.height+"px";P.style.left=r.left+"px";P.style.top=r.top+"px";P.style.right="auto";P.style.bottom="auto";
    d={x:e.clientX-r.left,y:e.clientY-r.top};moved=false;T.setPointerCapture(e.pointerId);T.style.cursor="grabbing";e.preventDefault()};
  T.onpointermove=e=>{if(!d)return;moved=true;const r=P.getBoundingClientRect();
    P.style.left=Math.min(innerWidth-60,Math.max(60-r.width,e.clientX-d.x))+"px";P.style.top=Math.min(innerHeight-30,Math.max(0,e.clientY-d.y))+"px";PD()};
  T.onpointerup=T.onpointercancel=()=>{d=null;T.style.cursor="";PD()};
  let lt=0;T.addEventListener("pointerup",e=>{if(e.target.id==="mtx"||moved)return;const n=performance.now();if(n-lt<350){resetPos();lt=0}else lt=n});
  window.resetPos=()=>{["left","top","right","bottom","width","height"].forEach(k=>P.style[k]="");PD()};
  addEventListener("resize",()=>{clamp();PD()})}
addEventListener("keydown",e=>{if(P.style.display==="block"&&SK.size&&(e.key==="Delete"||e.key==="Backspace")&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){e.preventDefault();e.stopImmediatePropagation();delSel()}},true);
addEventListener("keydown",e=>{if(P.style.display!=="block"||!(e.ctrlKey||e.metaKey)||/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))return;const k=e.key.toLowerCase();if(k==="a"||k==="c"||k==="v"){e.preventDefault();e.stopImmediatePropagation();k==="a"?selAll():k==="c"?copy():paste()}},true);
window.BXRefreshAnimation=()=>{AR++;SK.clear();PD()};
window.ANIMUI={show,toggle:()=>show(P.style.display!=="block")};
});

/* ---- bottom-bar menus: Playback / Keying / View / Marker ---- */
T(()=>{
  const BM={Playback:()=>[mi("Play / Pause",()=>$("play").click()),mi("Jump to Start",()=>setF(S.start)),mi("Jump to End",()=>setF(S.end)),mi("Next Frame",()=>setF(cur()+(S.step||1))),mi("Previous Frame",()=>setF(cur()-(S.step||1)))],
    Keying:()=>[mi("Animator Panel",()=>ANIMUI.toggle()),mi("Insert Keyframe  (I)",key),mi("Delete Keyframe",()=>unkey(0)),mi("Clear Keyframes",()=>unkey(1))],
    Marker:()=>[mi("Add Marker",()=>{if(!MK.includes(cur()))MK.push(cur());MK.sort((a,b)=>a-b);toast("Marker @ "+cur())}),
      mi("Next Marker",()=>{const n=MK.find(m=>m>cur());if(n)setF(n);else toast("No next marker")}),
      mi("Previous Marker",()=>{const p=[...MK].reverse().find(m=>m<cur());if(p)setF(p);else toast("No previous marker")}),
      mi("Clear Markers",()=>{MK=[];toast("Markers cleared")})],
    View:()=>MENUS.View()};
  document.querySelectorAll("#bottom .mn").forEach(b=>{const k=b.textContent.trim();if(BM[k])b.onclick=e=>{e.stopPropagation();const open=menuEl.style.display==="block"&&menuEl._a===b;menuEl._a=b;if(open)menuEl.style.display="none";else openMenu(b,BM[k]())}});
  MENUS.Render=(f=>()=>[mi("Render Image",renderImage),...f()])(MENUS.Render);
});

/* ---- Properties tabs: Tool / Render / Output / Scene / Modifiers / Data ---- */

/* ---- Output tab (Blender style): collapsible Format / Frame Range / Output panels ---- */
const OPN={fmt:1,rng:1,out:1};
const CHV='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>';
const pan=(h,k,t,f)=>{const w=E("div","opn"),hd=E("div","oph"+(OPN[k]?" on":""),CHV+"<span>"+t+"</span>");hd.onclick=()=>{OPN[k]=!OPN[k];last="";build()};w.appendChild(hd);if(OPN[k]){const b=E("div","opb");f(b);w.appendChild(b)}h.appendChild(w)};
const seg=(h,l,o,v,f)=>{const r=E("div","fr"),g=E("div","sg");r.innerHTML="<label>"+l+"</label>";o.forEach(x=>{const b=E("button",x===v?"on":"",x);b.type="button";b.onclick=()=>{f(x);last="";build()};g.appendChild(b)});r.appendChild(g);h.appendChild(r)};
const PRE=[["HD 1280 x 720",1280,720],["Full HD 1920 x 1080",1920,1080],["2K 2560 x 1440",2560,1440],["4K 3840 x 2160",3840,2160],["Square 1080 x 1080",1080,1080],["Portrait 1080 x 1920",1080,1920],["Thumbnail 512 x 512",512,512]];
const outTab=h=>{
  btn(h,"Render Image",renderImage).classList.add("rbig");
  pan(h,"fmt","Format",b=>{
    const p=sel(b,"Preset",["Custom"].concat(PRE.map(x=>x[0])).concat(["Fit viewport"]),(PRE.find(x=>x[1]===S.rx&&x[2]===S.ry)||["Custom"])[0],v=>{
      const x=PRE.find(y=>y[0]===v);if(x){S.rx=x[1];S.ry=x[2]}else if(v==="Fit viewport"){const pr=BX.renderer.getPixelRatio();S.rx=Math.round(innerWidth*pr);S.ry=Math.round(innerHeight*pr)}S.pct=100;bump()});
    const clampR=v=>Math.max(16,Math.min(8192,Math.round(v)));
    num(b,"Resolution X",S.rx,v=>{const o=S.rx;S.rx=clampR(v);if(S.lock)S.ry=clampR(S.ry*S.rx/o);bump()});
    num(b,"Y",S.ry,v=>{const o=S.ry;S.ry=clampR(v);if(S.lock)S.rx=clampR(S.rx*S.ry/o);bump()});
    const pc=row(b,"%",(()=>{const i=E("input");i.type="range";i.min=10;i.max=400;i.step=5;i.value=S.pct;i.oninput=()=>{S.pct=+i.value;const n=b.querySelector(".pv");if(n)n.textContent=S.pct+"%";const m=b.querySelector(".rs");if(m){const[W,H]=RES();m.textContent=W+" x "+H+" px"}};i.onchange=()=>bump();return i})());
    pc.parentNode.insertBefore(E("span","pv",S.pct+"%"),pc);
    chk(b,"Lock aspect ratio",S.lock,v=>{S.lock=v?1:0});
    const[W,H]=RES();const n=note(W+" x "+H+" px  \u00b7  "+(W*H/1e6).toFixed(1)+" MP");n.firstChild.className="rs";b.appendChild(n);
    num(b,"Frame Rate",S.fps,v=>{S.fps=Math.max(1,Math.min(120,v));bump()})});
  pan(h,"rng","Frame Range",b=>{
    num(b,"Frame Start",S.start,v=>{S.start=Math.max(1,v|0);if(S.end<=S.start)S.end=S.start+1;bump()});
    num(b,"End",S.end,v=>{S.end=Math.max(S.start+1,v|0);bump()});
    num(b,"Step",S.step,v=>{S.step=Math.max(1,Math.min(100,v|0));bump()})});
  pan(h,"out","Output",b=>{
    const n=E("input");n.value=S.name;n.onchange=()=>{S.name=n.value.trim().replace(/[\\/:*?"<>|]+/g,"_")||"render"};row(b,"File Name",n);
    seg(b,"File Format",["png","jpg"],S.fmt,v=>{S.fmt=v});
    seg(b,"Color",["BW","RGB","RGBA"],S.fmt==="jpg"&&S.color==="RGBA"?"RGB":S.color,v=>{S.color=v});
    if(S.fmt==="jpg")num(b,"Quality %",S.q,v=>{S.q=Math.max(10,Math.min(100,v));bump()});
    b.appendChild(note("Saves as "+S.name+"."+S.fmt+(S.fmt==="png"&&S.color==="RGBA"?" (with transparency)":"")))})
};
const TABS={
  tool:h=>{num(h,"Increment",$("mvInc").value,v=>{$("mvInc").value=v});sel(h,"Orient",["Global","Local"],$("mvL").classList.contains("on")?"Local":"Global",v=>$(v==="Local"?"mvL":"mvG").click());sel(h,"Tool",["select","cursor","move","rotate","scale","xform","annot","measure"],tool,v=>setTool(v))},
  render:h=>{btn(h,"Render Image",renderImage);h.appendChild(note("Uses the Output size and format, plus any Compositing filters."))},
  output:h=>{outTab(h)},
  scene:h=>{num(h,"Frame",cur(),v=>{setF(v)});num(h,"Start",S.start,v=>{S.start=Math.max(1,v|0);bump()});num(h,"End",S.end,v=>{S.end=Math.max(S.start+1,v|0);bump()});num(h,"FPS",S.fps,v=>{S.fps=Math.max(1,Math.min(120,v));bump()});
    let vc=0,tc=0;objs.forEach(o=>{if(o.isMesh){const g=o.geometry,n=g.attributes.position.count;vc+=n;tc+=g.index?g.index.count/3:n/3}});h.appendChild(note(objs.length+" objects, "+vc+" vertices, "+Math.round(tc)+" triangles, "+MK.length+" markers"))},
  mods:h=>{const o=selObj;if(!o||!o.isMesh)return h.appendChild(note("Select a mesh object."));const m=MOD(o);
    chk(h,"Array",m.a.on,v=>{m.a.on=v?1:0;applyMod(o)});num(h,"Count",m.a.n,v=>{m.a.n=Math.max(1,Math.min(50,v|0));applyMod(o)});
    AX.forEach(([k,l])=>num(h,"Offset "+l,m.a[k],v=>{m.a[k]=v;applyMod(o)}));AX.forEach(([k,l])=>chk(h,"Mirror "+l,m.m[k],v=>{m.m[k]=v?1:0;applyMod(o)}))},
  data:h=>{const o=selObj;if(!o||!o.isMesh)return h.appendChild(note("No mesh data on this object."));const g=o.geometry,vc=g.attributes.position.count;g.computeBoundingBox();const s=g.boundingBox.getSize(new THREE.Vector3()),k=o.scale;
    h.appendChild(note(vc+" vertices, "+Math.round(g.index?g.index.count/3:vc/3)+" triangles"));
    AX.forEach(([a,l])=>num(h,"Dim "+l,s[a]*k[a],v=>{if(s[a]>0){k[a]=v/s[a];dirty=true;refresh();bump()}}));btn(h,"Recalculate Normals",()=>{g.computeVertexNormals();toast("Normals recalculated")})}};
const build=()=>{const pp=$("pph");if(!pp||!TABS[ptab])return;const key=ptab+"|"+(selObj?selObj.uuid:"")+"|"+rev;if(key===last&&pp.firstChild)return;last=key;pp.innerHTML="";pp.style.cssText="padding:4px 0;color:#d8d8d8";try{TABS[ptab](pp)}catch(e){console.error("tab: "+e.message)}};
const bump=()=>{rev++;build()};
T(()=>{const tu=tabsUpdate;tabsUpdate=function(){tu();build()};tabsUpdate()});

/* ---- workspaces ---- */
const card=E("div");card.id="wcard";document.body.appendChild(card);
function showCard(t,f){if(!f){card.style.display="none";return}card.innerHTML="<div class='ct'><b>"+t+"</b><span id='cx'>&#10005;</span></div>";const h=E("div");card.appendChild(h);f(h);card.style.display="block";$("cx").onclick=()=>showCard()}
const dockOn=()=>document.body.classList.add("dock"),pt=id=>{ptab=id;tabsUpdate()};
const WSP={Layout:()=>{shade("solid");pt("object");showCard()},
  Modeling:()=>{shade("xray");setTool("move");dockOn();pt("mods")},
  Shading:()=>{dockOn();pt("object");showCard("Shading",shadeCard)},
  Animation:()=>{dockOn();pt("scene");toast("Select an object, move it, tap Key")},
  Rendering:()=>{dockOn();pt("render")},
  Compositing:()=>showCard("Compositing",compCard)};
T(()=>document.querySelectorAll(".tab").forEach(b=>{const old=b.onclick;b.onclick=function(e){const w=b.textContent.trim();showCard();
  if(!WSP[w])return old&&old.call(this,e);
  const was=document.querySelector(".tab.on");document.querySelectorAll(".tab").forEach(t=>t.classList.remove("on"));b.classList.add("on");
  if(was&&was.textContent==="Scripting")$("output").classList.remove("open");
  if(window.ANIMUI)ANIMUI.show(w==="Animation");T(WSP[w])}}));
window.bo=bo;window.EZ=EZ;window.IN=IN;window.cur=cur;Object.defineProperty(window,"DI",{get:()=>DI,set:v=>{DI=v},configurable:true});
})();


/* ---- resizable panels: dock width/height, left dock width, outliner/properties splitter ---- */
(function(){
  const KEY="bx_rz",$$=id=>document.getElementById(id),R=document.documentElement;
  let S={};try{S=JSON.parse(localStorage.getItem(KEY))||{}}catch(_){}
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(_){}};
  const land=()=>matchMedia("(orientation:landscape)").matches;
  const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
  const badge=document.createElement("div");badge.id="rzbadge";document.body.appendChild(badge);
  const tb=()=>(parseFloat(getComputedStyle($$("dock")).top)||100);

  function apply(){
    const dock=$$("dock"),dl=$$("dockL"),outl=$$("outl");
    if(land()){
      if(S.dw)R.style.setProperty("--dockw",cl(S.dw,220,innerWidth*.7)+"px");else R.style.removeProperty("--dockw");
      if(dock)dock.style.height="";
    }else{
      R.style.removeProperty("--dockw");
      if(dock){if(S.dh)dock.style.height=cl(S.dh,170,innerHeight-130)+"px";else dock.style.height=""}
    }
    if(dl){if(S.lw)dl.style.width=cl(S.lw,180,innerWidth*.7)+"px";else dl.style.width=""}
    if(outl&&!outl.classList.contains("fw")){
      if(S.oh){const par=outl.parentNode,H=par?par.clientHeight:0;outl.style.flex="0 0 "+(H?cl(S.oh,70,H-130):S.oh)+"px";const p=$$("props");if(p)p.style.flex="1 1 0"}
      else{outl.style.flex="";const p=$$("props");if(p)p.style.flex=""}
    }
  }

  function drag(h,start,move,reset,fmt){
    let d=null,tap=0;
    h.addEventListener("pointerdown",e=>{if(e.pointerType==="mouse"&&e.button!==0)return;e.preventDefault();e.stopPropagation();
      const now=Date.now();if(now-tap<320){reset();apply();save();tap=0;return}tap=now;
      d={id:e.pointerId,s:start(e)};h.setPointerCapture(e.pointerId);h.classList.add("on");document.body.classList.add("rz-drag")});
    h.addEventListener("pointermove",e=>{if(!d||e.pointerId!==d.id)return;const v=move(e,d.s);apply();
      badge.textContent=fmt(v);badge.style.display="block";badge.style.left=cl(e.clientX+14,6,innerWidth-90)+"px";badge.style.top=cl(e.clientY-34,6,innerHeight-40)+"px"});
    const end=e=>{if(!d)return;d=null;h.classList.remove("on");document.body.classList.remove("rz-drag");badge.style.display="none";save()};
    h.addEventListener("pointerup",end);h.addEventListener("pointercancel",end);
  }
  const mkH=(par,cls,title)=>{if(!par||par.querySelector(":scope>."+cls.split(" ")[1]))return null;const h=document.createElement("div");h.className=cls;h.title=title;par.appendChild(h);return h};

  function ensure(){
    const dock=$$("dock"),dl=$$("dockL"),props=$$("props"),outl=$$("outl");
    let h;
    if(dock&&(h=mkH(dock,"rz rz-e","Drag to resize · double-tap to reset")))
      drag(h,e=>({x:e.clientX,w:dock.getBoundingClientRect().width}),(e,s)=>S.dw=cl(s.w+(s.x-e.clientX),220,innerWidth*.7),()=>{delete S.dw},v=>Math.round(v)+" px");
    if(dock&&(h=mkH(dock,"rz rz-t","Drag to resize · double-tap to reset")))
      drag(h,e=>({y:e.clientY,h:dock.getBoundingClientRect().height}),(e,s)=>S.dh=cl(s.h+(s.y-e.clientY),170,innerHeight-130),()=>{delete S.dh},v=>Math.round(v)+" px");
    if(dl&&(h=mkH(dl,"rz rz-l","Drag to resize · double-tap to reset")))
      drag(h,e=>({x:e.clientX,w:dl.getBoundingClientRect().width}),(e,s)=>S.lw=cl(s.w+(e.clientX-s.x),180,innerWidth*.7),()=>{delete S.lw},v=>Math.round(v)+" px");
    if(props&&(h=mkH(props,"rz rz-s","Drag to resize outliner · double-tap to reset")))
      drag(h,e=>({y:e.clientY,h:$$("outl").getBoundingClientRect().height,H:props.parentNode.clientHeight}),
        (e,s)=>S.oh=cl(s.h+(e.clientY-s.y),70,s.H-130),()=>{delete S.oh},v=>"Outliner "+Math.round(v)+" px");
    apply();
  }
  ensure();
  new MutationObserver(()=>{ensure()}).observe(document.body,{childList:true});
  setTimeout(ensure,600);
  addEventListener("resize",apply);addEventListener("orientationchange",()=>setTimeout(apply,200));
})();

/* ---- animator interpolation picker ---- */
(function(){
  const $$=id=>document.getElementById(id),cl=(v,a,b)=>Math.max(a,Math.min(b,v));
  const STY=[["Sine",t=>Math.sin(t*Math.PI/2)],["Quad",t=>1-(1-t)*(1-t)],["Cubic",t=>1-Math.pow(1-t,3)],["Quart",t=>1-Math.pow(1-t,4)],["Quint",t=>1-Math.pow(1-t,5)],["Expo",t=>t>=1?1:1-Math.pow(2,-10*t)],["Circ",t=>Math.sqrt(1-Math.pow(t-1,2))],["Back",t=>1+2.70158*Math.pow(t-1,3)+1.70158*Math.pow(t-1,2)],["Bounce",bo],["Elastic",EZ[6]]];
  const DIRN=["In","Out","In-Out"];
  if(IN.length===7)STY.forEach(([n,f])=>{IN.push(n+" In",n+" Out",n+" In-Out");EZ.push(t=>1-f(1-t),f,t=>t<.5?(1-f(1-2*t))/2:(1+f(2*t-1))/2)});
  const BASE=["Smooth","Linear","Constant"],NAMES=BASE.concat(STY.map(s=>s[0]));
  const path=(i,w,h)=>{if(i===2)return"M3 "+(h-4)+"H"+(w-3)+"V4";let d="";for(let k=0;k<=28;k++){const t=k/28,v=EZ[i](t),x=3+t*(w-6),y=h-4-(v+.35)/1.7*(h-8);d+=(k?"L":"M")+x.toFixed(1)+" "+y.toFixed(1)}return d};
  const idxOf=(n,d)=>n<3?n:7+(n-3)*3+d;
  const nowIdx=()=>{try{const o=selObj,k=o&&ANIM[o.name]&&ANIM[o.name][cur()];return k&&k.length>9?k[9]:DI}catch(_){return 0}};
  const split=i=>i<7?[[0,1,2,3,4,5,6][i]<3?i:null,i]:null;
  function decode(i){if(i<3)return{n:i,d:1};if(i<7){return[null,null,null,{n:4,d:0},{n:4,d:1},{n:11,d:1},{n:12,d:1}][i]}const k=i-7;return{n:3+Math.floor(k/3),d:k%3}}
  function init(){
    const ah=$$("ah");if(!ah||ah.querySelector(".ip"))return;const sel=ah.querySelector("select");if(!sel)return;
    sel.innerHTML=IN.map(x=>"<option>"+x+"</option>").join("");
    const btn=document.createElement("button");btn.type="button";btn.className="ab ip";ah.insertBefore(btn,sel);
    const pk=document.createElement("div");pk.id="ipk";
    pk.innerHTML='<div class="ih"><span>Interpolation</span><u id="ipx">✕</u></div><div class="pv"><canvas id="ipv" width="224" height="128"></canvas><div class="pi"><b id="ipn"></b><span>Applies to selected keyframes, or to new keys when none are selected.</span></div></div><div class="dr" id="ipd">'+DIRN.map((d,i)=>'<button type="button" data-d="'+i+'">Ease '+d+'</button>').join("")+'</div><div class="gr" id="ipg"></div>';
    document.body.appendChild(pk);
    const gr=$$("ipg");NAMES.forEach((n,k)=>{const b=document.createElement("button");b.type="button";b.dataset.n=k;const ix=idxOf(k,1);b.innerHTML='<svg viewBox="0 0 44 30"><path d="'+path(ix,44,30)+'"/></svg>'+n;gr.appendChild(b)});
    let cur_={n:0,d:1};
    function paint(){const i=nowIdx(),dc=decode(i)||{n:0,d:1};cur_=dc;const nm=IN[i]||"Smooth";
      btn.innerHTML='<small>Interp</small><svg viewBox="0 0 26 18"><path d="'+path(i,26,18)+'"/></svg><em>'+nm+'</em>';
      $$("ipn").textContent=nm;
      gr.querySelectorAll("button").forEach(b=>b.classList.toggle("on",+b.dataset.n===dc.n));
      const dr=$$("ipd");dr.classList.toggle("dis",dc.n<3);dr.querySelectorAll("button").forEach(b=>b.classList.toggle("on",dc.n>=3&&+b.dataset.d===dc.d))}
    function apply(i){sel.value=IN[i];sel.dispatchEvent(new Event("change"));paint()}
    gr.onclick=e=>{const b=e.target.closest("button");if(!b)return;const n=+b.dataset.n;apply(idxOf(n,n<3?0:(cur_.n>=3?cur_.d:1)))};
    $$("ipd").onclick=e=>{const b=e.target.closest("button");if(!b||cur_.n<3)return;apply(idxOf(cur_.n,+b.dataset.d))};
    let raf=0;const cv=$$("ipv"),cx=cv.getContext("2d");
    function loop(t){raf=requestAnimationFrame(loop);const w=cv.width,h=cv.height,i=nowIdx(),pad=14,y=v=>h-pad-(v+.35)/1.7*(h-2*pad);
      cx.clearRect(0,0,w,h);cx.fillStyle="#0f0f11";cx.fillRect(0,0,w,h);cx.strokeStyle="#26262b";cx.lineWidth=1;
      [0,1].forEach(v=>{cx.beginPath();cx.moveTo(pad,y(v));cx.lineTo(w-pad,y(v));cx.stroke()});
      cx.strokeStyle="#ffa45c";cx.lineWidth=3;cx.lineJoin="round";cx.beginPath();
      if(i===2){cx.moveTo(pad,y(0));cx.lineTo(w-pad,y(0));cx.lineTo(w-pad,y(1))}else for(let k=0;k<=60;k++){const u=k/60,X=pad+u*(w-2*pad),Y=y(EZ[i](u));k?cx.lineTo(X,Y):cx.moveTo(X,Y)}cx.stroke();
      const p=((t%2200)/2200),u=cl(p/.8,0,1),v=i===2?(u>=1?1:0):EZ[i](u),X=pad+u*(w-2*pad);
      cx.fillStyle="#fff";cx.beginPath();cx.arc(X,y(v),6,0,6.3);cx.fill();
      cx.fillStyle="#f5792a";cx.beginPath();cx.arc(w-pad+0,y(v),0,0,6.3);cx.fill()}
    function place(){const a=$$("anim").getBoundingClientRect(),r=btn.getBoundingClientRect(),w=pk.offsetWidth||360;pk.style.left=cl(r.left,8,innerWidth-w-8)+"px";pk.style.bottom=(innerHeight-a.top+8)+"px"}
    const open=()=>{paint();pk.classList.add("on");place();cancelAnimationFrame(raf);raf=requestAnimationFrame(loop)};
    const close=()=>{pk.classList.remove("on");cancelAnimationFrame(raf)};
    btn.onclick=()=>pk.classList.contains("on")?close():open();$$("ipx").onclick=close;
    document.addEventListener("pointerdown",e=>{if(pk.classList.contains("on")&&!pk.contains(e.target)&&!btn.contains(e.target))close()},true);
    addEventListener("resize",()=>pk.classList.contains("on")&&place());
    setInterval(()=>{if($$("anim").style.display==="block"){paint();if(!pk.classList.contains("on"))return}else close()},350);
    paint();
  }
  init();setTimeout(init,300);setTimeout(init,1200);
})();

/* ---- Roblox avatar -> rig ---- */
(function(){
  const $$=id=>document.getElementById(id);
  const reg=(n,f)=>{if(!PRIMS[n])Object.defineProperty(PRIMS,n,{value:f,enumerable:false})};
  reg("RBX Torso",()=>new THREE.BoxGeometry(2,2,1));
  reg("RBX Head",()=>{const g=new THREE.BoxGeometry(1.2,1.1,1.2);g.translate(0,.55,0);return g});
  reg("RBX Arm",()=>{const g=new THREE.BoxGeometry(1,2,1);g.translate(0,-1,0);return g});
  reg("RBX Leg",()=>{const g=new THREE.BoxGeometry(1,2,1);g.translate(0,-1,0);return g});
  const BC={1:"#F2F3F3",5:"#D7C59A",9:"#E8BAC8",18:"#CC8E69",21:"#C4281C",23:"#0D69AC",24:"#F5CD30",26:"#1B2A35",37:"#4B974B",38:"#A05F35",101:"#DA867A",102:"#6E99CA",105:"#E29B40",106:"#DA8541",119:"#A4BD47",125:"#EAB892",133:"#D5733D",194:"#A3A2A5",199:"#635F62",208:"#E5E4DF",217:"#7C5C46",226:"#FDEA8D",1001:"#F8F8F8",1002:"#CDCDCD",1003:"#111111",1004:"#FF0000",1005:"#FFAF00",1006:"#B480FF",1007:"#A34B4B",1008:"#C1BE42",1009:"#FFFF00",1010:"#0000FF",1011:"#002060",1012:"#2154B9",1013:"#04AFEC",1014:"#AA5500",1015:"#AA00AA",1016:"#FF66CC",1017:"#FFAF00",1018:"#12EED4",1019:"#00FFFF",1020:"#00FF00",1021:"#3A7D15",1022:"#7F8E64",1023:"#8C5B9F",1024:"#AFDDFF",1025:"#FFC9C9",1026:"#B1A7FF",1027:"#9FF3E9",1028:"#CCFFCC",1029:"#FFFFCC",1030:"#FFCC99",1031:"#6225D1",1032:"#FF00BF"};
  const DEF={head:"#F5CD30",torso:"#0D69AC",leftArm:"#F5CD30",rightArm:"#F5CD30",leftLeg:"#4B974B",rightLeg:"#4B974B"};
  const hex=s=>/^#/.test(s)?s:"#"+s;
  const colr=(av,k)=>{const c3=av&&av.bodyColor3s&&av.bodyColor3s[k+"Color3"];if(c3)return hex(c3);const id=av&&av.bodyColors&&av.bodyColors[k+"ColorId"];return BC[id]||DEF[k]};
  async function jf(url,opt){const c=new AbortController(),t=setTimeout(()=>c.abort(),8000);try{const r=await fetch(url,Object.assign({signal:c.signal},opt));if(!r.ok)throw new Error("HTTP "+r.status);return await r.json()}finally{clearTimeout(t)}}
  async function lookup(q){let err;
    for(const b of["roblox.com","roproxy.com"]){
      try{let id,name;
        if(/^\d+$/.test(q))id=+q;else{const r=await jf("https://users."+b+"/v1/usernames/users",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({usernames:[q],excludeBannedUsers:false})});
          if(!r.data||!r.data.length){const e=new Error("No Roblox user named “"+q+"”.");e.nf=1;throw e}id=r.data[0].id;name=r.data[0].name}
        const av=await jf("https://avatar."+b+"/v1/users/"+id+"/avatar");
        if(!name){try{name=(await jf("https://users."+b+"/v1/users/"+id)).name}catch(_){name="User"+id}}
        let img=null;try{const t=await jf("https://thumbnails."+b+"/v1/users/avatar-headshot?userIds="+id+"&size=150x150&format=Png&isCircular=false");img=t.data&&t.data[0]&&t.data[0].imageUrl}catch(_){}
        return{id,name,av,img}}
      catch(e){if(e.nf)throw e;err=e}}
    throw err||new Error("Couldn't reach Roblox.")}
  function build(name,av){
    const sc=(av&&av.scales)||{},H=+sc.height||1,W=+sc.width||1,HD=+sc.head||1,u=(name||"Rig").replace(/[^\w]/g,"")||"Rig";
    const parts=[["Head","RBX Head","head",0,4],["Torso","RBX Torso","torso",0,3],["LeftArm","RBX Arm","leftArm",1.5,4],["RightArm","RBX Arm","rightArm",-1.5,4],["LeftLeg","RBX Leg","leftLeg",.5,2],["RightLeg","RBX Leg","rightLeg",-.5,2]];
    let torso;
    parts.forEach(([s,pr,k,x,y])=>{const m=mk(pr,uniq(u+"_"+s));m.position.set(x*W,y*H,0);const hs=s==="Head"?HD:1;m.scale.set(W*hs,H*hs,W*hs);m.material.color.set(colr(av,k));addObj(m);if(s==="Torso")torso=m});
    if(torso)select(torso);toast("Rig built for "+name+" · pivots sit at the joints")}
  function mkDlg(){
    const d=document.createElement("div");d.id="rbxp";
    d.innerHTML='<div class="ah"><span><svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="7" r="3.5"/><path d="M5 21v-3a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v3"/></svg>Roblox Rig</span><u id="rbxx"><svg class="ic" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></u></div><p>Enter a Roblox username or user ID. A 6-part rig is built using that avatar\u2019s body colors and proportions, with each limb pivoting at its joint so it\u2019s ready to animate.</p><div class="rc"><img id="rbimg" alt="" hidden><div><b id="rbname">No user yet</b><small id="rbmeta">Avatar details appear here.</small><div id="rbsw"></div></div></div><label for="rbin">Username or ID</label><input id="rbin" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="e.g. Roblox" enterkeyhint="go"><div id="rbst"></div><button id="rbgo" type="button">Fetch &amp; build rig</button><button id="rbdef" type="button">Build default rig instead</button>';
    document.body.appendChild(d);
    const st=(m,c)=>{const e=$$("rbst");e.textContent=m;e.className=c||""};
    $$("rbxx").onclick=()=>d.classList.remove("on");
    async function go(){const q=$$("rbin").value.trim();if(!q)return st("Type a username first.","err");
      const b=$$("rbgo");b.disabled=true;st("Looking up "+q+"…");
      try{const r=await lookup(q);$$("rbname").textContent=r.name;$$("rbmeta").textContent="ID "+r.id+" · "+(r.av.playerAvatarType||"R6")+" avatar";
        const im=$$("rbimg");if(r.img){im.src=r.img;im.hidden=false}else im.hidden=true;
        $$("rbsw").innerHTML=["head","torso","leftArm","rightArm","leftLeg","rightLeg"].map(k=>'<i style="background:'+colr(r.av,k)+'"></i>').join("");
        build(r.name,r.av);st("Rig added to the scene.","ok");setTimeout(()=>d.classList.remove("on"),700)}
      catch(e){st(e.nf?e.message:"Couldn\u2019t reach Roblox from this page (browsers often block it, and the proxy may be down). You can still build the default rig.","err")}
      b.disabled=false}
    $$("rbgo").onclick=go;$$("rbin").onkeydown=e=>{if(e.key==="Enter")go()};
    $$("rbdef").onclick=()=>{const q=$$("rbin").value.trim();build(q||"Rig",null);d.classList.remove("on")};
    return d}
  let dlg;const openR=()=>{dlg=dlg||mkDlg();const m=$$("menu");if(m)m.style.display="none";const a=$$("addp");if(a)a.classList.remove("on");dlg.classList.add("on");setTimeout(()=>$$("rbin").focus(),50)};
  MENUS.Add=(f=>()=>[...f(),SEP,mi("Roblox Rig from Username…",openR)])(MENUS.Add);
  MENUS.File=(f=>()=>[...f(),SEP,mi("Import Roblox Avatar…",openR)])(MENUS.File);
  const ag=document.querySelector("#addp .ag");
  if(ag){const t=document.createElement("div");t.innerHTML='<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="7" r="3.5"/><path d="M5 21v-3a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v3"/></svg>Roblox Rig';t.onclick=openR;ag.appendChild(t)}
})();
