
const $=id=>document.getElementById(id);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function log(msg,type){
  const L=$("log");
  const d=document.createElement("div");if(type)d.className=type;
  d.innerHTML='<span class="t">'+new Date().toTimeString().slice(0,8)+'</span>  ';
  d.appendChild(document.createTextNode(String(msg)));
  L.appendChild(d);while(L.children.length>300)L.removeChild(L.firstChild);
  L.scrollTop=L.scrollHeight;
}
["log","warn","error"].forEach(k=>{const o=console[k].bind(console);console[k]=(...a)=>{o(...a);log(a.join(" "),k==="log"?"":k)}});
addEventListener("error",e=>log(e.message,"error"));
addEventListener("unhandledrejection",e=>log("Promise rejected: "+(e.reason&&e.reason.message||e.reason),"error"));
$("bOut").onclick=()=>$("output").classList.toggle("open");
$("xo").onclick=()=>$("output").classList.remove("open");

$("bDock").onclick=()=>document.body.classList.toggle("dock");
/* panels start closed so the 3D view is clear on phones */
document.querySelectorAll(".mn").forEach(b=>b.onclick=()=>log(b.textContent.trim()+" menu: not implemented yet","warn"));
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{const was=document.querySelector(".tab.on"),w=b.textContent;document.querySelectorAll(".tab").forEach(t=>t.classList.remove("on"));b.classList.add("on");
  if(w==="Scripting"){$("output").classList.add("open");setTimeout(()=>{const i=$("cin");if(i)i.focus()},0)}
  else{if(was&&was.textContent==="Scripting")$("output").classList.remove("open");if(w!=="Layout")log("Workspace "+w+": not implemented yet","warn")}});

const IC={"search": "<circle cx=\"11\" cy=\"11\" r=\"7\"/><path d=\"m21 21-4.3-4.3\"/>", "hand": "<path d=\"M18 11V6a2 2 0 0 0-4 0v5M14 10V4a2 2 0 0 0-4 0v6M10 10.5V6a2 2 0 0 0-4 0v8M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-5.9-2.4L3.4 16a2 2 0 0 1 3.2-2.4L8 15\"/>", "x": "<path d=\"M18 6 6 18M6 6l12 12\"/>", "prev": "<path d=\"M19 20 9 12l10-8z\" fill=\"currentColor\"/><path d=\"M5 19V5\"/>", "next": "<path d=\"m5 4 10 8-10 8z\" fill=\"currentColor\"/><path d=\"M19 5v14\"/>", "rev": "<path d=\"M19 4 5 12l14 8z\" fill=\"currentColor\"/>", "play": "<path d=\"m5 3 14 9-14 9z\" fill=\"currentColor\"/>", "pause": "<rect x=\"6\" y=\"4\" width=\"4\" height=\"16\" fill=\"currentColor\"/><rect x=\"14\" y=\"4\" width=\"4\" height=\"16\" fill=\"currentColor\"/>", "select": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\" stroke-dasharray=\"4 3\"/>", "cursor": "<circle cx=\"12\" cy=\"12\" r=\"7\"/><path d=\"M12 2v6M12 16v6M2 12h6M16 12h6\"/>", "move": "<path d=\"m5 9-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20\"/>", "rotate": "<path d=\"M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8M21 3v5h-5\"/>", "scale": "<path d=\"M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7\"/>", "xform": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/><rect x=\"8\" y=\"8\" width=\"8\" height=\"8\"/>", "annot": "<path d=\"M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z\"/>", "measure": "<path d=\"M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z\"/><path d=\"m14.5 12.5 2-2M11.5 9.5l2-2M8.5 6.5l2-2M17.5 15.5l2-2\"/>", "cube": "<path d=\"M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z\"/><path d=\"M3.3 7 12 12l8.7-5M12 22V12\"/>", "folder": "<path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\"/>", "camera": "<rect x=\"2\" y=\"6\" width=\"13\" height=\"12\" rx=\"2\"/><path d=\"m22 8-6 4 6 4z\"/>", "light": "<path d=\"M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5M9 18h6M10 22h4\"/>", "eye": "<path d=\"M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>", "down": "<path d=\"m6 9 6 6 6-6\"/>"};
Object.assign(IC,{"list": "<path d=\"M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01\"/>", "eyeoff": "<path d=\"M9.9 4.24A9.1 9.1 0 0 1 12 4c7 0 10 7 10 7a13.2 13.2 0 0 1-1.67 2.68M6.61 6.61A13.5 13.5 0 0 0 2 12s3 7 10 7a9.7 9.7 0 0 0 5.39-1.61M2 2l20 20\"/>", "mesh": "<path d=\"m12 3 9 16H3z\"/><path d=\"M12 3v16M7.5 11h9\"/>", "wrench": "<path d=\"M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94z\"/>", "globe": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z\"/>", "printer": "<path d=\"M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2\"/><path d=\"M6 14h12v8H6z\"/>", "layers": "<path d=\"m12 2 10 5-10 5L2 7z\"/><path d=\"m2 12 10 5 10-5M2 17l10 5 10-5\"/>", "photo": "<path d=\"M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z\"/><circle cx=\"12\" cy=\"13\" r=\"3\"/>"});
const ic=n=>'<svg class="ic" viewBox="0 0 24 24">'+IC[n]+"</svg>";
/* ---------- tools ---------- */
let tool="select";
[["select","select"],["cursor","cursor"],["move","move"],["rotate","rotate"],["scale","scale"],["xform","xform"],["annot","annot"],["measure","measure"]].forEach(([id,g],i)=>{
  const d=document.createElement("div");d.innerHTML=ic(g);if(!i)d.className="on";
  d.onclick=()=>{tool=id;[...$("tools").children].forEach(c=>c.classList.remove("on"));d.classList.add("on");log("Tool: "+id)};
  $("tools").appendChild(d);
});

/* ---------- scene state, outliner, properties ---------- */
let BX=null,objs=[],selObj=null,selBox=null,dirty=false;
const D=180/Math.PI;
const fmt=(v,n)=>n<3?(+v.toFixed(4))+" m":n<6?(+v.toFixed(2))+"°":v.toFixed(3);
const PT=[["tool","move","Tool"],["render","photo","Render"],["output","printer","Output"],["scene","layers","Scene"],["world","globe","World"],["object","cube","Object"],["mods","wrench","Modifiers"],["data","mesh","Data"]];
let ptab="object";
function tabsUpdate(){
  PT.forEach(([id])=>$("pt_"+id).classList.toggle("on",id===ptab));
  const ob=ptab==="object",wd=ptab==="world",o=selObj;
  $("pbody").style.display=ob?"":"none";$("pph").style.display=(ob||wd)?"none":"";
  $("pworld").style.display=wd?"":"none";if(wd)buildWorld($("pworld"));
  const t=PT.find(x=>x[0]===ptab);
  $("pname").innerHTML=ob&&o?ic(o.userData.kind||"cube")+" "+o.name:ic(t[1])+" "+t[2];
}
(function(){
  const TB=$("ptabs"),P=$("pbody");
  PT.forEach(([id,icon,label])=>{
    const d=document.createElement("div");d.id="pt_"+id;d.title=label;d.innerHTML=ic(icon);
    d.onclick=()=>{ptab=id;tabsUpdate()};TB.appendChild(d);
  });
  const nf=document.createElement("div");nf.className="nf";nf.innerHTML=ic("cube");
  const nm=document.createElement("input");nm.id="pnm";nm.type="text";
  nm.onchange=()=>{const v=nm.value.trim();if(selObj&&v){const old=selObj.name;selObj.name=objs.some(o=>o!==selObj&&o.name===v)?uniq(v):v;if(window.ANIM&&old!==selObj.name&&ANIM[old]){ANIM[selObj.name]=ANIM[old];delete ANIM[old];if(window.BXRefreshAnimation)BXRefreshAnimation()}buildTree()}refresh()};
  nm.onfocus=()=>nm.select();nf.appendChild(nm);P.appendChild(nf);
  const panel=(title,open,build)=>{
    const p=document.createElement("div");p.className="pp"+(open?"":" c");
    const h=document.createElement("div");h.className="ph";h.innerHTML=ic("down")+" "+title;
    h.onclick=()=>p.classList.toggle("c");
    const bd=document.createElement("div");bd.className="pbd";build(bd);
    p.append(h,bd);P.appendChild(p);
  };
  panel("Transform",true,bd=>{
    [["Location",0],["Rotation",3],["Scale",6]].forEach(([t,o])=>{
      const g=document.createElement("div");g.className="gp";
      "XYZ".split("").forEach((a,i)=>{
        const f=document.createElement("div");f.className="fr";
        f.innerHTML="<label>"+(i?"":t+" ")+a+"</label>";
        const inp=document.createElement("input");inp.className="n";inp.inputMode="decimal";
        inp.onchange=()=>{
          const ob=selObj,val=parseFloat(inp.value);if(!ob||isNaN(val)){refresh();return}
          const n=o+i,p=ob.position,r=ob.rotation,k=ob.scale;
          if(n===0)p.x=val;else if(n===1)p.z=-val;else if(n===2)p.y=val;
          else if(n===3)r.x=val/D;else if(n===4)r.z=val/D;else if(n===5)r.y=val/D;
          else if(n===6)k.x=val;else if(n===7)k.z=val;else k.y=val;
          dirty=true;refresh();
        };
        inp.onfocus=()=>inp.select();
        f.appendChild(inp);g.appendChild(f);
      });
      bd.appendChild(g);
      if(t==="Rotation"){
        const m=document.createElement("div");m.className="gp";
        m.innerHTML='<div class="fr"><label>Mode</label><div class="fake" style="position:relative"><span id="protl">XYZ Euler</span>'+ic("down")+'<select id="prot" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;font-size:16px">'+["XYZ","XZY","YXZ","YZX","ZXY","ZYX"].map(s=>'<option value="'+s+'">'+s+' Euler</option>').join("")+'</select></div></div>';
        m.querySelector("#prot").onchange=e=>{const ob=selObj;if(!ob)return;ob.rotation.setFromQuaternion(ob.quaternion.clone(),e.target.value);dirty=true;refresh();toast("Rotation mode: "+e.target.value+" Euler")};
        bd.appendChild(m);
      }
    });
  });
  panel("Visibility",false,bd=>{
    bd.innerHTML='<label class="ck"><input type="checkbox" id="pvis"> Show in Viewports</label><label class="ck"><input type="checkbox" id="prn"> Show in Renders</label>';
    bd.querySelector("#pvis").onchange=e=>{const o=selObj;if(!o)return;o.visible=e.target.checked;if(selBox)selBox.visible=o.visible;buildTree()};
    bd.querySelector("#prn").onchange=e=>{const o=selObj;if(!o)return;o.userData.render=e.target.checked;buildTree()};
  });
  panel("Material",true,bd=>{
    bd.innerHTML='<div class="fr"><label>Color</label><input type="color" id="mcol" style="height:26px;padding:0"></div><div class="fr"><label>Rough</label><input id="mro" inputmode="decimal"></div><div class="fr"><label>Metal</label><input id="mme" inputmode="decimal"></div><div class="rbxg" id="msf"></div><div class="fr"><label>Tile</label><input id="mst" inputmode="decimal"></div><label class="ck"><input type="checkbox" id="mwi"> Wireframe</label><label class="ck"><input type="checkbox" id="mfl"> Flat Shading</label>';
    const q=i=>bd.querySelector("#"+i),M=()=>selObj&&selObj.isMesh?selObj.material:null,c01=v=>Math.min(1,Math.max(0,parseFloat(v)||0));
    q("mcol").oninput=e=>{const m=M();if(m)m.color.set(e.target.value)};
    q("mro").onchange=e=>{const m=M();if(m)m.roughness=c01(e.target.value);refresh()};
    q("mme").onchange=e=>{const m=M();if(m)m.metalness=c01(e.target.value);refresh()};
    q("mwi").onchange=e=>{const m=M();if(m)m.wireframe=e.target.checked};
    q("mfl").onchange=e=>{const m=M();if(m){m.flatShading=e.target.checked;m.needsUpdate=true}};
    ["None","Smooth","Smooth No Outlines","Studs","Inlet","Universal","Glue","Weld","Hinge","Motor","Stepping Motor"].forEach(v=>{const b=document.createElement("button");b.type="button";b.dataset.v=v;b.innerHTML="<img alt=\"\"><span>"+v+"</span>";
      b.onclick=()=>{const o=selObj;if(o&&o.isMesh){applyRbx(o,v);dirty=true;refresh()}};q("msf").appendChild(b)});
    q("mst").onchange=e=>{const o=selObj;if(o&&o.isMesh){const v=Math.min(20,Math.max(.05,parseFloat(e.target.value)||2/3));applyRbx(o,o.userData.surf||"None",v);dirty=true;refresh()}};
    q("mst").onfocus=function(){this.select()};
    [q("mro"),q("mme")].forEach(i=>i.onfocus=()=>i.select());
  });
  tabsUpdate();
})();

/* ---------- World tab ---------- */
function mkPanel(host,title,open,build){
  const p=document.createElement("div");p.className="pp"+(open?"":" c");
  const h=document.createElement("div");h.className="ph";h.innerHTML=ic("down")+" "+title;h.onclick=()=>p.classList.toggle("c");
  const bd=document.createElement("div");bd.className="pbd";build(bd);p.append(h,bd);host.appendChild(p);
}
function buildWorld(host){
  host.innerHTML="";
  const W=BX&&BX.world;
  if(!W){host.innerHTML='<div style="padding:12px 10px;color:var(--muted)">Viewport is still loading…</div>';return}
  W.pull();const S=W.S;
  const row=(bd,label,el)=>{const f=document.createElement("div");f.className="fr";f.innerHTML="<label>"+label+"</label>";f.appendChild(el);bd.appendChild(f);return f};
  const colorIn=k=>{const i=document.createElement("input");i.type="color";i.style.cssText="height:28px;padding:0";i.value=S[k];i.oninput=()=>{S[k]=i.value;W.apply()};i.onchange=()=>W.save();return i};
  const numIn=(k,min,max)=>{const i=document.createElement("input");i.inputMode="decimal";i.value=+S[k].toFixed(2);i.onfocus=()=>i.select();
    i.onchange=()=>{let v=parseFloat(i.value);if(isNaN(v))v=S[k];v=Math.min(max,Math.max(min,v));S[k]=v;i.value=+v.toFixed(2);W.apply();W.save()};return i};
  const chk=(bd,label,k)=>{const l=document.createElement("label");l.className="ck";const c=document.createElement("input");c.type="checkbox";c.checked=!!S[k];
    c.onchange=()=>{S[k]=c.checked;W.apply();W.save()};l.append(c," "+label);bd.appendChild(l)};
  mkPanel(host,"Viewport Background",true,bd=>{
    const sel=document.createElement("select");sel.innerHTML='<option value="gradient">Gradient</option><option value="solid">Solid Color</option>';sel.value=S.mode;
    row(bd,"Type",sel);
    const rt=row(bd,"Edge",colorIn("top")),rb=row(bd,"Center",colorIn("bottom")),rs=row(bd,"Color",colorIn("solid"));
    const show=()=>{const g=S.mode==="gradient";rt.style.display=rb.style.display=g?"":"none";rs.style.display=g?"none":""};
    sel.onchange=()=>{S.mode=sel.value;W.apply();W.save();show()};show();
  });
  mkPanel(host,"Overlays",true,bd=>{
    chk(bd,"Show Grid","grid");chk(bd,"Show Axes","axes");
    row(bd,"Opacity",numIn("gridOpacity",0,1));
  });
  mkPanel(host,"Lighting",true,bd=>{
    row(bd,"Ambient",numIn("ambient",0,3));row(bd,"Key light",numIn("key",0,3));row(bd,"Camera light",numIn("studio",0,3));
  });
  const b=document.createElement("button");b.type="button";b.className="wbtn";b.textContent="Reset World";
  b.onclick=()=>{W.reset();buildWorld(host);toast("World reset")};host.appendChild(b);
}
function refresh(){
  const o=selObj;$("props").classList.toggle("none",!o);
  $("coll").textContent="(1) Collection"+(o?" | "+o.name:"");
  tabsUpdate();
  if(!o)return;
  const pn=$("pnm");if(document.activeElement!==pn)pn.value=o.name;
  $("pvis").checked=o.visible;
  {const mp=$("mcol").closest(".pp"),m=o.isMesh?o.material:null;mp.style.display=m?"":"none";
   if(m){if(document.activeElement!==$("mcol"))$("mcol").value="#"+m.color.getHexString();
    if(document.activeElement!==$("mro"))$("mro").value=+m.roughness.toFixed(2);if(document.activeElement!==$("mme"))$("mme").value=+m.metalness.toFixed(2);
    $("mwi").checked=m.wireframe;$("mfl").checked=m.flatShading;rbxSync(o);if(document.activeElement!==$("mst"))$("mst").value=+(o.userData.surfTile||2/3).toFixed(2)}}$("prn").checked=o.userData.render!==false;
  const p=o.position,r=o.rotation,k=o.scale;
  const v=[p.x,-p.z,p.y,r.x*D,r.z*D,r.y*D,k.x,k.z,k.y];
  {const se=$("prot");if(se&&se.value!==r.order){se.value=r.order;$("protl").textContent=r.order+" Euler"}}
  document.querySelectorAll("#props input.n").forEach((i,n)=>{if(document.activeElement!==i)i.value=fmt(v[n],n)});
}
const treeOpen={sc:true,co:true};
function buildTree(){
  const T=$("tree");T.innerHTML="";
  const kindOf=o=>o.userData.kind||(o.userData.kind=o.name==="Camera"?"camera":o.name==="Light"?"light":"cube");
  const row=({d,key,kids,icon,cls,txt,obj,sel})=>{
    const r=document.createElement("div");r.className="row"+(sel?" sel":"");r.style.setProperty("--d",d);
    const c=document.createElement("span");c.className="ch"+(kids?(treeOpen[key]?"":" cl"):" none");c.innerHTML=ic("down");
    if(kids)c.onclick=ev=>{ev.stopPropagation();treeOpen[key]=!treeOpen[key];buildTree()};
    const i=document.createElement("span");i.className="ti "+cls;i.innerHTML=ic(icon);
    const n=document.createElement("span");n.className="nm";n.textContent=txt;
    r.append(c,i,n);
    if(obj){
      const e=document.createElement("span");e.className="eye"+(obj.visible?"":" off");e.innerHTML=ic(obj.visible?"eye":"eyeoff");
      e.onclick=ev=>{ev.stopPropagation();obj.visible=!obj.visible;if(selBox&&selObj)selBox.visible=selObj.visible;buildTree();refresh()};
      const g=document.createElement("span");const on=obj.userData.render!==false;g.className="rn"+(on?"":" off");g.innerHTML=ic("photo");
      g.onclick=ev=>{ev.stopPropagation();obj.userData.render=!on;buildTree();refresh()};
      r.append(e,g);r.onclick=()=>select(obj);
    }
    T.appendChild(r);
  };
  row({d:0,key:"sc",kids:true,icon:"folder",cls:"cw",txt:"Scene Collection"});
  if(!treeOpen.sc)return;
  row({d:1,key:"co",kids:true,icon:"folder",cls:"cw",txt:"Collection"});
  if(!treeOpen.co)return;
  objs.forEach(o=>{
    const k=kindOf(o);
    row({d:2,key:o.uuid,kids:true,icon:k,cls:"co",txt:o.name,obj:o,sel:o===selObj});
    if(treeOpen[o.uuid])row({d:4,icon:k==="cube"?"mesh":k,cls:k==="light"?"cy":"cg",txt:o.name});
  });
}
function select(o){
  if(window.BXG&&BXG.on()&&o!==selObj)return;
  if(selBox){BX.scene.remove(selBox);selBox=null}
  selObj=o;
  if(o){
    if(o.isMesh){
      const ln=new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry,25),new THREE.LineBasicMaterial({color:0xffa028}));
      ln.matrixAutoUpdate=false;ln.frustumCulled=false;ln.renderOrder=2;
      ln.update=function(){o.updateMatrixWorld(true);this.matrix.copy(o.matrixWorld);this.matrixWorldNeedsUpdate=true};ln.update();selBox=ln;
    }else selBox=new THREE.BoxHelper(o,0xffaa40);
    BX.scene.add(selBox);log("Selected "+o.name)}
  else log("Selection cleared");
  buildTree();refresh();
}

/* ---------- joystick (floating thumbstick, left side) ---------- */
const joy={x:0,y:0};
(function(){
  const zone=$("joyzone"),el=$("joy"),kn=$("knob");let id=null,cx=0,cy=0;
  const jd=[6,9,12,15].map(n=>{const d=document.createElement("i");d.className="jd";d.style.cssText="width:calc("+n+"px*var(--ui));height:calc("+n+"px*var(--ui));margin:calc("+(-n/2)+"px*var(--ui)) 0 0 calc("+(-n/2)+"px*var(--ui));opacity:"+(0.2+n*0.03);el.insertBefore(d,kn);return d});
  function set(e){
    const R=el.offsetWidth*0.85;let dx=e.clientX-cx,dy=e.clientY-cy;
    const d=Math.hypot(dx,dy);if(d>R){dx*=R/d;dy*=R/d}
    kn.style.transform="translate("+dx+"px,"+dy+"px)";
    jd.forEach((d,i)=>{const t=(i+1)/5;d.style.transform="translate("+dx*t+"px,"+dy*t+"px)"});
    const m=Math.min(1,Math.hypot(dx,dy)/R),dead=0.1;
    if(m<dead){joy.x=joy.y=0;return}
    const k=(m-dead)/(1-dead)/m;joy.x=dx/R*k;joy.y=dy/R*k;
  }
  function end(e){
    if(e&&e.pointerId!==id)return;
    id=null;joy.x=joy.y=0;kn.style.transform="translate(0px,0px)";
    el.classList.remove("on");el.style.left=el.style.top=el.style.bottom="";
  }
  zone.addEventListener("pointerdown",e=>{
    e.preventDefault();if(id!==null)return;id=e.pointerId;
    try{zone.setPointerCapture(id)}catch(_){}
    const h=el.offsetWidth/2;
    const fr=document.getElementById("vpframe"),fb=fr?fr.getBoundingClientRect():{top:60,bottom:innerHeight-10};
    cx=Math.min(Math.max(e.clientX,h+70),innerWidth*0.5-6);
    cy=Math.min(Math.max(e.clientY,fb.top+h+8),fb.bottom-h-8);
    el.style.left=(cx-h)+"px";el.style.top=(cy-h)+"px";el.style.bottom="auto";
    el.classList.add("on");set(e);
  });
  zone.addEventListener("pointermove",e=>{if(e.pointerId===id){e.preventDefault();set(e)}});
  ["pointerup","pointercancel","lostpointercapture"].forEach(t=>zone.addEventListener(t,end));
  zone.addEventListener("contextmenu",e=>e.preventDefault());
  zone.addEventListener("touchstart",e=>e.preventDefault(),{passive:false});
})();

/* ---------- loading ---------- */
let started=false;
async function runLoading(){
  const el=$("loading"),fill=$("fill"),st=$("status");
  el.classList.remove("err");fill.style.width="0%";$("pct").textContent="0%";
  const tips=["Drag to orbit, pinch to zoom and pan.","Tap the gizmo balls to snap to Front, Top and Right.","Use the joystick to walk and the arrow buttons to go up or down.","Hold the right mouse button and press W A S D to fly.","Press F to focus the selected object."],tp=$("tip");
  tp.textContent=tips[Math.floor(Math.random()*tips.length)];
  const steps=[
    ["Starting engine…",()=>wait(500)],
    ["Loading 3D library…",async()=>{if(typeof THREE==="undefined")throw new Error("three.js failed to load");await wait(400)}],
    ["Building viewport…",async()=>{if(!started){initViewport();started=true}await wait(400)}],
    ["Ready",()=>wait(500)]
  ];
  try{
    for(let i=0;i<steps.length;i++){
      st.textContent=steps[i][0];log(steps[i][0],"sys");const pc=Math.round((i+1)/steps.length*100);fill.style.width=pc+"%";$("pct").textContent=pc+"%";
      await steps[i][1]();
    }
    el.classList.add("hide");
  }catch(e){el.classList.add("err");st.textContent="Error: "+e.message;$("pct").textContent="";tp.textContent="Check your connection, then tap Retry.";log(e.message,"error")}
}
$("ldretry")&&$("ldretry").addEventListener("click",()=>location.reload());

/* ---------- viewport ---------- */
function initViewport(){
  const canvas=$("view");
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  const scene=new THREE.Scene();
  const WDEF={mode:"solid",top:"#2b262d",bottom:"#443a48",solid:"#3d3d3d",grid:true,axes:true,gridOpacity:1,ambient:.85,key:.55,studio:.45},WORLD=Object.assign({},WDEF);
  try{Object.assign(WORLD,JSON.parse(localStorage.getItem("bx_world_v2")||"{}"));
    /* one-time: move the old default gradient to grey, custom worlds stay */
    if(!localStorage.getItem("bx_world_gray")){if(WORLD.top==="#2b262d"&&WORLD.bottom==="#443a48")WORLD.mode="solid";localStorage.setItem("bx_world_gray","1")}}catch(_){}
  const saveWorld=()=>{try{localStorage.setItem("bx_world_v2",JSON.stringify(WORLD))}catch(_){}};
  function applyBg(){
    const old=scene.background;
    if(WORLD.mode==="solid")scene.background=new THREE.Color(WORLD.solid);
    else{const gc=document.createElement("canvas");gc.width=gc.height=256;const gx=gc.getContext("2d"),gr=gx.createRadialGradient(128,128,0,128,128,182);
      gr.addColorStop(0,WORLD.bottom);gr.addColorStop(1,WORLD.top);gx.fillStyle=gr;gx.fillRect(0,0,256,256);
      const tx=new THREE.CanvasTexture(gc);tx.minFilter=tx.magFilter=THREE.LinearFilter;tx.generateMipmaps=false;scene.background=tx}
    if(old&&old.dispose)old.dispose();
  }
  const cam=new THREE.PerspectiveCamera(39.6,1,0.05,3000);
  const bgrid=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,extensions:{derivatives:true,fragDepth:true},
    uniforms:{uInvVP:{value:new THREE.Matrix4()},uCam:{value:new THREE.Vector3()},uVP:{value:new THREE.Matrix4()},uScale:{value:1},uAxes:{value:1},uOpacity:{value:1}},
    vertexShader:"varying vec3 vNear;varying vec3 vFar;uniform mat4 uInvVP;void main(){vec4 n=uInvVP*vec4(position.xy,-1.,1.);vec4 f=uInvVP*vec4(position.xy,1.,1.);vNear=n.xyz/n.w;vFar=f.xyz/f.w;gl_Position=vec4(position.xy,1.,1.);}",
    fragmentShader:"precision highp float;varying vec3 vNear;varying vec3 vFar;uniform vec3 uCam;uniform mat4 uVP;uniform float uScale;uniform float uAxes;uniform float uOpacity;"+
    "float gl(vec2 c,float sc){vec2 q=c/sc;vec2 d=fwidth(q);vec2 g=abs(fract(q-.5)-.5)/d;return 1.-min(min(g.x,g.y),1.);}"+
    "void main(){vec3 rd=vFar-vNear;float t=-vNear.y/rd.y;if(t<=0.)discard;vec3 p=vNear+rd*t;vec2 c=p.xz;"+
    "float dist=length(p-uCam);float fade=1.-smoothstep(uScale*30.,uScale*140.,dist);"+
    "float fine=gl(c,uScale)*(1.-smoothstep(uScale*8.,uScale*30.,dist));float coarse=gl(c,uScale*10.);"+
    "float a=max(fine*.35,coarse*.55);"+
    "vec2 w=fwidth(c);float ax=1.-min(abs(c.y)/max(w.y,1e-5),1.);float az=1.-min(abs(c.x)/max(w.x,1e-5),1.);ax*=uAxes;az*=uAxes;"+
    "vec3 col=vec3(.62);float al=a;"+
    "if(ax>0.){col=vec3(.80,.26,.25);al=max(al,ax*.95);}"+
    "if(az>0.){col=vec3(.48,.72,.20);al=max(al,az*.95);}"+
    "al*=fade*uOpacity;if(al<.003)discard;vec4 cp=uVP*vec4(p,1.);gl_FragDepthEXT=clamp(cp.z/cp.w*.5+.5,0.,1.);gl_FragColor=vec4(col,al);}"
  }));
  bgrid.frustumCulled=false;bgrid.renderOrder=-1;bgrid.userData.isGrid=true;bgrid.raycast=function(){};scene.add(bgrid);
  const _ivp=new THREE.Matrix4();
  const gridTick=()=>{
    _ivp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);bgrid.material.uniforms.uVP.value.copy(_ivp);_ivp.invert();
    bgrid.material.uniforms.uInvVP.value.copy(_ivp);bgrid.material.uniforms.uCam.value.copy(cam.position);
    bgrid.material.uniforms.uScale.value=Math.pow(10,Math.floor(Math.log10(Math.max(cam.position.length()/4,.01))));
  };
  const hemi=new THREE.HemisphereLight(0xffffff,0x6a6a6a,0.85);scene.add(hemi);
  const sun=new THREE.DirectionalLight(0xffffff,0.55);sun.position.set(4,8,5);scene.add(sun);
  const studio=new THREE.DirectionalLight(0xffffff,0.45);scene.add(studio,studio.target);
  function applyWorld(){applyBg();bgrid.visible=!!WORLD.grid;const u=bgrid.material.uniforms;u.uAxes.value=WORLD.axes?1:0;u.uOpacity.value=WORLD.gridOpacity;
    hemi.intensity=WORLD.ambient;sun.intensity=WORLD.key;studio.intensity=WORLD.studio}
  applyWorld();
  const _o=new THREE.Vector3();
  const studioTick=()=>{_o.set(-0.6,0.9,0.5).applyQuaternion(cam.quaternion);studio.position.copy(cam.position).add(_o.multiplyScalar(5));studio.target.position.copy(BX.s.target)};

  const V=(x,y,z)=>new THREE.Vector3(x,y,z),lm=new THREE.LineBasicMaterial({color:0xd8d8e0,transparent:true,opacity:0.4,depthWrite:false});
  const cube=new THREE.Mesh(new THREE.BoxGeometry(2,2,2),new THREE.MeshStandardMaterial({color:0xb4b4b4,roughness:0.65}));
  cube.name="Cube";
  const dot=new THREE.Points(new THREE.BufferGeometry().setFromPoints([V(0,0,0)]),new THREE.PointsMaterial({color:0xffa028,size:6,sizeAttenuation:false}));
  cube.add(dot);scene.add(cube);

  const camObj=new THREE.Group();camObj.name="Camera";
  const c=[V(-1,-.6,1.8),V(1,-.6,1.8),V(1,.6,1.8),V(-1,.6,1.8)],o=V(0,0,0),pts=[];
  c.forEach((p,i)=>{pts.push(o,p,p,c[(i+1)%4])});
  pts.push(V(-.6,.8,1.8),V(0,1.2,1.8),V(0,1.2,1.8),V(.6,.8,1.8),V(.6,.8,1.8),V(-.6,.8,1.8));
  camObj.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts),lm));
  camObj.position.set(7.36,4.96,6.93);camObj.lookAt(0,0,0);scene.add(camObj);

  const lightObj=new THREE.Group();lightObj.name="Light";
  const ring=r=>{const p=[];for(let i=0;i<=32;i++)p.push(V(Math.cos(i/32*6.2832)*r,Math.sin(i/32*6.2832)*r,0));return new THREE.Line(new THREE.BufferGeometry().setFromPoints(p),lm)};
  lightObj.add(ring(.35),ring(.12),new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0,0,0),V(0,-5.9,0)]),lm));
  lightObj.position.set(4.08,5.9,-1);scene.add(lightObj);

  camObj.userData.kind="camera";cube.userData.kind="cube";cube.userData.prim="Cube";lightObj.userData.kind="light";
  objs=[camObj,cube,lightObj];BX={scene,cam,renderer,gridTick,world:{S:WORLD,apply:applyWorld,save:saveWorld,pull(){WORLD.grid=bgrid.visible},reset(){Object.assign(WORLD,WDEF);applyWorld();saveWorld()}}};
  select(cube);log("Scene ready: Camera, Cube, Light");

  const s={theta:0.816,phi:1.115,r:11.3,target:new THREE.Vector3(0,0,0)};
  BX.s=s;const clampR=r=>Math.min(1500,Math.max(0.05,r)),PHI0=1e-4,PHI1=Math.PI-1e-4,clampPhi=p=>Math.min(PHI1,Math.max(PHI0,p));
  function place(){
    const sp=Math.sin(s.phi);
    cam.position.set(s.target.x+s.r*sp*Math.sin(s.theta),s.target.y+s.r*Math.cos(s.phi),s.target.z+s.r*sp*Math.cos(s.theta));
    cam.lookAt(s.target);
  }
  function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
  addEventListener("resize",resize);resize();
  function panBy(dx,dy){
    const k=2*s.r*Math.tan(cam.fov*Math.PI/360)/innerHeight,right=new THREE.Vector3(),up=new THREE.Vector3();
    cam.updateMatrixWorld();cam.matrixWorld.extractBasis(right,up,new THREE.Vector3());
    s.target.addScaledVector(right,-dx*k).addScaledVector(up,dy*k);
  }
  /* smooth snap to a view (Blender numpad 1/3/7 etc.) */
  let anim=null;
  function viewTo(theta,phi,keepTarget){
    let a=s.theta,b=theta;b=a+Math.atan2(Math.sin(b-a),Math.cos(b-a));
    anim={t0:performance.now(),th0:a,th1:b,ph0:s.phi,ph1:clampPhi(phi)};
  }
  function animStep(now){
    if(!anim)return;const u=Math.min(1,(now-anim.t0)/260),e=u*u*(3-2*u);
    s.theta=anim.th0+(anim.th1-anim.th0)*e;s.phi=anim.ph0+(anim.ph1-anim.ph0)*e;if(u>=1)anim=null;
  }
  const VIEWS={front:[0,Math.PI/2],back:[Math.PI,Math.PI/2],right:[Math.PI/2,Math.PI/2],left:[-Math.PI/2,Math.PI/2],top:[s.theta,PHI0],bottom:[s.theta,PHI1]};
  function snapView(name){const v=VIEWS[name];viewTo(name==="top"||name==="bottom"?Math.round(s.theta/(Math.PI/2))*(Math.PI/2):v[0],v[1])}
  function lookBy(dx,dy){anim=null;const sp=Math.sin(s.phi),P=new THREE.Vector3(s.target.x+s.r*sp*Math.sin(s.theta),s.target.y+s.r*Math.cos(s.phi),s.target.z+s.r*sp*Math.cos(s.theta));
    s.theta-=dx*0.005;s.phi=clampPhi(s.phi-dy*0.005);const q=Math.sin(s.phi);
    s.target.set(P.x-s.r*q*Math.sin(s.theta),P.y-s.r*Math.cos(s.phi),P.z-s.r*q*Math.cos(s.theta))}
  function orbitStep(dth,dph){anim=null;s.theta+=dth;s.phi=clampPhi(s.phi+dph)}
  function frameSel(){if(selObj){const b=new THREE.Box3().setFromObject(selObj),c=new THREE.Vector3(),z=new THREE.Vector3();b.getCenter(c);b.getSize(z);
    s.target.copy(isFinite(c.x)?c:selObj.position);const R=Math.max(z.length(),.5);s.r=clampR(R/Math.tan(cam.fov*Math.PI/360)*.55)}else{s.target.set(0,0,0);s.r=11.3}}
  BX.viewTo=viewTo;BX.snapView=snapView;BX.orbitStep=orbitStep;BX.lookBy=lookBy;BX.frameSel=frameSel;
  function xform(dx,dy){
    const ob=selObj;
    if(tool==="rotate"){ob.rotation.y+=dx*0.01;ob.rotation.x+=dy*0.01}
    else if(tool==="scale"){ob.scale.multiplyScalar(Math.max(0.05,1-dy*0.005))}
    else{
      const f=new THREE.Vector3();cam.getWorldDirection(f);f.y=0;f.normalize();
      const rt=new THREE.Vector3(-f.z,0,f.x),k=s.r*0.0016;
      ob.position.addScaledVector(rt,dx*k).addScaledVector(f,-dy*k);
    }
    dirty=true;
  }

  const ptrs=new Map();let lastDist=0,lastMid=null;
  const info=()=>{const p=[...ptrs.values()];return p.length<2?null:{d:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y),m:{x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2}}};
  canvas.addEventListener("pointerdown",e=>{
    anim=null;if(e.button===1)e.preventDefault();canvas.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const i=info();if(i){lastDist=i.d;lastMid=i.m}
  });
  canvas.addEventListener("pointermove",e=>{
    const p=ptrs.get(e.pointerId);if(!p)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
    if(ptrs.size===1){
      if(e.pointerType==="mouse"&&(e.buttons&6||e.altKey)){anim=null;
        if((e.buttons&2)&&!(e.buttons&4)&&!e.altKey&&!e.shiftKey&&!e.ctrlKey)lookBy(dx,dy);else if(e.shiftKey)panBy(dx,dy);else if(e.ctrlKey)s.r=clampR(s.r*(1+dy*0.01));else{s.theta-=dx*0.01;s.phi=clampPhi(s.phi-dy*0.01)}
      }else if(rd)dragRot(e);else if(hd)dragMove(e);
      else if(selObj&&["scale"].includes(tool))xform(dx,dy);
      else{s.theta-=dx*0.01;s.phi=clampPhi(s.phi-dy*0.01)}
    }else if(ptrs.size===2){
      const i=info();if(i.d>1&&lastDist>1)s.r=clampR(s.r*lastDist/i.d);panBy(i.m.x-lastMid.x,i.m.y-lastMid.y);lastDist=i.d;lastMid=i.m;
    }
  });
  const up=e=>{if(rd&&rd.id===e.pointerId)rdEnd();if(hd&&hd.id===e.pointerId)endMove();ptrs.delete(e.pointerId);lastMid=null;const i=info();if(i){lastDist=i.d;lastMid=i.m}};
  canvas.addEventListener("pointerup",up);canvas.addEventListener("pointercancel",up);
  canvas.addEventListener("wheel",e=>{e.preventDefault();anim=null;const d=e.deltaMode===1?e.deltaY*30:e.deltaY;
    if(e.shiftKey)panBy(0,-d*0.5);else if(e.ctrlKey&&e.deltaMode===0&&Math.abs(e.deltaY)<20)s.r=clampR(s.r*(1+d*0.01));else s.r=clampR(s.r*Math.exp(d*0.0015))},{passive:false});
  canvas.addEventListener("contextmenu",e=>e.preventDefault());

  const taps=window.BXTapTracker();
  canvas.addEventListener("pointerdown",e=>taps.down(e));
  canvas.addEventListener("pointermove",e=>taps.move(e));
  canvas.addEventListener("pointercancel",e=>taps.end(e,true));
  canvas.addEventListener("lostpointercapture",e=>taps.end(e,true));
  window.addEventListener("blur",()=>{taps.reset();ptrs.clear();});
  canvas.addEventListener("pointerup",e=>{
    if(!taps.end(e))return;
    const rc=new THREE.Raycaster();rc.params.Line.threshold=0.2;
    rc.setFromCamera(new THREE.Vector2(e.clientX/innerWidth*2-1,-(e.clientY/innerHeight)*2+1),cam);
    const hit=rc.intersectObjects(objs.filter(x=>x.visible),true)[0];
    let t=hit&&hit.object;while(t&&!objs.includes(t))t=t.parent;
    select(t||null);
  });

  /* ---------- F3X-style move tool ---------- */
  const DEF=[{c:0xe0483c,v:[1,0,0],i:0,n:"X"},{c:0x7ac143,v:[0,0,-1],i:2,n:"Y"},{c:0x4d86e0,v:[0,1,0],i:1,n:"Z"}];
  const hg=new THREE.Group();hg.visible=false;scene.add(hg);
  const arrows=[],hits=[],ID=new THREE.Quaternion(),rc2=new THREE.Raycaster();rc2.params.Line.threshold=0.2;
  DEF.forEach(d=>[1,-1].forEach(sg=>{
    const a=new THREE.Group(),m=new THREE.MeshBasicMaterial({color:d.c,depthTest:false,transparent:true,opacity:.95});
    const sh=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.5,10),m);sh.position.y=.25;
    const cn=new THREE.Mesh(new THREE.ConeGeometry(.17,.38,14),m);cn.position.y=.69;
    sh.renderOrder=cn.renderOrder=999;
    const ht=new THREE.Mesh(new THREE.CylinderGeometry(.32,.32,1.1,6),new THREE.MeshBasicMaterial({visible:false}));ht.position.y=.5;
    a.add(sh,cn,ht);
    const vec=new THREE.Vector3(d.v[0],d.v[1],d.v[2]).multiplyScalar(sg);
    a.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),vec);
    a.userData={d,sg,vec};ht.userData.arrow=a;
    hg.add(a);arrows.push(a);hits.push(ht);
  }));
  let hd=null,mvLocal=false;
  const lbl=$("mvlbl"),mvp=$("mvp");let mvShown=false;
  const ndc=e=>new THREE.Vector2(e.clientX/innerWidth*2-1,-(e.clientY/innerHeight)*2+1);
  const inc=()=>{const v=parseFloat($("mvInc").value);return v>0?v:0};
  const f3=v=>(v>=0?"+":"")+(+v.toFixed(3));
  $("mvG").onclick=()=>{mvLocal=false;$("mvG").classList.add("on");$("mvL").classList.remove("on")};
  $("mvL").onclick=()=>{mvLocal=true;$("mvL").classList.add("on");$("mvG").classList.remove("on")};
  $("mvInc").onfocus=e=>e.target.select();
  ["mvx","mvy","mvz"].forEach((id,i)=>{
    const el=$(id);el.onfocus=()=>el.select();
    el.onchange=()=>{
      const o=selObj,v=parseFloat(el.value);if(!o||isNaN(v))return;
      if(i===0)o.position.x=v;else if(i===1)o.position.z=-v;else o.position.y=v;
      dirty=true;
    };
  });
  function localBox(o){
    const box=new THREE.Box3();o.updateMatrixWorld(true);
    const inv=new THREE.Matrix4().copy(o.matrixWorld).invert();
    o.traverse(c=>{if(c.geometry){c.geometry.computeBoundingBox();
      const b=c.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv,c.matrixWorld));box.union(b)}});
    if(box.isEmpty()){box.min.set(-.3,-.3,-.3);box.max.set(.3,.3,.3)}
    return box;
  }
  function updateHandles(){
    if(tool!=="move"&&tool!=="xform"&&hd)endMove();
    const show=(tool==="move"||tool==="xform")&&selObj&&selObj.visible;
    hg.visible=!!show;if(!show)return;
    const o=selObj;o.updateMatrixWorld(true);
    hg.position.copy(o.position);hg.quaternion.copy(mvLocal?o.quaternion:ID);hg.updateMatrixWorld(true);
    let bmin,bmax;
    if(mvLocal){const b=localBox(o);bmin=b.min.clone().multiply(o.scale);bmax=b.max.clone().multiply(o.scale);
      [bmin,bmax].forEach(v=>{});}
    else{const b=new THREE.Box3().setFromObject(o);bmin=b.min.clone().sub(o.position);bmax=b.max.clone().sub(o.position)}
    const f=cam.position.distanceTo(o.position)*.085;
    arrows.forEach(a=>{
      const {d,vec}=a.userData;
      let ext=vec.getComponent(d.i)>0?bmax.getComponent(d.i):-bmin.getComponent(d.i);
      ext=Math.max(Math.abs(ext),.05);
      a.position.copy(vec).multiplyScalar(ext+.15*f);a.scale.setScalar(f);
      a.visible=!hd||hd.arrow===a;
    });
  }
  function updatePanel(){
    const show=tool==="move"&&!!selObj;
    if(show!==mvShown){mvShown=show;mvp.style.display=show?"block":"none"}
    if(!show)return;
    const p=selObj.position,v=[p.x,-p.z,p.y];
    ["mvx","mvy","mvz"].forEach((id,i)=>{const el=$(id);if(document.activeElement!==el)el.value=+v[i].toFixed(3)});
  }
  function axisParam(e,P0,u){
    rc2.setFromCamera(ndc(e),cam);
    const v=rc2.ray.direction,w=P0.clone().sub(rc2.ray.origin);
    const b=u.dot(v),d=u.dot(w),ee=v.dot(w),den=1-b*b;
    return den<1e-4?null:(b*ee-d)/den;
  }
  function endMove(){hd=null;lbl.style.display="none"}
  function showLbl(e,t){lbl.textContent=t;lbl.style.display="block";lbl.style.left=Math.min(innerWidth-120,e.clientX+16)+"px";lbl.style.top=Math.max(40,e.clientY-40)+"px"}
  function dragMove(e){
    const o=selObj;if(!o||!hd)return;const step=inc();
    if(hd.mode==="axis"){
      const t=axisParam(e,hd.P0,hd.u);if(t===null)return;
      let dl=t-hd.t0;if(step)dl=Math.round(dl/step)*step;
      o.position.copy(hd.P0).addScaledVector(hd.u,dl);
      showLbl(e,hd.arrow.userData.d.n+" "+f3(dl*hd.arrow.userData.sg)+" m");
    }else{
      rc2.setFromCamera(ndc(e),cam);
      const X=rc2.ray.intersectPlane(hd.pl,new THREE.Vector3());if(!X)return;
      let dx=X.x-hd.X0.x,dz=X.z-hd.X0.z;
      if(step){dx=Math.round(dx/step)*step;dz=Math.round(dz/step)*step}
      o.position.set(hd.P0.x+dx,hd.P0.y,hd.P0.z+dz);
      showLbl(e,"X "+f3(dx)+"  Y "+f3(-dz)+" m");
    }
    dirty=true;
  }
  canvas.addEventListener("pointerdown",e=>{
    if(ptrs.size>1){endMove();return}
    if((tool!=="move"&&tool!=="xform")||!selObj||!selObj.visible)return;
    rc2.setFromCamera(ndc(e),cam);
    const h=rc2.intersectObjects(hits,false)[0];
    if(h){
      const a=h.object.userData.arrow,u=a.userData.vec.clone().applyQuaternion(hg.quaternion).normalize();
      const P0=selObj.position.clone(),t0=axisParam(e,P0,u);if(t0===null)return;
      hd={id:e.pointerId,mode:"axis",arrow:a,u,P0,t0};tapStart=null;return;
    }
    if(rc2.intersectObject(selObj,true)[0]){
      const P0=selObj.position.clone(),pl=new THREE.Plane(new THREE.Vector3(0,1,0),-P0.y);
      const X0=rc2.ray.intersectPlane(pl,new THREE.Vector3());if(!X0)return;
      hd={id:e.pointerId,mode:"plane",P0,pl,X0};tapStart=null;
    }
  });
  canvas.addEventListener("pointercancel",()=>endMove());


  /* ---------- Blender-style rotate gizmo (rings, live degrees label, modal status bar) ---------- */
  let rd=null;
  const rg=new THREE.Group();rg.visible=false;scene.add(rg);
  const rings=[],rhits=[];
  DEF.forEach(d=>{
    const u=new THREE.Vector3(d.v[0],d.v[1],d.v[2]),g=new THREE.Group();g.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),u);
    const r=new THREE.Mesh(new THREE.TorusGeometry(1,.02,8,80),new THREE.MeshBasicMaterial({color:d.c,depthTest:false,transparent:true,opacity:.95}));r.renderOrder=999;
    const h=new THREE.Mesh(new THREE.TorusGeometry(1,.14,6,40),new THREE.MeshBasicMaterial({visible:false}));
    h.userData.ring=g;g.userData={d};g.add(r,h);rg.add(g);rings.push(g);rhits.push(h)});
  const wm=new THREE.MeshBasicMaterial({color:0x4d86e0,transparent:true,opacity:.35,depthTest:false,side:THREE.DoubleSide});
  const wedge=new THREE.Mesh(new THREE.CircleGeometry(1,64,0,.001),wm);wedge.renderOrder=998;
  const axl=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,0,-5),new THREE.Vector3(0,0,5)]),new THREE.LineBasicMaterial({color:0x4d86e0,depthTest:false}));axl.renderOrder=999;
  const ptl=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3(1.6,0,0)]),new THREE.LineBasicMaterial({color:0xffffff,depthTest:false,transparent:true,opacity:.85}));ptl.renderOrder=999;
  wedge.visible=axl.visible=ptl.visible=false;rg.add(wedge,axl,ptl);
  const wrapA=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
  function ringAngle(e,g){
    rc2.setFromCamera(ndc(e),cam);
    const n=new THREE.Vector3(0,0,1).applyQuaternion(g.getWorldQuaternion(new THREE.Quaternion())).normalize();
    const pl=new THREE.Plane().setFromNormalAndCoplanarPoint(n,g.getWorldPosition(new THREE.Vector3()));
    const X=rc2.ray.intersectPlane(pl,new THREE.Vector3());if(!X)return null;
    const L=g.worldToLocal(X);return{a:Math.atan2(L.y,L.x),n};
  }
  function updateRot(){
    const show=tool==="rotate"&&selObj&&selObj.visible;rg.visible=!!show;
    if(!show){if(rd)rdEnd();return}
    const o=selObj;
    if(!rd){rg.position.copy(o.position);rg.quaternion.copy(mvLocal?o.quaternion:ID)}
    rg.scale.setScalar(cam.position.distanceTo(o.position)*.17);rg.updateMatrixWorld(true);
    rings.forEach(g=>{g.visible=!rd||rd.g===g});
  }
  function rdEnd(){if(!rd)return;rd=null;wedge.visible=axl.visible=ptl.visible=false;rg.add(wedge,axl,ptl);lbl.style.display="none";document.body.classList.remove("modal")}
  function dragRot(e){
    const o=selObj;if(!o||!rd)return;const r=ringAngle(e,rd.g);if(!r)return;
    const raw=wrapA(r.a-rd.a0);rd.acc+=wrapA(raw-rd.prev);rd.prev=raw;
    let d=rd.acc;if(window.BXSNAP==="Increment"||e.ctrlKey){const st=Math.PI/36;d=Math.round(d/st)*st}
    o.quaternion.copy(rd.q0).premultiply(new THREE.Quaternion().setFromAxisAngle(rd.n,d));
    wedge.geometry.dispose();wedge.geometry=new THREE.CircleGeometry(1,64,rd.a0,d||1e-4);ptl.rotation.z=rd.a0+d;
    const hb=$("hdr2"),y=(hb?hb.getBoundingClientRect().bottom:60)+8;
    lbl.textContent="Rotation: "+(d*180/Math.PI).toFixed(2)+(mvLocal?" local":" global");lbl.style.display="block";
    lbl.style.left=Math.max(8,innerWidth/2-80)+"px";lbl.style.top=y+"px";
    dirty=true;
  }
  canvas.addEventListener("pointerdown",e=>{
    if(ptrs.size>1){rdEnd();return}
    if(tool!=="rotate"||!selObj||!selObj.visible)return;
    rc2.setFromCamera(ndc(e),cam);
    const h=rc2.intersectObjects(rhits,false)[0];if(!h)return;
    const g=h.object.userData.ring,r=ringAngle(e,g);if(!r)return;
    rd={id:e.pointerId,g,q0:selObj.quaternion.clone(),a0:r.a,prev:0,acc:0,n:r.n};
    g.add(wedge,axl,ptl);wedge.visible=axl.visible=ptl.visible=true;
    const c=g.userData.d.c;wm.color.setHex(c);axl.material.color.setHex(c);ptl.rotation.z=r.a;
    document.body.classList.add("modal");tapStart=null;
  });
  addEventListener("keydown",e=>{if(e.key==="Escape"&&rd&&selObj){selObj.quaternion.copy(rd.q0);dirty=true;rdEnd()}});

  function dragBtn(el,fn){
    let id=null,lx=0,ly=0;
    el.addEventListener("pointerdown",e=>{e.preventDefault();id=e.pointerId;el.setPointerCapture(id);lx=e.clientX;ly=e.clientY});
    el.addEventListener("pointermove",e=>{if(e.pointerId!==id)return;fn(e.clientX-lx,e.clientY-ly);lx=e.clientX;ly=e.clientY});
    ["pointerup","pointercancel"].forEach(t=>el.addEventListener(t,()=>{id=null}));
  }
  dragBtn($("bz"),(dx,dy)=>{s.r=clampR(s.r*(1+dy*0.01))});dragBtn($("bp"),panBy);
  let vy=0;
  [["bu",1],["bd",-1]].forEach(([id,d])=>{const el=$(id);if(!el)return;
    el.addEventListener("pointerdown",e=>{e.preventDefault();el.setPointerCapture(e.pointerId);vy=d;anim=null});
    ["pointerup","pointercancel","lostpointercapture"].forEach(t=>el.addEventListener(t,()=>{if(vy===d)vy=0}))});

  const gx=$("gz").getContext("2d"),GZ=80,GS=3;
  $("gz").width=$("gz").height=GZ*GS;
  const AXES=[["X",1,0,0,"#ff3653","right","left"],["Y",0,0,-1,"#8bdc00","back","front"],["Z",0,1,0,"#2c8fff","top","bottom"]];
  const gzS={hover:null,press:null,active:false},angN=a=>Math.atan2(Math.sin(a),Math.cos(a));
  function curView(){const e=0.012,t=s.theta,p=s.phi;
    if(p<e)return"top";if(p>Math.PI-e)return"bottom";
    if(Math.abs(p-Math.PI/2)<e){for(const [n,th] of [["front",0],["right",Math.PI/2],["back",Math.PI],["left",-Math.PI/2]])if(Math.abs(angN(t-th))<e)return n}
    return null}
  const viewTitle=()=>{const v=curView();return v?v[0].toUpperCase()+v.slice(1)+" Perspective":"User Perspective"};
  BX.viewName=viewTitle;
  function gzPts(){const q=cam.quaternion.clone().invert(),P=[];
    AXES.forEach(a=>[1,-1].forEach(sg=>{const v=new THREE.Vector3(a[1]*sg,a[2]*sg,a[3]*sg).applyQuaternion(q);
      P.push({x:40+v.x*24,y:40-v.y*24,z:v.z,l:(sg>0?"":"-")+a[0],c:a[4],pos:sg>0,view:sg>0?a[5]:a[6]})}));return P}
  function drawGizmo(){
    const c=gx;c.setTransform(GS,0,0,GS,0,0);c.clearRect(0,0,GZ,GZ);
    const act=gzS.active||gzS.hover!==null;
    c.fillStyle=act?"rgba(255,255,255,.17)":"rgba(255,255,255,.07)";c.beginPath();c.arc(40,40,38,0,6.2832);c.fill();
    const P=gzPts().sort((a,b)=>a.z-b.z),cv=curView();
    P.forEach(p=>{
      const d=(p.z+1)/2,f=0.55+0.45*d,r=(p.pos?8:6.2)*(0.85+0.15*d),hot=gzS.hover===p.view||gzS.press===p.view;
      if(p.pos){c.globalAlpha=0.35+0.65*d;c.strokeStyle=p.c;c.lineWidth=2.2;c.lineCap="round";c.beginPath();c.moveTo(40,40);c.lineTo(p.x,p.y);c.stroke()}
      c.globalAlpha=p.pos?Math.max(.55,f):Math.max(.4,f*.9);
      c.beginPath();c.arc(p.x,p.y,r+(hot?1.5:0),0,6.2832);c.fillStyle=p.pos?p.c:"rgba(30,30,34,.88)";c.fill();
      if(!p.pos){c.lineWidth=1.6;c.strokeStyle=p.c;c.stroke()}
      if(hot||cv===p.view){c.globalAlpha=1;c.lineWidth=1.8;c.strokeStyle="#fff";c.beginPath();c.arc(p.x,p.y,r+3,0,6.2832);c.stroke()}
      c.globalAlpha=Math.max(.55,f);
      if(p.pos||p.z>0.2||hot){c.fillStyle=p.pos?"#111":"#fff";c.font=(p.pos?"700 10px":"700 8px")+" Inter,system-ui,sans-serif";c.textAlign="center";c.textBaseline="middle";c.fillText(p.l,p.x,p.y+.5)}
    });
    c.globalAlpha=1;
    const lab=$("gzlab"),t=viewTitle().replace(" Perspective","");if(lab&&lab._t!==t){lab._t=t;lab.textContent=t}
  }

  /* gizmo interaction: tap a ball to snap (tap again for the opposite side), drag to orbit */
  {const gc=$("gz");
    const hit=e=>{const r=gc.getBoundingClientRect(),W=r.width/GZ,px=(e.clientX-r.left)/W,py=(e.clientY-r.top)/W;
      const h=gzPts().sort((a,b)=>b.z-a.z).find(p=>Math.hypot(p.x-px,p.y-py)<=(p.pos?8:6.5)+(e.pointerType==="touch"?6:3));return h?h.view:null};
    let g=null;const opp={front:"back",back:"front",left:"right",right:"left",top:"bottom",bottom:"top"};
    gc.addEventListener("pointerdown",e=>{e.preventDefault();e.stopPropagation();gc.setPointerCapture(e.pointerId);g={x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,m:false};anim=null;gzS.active=true;gzS.press=hit(e)});
    gc.addEventListener("pointermove",e=>{
      if(!g){if(e.pointerType==="mouse")gzS.hover=hit(e);return}
      const dx=e.clientX-g.x,dy=e.clientY-g.y;g.x=e.clientX;g.y=e.clientY;
      if(Math.hypot(e.clientX-g.sx,e.clientY-g.sy)>6){g.m=true;gzS.press=null}
      if(g.m){s.theta-=dx*0.012;s.phi=clampPhi(s.phi-dy*0.012)}});
    gc.addEventListener("pointerleave",()=>{if(!g)gzS.hover=null});
    gc.addEventListener("pointerup",e=>{if(!g)return;const w=g,v=gzS.press;g=null;gzS.active=false;gzS.press=null;if(w.m||!v)return;snapView(curView()===v?opp[v]:v)});
    gc.addEventListener("pointercancel",()=>{g=null;gzS.active=false;gzS.press=null})}
  const keyv={f:0,r:0,u:0,slow:0};BX.keyv=keyv;
  let last=performance.now();
  (function loop(now){
    requestAnimationFrame(loop);
    const dt=Math.min(0.05,((now||last)-last)/1000);last=now||last;
    animStep(performance.now());
    if(joy.x||joy.y||vy||keyv.f||keyv.r||keyv.u){
      const f=new THREE.Vector3();cam.getWorldDirection(f);f.y=0;if(f.lengthSq()<1e-6){f.set(-Math.sin(s.theta),0,-Math.cos(s.theta))}f.normalize();
      const rt=new THREE.Vector3(-f.z,0,f.x),sp=Math.max(s.r,1)*1.2*dt;
      const fd=cam.getWorldDirection(new THREE.Vector3()),sl=keyv.slow?0.25:1;
      s.target.addScaledVector(f,-joy.y*sp).addScaledVector(fd,keyv.f*sp*sl).addScaledVector(rt,joy.x*sp+keyv.r*sp*sl);s.target.y+=vy*sp+keyv.u*sp*sl;
    }
    place();cam.updateMatrixWorld();
    if(dirty){dirty=false;refresh()}
    if(selBox)selBox.update();window.AX&&AX.tick();
    updateHandles();updateRot();updatePanel();
    cam.updateMatrixWorld();cam.matrixWorldInverse.copy(cam.matrixWorld).invert();gridTick();studioTick();
    renderer.render(scene,cam);drawGizmo();
  })();
}

/* ---------- timeline ---------- */
let timer=null;
$("play").onclick=()=>{
  if(timer){clearInterval(timer);timer=null;$("play").innerHTML=ic("play");return}
  $("play").innerHTML=ic("pause");
  const A=window.ANI||{start:1,end:250,fps:24};timer=setInterval(()=>{let f=(parseInt($("frame").value)||1)+1;if(f>A.end)f=A.start;$("frame").value=f},1000/A.fps);
};


/* ================= BlendX3D+ : primitives, menus, undo, export ================= */
const enc=s=>new TextEncoder().encode(s);
let expSel=false,FIX={};
const toast=(m)=>{const t=$("toast");t.textContent=m;t.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove("on"),2200);log(m)};
Object.assign(IC,{"m_circle": "<circle cx=\"12\" cy=\"12\" r=\"9\"/>", "m_grid": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"1\"/><path d=\"M9 3v18M15 3v18M3 9h18M3 15h18\"/>", "m_monkey": "<circle cx=\"12\" cy=\"13\" r=\"7\"/><circle cx=\"4.5\" cy=\"10\" r=\"2.5\"/><circle cx=\"19.5\" cy=\"10\" r=\"2.5\"/><circle cx=\"9.5\" cy=\"12\" r=\".6\"/><circle cx=\"14.5\" cy=\"12\" r=\".6\"/><path d=\"M9.5 16.5c1.5 1 3.5 1 5 0\"/>", "m_capsule": "<rect x=\"7\" y=\"2.5\" width=\"10\" height=\"19\" rx=\"5\"/>", "m_hemi": "<path d=\"M3 16a9 9 0 0 1 18 0Z\"/><path d=\"M3 16c0 2 4 3.5 9 3.5s9-1.5 9-3.5\"/>", "m_pyramid": "<path d=\"M12 3 2.5 17 12 21l9.5-4Z\"/><path d=\"M12 3v18M2.5 17 12 14l9.5 3\"/>", "m_wedge": "<path d=\"M3 19h18V6Z\"/>", "m_tetra": "<path d=\"M12 3 3 19h18Z\"/><path d=\"M12 3v16M3 19l9-4 9 4\"/>", "m_octa": "<path d=\"M12 2 4 12l8 10 8-10Z\"/><path d=\"M4 12h16\"/>", "m_dodeca": "<path d=\"M12 2.5 20.5 8v8L12 21.5 3.5 16V8Z\"/><path d=\"M12 8l4 3-1.5 5h-5L8 11Z\"/>", "m_knot": "<path d=\"M12 12c0-4 4-8 7-6s1 8-4 11-9 3-10 0 3-6 7-5\"/>", "m_pipe": "<ellipse cx=\"12\" cy=\"6\" rx=\"8\" ry=\"3\"/><path d=\"M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6\"/><ellipse cx=\"12\" cy=\"6\" rx=\"4.5\" ry=\"1.6\"/>", "m_spring": "<path d=\"M6 4h10a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h10a3 3 0 0 1 0 6H6\"/>", "m_star": "<path d=\"m12 2 3 6.5 7 .9-5.2 4.8 1.4 7L12 17.8 5.8 21.2l1.4-7L2 9.4l7-.9Z\"/>", "m_arrow": "<path d=\"M12 21V7M5 12l7-8 7 8\"/>", "m_gear": "<circle cx=\"12\" cy=\"12\" r=\"3\"/><circle cx=\"12\" cy=\"12\" r=\"6.5\"/><path d=\"M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1\"/>"});
const PRIMS=(function(){
const P=Math.PI;
const flat=g=>{g.rotateX(-P/2);return g};
const T=(g,x,y,z,sx,sy,sz,rz)=>{g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x||0,y||0,z||0),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,rz||0)),new THREE.Vector3(sx||1,sy||1,sz||1)));return g};
const merge=l=>{l=l.map(g=>g.index?g.toNonIndexed():g);let n=0;l.forEach(g=>n+=g.attributes.position.array.length);
  const out=new THREE.BufferGeometry();
  ["position","normal","uv"].forEach(k=>{const sz=k==="uv"?2:3,a=new Float32Array(n/3*sz);let o=0;l.forEach(g=>{const at=g.attributes[k];if(at)a.set(at.array,o);o+=g.attributes.position.count*sz});out.setAttribute(k,new THREE.BufferAttribute(a,sz))});
  return out};
const flip=g=>{g=g.index?g.toNonIndexed():g;["position","normal","uv"].forEach(k=>{const at=g.attributes[k],sz=at.itemSize,a=at.array;for(let i=0;i<a.length;i+=sz*3)for(let j=0;j<sz;j++){const t=a[i+sz+j];a[i+sz+j]=a[i+2*sz+j];a[i+2*sz+j]=t}});const nn=g.attributes.normal.array;for(let i=0;i<nn.length;i++)nn[i]=-nn[i];return g};
const lathe=(pts,seg)=>new THREE.LatheGeometry(pts.map(q=>new THREE.Vector2(q[0],q[1])),seg||32);
return{
 Plane:()=>flat(new THREE.PlaneGeometry(2,2)),
 Cube:()=>new THREE.BoxGeometry(2,2,2),
 Circle:()=>flat(new THREE.CircleGeometry(1,32)),
 "UV Sphere":()=>new THREE.SphereGeometry(1,32,16),
 Icosphere:()=>new THREE.IcosahedronGeometry(1,2),
 Cylinder:()=>new THREE.CylinderGeometry(1,1,2,32),
 Cone:()=>new THREE.ConeGeometry(1,2,32),
 Torus:()=>new THREE.TorusGeometry(1,.35,16,48),
 Grid:()=>flat(new THREE.PlaneGeometry(2,2,10,10)),
 Monkey:()=>{const S=(r,w,h,x,y,z,sx,sy,sz,rz)=>T(new THREE.SphereGeometry(r,w,h),x,y,z,sx,sy,sz,rz);
  return merge([
   S(1,24,16,0,.1,0,1,.92,.95),
   S(.5,16,12,0,-.35,.75,1.1,.75,.8),
   S(.17,10,8,0,-.2,1.2,1.4,.8,.8),
   S(.19,12,10,-.38,.3,.82,1,1,.6),S(.19,12,10,.38,.3,.82,1,1,.6),
   S(.3,12,8,-.4,.58,.82,1.25,.32,.6,.25),S(.3,12,8,.4,.58,.82,1.25,.32,.6,-.25),
   S(.35,12,8,-.5,-.45,.55),S(.35,12,8,.5,-.45,.55),
   S(.5,14,10,-1.05,.15,-.05,.28,.8,.7),S(.5,14,10,1.05,.15,-.05,.28,.8,.7)
  ])},
 Capsule:()=>{const r=.6,h=1,n=10,q=[];for(let i=0;i<=n;i++){const t=-P/2+i/n*P/2;q.push([Math.cos(t)*r,-h/2+Math.sin(t)*r])}for(let i=0;i<=n;i++){const t=i/n*P/2;q.push([Math.cos(t)*r,h/2+Math.sin(t)*r])}return lathe(q,32)},
 Hemisphere:()=>{const d=new THREE.SphereGeometry(1,32,12,0,P*2,0,P/2),c=new THREE.CircleGeometry(1,32);c.rotateX(P/2);const g=merge([d,c]);g.translate(0,-.5,0);return g},
 Pyramid:()=>{const g=new THREE.ConeGeometry(Math.SQRT2,2,4,1);g.rotateY(P/4);return g},
 Wedge:()=>{const sh=new THREE.Shape();sh.moveTo(-1,-1);sh.lineTo(1,-1);sh.lineTo(1,1);sh.closePath();const g=new THREE.ExtrudeGeometry(sh,{depth:2,bevelEnabled:false});g.translate(0,0,-1);g.rotateY(P/2);return g},
 Tetrahedron:()=>new THREE.TetrahedronGeometry(1.2),
 Octahedron:()=>new THREE.OctahedronGeometry(1.2),
 Dodecahedron:()=>new THREE.DodecahedronGeometry(1),
 "Torus Knot":()=>new THREE.TorusKnotGeometry(.8,.24,128,16,2,3),
 Pipe:()=>{const ro=1,ri=.7,h=2,o=new THREE.CylinderGeometry(ro,ro,h,32,1,true),i=flip(new THREE.CylinderGeometry(ri,ri,h,32,1,true));
  const t=new THREE.RingGeometry(ri,ro,32);t.rotateX(-P/2);t.translate(0,h/2,0);const b=new THREE.RingGeometry(ri,ro,32);b.rotateX(P/2);b.translate(0,-h/2,0);return merge([o,i,t,b])},
 Spring:()=>{const c=new THREE.Curve();c.getPoint=function(t,o){o=o||new THREE.Vector3();const a=t*P*7;return o.set(Math.cos(a)*.7,t*2.4-1.2,Math.sin(a)*.7)};return new THREE.TubeGeometry(c,160,.13,10,false)},
 Star:()=>{const sh=new THREE.Shape();for(let i=0;i<10;i++){const r=i%2?.45:1,a=P/2+i*P/5,x=Math.cos(a)*r,y=Math.sin(a)*r;i?sh.lineTo(x,y):sh.moveTo(x,y)}sh.closePath();const g=new THREE.ExtrudeGeometry(sh,{depth:.4,bevelEnabled:false});g.translate(0,0,-.2);return g},
 Arrow:()=>{const a=new THREE.CylinderGeometry(.12,.12,1.4,16),b=new THREE.ConeGeometry(.35,.8,24);a.translate(0,-.3,0);b.translate(0,.8,0);const g=merge([a,b]);g.translate(0,-.1,0);return g},
 Gear:()=>{const n=12,p=P*2/n,sh=new THREE.Shape();for(let i=0;i<n;i++){const a=i*p;[[.8,-.5],[1,-.28],[1,.28],[.8,.5]].forEach((q,j)=>{const x=Math.cos(a+q[1]*p)*q[0],y=Math.sin(a+q[1]*p)*q[0];(i||j)?sh.lineTo(x,y):sh.moveTo(x,y)})}sh.closePath();
  const hole=new THREE.Path();hole.absarc(0,0,.3,0,P*2,true);sh.holes.push(hole);const g=new THREE.ExtrudeGeometry(sh,{depth:.4,bevelEnabled:false,curveSegments:16});g.rotateX(-P/2);g.translate(0,-.2,0);return g}
}})();
const dotG=()=>new THREE.BufferGeometry().setFromPoints([new THREE.Vector3()]);
/* ---- Roblox surface textures: Smooth, Smooth No Outlines, Studs, Inlet, Universal, Glue, Weld, Hinge, Motor, Stepping Motor ---- */
var RBX=(function(){
  const N=256,DEF=2/3,TX={},UM=new WeakMap();
  const poly=(g,f,p)=>{g.fillStyle=f;g.beginPath();p.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath();g.fill()};
  const disc=(g,x,y,r,f)=>{g.fillStyle=f;g.beginPath();g.arc(x,y,r,0,7);g.fill()};
  function bevel(g,x,y,w,h,d,up){
    const a=up?"rgba(255,255,255,.6)":"rgba(0,0,0,.55)",b=up?"rgba(0,0,0,.5)":"rgba(255,255,255,.45)";
    poly(g,a,[[x,y],[x+w,y],[x+w-d,y+d],[x+d,y+d],[x+d,y+h-d],[x,y+h]]);
    poly(g,b,[[x+w,y+h],[x,y+h],[x+d,y+h-d],[x+w-d,y+h-d],[x+w-d,y+d],[x+w,y]]);
  }
  function cell(g,cx,cy,s,up){
    const x=cx-s/2,y=cy-s/2,d=s*.14;
    if(up){g.fillStyle="rgba(0,0,0,.22)";g.fillRect(x+d*.9,y+d*.9,s,s);g.fillStyle="rgba(255,255,255,.07)";g.fillRect(x,y,s,s)}
    else{g.fillStyle="rgba(0,0,0,.16)";g.fillRect(x,y,s,s)}
    bevel(g,x,y,s,s,d,up);
  }
  function groove(g,x1,y1,x2,y2,w){
    g.lineCap="butt";
    g.strokeStyle="rgba(255,255,255,.4)";g.lineWidth=w*.8;g.beginPath();g.moveTo(x1+w*.8,y1+w*.8);g.lineTo(x2+w*.8,y2+w*.8);g.stroke();
    g.strokeStyle="rgba(0,0,0,.55)";g.lineWidth=w;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();
  }
  const glue=g=>{const st=N/2,M=N*2,w=N*.03;for(let c=-N;c<=N*2;c+=st){groove(g,c+M,-M,c-M,M,w);groove(g,c-M,-M,c+M,M,w)}};
  const weld=g=>{const w=N*.03;groove(g,0,0,N,N,w*1.4);groove(g,N,0,0,N,w*1.4);
    groove(g,N/2,0,N,N/2,w);groove(g,N,N/2,N/2,N,w);groove(g,N/2,N,0,N/2,w);groove(g,0,N/2,N/2,0,w)};
  const hinge=g=>{const c=N/2,L=N*.17,R=N*.055;g.save();g.translate(c,c);g.rotate(-.5);
    g.fillStyle="rgba(0,0,0,.25)";g.fillRect(-L+5,-R+7,2*L,2*R);
    const gr=g.createLinearGradient(0,-R,0,R);gr.addColorStop(0,"#fff27a");gr.addColorStop(.5,"#f2e000");gr.addColorStop(1,"#a89b00");
    g.fillStyle=gr;g.fillRect(-L,-R,2*L,2*R);
    g.fillStyle="#b3a600";g.beginPath();g.ellipse(-L,0,R*.55,R,0,0,7);g.fill();
    g.fillStyle="#ffee33";g.beginPath();g.ellipse(L,0,R*.55,R,0,0,7);g.fill();g.restore()};
  const motor=(g,st)=>{const c=N/2;
    disc(g,c+4,c+6,N*.15,"rgba(0,0,0,.25)");
    disc(g,c,c,N*.15,st?"#2b2d31":"#eceff3");
    disc(g,c,c,N*.115,st?"#f4f6f8":"#8d949c");
    if(st)disc(g,c,c,N*.095,"#3a3d42");
    disc(g,c,c,N*.085,"#f2e000");
    disc(g,c,c,N*.035,st?"#1a1a1a":"#bfb200");
    disc(g,c-N*.03,c-N*.03,N*.016,"rgba(255,255,255,.55)")};
  const CFG={
    "Smooth":{ol:1},"Smooth No Outlines":{},
    "Studs":{d:g=>cell(g,N/2,N/2,N*.54,true)},
    "Inlet":{d:g=>cell(g,N/2,N/2,N*.54,false)},
    "Universal":{cells:2,d:g=>{const h=N/2,s=h*.54;cell(g,h/2,h/2,s,true);cell(g,h*1.5,h*1.5,s,true);cell(g,h*1.5,h/2,s,false);cell(g,h/2,h*1.5,s,false)}},
    "Glue":{cells:3,d:glue},"Weld":{cells:3,d:weld},
    "Hinge":{cells:3,clamp:1,d:hinge},"Motor":{cells:3,clamp:1,d:g=>motor(g,0)},"Stepping Motor":{cells:3,clamp:1,d:g=>motor(g,1)}
  };
  const NAMES=Object.keys(CFG);
  const tex=t=>{if(TX[t])return TX[t];const c=document.createElement("canvas");c.width=c.height=N;CFG[t].d(c.getContext("2d"));
    const x=new THREE.CanvasTexture(c);x.premultiplyAlpha=true;x.wrapS=x.wrapT=CFG[t].clamp?THREE.ClampToEdgeWrapping:THREE.RepeatWrapping;x.anisotropy=8;return TX[t]=x};
  const FRAG=`
if(uRbOn>.5||uRbOl>.5){
  vec3 an=abs(vRbN);vec2 p,e;
  if(an.x>an.y&&an.x>an.z){p=vRbP.zy;e=vRbS.zy;}else if(an.y>an.z){p=vRbP.xz;e=vRbS.xz;}else{p=vRbP.xy;e=vRbS.xy;}
  vec4 t=texture2D(uRbTex,p/(uRbTile*uRbCells)+.5);
  if(uRbOn>.5)diffuseColor.rgb=diffuseColor.rgb*(1.-t.a)+t.rgb;
  if(uRbOl>.5){vec2 d=e-abs(p);float ed=min(d.x,d.y);diffuseColor.rgb*=1.-.28*(1.-smoothstep(0.,.045,ed));}
}`;
  function hook(m){
    const u={uRbTex:{value:null},uRbTile:{value:DEF},uRbCells:{value:1},uRbOn:{value:0},uRbOl:{value:0}};UM.set(m,u);
    m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,u);
      sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nvarying vec3 vRbP;varying vec3 vRbN;varying vec3 vRbS;")
        .replace("#include <begin_vertex>","#include <begin_vertex>\nvRbS=vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));vRbP=position*vRbS;vRbN=normal;");
      sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nvarying vec3 vRbP;varying vec3 vRbN;varying vec3 vRbS;uniform sampler2D uRbTex;uniform float uRbTile,uRbCells,uRbOn,uRbOl;")
        .replace("#include <map_fragment>","#include <map_fragment>\n"+FRAG)};
    m.customProgramCacheKey=()=>"rbx";m.needsUpdate=true;return u;
  }
  function apply(o,type,tile){
    if(!o||!o.isMesh)return;const m=o.material;if(!CFG[type])type="None";
    if(tile)o.userData.surfTile=tile;
    let u=UM.get(m);
    if(!u){if(type==="None"){delete o.userData.surf;return}u=hook(m)}
    const c=CFG[type]||{},p=o.userData.prim,box=!p||p==="Cube"||p==="Plane";
    u.uRbOn.value=c.d?1:0;u.uRbTex.value=c.d?tex(type):null;u.uRbCells.value=c.cells||1;
    u.uRbTile.value=o.userData.surfTile||DEF;u.uRbOl.value=c.ol&&box?1:0;
    if(type==="None")delete o.userData.surf;else o.userData.surf=type;
  }
  function thumb(t){const S=72,c=document.createElement("canvas");c.width=c.height=S;const g=c.getContext("2d"),cf=CFG[t];
    g.fillStyle="#b4b4b4";g.fillRect(0,0,S,S);
    if(cf&&cf.d){const o=document.createElement("canvas");o.width=o.height=N;cf.d(o.getContext("2d"));
      if((cf.cells||1)===1){const k=3,q=S/k;for(let i=0;i<k;i++)for(let j=0;j<k;j++)g.drawImage(o,i*q,j*q,q,q)}else g.drawImage(o,0,0,S,S)}
    else if(t==="Smooth"){g.strokeStyle="rgba(0,0,0,.3)";g.lineWidth=3;g.strokeRect(1.5,1.5,S-3,S-3)}
    return c.toDataURL()}
  return{names:NAMES,apply,thumb};
})();
function applyRbx(o,t,k){RBX.apply(o,t,k)}
function rbxSync(o){const g=document.getElementById("msf");if(!g)return;
  if(!g._t){g._t=1;g.querySelectorAll("button").forEach(b=>{b.firstChild.src=RBX.thumb(b.dataset.v)})}
  const cur=o.userData.surf||"None";g.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.v===cur))}
function mk(prim,name){
  const m=new THREE.Mesh((PRIMS[prim]||PRIMS.Cube)(),new THREE.MeshStandardMaterial({color:0xb4b4b4,roughness:.65,metalness:0}));
  m.name=name;m.userData.kind="cube";m.userData.prim=prim;
  m.add(new THREE.Points(dotG(),new THREE.PointsMaterial({color:0xffa028,size:6,sizeAttenuation:false})));return m;
}
function uniq(b){b=b.replace(/\.\d+$/,"");const u=new Set(objs.map(o=>o.name));if(!u.has(b))return b;for(let i=1;;i++){const n=b+"."+String(i).padStart(3,"0");if(!u.has(n))return n}}
function addObj(o){BX.scene.add(o);objs.push(o);dirty=true;select(o)}
function addPrim(p){addObj(mk(p,uniq(p.split(" ").pop())));toast("Added "+selObj.name)}
function dup(){const o=selObj;if(!o||!o.userData.prim)return toast("Select a mesh first");const c=mk(o.userData.prim,uniq(o.name));c.position.copy(o.position);c.rotation.copy(o.rotation);c.scale.copy(o.scale);c.material.copy(o.material);if(o.userData.geo&&window.BXG)BXG.apply(c,o.userData.geo);applyRbx(c,o.userData.surf||"None",o.userData.surfTile);c.position.x+=1;addObj(c)}
function del(){if(window.BXG&&BXG.on())return BXG.del();const o=selObj;if(!o)return toast("Nothing selected");BX.scene.remove(o);objs=objs.filter(x=>x!==o);if(o.geometry)o.geometry.dispose();select(null);toast("Deleted "+o.name)}
function cycle(d){if(!objs.length)return;select(objs[(objs.indexOf(selObj)+d+objs.length)%objs.length])}
function withSel(f){if(!selObj)return toast("Select an object first");f(selObj);dirty=true;refresh()}
/* ---- undo / redo (state snapshots, committed when the scene settles) ---- */
const snap=ws=>JSON.stringify({s:ws?objs.indexOf(selObj):0,anim:window.ANI?{start:ANI.start,end:ANI.end,fps:ANI.fps,step:ANI.step}:null,o:objs.map(o=>({n:o.name,rig:window.BXRigPersistence?.capture(o)||undefined,sh:window.BXMorphPersistence?.capture(o)||undefined,k:o.userData.kind,p:o.userData.prim,v:o.visible,r:o.userData.render!==false,
  sf:o.userData.surf||0,st:o.userData.surfTile||0,md:o.userData.mod||0,g:o.userData.gv?(ws?o.userData.geo:o.userData.gv):0,kf:(window.ANIM&&ANIM[o.name])||0,e:o.rotation.order,a:[o.position.x,o.position.y,o.position.z,o.rotation.x,o.rotation.y,o.rotation.z,o.scale.x,o.scale.y,o.scale.z].map(v=>+v.toFixed(5)),
  m:o.isMesh?[o.material.color.getHex(),+o.material.roughness.toFixed(3),+o.material.metalness.toFixed(3),o.material.wireframe,o.material.flatShading]:0}))});
function restore(str,si){
  const S=JSON.parse(str);
  if(window.ANIM)Object.keys(ANIM).forEach(k=>delete ANIM[k]);
  if(window.ANI&&S.anim){const a=S.anim;for(const k of ["start","end","fps","step"])if(Number.isFinite(a[k])&&a[k]>=1)ANI[k]=Math.round(a[k]);ANI.end=Math.max(ANI.start+1,ANI.end);ANI.fps=Math.min(240,ANI.fps)}
  objs.forEach(o=>{if(o.userData.prim){BX.scene.remove(o);o.geometry.dispose()}});
  objs=S.o.map(d=>{
    let o=d.p?mk(d.p,d.n):FIX[d.n];if(!o)return null;if(!o.parent)BX.scene.add(o);
    const a=d.a;o.position.set(a[0],a[1],a[2]);o.rotation.set(a[3],a[4],a[5],d.e||"XYZ");o.scale.set(a[6],a[7],a[8]);o.visible=d.v;o.userData.render=d.r;o.userData.mod=d.md||undefined;if(d.g&&window.BXG)BXG.apply(o,d.g);if(window.applyMod)applyMod(o);if(window.ANIM){if(d.kf)ANIM[d.n]=window.BXAnimationCore?BXAnimationCore.clean(d.kf):d.kf;else delete ANIM[d.n]}
    if(d.m&&o.isMesh){const m=o.material;m.color.setHex(d.m[0]);m.roughness=d.m[1];m.metalness=d.m[2];m.wireframe=d.m[3];m.flatShading=d.m[4];m.needsUpdate=true}
    if(o.isMesh)applyRbx(o,d.sf||"None",d.st||0);
    if(d.rig&&o.isMesh&&window.BXRigPersistence){try{BXRigPersistence.apply(o,d.rig)}catch(e){log("Rig restore failed: "+e.message,"error")}}
    if(d.sh&&o.isMesh&&window.BXMorphPersistence){try{BXMorphPersistence.apply(o,d.sh)}catch(e){log("Shape restore failed: "+e.message,"error")}}
    return o}).filter(Boolean);
  Object.values(FIX).forEach(o=>{if(!objs.includes(o))BX.scene.remove(o)});
  if(selBox){BX.scene.remove(selBox);selBox=null}selObj=null;select(objs[si]||null);if(window.BXRefreshAnimation)BXRefreshAnimation();
}
const U={cur:null,pend:null,pt:0,undo:[],redo:[]};
function flush(){if(U.pend){U.undo.push(U.cur);U.cur=U.pend;U.pend=null;U.redo=[]}}
function undo(){if(window.BXG)BXG.exit();flush();if(!U.undo.length)return toast("Nothing to undo");const i=objs.indexOf(selObj);U.redo.push(U.cur);U.cur=U.undo.pop();restore(U.cur,i);toast("Undo")}
function redo(){if(window.BXG)BXG.exit();flush();if(!U.redo.length)return toast("Nothing to redo");const i=objs.indexOf(selObj);U.undo.push(U.cur);U.cur=U.redo.pop();restore(U.cur,i);toast("Redo")}
let hudS="";
function hud(){
  const o=selObj,f=v=>(+v.toFixed(2)).toFixed(2),tri=(c,a,b,d)=>'<span><b>'+c+'</b><span><span class="x">X '+f(a)+'</span> <span class="y">Y '+f(b)+'</span> <span class="z">Z '+f(d)+'</span></span></span>';
  let V=0,F=0;objs.forEach(x=>{if(x.visible)x.traverse(m=>{if(m.isMesh){const g=m.geometry;V+=g.attributes.position.count;F+=(g.index?g.index.count:g.attributes.position.count)/3}})});
  const st=(k,v)=>'<span class="st"><b>'+k+'</b><em>'+v+'</em></span>';
  let h='<span class="tt">'+(BX&&BX.viewName?BX.viewName():"User Perspective")+'</span><span class="tt" style="font-size:12px;font-weight:400;color:#bbb">('+(o?objs.indexOf(o)+1:0)+') '+(o?o.name.replace(/</g,"&lt;"):"None")+'</span><hr>'+
    st("Objects",(o?1:0)+" / "+objs.length)+st("Vertices",V)+st("Faces",F)+st("Tris",F)+'<hr>';
  if(!o){const s=BX.s;h+=tri("View",s.target.x,-s.target.z,s.target.y)+'<span><b>Distance</b><em>'+s.r.toFixed(2)+'</em></span>'}
  else{const p=o.position,r=o.rotation,k=o.scale,z=new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
    h+=tri("Loc",p.x,-p.z,p.y)+tri("Rot",r.x*D,r.z*D,r.y*D)+tri("Scl",k.x,k.z,k.y)+(o.isMesh?tri("Dim",z.x,z.z,z.y):"")}
  if(h!==hudS){hudS=h;$("hud").innerHTML=h}
}
window.AX={tick(){
  hud();window.swSync&&swSync();
  if(U.cur===null){objs.forEach(o=>{if(!o.userData.prim)FIX[o.name]=o});U.cur=snap(0);return}
  const s=snap(0),t=performance.now();
  if(s===U.cur){U.pend=null;return}
  if(s!==U.pend){U.pend=s;U.pt=t}else if(t-U.pt>400){flush();if(U.undo.length>80)U.undo.shift()}
}};
/* ---- mesh extraction (world space baked) ---- */
function getMeshes(){
  const out=[];(expSel&&selObj?[selObj]:objs).forEach(o=>{
    if(!o.visible||o.userData.render===false)return;o.updateMatrixWorld(true);
    o.traverse(m=>{
      if(!m.isMesh||!m.geometry.attributes.position)return;
      const g=m.geometry,P=g.attributes.position,N=g.attributes.normal,T=g.attributes.uv,c=P.count;
      const pos=new Float32Array(c*3),nor=new Float32Array(c*3),uv=new Float32Array(c*2),v=new THREE.Vector3(),nm=new THREE.Matrix3().getNormalMatrix(m.matrixWorld);
      for(let i=0;i<c;i++){
        v.fromBufferAttribute(P,i).applyMatrix4(m.matrixWorld);pos.set([v.x,v.y,v.z],i*3);
        if(N){v.fromBufferAttribute(N,i).applyMatrix3(nm).normalize();nor.set([v.x,v.y,v.z],i*3)}
        if(T){uv[i*2]=T.getX(i);uv[i*2+1]=T.getY(i)}}
      const idx=g.index?Uint32Array.from(g.index.array):Uint32Array.from({length:c},(_,i)=>i),mt=m.material;
      if(m.matrixWorld.determinant()<0)for(let i=0;i<idx.length;i+=3){const t=idx[i+1];idx[i+1]=idx[i+2];idx[i+2]=t}
      out.push({name:o.name,pos,nor,uv,idx,hasUV:!!T,col:mt.color,rough:mt.roughness,metal:mt.metalness});
    });
  });return out;
}
/* ---- exporters ---- */
function toOBJ(ms){
  const L=["# BlendX3D export"];let vo=1;
  ms.forEach(m=>{
    L.push("o "+m.name.replace(/\s/g,"_"));const n=m.pos.length/3;
    for(let i=0;i<n;i++)L.push("v "+m.pos[i*3]+" "+m.pos[i*3+1]+" "+m.pos[i*3+2]);
    for(let i=0;i<n;i++)L.push("vt "+m.uv[i*2]+" "+m.uv[i*2+1]);
    for(let i=0;i<n;i++)L.push("vn "+m.nor[i*3]+" "+m.nor[i*3+1]+" "+m.nor[i*3+2]);
    for(let i=0;i<m.idx.length;i+=3){const f=[0,1,2].map(k=>{const q=m.idx[i+k]+vo;return q+"/"+q+"/"+q});L.push("f "+f.join(" "))}
    vo+=n});
  return L.join("\n");
}
function toSTL(ms){
  let tc=0;ms.forEach(m=>tc+=m.idx.length/3);
  const b=new ArrayBuffer(84+tc*50),dv=new DataView(b);dv.setUint32(80,tc,true);let o=84;
  const a=new THREE.Vector3(),c=new THREE.Vector3(),d=new THREE.Vector3();
  ms.forEach(m=>{for(let i=0;i<m.idx.length;i+=3){
    const p=[0,1,2].map(k=>new THREE.Vector3().fromArray(m.pos,m.idx[i+k]*3));
    a.subVectors(p[1],p[0]);c.subVectors(p[2],p[0]);d.crossVectors(a,c).normalize();
    [d,...p].forEach(v=>{dv.setFloat32(o,v.x,true);dv.setFloat32(o+4,v.y,true);dv.setFloat32(o+8,v.z,true);o+=12});o+=2}});
  return b;
}
function toPLY(ms){
  let nv=0,nf=0;ms.forEach(m=>{nv+=m.pos.length/3;nf+=m.idx.length/3});
  const L=["ply","format ascii 1.0","comment BlendX3D","element vertex "+nv,"property float x","property float y","property float z","property float nx","property float ny","property float nz","property uchar red","property uchar green","property uchar blue","element face "+nf,"property list uchar int vertex_indices","end_header"];
  let vo=0;const F=[];
  ms.forEach(m=>{const n=m.pos.length/3,r=Math.round(m.col.r*255),g=Math.round(m.col.g*255),b=Math.round(m.col.b*255);
    for(let i=0;i<n;i++)L.push([m.pos[i*3],m.pos[i*3+1],m.pos[i*3+2],m.nor[i*3],m.nor[i*3+1],m.nor[i*3+2],r,g,b].join(" "));
    for(let i=0;i<m.idx.length;i+=3)F.push("3 "+(m.idx[i]+vo)+" "+(m.idx[i+1]+vo)+" "+(m.idx[i+2]+vo));vo+=n});
  return L.concat(F).join("\n");
}
const b64=u=>{let s="";for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)};
function toGLTF(ms,bin){
  const bv=[],ac=[],me=[],no=[],ma=[],ch=[];let off=0;
  const add=(a,t)=>{const u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);bv.push({buffer:0,byteOffset:off,byteLength:u.length,target:t});ch.push(u);off+=u.length;return bv.length-1};
  ms.forEach((m,i)=>{
    const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];
    for(let k=0;k<m.pos.length;k++){const a=k%3;mn[a]=Math.min(mn[a],m.pos[k]);mx[a]=Math.max(mx[a],m.pos[k])}
    const at={};
    ac.push({bufferView:add(m.pos,34962),componentType:5126,count:m.pos.length/3,type:"VEC3",min:mn,max:mx});at.POSITION=ac.length-1;
    ac.push({bufferView:add(m.nor,34962),componentType:5126,count:m.nor.length/3,type:"VEC3"});at.NORMAL=ac.length-1;
    if(m.hasUV){ac.push({bufferView:add(m.uv,34962),componentType:5126,count:m.uv.length/2,type:"VEC2"});at.TEXCOORD_0=ac.length-1}
    ac.push({bufferView:add(m.idx,34963),componentType:5125,count:m.idx.length,type:"SCALAR"});
    ma.push({name:m.name,pbrMetallicRoughness:{baseColorFactor:[m.col.r,m.col.g,m.col.b,1],metallicFactor:m.metal,roughnessFactor:m.rough}});
    me.push({name:m.name,primitives:[{attributes:at,indices:ac.length-1,material:i}]});no.push({name:m.name,mesh:i});
  });
  const tot=new Uint8Array(off);let p=0;ch.forEach(c=>{tot.set(c,p);p+=c.length});
  const j={asset:{version:"2.0",generator:"BlendX3D"},scene:0,scenes:[{nodes:no.map((_,i)=>i)}],nodes:no,meshes:me,materials:ma,accessors:ac,bufferViews:bv,buffers:[{byteLength:off}]};
  if(!bin){j.buffers[0].uri="data:application/octet-stream;base64,"+b64(tot);return JSON.stringify(j)}
  const js=enc(JSON.stringify(j)),jl=(js.length+3)&~3,bl=(off+3)&~3,out=new Uint8Array(28+jl+bl),dv=new DataView(out.buffer);
  dv.setUint32(0,0x46546C67,true);dv.setUint32(4,2,true);dv.setUint32(8,out.length,true);
  dv.setUint32(12,jl,true);dv.setUint32(16,0x4E4F534A,true);out.fill(32,20,20+jl);out.set(js,20);
  dv.setUint32(20+jl,bl,true);dv.setUint32(24+jl,0x004E4942,true);out.set(tot,28+jl);return out;
}
/* binary FBX 7.4 (readable by Blender, Unity, Unreal, Maya, 3ds Max) */
class BW{
  constructor(){this.b=new Uint8Array(1<<20);this.dv=new DataView(this.b.buffer);this.n=0}
  ens(k){if(this.n+k>this.b.length){const nb=new Uint8Array(Math.max(this.b.length*2,this.n+k));nb.set(this.b);this.b=nb;this.dv=new DataView(nb.buffer)}}
  u8(v){this.ens(1);this.b[this.n++]=v}
  u32(v){this.ens(4);this.dv.setUint32(this.n,v,true);this.n+=4}
  i32(v){this.ens(4);this.dv.setInt32(this.n,v,true);this.n+=4}
  f64(v){this.ens(8);this.dv.setFloat64(this.n,v,true);this.n+=8}
  i64(v){this.ens(8);this.dv.setBigInt64(this.n,BigInt(v),true);this.n+=8}
  raw(a){this.ens(a.length);this.b.set(a,this.n);this.n+=a.length}
  skip(k){this.ens(k);this.n+=k}
}
const FN=(name,props,kids)=>w=>{
  const st=w.n;w.u32(0);w.u32(props.length);const lp=w.n;w.u32(0);const nb=enc(name);w.u8(nb.length);w.raw(nb);const ps=w.n;
  for(const [t,v] of props){w.u8(t.charCodeAt(0));
    if(t==="I")w.i32(v);else if(t==="L")w.i64(v);else if(t==="D")w.f64(v);else if(t==="C")w.u8(v);
    else if(t==="S"){const e=enc(v);w.u32(e.length);w.raw(e)}
    else{w.u32(v.length);w.u32(0);w.u32(v.length*(t==="d"?8:4));for(let i=0;i<v.length;i++)t==="d"?w.f64(v[i]):w.i32(v[i])}}
  w.dv.setUint32(lp,w.n-ps,true);
  if(kids&&kids.length){kids.forEach(k=>k(w));w.skip(13)}
  w.dv.setUint32(st,w.n,true);
};
function toFBX(ms){
  const w=new BW(),P=(a,b,c,d,...v)=>FN("P",[["S",a],["S",b],["S",c],["S",d],...v]),I=(n,v)=>FN(n,[["I",v]]),S=(n,v)=>FN(n,[["S",v]]);
  w.raw(enc("Kaydara FBX Binary  "));w.u8(0);w.u8(0x1a);w.u8(0);w.u32(7400);
  const gs=[["UpAxis",1],["UpAxisSign",1],["FrontAxis",2],["FrontAxisSign",1],["CoordAxis",0],["CoordAxisSign",1]].map(([k,v])=>P(k,"int","Integer","",["I",v]));
  gs.push(P("UnitScaleFactor","double","Number","",["D",100]));
  let id=1000;const ob=[],cn=[];
  ms.forEach(m=>{
    const gid=id++,mid=id++,tid=id++,n=m.idx.length,vi=[],nr=[],uv=[],ui=[];
    for(let i=0;i<n;i+=3)vi.push(m.idx[i],m.idx[i+1],-m.idx[i+2]-1);
    for(let k=0;k<n;k++){const q=m.idx[k];nr.push(m.nor[q*3],m.nor[q*3+1],m.nor[q*3+2]);uv.push(m.uv[q*2],m.uv[q*2+1]);ui.push(k)}
    const le=(nm,ver,kids)=>FN(nm,[["I",0]],[I("Version",101),S("Name",""),...kids]);
    const kids=[FN("Vertices",[["d",m.pos]]),FN("PolygonVertexIndex",[["i",vi]]),I("GeometryVersion",124),
      le("LayerElementNormal",0,[S("MappingInformationType","ByPolygonVertex"),S("ReferenceInformationType","Direct"),FN("Normals",[["d",nr]])])];
    if(m.hasUV)kids.push(le("LayerElementUV",0,[S("MappingInformationType","ByPolygonVertex"),S("ReferenceInformationType","IndexToDirect"),FN("UV",[["d",uv]]),FN("UVIndex",[["i",ui]])]));
    kids.push(le("LayerElementMaterial",0,[S("MappingInformationType","AllSame"),S("ReferenceInformationType","IndexToDirect"),FN("Materials",[["i",[0]]])]));
    ob.push(FN("Geometry",[["L",gid],["S",m.name+"\0\x01Geometry"],["S","Mesh"]],kids));
    ob.push(FN("Model",[["L",mid],["S",m.name+"\0\x01Model"],["S","Mesh"]],[I("Version",232),FN("Properties70",[],[]),FN("Shading",[["C",1]]),S("Culling","CullingOff")]));
    ob.push(FN("Material",[["L",tid],["S",m.name+"\0\x01Material"],["S",""]],[I("Version",102),S("ShadingModel","phong"),I("MultiLayer",0),
      FN("Properties70",[],[P("DiffuseColor","Color","","A",["D",m.col.r],["D",m.col.g],["D",m.col.b])])]));
    cn.push(FN("C",[["S","OO"],["L",gid],["L",mid]]),FN("C",[["S","OO"],["L",tid],["L",mid]]),FN("C",[["S","OO"],["L",mid],["L",0]]));
  });
  [FN("FBXHeaderExtension",[],[I("FBXHeaderVersion",1003),I("FBXVersion",7400),S("Creator","BlendX3D")]),
   FN("GlobalSettings",[],[I("Version",1000),FN("Properties70",[],gs)]),
   FN("Objects",[],ob),FN("Connections",[],cn)].forEach(f=>f(w));
  w.skip(13);
  w.raw(Uint8Array.from([0xfa,0xbc,0xab,0x09,0xd0,0xc8,0xd4,0x66,0xb1,0x76,0xfb,0x83,0x1c,0xf7,0x26,0x7e]));w.skip(4);
  let pad=((w.n+15)&~15)-w.n;if(!pad)pad=16;w.skip(pad);w.u32(7400);w.skip(120);
  w.raw(Uint8Array.from([0xf8,0x5a,0x8c,0x6a,0xde,0xf5,0xd9,0x7e,0xec,0xe9,0x0c,0xe3,0x75,0x8f,0x29,0x0b]));
  return w.b.slice(0,w.n);
}
async function dl(blob,name){const C=window.Capacitor,P=C&&C.Plugins;
 if(C?.isNativePlatform?.()&&window.BXNativeFiles){try{await BXNativeFiles.browser(blob,name);return}catch(e){toast(e.message);return}}
 if(C&&C.isNativePlatform&&C.isNativePlatform()&&P&&P.Filesystem&&P.Share){try{const b64=await new Promise(r=>{const f=new FileReader();f.onload=()=>r(String(f.result).split(",")[1]);f.readAsDataURL(blob)});
  const w=await P.Filesystem.writeFile({path:name,data:b64,directory:"CACHE"});await P.Share.share({title:name,url:w.uri,dialogTitle:"Save "+name});return}catch(e){if(e&&/cancel/i.test(e.message||""))return}}
 const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000)}
function ex(f,ret){
  const ms=getMeshes();if(!ms.length){if(ret)throw new Error("Nothing to export (no visible meshes)");return toast("Nothing to export (no visible meshes)")}
  const base=(expSel&&selObj?selObj.name:"blendx3d").replace(/\W+/g,"_");let b;
  try{
    if(f==="glb")b=new Blob([toGLTF(ms,true)],{type:"model/gltf-binary"});
    else if(f==="gltf")b=new Blob([toGLTF(ms,false)],{type:"model/gltf+json"});
    else if(f==="fbx")b=new Blob([toFBX(ms)],{type:"application/octet-stream"});
    else if(f==="obj")b=new Blob([toOBJ(ms)],{type:"text/plain"});
    else if(f==="stl")b=new Blob([toSTL(ms)],{type:"model/stl"});
    else if(f==="dae")b=new Blob([toDAE(ms,false)],{type:"model/vnd.collada+xml"});
    else b=new Blob([toPLY(ms)],{type:"text/plain"});
    if(ret)return{b,name:base+"."+f};dl(b,base+"."+f);toast("Exported "+base+"."+f+" · "+ms.length+" mesh"+(ms.length>1?"es":"")+" · "+(b.size/1024).toFixed(1)+" KB");
  }catch(e){if(ret)throw e;log("Export failed: "+e.message,"error")}
}
function saveProj(){return window.BXP?BXP.save():(flush(),dl(new Blob([snap(1)],{type:"application/json"}),"blendx3d_project.json"))}
$("fin").onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();
  r.onload=()=>{try{const s=JSON.parse(r.result);restore(r.result,s.s);toast("Project loaded")}catch(x){log("Bad project file: "+x.message,"error")}};r.readAsText(f);e.target.value=""};
/* ---- menus ---- */
const mi=(l,f,s)=>({l,f,s}),SEP="-";
const MENUS={
  File:()=>[mi("Save Project (.json)",saveProj),mi("Open Project…",()=>$("fin").click()),SEP,
    mi("Export FBX (.fbx)",()=>ex("fbx")),mi("Export glTF Binary (.glb)",()=>ex("glb")),mi("Export glTF (.gltf)",()=>ex("gltf")),mi("Export OBJ (.obj)",()=>ex("obj")),mi("Export STL (.stl)",()=>ex("stl")),mi("Export PLY (.ply)",()=>ex("ply")),SEP,
    mi("Selection Only",()=>{expSel=!expSel;toast("Export selection only: "+(expSel?"on":"off"))},expSel)],
  Edit:()=>[mi("Undo  (Ctrl+Z)",undo),mi("Redo  (Ctrl+Y)",redo),SEP,mi("Duplicate  (Shift+D)",dup),mi("Delete  (X)",del)],
  Render:()=>[mi("Save Screenshot (PNG)",()=>{BX.renderer.render(BX.scene,BX.cam);$("view").toBlob(b=>{dl(b,"blendx3d_render.png");toast("Screenshot saved")})})],
  Window:()=>{const pc=()=>Math.round(BXUI.value()*100)+"%";
    return [mi("Fullscreen",()=>{document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen()}),SEP,
    mi("Auto UI Size  ("+pc()+")",()=>{BXUI.set("auto");toast("UI size: auto ("+pc()+")")},BXUI.isAuto()),
    mi("Larger UI",()=>{BXUI.step(1);toast("UI size: "+pc())}),
    mi("Smaller UI",()=>{BXUI.step(-1);toast("UI size: "+pc())}),
    mi("Reset UI Size",()=>{BXUI.set(1);toast("UI size: 100%")}),SEP,{h:"Credits"},{t:"Foxy (Founder & Project Lead)"},{t:"SimplyGenX (Co-Founder & Contributor)"}]},
  Help:()=>[mi("Shortcuts",()=>{$("output").classList.add("open");["Ctrl+Z / Ctrl+Y  undo / redo","Shift+D  duplicate","X / Delete  delete","G R S  move / rotate / scale tool","Tap object  select; drag arrows to move","Export: File > Export (FBX, GLB, glTF, OBJ, STL, PLY)"].forEach(t=>log(t,"sys"))})],
  View:()=>[mi("Toggle Grid",()=>{const g=BX.scene.children.find(c=>c.userData.isGrid);g.visible=!g.visible}),mi("Frame Selected",()=>{BX.frameSel()}),mi("Reset View",()=>{BX.s.target.set(0,0,0);BX.s.r=11.3;BX.s.theta=.816;BX.s.phi=1.115}),mi("Wireframe All",()=>{const w=!objs.some(o=>o.isMesh&&o.material.wireframe);objs.forEach(o=>{if(o.isMesh)o.material.wireframe=w})})],
  Select:()=>[mi("Next Object",()=>cycle(1)),mi("Previous Object",()=>cycle(-1)),mi("None",()=>select(null))],
  Add:()=>Object.keys(PRIMS).map(k=>mi("Mesh › "+k,()=>addPrim(k))),
  Object:()=>[mi("Duplicate",dup),mi("Delete",del),SEP,mi("Reset Transform",()=>withSel(o=>{o.position.set(0,0,0);o.rotation.set(0,0,0);o.scale.set(1,1,1)})),
    mi("Drop to Floor",()=>withSel(o=>{o.position.y-=new THREE.Box3().setFromObject(o).min.y})),
    mi("Toggle Smooth/Flat Shading",()=>withSel(o=>{if(o.isMesh){o.material.flatShading=!o.material.flatShading;o.material.needsUpdate=true}})),
    mi("Randomize Color",()=>withSel(o=>{if(o.isMesh)o.material.color.setHSL(Math.random(),.55,.6)})),
    mi("Toggle Visibility",()=>withSel(o=>{o.visible=!o.visible;if(selBox)selBox.visible=o.visible;buildTree()}))]
};
const menuEl=document.createElement("div");menuEl.id="menu";document.body.appendChild(menuEl);
const MI=[[/\bUI\b/,"frame"],[/Save Project/,"save"],[/Open/,"folder"],[/Export/,"upload"],[/Undo/,"undo"],[/Redo/,"redo"],[/Duplicate/,"copy"],[/Delete/,"trash"],[/Screenshot/,"camera"],[/Panels/,"panel"],[/Output/,"terminal"],[/Fullscreen|Frame/,"frame"],[/Shortcuts/,"list"],[/Grid/,"grid"],[/Reset View/,"home"],[/Wireframe/,"wire"],[/Next/,"chevR"],[/Previous/,"chevL"],[/None/,"x"],[/Reset Transform/,"rotate"],[/Floor/,"download"],[/Smooth/,"shade"],[/Color/,"palette"],[/Visibility/,"eye"]];
function openMenu(anchor,items){
  menuEl.innerHTML="";
  items.forEach(it=>{
    if(it===SEP){const s=document.createElement("i");menuEl.appendChild(s);return}
    if(it.h||it.t){const x=document.createElement("div");x.className=it.h?"mi-h":"mi-t";x.textContent=it.h||it.t;menuEl.appendChild(x);return}
    const m=it.l.match(/^(.*?)\s{2}\((.+)\)$/),lab=m?m[1]:it.l,ico=(MI.find(r=>r[0].test(lab))||[0,"dot"])[1];
    const d=document.createElement("div");
    d.innerHTML=ic(ico)+"<span>"+lab+"</span>"+(m?"<kbd>"+m[2]+"</kbd>":"")+(it.s!==undefined?'<b class="tg'+(it.s?" on":"")+'"></b>':"");
    d.onclick=()=>{menuEl.style.display="none";it.f()};menuEl.appendChild(d);
  });
  const r=anchor.getBoundingClientRect();menuEl.style.display="block";
  menuEl.style.left=Math.max(6,Math.min(r.left,innerWidth-menuEl.offsetWidth-6))+"px";
  if(r.top>innerHeight*.55){menuEl.style.maxHeight=(r.top-90)+"px";menuEl.style.top=Math.max(80,r.top-menuEl.offsetHeight-8)+"px"}else{menuEl.style.top=(r.bottom+6)+"px";menuEl.style.maxHeight=(innerHeight-r.bottom-20)+"px"}
}
document.querySelectorAll("#hdr .mn,#hdr2 .mn").forEach(b=>{
  const k=b.textContent.trim();
  if(MENUS[k])b.onclick=e=>{e.stopPropagation();const open=menuEl.style.display==="block"&&menuEl._a===b;menuEl._a=b;if(open)menuEl.style.display="none";else openMenu(b,MENUS[k]())}
});
document.addEventListener("pointerdown",e=>{if(!menuEl.contains(e.target)&&!e.target.closest(".mn,#ddOrient"))menuEl.style.display="none"},true);
/* ---- transform orientation dropdown (Global / Local) ---- */
(function(){
  const dd=$("ddOrient"),lb=$("orientLbl");if(!dd||!lb)return;
  const isLocal=()=>$("mvL").classList.contains("on");
  const sync=()=>{lb.textContent=isLocal()?"Local":"Global"};
  const set=l=>()=>{$(l?"mvL":"mvG").click();toast("Orientation: "+(l?"Local":"Global"))};
  dd.onclick=e=>{e.stopPropagation();const open=menuEl.style.display==="block"&&menuEl._a===dd;menuEl._a=dd;
    if(open)menuEl.style.display="none";else openMenu(dd,[mi("Global",set(0),!isLocal()),mi("Local",set(1),isLocal())])};
  ["mvG","mvL"].forEach(id=>$(id).addEventListener("click",sync));sync();
})();
/* ---- Scripting workspace: JS console in the Output panel ---- */
(function(){
  const out=$("output");if(!out||$("cin"))return;
  const row=document.createElement("div");row.id="crow";
  row.innerHTML='<span>&gt;</span><input id="cin" enterkeyhint="go" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="JavaScript: objs, selObj, BX, THREE">';
  out.appendChild(row);
  const cin=$("cin"),hist=[];let hi=0;
  const show=v=>{try{if(typeof v==="function")return"[function "+(v.name||"anonymous")+"]";if(v&&v.isObject3D)return"["+v.type+" "+(v.name||"")+"]";return typeof v==="string"?v:JSON.stringify(v,null,1)}catch(_){return String(v)}};
  const run=c=>{log("> "+c);
    try{const r=(0,eval)(c);if(r!==undefined)log(show(r))}catch(e){log(e&&e.message?e.name+": "+e.message:String(e),"error")}
    if(selBox&&selBox.update)selBox.update();dirty=true;buildTree();refresh()};
  cin.addEventListener("keydown",e=>{
    if(e.key==="Enter"){const c=cin.value.trim();if(c){hist.push(c);hi=hist.length;cin.value="";run(c)}e.preventDefault()}
    else if(e.key==="ArrowUp"&&hi>0){cin.value=hist[--hi];e.preventDefault()}
    else if(e.key==="ArrowDown"){hi=Math.min(hist.length,hi+1);cin.value=hist[hi]||"";e.preventDefault()}});
})();
/* ---- quick buttons + shortcuts ---- */
const setTool=id=>{const b=$("tools").querySelector('[data-tool="'+id+'"]');if(b)b.click()};
addEventListener("keydown",e=>{
  if(/INPUT|TEXTAREA/.test(document.activeElement.tagName))return;
  const k=e.key.toLowerCase(),c=e.ctrlKey||e.metaKey;
  if(c&&k==="z"){e.shiftKey?redo():undo();e.preventDefault()}else if(c&&k==="y"){redo();e.preventDefault()}
  else if(k==="delete"||k==="x")del();else if(e.shiftKey&&k==="d")dup();
  else if(k==="g")setTool("move");else if(k==="r")setTool("rotate");else if(k==="s"&&!c)setTool("scale");
});





/* ===== icon set + UI wiring ===== */
Object.assign(IC,{
 undo:'<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
 redo:'<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
 copy:'<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
 trash:'<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 save:'<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/>',
 upload:'<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v4h16v-4"/>',
 download:'<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 20h16"/>',
 gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
 sphere:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
 ico:'<path d="m12 3 8 5v8l-8 5-8-5V8z"/><path d="M12 3v18M4 8l16 8M20 8 4 16"/>',
 cyl:'<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6"/>',
 cone:'<path d="M12 3 4 17c0 2.2 3.6 4 8 4s8-1.8 8-4z"/><path d="M4 17c0 1.1 3.6 2 8 2s8-.9 8-2"/>',
 torus:'<ellipse cx="12" cy="12" rx="9" ry="6"/><path d="M7.5 12c1.2 1.3 2.8 2 4.5 2s3.3-.7 4.5-2M8.5 10.8c1-.8 2.1-1.2 3.5-1.2s2.5.4 3.5 1.2"/>',
 plane:'<path d="M2 17 7 7h15l-5 10z"/>',
 wire:'<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12 4 7.5M12 12l8-4.5M12 12v9" stroke-dasharray="2.4 2.4"/>',
 shade:'<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>',
 grid:'<rect x="3" y="3" width="18" height="18" rx="1.5"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
 frame:'<path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/><circle cx="12" cy="12" r="2.5"/>',
 home:'<path d="m3 11 9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
 panel:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>',
 terminal:'<path d="m4 7 5 5-5 5M12 18h8"/>',
 chevR:'<path d="m9 6 6 6-6 6"/>',chevL:'<path d="m15 6-6 6 6 6"/>',
 palette:'<circle cx="12" cy="12" r="9"/><circle cx="8" cy="11" r="1.2"/><circle cx="12" cy="7.5" r="1.2"/><circle cx="16" cy="11" r="1.2"/>',
 dot:'<circle cx="12" cy="12" r="3"/>'});
{const h=$("hdr"),mk2=(c,t,f,tt)=>{const d=document.createElement("div");d.className=c;d.innerHTML=t;d.onclick=f;if(tt)d.title=tt;return d};
 const ref=[...h.children].find(c=>c.textContent.trim()==="Render");
 [...$("hdr2").querySelectorAll(".mn")].forEach(m=>h.insertBefore(m,ref));
 h.insertBefore(mk2("logo",'<img src="data:image/png;base64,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" width="28" height="28" alt="" draggable="false" style="display:block;pointer-events:none"><span>Blend<b>X</b>3D</span>'),h.firstChild);
 h.appendChild($("bDock"));$("bDock").innerHTML=ic("panel")+"Panels";
 const act=(i,f,t)=>h.appendChild(mk2("act",ic(i),function(e){e.stopPropagation();f.call(this)},t));
 act("save",saveProj,"Save project");act("upload",function(){menuEl._a=this;openMenu(this,MENUS.File())},"Export / File");act("gear",function(){menuEl._a=this;openMenu(this,MENUS.Window())},"Settings");
 /* Add Object popup */
 const ap=document.createElement("div");ap.id="addp";ap.innerHTML='<div class="ah"><span>'+ic("plus")+'Add Mesh</span><u id="apx">'+ic("x")+'</u></div><div class="ag"></div>';
 const G={Cube:"cube","UV Sphere":"sphere",Icosphere:"ico",Cylinder:"cyl",Cone:"cone",Torus:"torus",Plane:"plane",Circle:"m_circle",Grid:"m_grid",Monkey:"m_monkey",Capsule:"m_capsule",Hemisphere:"m_hemi",Pyramid:"m_pyramid",Wedge:"m_wedge",Tetrahedron:"m_tetra",Octahedron:"m_octa",Dodecahedron:"m_dodeca","Torus Knot":"m_knot",Pipe:"m_pipe",Spring:"m_spring",Star:"m_star",Arrow:"m_arrow",Gear:"m_gear"};
 Object.keys(PRIMS).forEach(k=>{const b=document.createElement("div");b.innerHTML=ic(G[k]||"cube")+k;b.onclick=()=>{addPrim(k);ap.classList.remove("on")};ap.lastChild.appendChild(b)});
 document.body.appendChild(ap);$("apx").onclick=()=>ap.classList.remove("on");
 const tAdd=()=>{menuEl.style.display="none";ap.classList.toggle("on")};
 [...h.querySelectorAll(".mn")].find(x=>x.textContent.trim()==="Add").onclick=e=>{e.stopPropagation();tAdd()};
 /* left toolbar (rebuilt) */
 const T=$("tools");T.innerHTML="";
 [["select","select","Select"],["cursor","cursor","Cursor"],["move","move","Move (G)"],["rotate","rotate","Rotate (R)"],["scale","scale","Scale (S)"]].forEach(([id,g,t],i)=>{
   const d=mk2("tl"+(i?"":" on"),ic(g),()=>{tool=id;[...T.querySelectorAll(".tl")].forEach(c=>c.classList.remove("on"));d.classList.add("on");log("Tool: "+id)},t);
   d.dataset.label=t.split(" ")[0];T.appendChild(d)});
 const sp=document.createElement("div");sp.className="tsep";T.appendChild(sp);
 [["plus","Add",tAdd,"Add mesh"],["undo","Undo",undo,"Undo (Ctrl+Z)"],["redo","Redo",redo,"Redo (Ctrl+Y)"],["copy","Copy",dup,"Duplicate (Shift+D)"],["trash","Delete",del,"Delete (X)"]].forEach(([g,l,f,t])=>{const d=mk2("",ic(g),f,t);d.dataset.label=l;T.appendChild(d)});
 /* viewport quick bar */
 const vb=document.createElement("div");vb.id="vbar";
 [["wire","Wireframe",()=>MENUS.View()[3].f()],["shade","Smooth / Flat",()=>MENUS.Object()[5].f()],["grid","Grid",()=>MENUS.View()[0].f()],["frame","Frame selected",()=>MENUS.View()[1].f()],["home","Reset view",()=>MENUS.View()[2].f()]].forEach(([g,t,f])=>vb.appendChild(mk2("",ic(g),f,t)));
 document.body.appendChild(vb);
 const rb=mk2("","",()=>MENUS.Render()[0].f(),"Save screenshot");rb.id="rbtn";rb.innerHTML=ic("camera")+"Render";document.body.appendChild(rb);
 $("bOut").innerHTML=ic("terminal")+"Output";
 if(innerWidth>innerHeight)document.body.classList.add("dock");}
/* custom colour picker */
{const mc=$("mcol"),sw=document.createElement("div");sw.id="mswatch";mc.style.display="none";mc.after(sw);
 const cp=document.createElement("div");cp.id="cpick";cp.innerHTML='<canvas id="cpsv" width="420" height="300"></canvas><div id="cph"><i></i></div><div class="cpr"><span id="cpsw"></span><input id="cphex" maxlength="7" spellcheck="false" autocomplete="off"></div>';document.body.appendChild(cp);
 const cv=$("cpsv"),cx=cv.getContext("2d"),hb=$("cph"),hk=hb.firstChild,hx=$("cphex");let H=0,S=1,V=1;
 const h2x=(h,s,v)=>{const f=n=>{const k=(n+h/60)%6;return v-v*s*Math.max(0,Math.min(k,4-k,1))};return"#"+[f(5),f(3),f(1)].map(x=>Math.round(x*255).toString(16).padStart(2,"0")).join("")};
 const x2h=x=>{const r=parseInt(x.slice(1,3),16)/255,g=parseInt(x.slice(3,5),16)/255,b=parseInt(x.slice(5,7),16)/255,mx=Math.max(r,g,b),d=mx-Math.min(r,g,b);let h=0;if(d){h=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;h*=60;if(h<0)h+=360}return[h,mx?d/mx:0,mx]};
 function paint(){const W=420,Hh=300;cx.fillStyle=h2x(H,1,1);cx.fillRect(0,0,W,Hh);let g=cx.createLinearGradient(0,0,W,0);g.addColorStop(0,"#fff");g.addColorStop(1,"rgba(255,255,255,0)");cx.fillStyle=g;cx.fillRect(0,0,W,Hh);
  g=cx.createLinearGradient(0,0,0,Hh);g.addColorStop(0,"rgba(0,0,0,0)");g.addColorStop(1,"#000");cx.fillStyle=g;cx.fillRect(0,0,W,Hh);
  const px=S*W,py=(1-V)*Hh;cx.beginPath();cx.arc(px,py,12,0,7);cx.lineWidth=3;cx.strokeStyle="#fff";cx.stroke();cx.beginPath();cx.arc(px,py,14,0,7);cx.lineWidth=1.5;cx.strokeStyle="#000";cx.stroke();
  hk.style.left=H/360*100+"%";const c=h2x(H,S,V);hx.value=c;$("cpsw").style.background=c}
 function push(){paint();mc.value=h2x(H,S,V);mc.dispatchEvent(new Event("input",{bubbles:true}))}
 const drag=(el,fn)=>el.addEventListener("pointerdown",e=>{el.setPointerCapture(e.pointerId);fn(e);const mv=ev=>fn(ev),up=()=>{el.removeEventListener("pointermove",mv);el.removeEventListener("pointerup",up)};el.addEventListener("pointermove",mv);el.addEventListener("pointerup",up)});
 const cl=v=>Math.min(1,Math.max(0,v));
 drag(cv,e=>{const r=cv.getBoundingClientRect();S=cl((e.clientX-r.left)/r.width);V=1-cl((e.clientY-r.top)/r.height);push()});
 drag(hb,e=>{const r=hb.getBoundingClientRect();H=Math.min(359.9,cl((e.clientX-r.left)/r.width)*360);push()});
 hx.onchange=()=>{let v=hx.value.trim();if(v[0]!=="#")v="#"+v;if(/^#[0-9a-f]{6}$/i.test(v)){[H,S,V]=x2h(v);push()}else paint()};
 sw.onclick=()=>{if(!selObj||!selObj.isMesh)return;[H,S,V]=x2h("#"+selObj.material.color.getHexString());paint();
  const r=sw.getBoundingClientRect();cp.style.left=Math.max(8,Math.min(r.left-20,innerWidth-238))+"px";cp.style.top=Math.max(8,Math.min(r.bottom+8,innerHeight-290))+"px";cp.classList.toggle("on")};
 document.addEventListener("pointerdown",e=>{if(!cp.contains(e.target)&&e.target!==sw)cp.classList.remove("on")},true);
 window.swSync=()=>{const m=selObj&&selObj.isMesh?selObj.material:null;if(m){const c="#"+m.color.getHexString();if(sw._c!==c){sw._c=c;sw.style.background=c}}};}

/* ===== AI / MCP bridge: lets MCP clients (Claude, ChatGPT, Cursor...) drive the editor ===== */
IC.plug='<path d="M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0zM12 18v4"/>';
MI.unshift([/AI \/ MCP/,"plug"]);
const r3=v=>+v.toFixed(4),r2=v=>+v.toFixed(2);
const aFind=n=>{const o=objs.find(x=>x.name===n);if(!o)throw new Error('No object named "'+n+'". Objects: '+objs.map(x=>x.name).join(", "));return o};
const aDesc=o=>{const d={name:o.name,type:o.userData.prim||o.userData.kind,position:[o.position.x,-o.position.z,o.position.y].map(r3),rotation_deg:[o.rotation.x*D,o.rotation.z*D,o.rotation.y*D].map(r2),scale:[o.scale.x,o.scale.z,o.scale.y].map(r3),visible:o.visible};
  if(o.isMesh){const m=o.material;d.color="#"+m.color.getHexString();d.roughness=r2(m.roughness);d.metalness=r2(m.metalness);d.wireframe=!!m.wireframe;d.flat_shading=!!m.flatShading;d.surface=o.userData.surf||"None"}return d};
const v3=(a,n)=>{if(!Array.isArray(a)||a.length!==3||a.some(x=>typeof x!=="number"||!isFinite(x)))throw new Error(n+" must be [x,y,z] numbers");return a};
const aDone=()=>{dirty=true;buildTree();refresh()};
function aApply(o,a){
  if(a.position){const p=v3(a.position,"position");o.position.set(p[0],p[2],-p[1])}
  if(a.rotation_deg){const r=v3(a.rotation_deg,"rotation_deg");o.rotation.set(r[0]/D,r[2]/D,r[1]/D)}
  if(a.scale){const k=v3(a.scale,"scale");o.scale.set(k[0],k[2],k[1])}
  if(o.isMesh){const m=o.material;
    if(a.color){if(!/^#?[0-9a-f]{6}$/i.test(a.color))throw new Error("color must be a hex value like #ff8800");m.color.set(a.color[0]==="#"?a.color:"#"+a.color)}
    if(a.roughness!=null)m.roughness=Math.min(1,Math.max(0,+a.roughness));
    if(a.metalness!=null)m.metalness=Math.min(1,Math.max(0,+a.metalness));
    if(a.wireframe!=null)m.wireframe=!!a.wireframe;
    if(a.flat_shading!=null){m.flatShading=!!a.flat_shading;m.needsUpdate=true}
    if(a.surface!=null){const sn=String(a.surface);if(sn!=="None"&&!RBX.names.includes(sn))throw new Error("surface must be one of: None, "+RBX.names.join(", "));applyRbx(o,sn)}}
  if(a.visible!=null)o.visible=!!a.visible;
}
const BXAPI={
  get_scene:()=>({objects:objs.map(aDesc),selected:selObj?selObj.name:null,coordinate_system:"Z-up, meters, rotation in degrees"}),
  add_object:a=>{if(!PRIMS[a.type])throw new Error("type must be one of: "+Object.keys(PRIMS).join(", "));
    const o=mk(a.type,uniq(a.name||a.type.split(" ").pop()));addObj(o);aApply(o,a);aDone();return aDesc(o)},
  update_object:a=>{const o=aFind(a.name);aApply(o,a);if(a.new_name&&a.new_name!==o.name)o.name=uniq(a.new_name);aDone();return aDesc(o)},
  delete_object:a=>{const o=aFind(a.name);select(o);del();aDone();return{deleted:a.name}},
  duplicate_object:a=>{const o=aFind(a.name);if(!o.userData.prim)throw new Error("Only meshes can be duplicated");select(o);dup();const c=selObj;aApply(c,a);if(a.new_name)c.name=uniq(a.new_name);aDone();return aDesc(c)},
  select_object:a=>{select(aFind(a.name));return aDesc(selObj)},
  clear_scene:()=>{const l=objs.filter(o=>o.userData.prim);l.forEach(o=>{select(o);del()});aDone();return{removed:l.length}},
  undo:()=>{undo();return{objects:objs.length}},redo:()=>{redo();return{objects:objs.length}},
  set_camera:a=>{const s=BX.s;if(a.target){const t=v3(a.target,"target");s.target.set(t[0],t[2],-t[1])}
    if(a.distance!=null)s.r=Math.max(.05,Math.min(1500,+a.distance));
    if(a.azimuth_deg!=null)s.theta=a.azimuth_deg/D;if(a.polar_deg!=null)s.phi=Math.max(1e-4,Math.min(Math.PI-1e-4,a.polar_deg/D));
    return{target:[s.target.x,-s.target.z,s.target.y].map(r3),distance:r2(s.r),azimuth_deg:r2(s.theta*D),polar_deg:r2(s.phi*D)}},
  set_view:a=>{const s=BX.s,V={front:[0,90],back:[180,90],right:[90,90],left:[-90,90],top:[null,0],bottom:[null,180]},v=V[String(a.view||"").toLowerCase()];
    if(!v)throw new Error("view must be one of: front, back, right, left, top, bottom");
    if(v[0]!==null)s.theta=v[0]/D;s.phi=Math.max(1e-4,Math.min(Math.PI-1e-4,v[1]/D));
    return{view:a.view,target:[s.target.x,-s.target.z,s.target.y].map(r3),distance:r2(s.r),azimuth_deg:r2(s.theta*D),polar_deg:r2(s.phi*D)}},
  frame_selected:a=>{if(!selObj)throw new Error("Nothing is selected. Use select_object first.");BX.frameSel();const s=BX.s;
    return{framed:selObj.name,target:[s.target.x,-s.target.z,s.target.y].map(r3),distance:r2(s.r)}},
  screenshot:a=>{BX.renderer.render(BX.scene,BX.cam);const c=$("view"),w=Math.min(Math.max(200,a.max_width||800),c.width),h=Math.round(c.height*w/c.width),t=document.createElement("canvas");
    t.width=w;t.height=h;t.getContext("2d").drawImage(c,0,0,w,h);return{png_base64:t.toDataURL("image/png").split(",")[1],width:w,height:h}},
  export_model:async a=>{const f=(a.format||"glb").toLowerCase();if(!["fbx","glb","gltf","obj","stl","ply"].includes(f))throw new Error("format must be fbx, glb, gltf, obj, stl or ply");
    const old=expSel;expSel=!!a.selection_only;let r;try{r=ex(f,true)}finally{expSel=old}
    const u=new Uint8Array(await r.b.arrayBuffer()),base=(a.filename?a.filename.replace(/[^\w.-]/g,"_").replace(/\.\w+$/,""):r.name.replace(/\.\w+$/,""));
    return{name:base+"."+f,size:u.length,base64:b64(u)}}
};
{const ai={on:false,gen:0,url:"http://localhost:3333",tok:"",ac:null};
 let sv={};try{sv=JSON.parse(localStorage.getItem("bx_ai")||"{}")}catch(e){}
 ai.url=sv.url||ai.url;ai.tok=sv.tok||"";
 const m=document.createElement("div");m.id="aip";
 m.innerHTML='<div class="ah"><span>'+ic("plug")+'AI / MCP Connect</span><u id="aix">'+ic("x")+'</u></div><p>This editor requires the <b>BlendX3D bridge server</b> in Termux. A generic MCP status-only server cannot control the editor. Run <code>server.js</code> from the BlendX3D repository and enter the HTTPS tunnel URL and token.</p><button id="aidet" type="button">Auto-detect Termux URL</button><label>Server URL</label><input id="aiurl" autocomplete="off" spellcheck="false" inputmode="url"><label>Token (optional)</label><input id="aitok" type="password" autocomplete="off"><div class="ar"><i id="aidot"></i><span id="aist">Disconnected</span></div><button id="aibtn">Connect</button><details id="aisetup"><summary>Termux setup (first time)</summary><pre id="aicmd"></pre><button id="aicopy" type="button">Copy setup commands</button><small>Start again later:<br><code>cd ~/BlendX3D &amp;&amp; ./start-blendx3d-mcp.sh</code></small></details><div id="ailog"></div>';
 document.body.appendChild(m);
 const hb=document.createElement("div");hb.className="act";hb.title="AI / MCP";hb.innerHTML=ic("plug")+'<b class="pd"></b>';
 const acts=$("hdr").querySelectorAll(".act");$("hdr").insertBefore(hb,acts[acts.length-1]);
 hb.onclick=e=>{e.stopPropagation();m.classList.toggle("on");if(m.classList.contains("on")&&!ai.on&&window.__aiAuto)window.__aiAuto()};$("aix").onclick=()=>m.classList.remove("on");
 $("aiurl").value=ai.url;$("aitok").value=ai.tok;
 const st=(k,t)=>{$("aidot").className=k;$("aist").textContent=t;hb.classList.toggle("live",k==="live");hb.classList.toggle("err",k==="err");$("aibtn").textContent=ai.on?"Disconnect":"Connect";$("aibtn").classList.toggle("off",ai.on)};
 const alog=t=>{const d=document.createElement("div");d.textContent=new Date().toLocaleTimeString()+"  "+t;$("ailog").prepend(d);while($("ailog").children.length>30)$("ailog").lastChild.remove()};
 const save=()=>{try{localStorage.setItem("bx_ai",JSON.stringify({url:ai.url,tok:ai.tok,auto:ai.on}))}catch(e){}};
 const hdrs=()=>({"x-token":ai.tok});
 async function loop(gen){
   while(ai.on&&ai.gen===gen){
     try{
       ai.ac=new AbortController();
       const r=await fetch(ai.url+"/bridge/poll",{headers:hdrs(),signal:ai.ac.signal});
       if(r.status===401){st("err","Wrong token");ai.on=false;save();return}
       if(r.status===404){st("err","Bridge not found (404). Run BlendX3D server.js, not generic server.mjs");await new Promise(r=>setTimeout(r,4000));continue}
       if(!r.ok&&r.status!==204)throw new Error("Bridge HTTP "+r.status);
       st("live","Connected - waiting for AI");
       if(r.status===200){
         const job=await r.json();let out;
         try{if(typeof BX==="undefined"||!BX.scene)throw new Error("Editor is still loading");const f=BXAPI[job.cmd];if(!f)throw new Error("Unknown command "+job.cmd);out={id:job.id,ok:true,result:await f(job.args||{})}}
         catch(e){out={id:job.id,ok:false,error:e.message}}
         alog((out.ok?"":"FAILED ")+job.cmd);
         await fetch(ai.url+"/bridge/result",{method:"POST",headers:{...hdrs(),"content-type":"application/json"},body:JSON.stringify(out)});
       }
     }catch(e){if(!ai.on||ai.gen!==gen)return;st("wait","Connection failed: "+(e&&e.message||"network error")+" - retrying");await new Promise(r=>setTimeout(r,2000))}
   }
 }
 function connect(){ai.url=$("aiurl").value.trim().replace(/\/+$/,"").replace(/\/(?:mcp|bridge\/poll)$/i,"");$("aiurl").value=ai.url;ai.tok=$("aitok").value.trim();if(!/^https?:\/\//i.test(ai.url)){st("err","Enter a full http(s) server URL");return}ai.on=true;ai.gen++;save();st("wait","Connecting...");loop(ai.gen)}
 function disconnect(){ai.on=false;ai.gen++;if(ai.ac)ai.ac.abort();save();st("","Disconnected")}
 $("aibtn").onclick=()=>ai.on?disconnect():connect();
 const CMD="pkg update -y && pkg upgrade -y\npkg install -y git nodejs curl cloudflared openssl\ngit clone https://github.com/foxyluauorg/BlendX3D.git\ncd BlendX3D\nchmod +x start-blendx3d-mcp.sh\n./start-blendx3d-mcp.sh";
 $("aicmd").textContent=CMD;
 $("aicopy").onclick=async()=>{try{await navigator.clipboard.writeText(CMD);$("aicopy").textContent="Copied - paste into Termux"}catch(e){$("aicopy").textContent="Select the text above and copy";const r=document.createRange();r.selectNodeContents($("aicmd"));const q=getSelection();q.removeAllRanges();q.addRange(r)}setTimeout(()=>$("aicopy").textContent="Copy setup commands",2500)};
 const alive=async base=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),3500);try{const r=await fetch(base+"/health",{cache:"no-store",signal:c.signal});if(!r.ok)return false;const data=await r.json();return data&&data.name==="blendx3d-mcp"}catch(e){return false}finally{clearTimeout(t)}};
 async function detect(){
   const b=$("aidet");b.disabled=true;b.textContent="Detecting...";st("wait","Looking for the Termux server...");
   try{
     if(ai.on)disconnect();
     const ports=[3333,3000,8787,8080,8765,5000,7777,4000,8000],hosts=["http://127.0.0.1","http://localhost"],found=[];
     await Promise.all(hosts.flatMap(h=>ports.map(async p=>{const u=h+":"+p;if(await alive(u))found.push(u)})));
     let url=found.find(u=>/:3333$/.test(u)&&/127/.test(u))||found.find(u=>/127/.test(u))||found[0];
     let how="Found Termux on "+(url||"");
     if(!url){
       try{const t=await navigator.clipboard.readText(),m=t&&t.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);if(m&&await alive(m[0])){url=m[0];how="Using tunnel URL from clipboard"}}catch(e){}
     }
     if(!url){st("err","Not found. Is Termux running? Or copy the https://...trycloudflare.com URL, then tap again");alog("Auto-detect: no server found");return}
     $("aiurl").value=url;alog(how);connect();
   }finally{b.disabled=false;b.textContent="Auto-detect Termux URL"}
 }
 $("aidet").onclick=detect;window.__aiAuto=()=>{if(!ai.on&&!$("aidet").disabled)detect()};
 st("","Disconnected");if(sv.auto)connect();}
runLoading();

window.addEventListener("pointerdown",e=>{if(e.button===2&&e.target&&e.target.id==="view"&&window.BX)BX.rmb=true},true);
["pointerup","pointercancel","blur"].forEach(t=>window.addEventListener(t,e=>{if(!window.BX||!BX.keyv)return;if(t!=="pointerup"||e.button===2){BX.rmb=false;const k=BX.keyv;k.f=k.r=k.u=0;k.slow=0}}));
function flyKey(e,down){
  if(!window.BX||!BX.keyv||!BX.rmb||/INPUT|TEXTAREA/.test(document.activeElement.tagName))return;
  const k=BX.keyv,v=down?1:0;let h=true;
  if(e.code==="KeyW")k.f=v;else if(e.code==="KeyS")k.f=-v;else if(e.code==="KeyD")k.r=v;else if(e.code==="KeyA")k.r=-v;
  else if(e.code==="KeyE")k.u=v;else if(e.code==="KeyQ")k.u=-v;else if(e.code==="ShiftLeft"||e.code==="ShiftRight")k.slow=v;else h=false;
  if(h){e.preventDefault();e.stopImmediatePropagation()}
}
window.addEventListener("keydown",e=>flyKey(e,1),true);window.addEventListener("keyup",e=>flyKey(e,0),true);
addEventListener("keydown",e=>{
  if(/INPUT|TEXTAREA/.test(document.activeElement.tagName)||!window.BX||!BX.snapView)return;
  if(e.code==="KeyF"&&!e.ctrlKey&&!e.metaKey){BX.frameSel();e.preventDefault();return}
  const c=e.code,ct=e.ctrlKey,sh=e.shiftKey;let h=true;
  if(c==="Numpad1")BX.snapView(ct?"back":"front");else if(c==="Numpad3")BX.snapView(ct?"left":"right");else if(c==="Numpad7")BX.snapView(ct?"bottom":"top");
  else if(c==="Numpad4"&&!ct)BX.orbitStep(-Math.PI/12,0);else if(c==="Numpad6"&&!ct)BX.orbitStep(Math.PI/12,0);
  else if(c==="Numpad8"&&!ct)BX.orbitStep(0,-Math.PI/12);else if(c==="Numpad2"&&!ct)BX.orbitStep(0,Math.PI/12);
  else if(c==="NumpadAdd")BX.s.r=Math.max(.05,BX.s.r/1.2);else if(c==="NumpadSubtract")BX.s.r=Math.min(1500,BX.s.r*1.2);
  else if(c==="NumpadDecimal"||c==="Home")BX.frameSel();
  else if(c==="KeyE")BX.keyv.u=1;else if(c==="KeyQ")BX.keyv.u=-1;else h=false;
  if(h)e.preventDefault();
});
addEventListener("keyup",e=>{if(window.BX&&BX.keyv&&(e.code==="KeyE"||e.code==="KeyQ"))BX.keyv.u=0});

/* ===== window manager: drag, float, resize and dock panels (Roblox-Studio style) ===== */
(function(){
  const KEY="bx_ui_v1",outl=$("outl"),props=$("props"),dock=$("dock");
  if(!outl||!props||!dock||!$("pname"))return;
  const mk=(tag,id)=>{const e=document.createElement(tag);if(id)e.id=id;document.body.appendChild(e);return e};
  const dockL=mk("div","dockL"),flt=mk("div","wmfloat"),zone=mk("div","wmzone");
  const P={outl:{el:outl,hd:outl.querySelector(".dh")},props:{el:props,hd:$("pname")}};
  const dflt=()=>({outl:{m:"dock"},props:{m:"dock"}});
  let st=dflt(),zTop=60;
  const safe=f=>{try{return f()}catch(_){return null}};
  const save=()=>safe(()=>localStorage.setItem(KEY,JSON.stringify({st,hud:pos})));
  const clampG=g=>{g.w=Math.max(200,Math.min(g.w,innerWidth-8));g.h=Math.max(140,Math.min(g.h,innerHeight-60));
    g.x=Math.max(-g.w+90,Math.min(g.x,innerWidth-90));g.y=Math.max(0,Math.min(g.y,innerHeight-44))};
  const defG=()=>{const w=Math.min(340,innerWidth-24),h=Math.min(Math.round(innerHeight*.42),380);return{m:"float",w,h,x:Math.round((innerWidth-w)/2),y:Math.round(innerHeight*.18)}};

  Object.keys(P).forEach(id=>{const p=P[id];p.hd.classList.add("wm-h");
    p.btn=document.createElement("button");p.btn.type="button";p.btn.className="wm-dk";p.btn.title="Dock panel";p.btn.textContent="⤓";p.el.appendChild(p.btn);
    p.rs=document.createElement("div");p.rs.className="wm-rs";p.el.appendChild(p.rs)});

  function geom(id){const p=P[id],g=st[id];Object.assign(p.el.style,{left:g.x+"px",top:g.y+"px",width:g.w+"px",height:g.h+"px",zIndex:g.z||zTop});}
  function setFloat(id){const p=P[id];p.el.classList.add("fw");clampG(st[id]);geom(id)}
  function sync(){dock.classList.toggle("empty",![...dock.children].some(c=>!c.classList.contains("fw")));
    dockL.classList.toggle("empty",!dockL.children.length);save()}
  function commit(id){const p=P[id],g=st[id],el=p.el;
    if(g.m==="float"){setFloat(id);if(el.parentNode!==flt)flt.appendChild(el)}
    else{el.classList.remove("fw");el.style.left=el.style.top=el.style.width=el.style.height=el.style.zIndex="";
      const d=g.m==="left"?dockL:dock;st[id]={m:g.m};
      if(el.parentNode!==d){if(id==="outl"&&props.parentNode===d)d.insertBefore(el,props);else d.appendChild(el)}}
    sync()}
  function front(id){if(st[id].m!=="float")return;st[id].z=++zTop;P[id].el.style.zIndex=st[id].z}
  function toggle(id){st[id]=st[id].m==="float"?{m:"dock"}:defG();commit(id)}

  /* drop zones */
  const land=()=>matchMedia("(orientation:landscape)").matches;
  function zoneAt(x,y){
    if(land()?x>innerWidth*.75:y>innerHeight*.72)return"dock";
    if(x<Math.min(140,innerWidth*.25))return"left";return null}
  function showZone(x,y){const z=zoneAt(x,y);if(!z){zone.classList.remove("on");return}
    let r;if(z==="left")r={l:80,t:36,w:Math.min(innerWidth*.46,270),h:innerHeight-112};
    else if(land()){const w=Math.min(innerWidth*.38,310);r={l:innerWidth-w-6,t:36,w,h:innerHeight-106}}
    else r={l:0,t:innerHeight*.46,w:innerWidth,h:innerHeight*.54-70};
    Object.assign(zone.style,{left:r.l+"px",top:r.t+"px",width:r.w+"px",height:r.h+"px"});
    zone.textContent=z==="left"?"Dock left":"Dock here";zone.classList.add("on")}
  const hideZone=()=>zone.classList.remove("on");

  /* drag by header */
  Object.keys(P).forEach(id=>{const p=P[id],h=p.hd;let d=null,last=0;
    h.addEventListener("pointerdown",e=>{if(e.pointerType==="mouse"&&e.button!==0)return;if(d)return;
      d={pid:e.pointerId,x0:e.clientX,y0:e.clientY,moved:false,ox:0,oy:0};front(id);
      addEventListener("pointermove",mv,true);addEventListener("pointerup",end,true);addEventListener("pointercancel",end,true)});
    function mv(e){if(!d||e.pointerId!==d.pid)return;
      if(!d.moved){if(Math.hypot(e.clientX-d.x0,e.clientY-d.y0)<8)return;d.moved=true;
        if(st[id].m!=="float"){const g=defG();g.x=Math.round(e.clientX-g.w/2);g.y=Math.round(e.clientY-18);st[id]=g;setFloat(id);front(id)}
        d.ox=e.clientX-st[id].x;d.oy=e.clientY-st[id].y;document.body.classList.add("wm-drag")}
      e.preventDefault();const g=st[id];g.x=e.clientX-d.ox;g.y=e.clientY-d.oy;clampG(g);geom(id);showZone(e.clientX,e.clientY)}
    function end(e){if(!d||e.pointerId!==d.pid)return;const w=d;d=null;
      removeEventListener("pointermove",mv,true);removeEventListener("pointerup",end,true);removeEventListener("pointercancel",end,true);
      document.body.classList.remove("wm-drag");hideZone();
      if(w.moved){const t=e.type==="pointercancel"?null:zoneAt(e.clientX,e.clientY);if(t){st[id]={m:t==="left"?"left":"dock"};}commit(id)}
      else{const n=performance.now();if(n-last<320){toggle(id);last=0}else last=n}}
    p.btn.addEventListener("click",()=>{st[id]={m:"dock"};commit(id)});
    p.el.addEventListener("pointerdown",()=>front(id),true);
    /* resize handle */
    let r=null;p.rs.addEventListener("pointerdown",e=>{e.preventDefault();e.stopPropagation();p.rs.setPointerCapture(e.pointerId);r={pid:e.pointerId,x:e.clientX,y:e.clientY,w:st[id].w,h:st[id].h};front(id)});
    p.rs.addEventListener("pointermove",e=>{if(!r||e.pointerId!==r.pid)return;const g=st[id];g.w=r.w+e.clientX-r.x;g.h=r.h+e.clientY-r.y;clampG(g);geom(id)});
    const re=e=>{if(r&&e.pointerId===r.pid){r=null;save()}};p.rs.addEventListener("pointerup",re);p.rs.addEventListener("pointercancel",re)});

  /* long-press to move the info box and the view-button bar */
  let pos={};
  function setPos(el,x,y){const w=el.offsetWidth,h=el.offsetHeight;x=Math.max(0,Math.min(x,innerWidth-w));y=Math.max(0,Math.min(y,innerHeight-h));
    Object.assign(el.style,{left:x+"px",top:y+"px",right:"auto",bottom:"auto",transform:"none"});return[x,y]}
  function movable(el,key){if(!el)return;el.style.touchAction="none";el.style.webkitTouchCallout="none";
    let t=null,d=null,sup=0;
    el.addEventListener("pointerdown",e=>{if(e.pointerType==="mouse"&&e.button!==0)return;d={x:e.clientX,y:e.clientY,pid:e.pointerId,on:false};clearTimeout(t);
      t=setTimeout(()=>{if(!d)return;const r=el.getBoundingClientRect();d.on=true;d.ox=d.x-r.left;d.oy=d.y-r.top;el.classList.add("wm-lift");safe(()=>navigator.vibrate&&navigator.vibrate(12))},420)});
    addEventListener("pointermove",e=>{if(!d||e.pointerId!==d.pid)return;
      if(!d.on){if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>10){clearTimeout(t);d=null}return}
      e.preventDefault();const p=setPos(el,e.clientX-d.ox,e.clientY-d.oy);pos[key]={fx:p[0]/innerWidth,fy:p[1]/innerHeight}},{passive:false});
    const end=e=>{clearTimeout(t);if(d&&d.on){sup=performance.now()+400;save()}el.classList.remove("wm-lift");d=null};
    addEventListener("pointerup",end);addEventListener("pointercancel",end);
    el.addEventListener("click",e=>{if(performance.now()<sup){e.stopImmediatePropagation();e.preventDefault()}},true);
    el._wm=()=>{const p=pos[key];if(p)setPos(el,p.fx*innerWidth,p.fy*innerHeight)};el._wm()}

  /* restore */
  const saved=safe(()=>JSON.parse(localStorage.getItem(KEY)||"null"));
  if(saved&&saved.st){["outl","props"].forEach(id=>{const s=saved.st[id];if(s&&["dock","left","float"].includes(s.m)){st[id]=s.m==="float"?Object.assign(defG(),s):{m:s.m}}});pos=saved.hud||{}}
  ["outl","props"].forEach(commit);
  movable($("hud"),"hud");movable($("vbar"),"vbar");

  addEventListener("resize",()=>{["outl","props"].forEach(id=>{if(st[id].m==="float"){clampG(st[id]);geom(id)}});["hud","vbar"].forEach(k=>{const e=$(k);e&&e._wm&&e._wm()})});
  window.WM={reset(){pos={};["hud","vbar"].forEach(k=>{const e=$(k);if(e)e.style.left=e.style.top=e.style.right=e.style.bottom=e.style.transform=""});
    st=dflt();["outl","props"].forEach(commit);document.body.classList.add("dock");safe(()=>toast("UI layout reset"))}};
  safe(()=>{const v=MENUS.View;MENUS.View=()=>[...v(),mi("Reset UI Layout",()=>WM.reset())]});
})();
