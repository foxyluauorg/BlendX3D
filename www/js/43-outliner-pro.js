
/* ===== Advanced Outliner (Phase 7 of the build): collections, parenting/hierarchy, rename, isolate ===== */
(function(){
const C=window.BXColl={names:["Collection"],act:"Collection",hidden:{}};
const coll=o=>{const c=o.userData.coll;return c&&C.names.includes(c)?c:C.names[0]};
const kids=o=>o.children.filter(c=>objs.includes(c));
const roots=n=>objs.filter(o=>coll(o)===n&&!(o.parent&&objs.includes(o.parent)));
const desc=(o,s=new Set)=>{kids(o).forEach(k=>{s.add(k);desc(k,s)});return s};
function pick(title,items,cb){const m=document.createElement("div");m.style.cssText="position:fixed;inset:0;z-index:10000;background:#0008;display:flex;align-items:flex-end";m.onclick=e=>{if(e.target===m)m.remove()};
 const p=document.createElement("div");p.style.cssText="width:100%;max-height:60vh;overflow:auto;background:#181a20;color:#eceef3;border-radius:14px 14px 0 0;padding:12px;font:14px system-ui";p.append(Object.assign(document.createElement("b"),{textContent:title,style:"display:block;margin-bottom:6px"}));
 items.forEach(([l,v])=>{const b=document.createElement("button");b.textContent=l;b.style.cssText="display:block;width:100%;text-align:left;padding:11px;margin:3px 0;border:0;border-radius:9px;background:#2a2e38;color:#eceef3;font-size:14px";b.onclick=()=>{m.remove();cb(v)};p.append(b)});m.append(p);document.body.append(m)}
function bar(){let b=document.getElementById("olBar");const T=document.getElementById("tree");if(b||!T)return;b=document.createElement("div");b.id="olBar";b.style.cssText="display:flex;flex-wrap:wrap;gap:4px;padding:4px;background:#121317";
 const B=(t,f)=>{const x=document.createElement("button");x.textContent=t;x.style.cssText="padding:6px 9px;border:0;border-radius:8px;background:#2a2e38;color:#eceef3;font:600 12px system-ui";x.onclick=f;b.append(x)};
 const need=()=>selObj||(toast("Select an object first"),null);
 B("+ Collection",()=>{const v=prompt("Collection name","Collection "+(C.names.length+1));if(!v||C.names.includes(v))return;C.names.push(v);C.act=v;buildTree()});
 B("Rename",()=>{const o=need();if(!o)return;const v=prompt("Object name",o.name);if(!v||v===o.name)return;const old=o.name;o.name=uniq(v);if(window.ANIM&&ANIM[old]){ANIM[o.name]=ANIM[old];delete ANIM[old]}dirty=true;buildTree();refresh()});
 B("Rename coll.",()=>{const v=prompt("Collection name",C.act);if(!v||C.names.includes(v))return;objs.forEach(o=>{if(coll(o)===C.act)o.userData.coll=v});C.names[C.names.indexOf(C.act)]=v;C.act=v;buildTree()});
 B("Delete coll.",()=>{if(C.names.length<2)return toast("Keep at least one collection");const d=C.act;C.names=C.names.filter(n=>n!==d);objs.forEach(o=>{if(o.userData.coll===d)o.userData.coll=C.names[0]});C.act=C.names[0];buildTree()});
 B("Move to coll.",()=>{const o=need();if(!o)return;pick("Move "+o.name+" to…",C.names.map(n=>[n,n]),n=>{[o,...desc(o)].forEach(x=>x.userData.coll=n);buildTree()})});
 B("Parent to…",()=>{const o=need();if(!o)return;const bad=desc(o);bad.add(o);const l=objs.filter(x=>!bad.has(x)&&x.name!=="Camera"&&x.name!=="Light").map(x=>[x.name,x]);if(!l.length)return toast("No other objects");pick("Parent "+o.name+" to…",l,t=>{t.attach(o);o.userData.coll=t.userData.coll;treeOpen[t.uuid]=true;dirty=true;buildTree();refresh();toast(o.name+" → child of "+t.name)})});
 B("Unparent",()=>{const o=need();if(!o)return;if(!o.parent||!objs.includes(o.parent))return toast("Already at top level");BX.scene.attach(o);dirty=true;buildTree();refresh()});
 B("Isolate",()=>{const o=need();if(!o)return;const k=C.iso;if(k){objs.forEach(x=>x.visible=k.get(x));C.iso=null;toast("Isolation off")}else{C.iso=new Map(objs.map(x=>[x,x.visible]));const keep=new Set([o,...desc(o)]);let p=o.parent;while(p&&p!==BX.scene){keep.add(p);p=p.parent}objs.forEach(x=>x.visible=keep.has(x)||x.name==="Camera"||x.name==="Light");toast("Isolated "+o.name+" (tap Isolate again to restore)")}buildTree();refresh()});
 B("Show all",()=>{objs.forEach(x=>x.visible=true);C.iso=null;buildTree();refresh()});
 T.parentNode.insertBefore(b,T)}
const oldAdd=addObj;addObj=function(o){o.userData.coll=C.act;return oldAdd.apply(this,arguments)};
const oldDel=del;del=function(){const o=selObj;if(o&&!(window.BXG&&BXG.on()))kids(o).forEach(k=>BX.scene.attach(k));return oldDel.apply(this,arguments)};
buildTree=function(){bar();const T=document.getElementById("tree");T.innerHTML="";
 const kindOf=o=>o.userData.kind||(o.userData.kind=o.name==="Camera"?"camera":o.name==="Light"?"light":"cube");
 const row=({d,key,hasK,icon,cls,txt,obj,sel,on})=>{const r=document.createElement("div");r.className="row"+(sel?" sel":"");r.style.setProperty("--d",d);
  const c=document.createElement("span");c.className="ch"+(hasK?(treeOpen[key]?"":" cl"):" none");c.innerHTML=ic("down");if(hasK)c.onclick=ev=>{ev.stopPropagation();treeOpen[key]=!treeOpen[key];buildTree()};
  const i=document.createElement("span");i.className="ti "+cls;i.innerHTML=ic(icon);const n=document.createElement("span");n.className="nm";n.textContent=txt;r.append(c,i,n);
  if(obj){const e=document.createElement("span");e.className="eye"+(obj.visible?"":" off");e.innerHTML=ic(obj.visible?"eye":"eyeoff");e.onclick=ev=>{ev.stopPropagation();obj.visible=!obj.visible;if(selBox&&selObj)selBox.visible=selObj.visible;buildTree();refresh()};
   const g=document.createElement("span"),rr=obj.userData.render!==false;g.className="rn"+(rr?"":" off");g.innerHTML=ic("photo");g.onclick=ev=>{ev.stopPropagation();obj.userData.render=!rr;buildTree();refresh()};r.append(e,g);r.onclick=()=>{C.act=coll(obj);select(obj)}}
  else if(on){const e=document.createElement("span");const hid=C.hidden[txt];e.className="eye"+(hid?" off":"");e.innerHTML=ic(hid?"eyeoff":"eye");e.onclick=ev=>{ev.stopPropagation();C.hidden[txt]=!hid;objs.forEach(o=>{if(coll(o)===txt)o.visible=!C.hidden[txt]});buildTree();refresh()};r.append(e);r.onclick=()=>{C.act=txt;buildTree()}}
  T.appendChild(r)};
 const walk=(o,d)=>{const k=kids(o);row({d,key:o.uuid,hasK:k.length>0,icon:kindOf(o),cls:"co",txt:o.name,obj:o,sel:o===selObj});if(k.length&&treeOpen[o.uuid])k.forEach(x=>walk(x,d+1))};
 row({d:0,key:"sc",hasK:true,icon:"folder",cls:"cw",txt:"Scene Collection"});if(!treeOpen.sc)return;
 C.names.forEach(n=>{row({d:1,key:"c:"+n,hasK:true,icon:"folder",cls:"cw",txt:n,on:1,sel:n===C.act});if(treeOpen["c:"+n]===undefined)treeOpen["c:"+n]=true;if(treeOpen["c:"+n])roots(n).forEach(o=>walk(o,2))})};
if(typeof treeOpen!=="undefined"&&treeOpen.co===undefined)treeOpen.co=true;
try{buildTree()}catch(e){console.error(e)}
})();
