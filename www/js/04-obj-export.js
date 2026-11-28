
/* ================= BlendX3D · Blender-style OBJ export (.obj + .mtl) ================= */
(function(){
  const g=id=>document.getElementById(id);
  const css=document.createElement("style");
  css.textContent='#objx{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(92vw,calc(380px*var(--ui)));max-height:88vh;overflow:auto;z-index:87;background:#1c1c1f;border:1px solid rgba(255,255,255,.09);border-radius:calc(20px*var(--ui));padding:calc(16px*var(--ui));box-shadow:0 calc(18px*var(--ui)) calc(50px*var(--ui)) rgba(0,0,0,.7);display:none;color:var(--tx);box-sizing:border-box}'
  +'#objx.on{display:block}#objx .ah{display:flex;justify-content:space-between;align-items:center;font-size:calc(16px*var(--ui));font-weight:700;padding:0 calc(2px*var(--ui)) calc(10px*var(--ui))}#objx .ah u{display:flex;padding:calc(6px*var(--ui));color:#aaa;text-decoration:none}'
  +'#objx .ic{width:calc(20px*var(--ui));height:calc(20px*var(--ui))}#objx h4{margin:calc(12px*var(--ui)) calc(2px*var(--ui)) calc(6px*var(--ui));font-size:calc(11px*var(--ui));letter-spacing:.08em;text-transform:uppercase;color:var(--tx3)}'
  +'#objx .row{display:flex;align-items:center;justify-content:space-between;gap:calc(10px*var(--ui));background:var(--s1);border:1px solid var(--ln);border-radius:calc(11px*var(--ui));padding:calc(10px*var(--ui)) calc(12px*var(--ui));margin-bottom:calc(6px*var(--ui));font-size:calc(13.5px*var(--ui))}'
  +'#objx .row input[type=checkbox]{width:calc(20px*var(--ui));height:calc(20px*var(--ui));accent-color:var(--acc)}#objx select,#objx input[type=text],#objx input[type=number]{background:var(--s3);border:1px solid var(--ln2);border-radius:calc(9px*var(--ui));color:#fff;padding:calc(8px*var(--ui));font:500 calc(13.5px*var(--ui)) Inter,sans-serif;outline:0;max-width:calc(170px*var(--ui));box-sizing:border-box;user-select:text;-webkit-user-select:text}'
  +'#objx input[type=number]{width:calc(90px*var(--ui))}#objxst{min-height:calc(18px*var(--ui));margin:calc(10px*var(--ui)) calc(2px*var(--ui));font-size:calc(12.5px*var(--ui));color:var(--tx2)}#objxgo{width:100%;border:0;border-radius:calc(12px*var(--ui));padding:calc(13px*var(--ui));font:700 calc(15px*var(--ui)) Inter,sans-serif;color:#fff;background:var(--og);box-shadow:0 calc(4px*var(--ui)) calc(14px*var(--ui)) rgba(232,101,15,.4)}';
  document.head.appendChild(css);

  /* ---- CRC32 + stored ZIP ---- */
  const CT=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
  const crc=u=>{let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CT[(c^u[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0};
  function zip(files){
    const enc=new TextEncoder(),P=[],C=[];let off=0;
    files.forEach(f=>{const n=enc.encode(f.name),d=f.data,c=crc(d);
      const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint32(14,c,true);h.setUint32(18,d.length,true);h.setUint32(22,d.length,true);h.setUint16(26,n.length,true);
      P.push(new Uint8Array(h.buffer),n,d);
      const e=new DataView(new ArrayBuffer(46));e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true);e.setUint16(6,20,true);e.setUint16(8,0x0800,true);e.setUint32(16,c,true);e.setUint32(20,d.length,true);e.setUint32(24,d.length,true);e.setUint16(28,n.length,true);e.setUint32(42,off,true);
      C.push(new Uint8Array(e.buffer),n);off+=30+n.length+d.length});
    const cs=C.reduce((a,x)=>a+x.length,0),z=new DataView(new ArrayBuffer(22));
    z.setUint32(0,0x06054b50,true);z.setUint16(8,files.length,true);z.setUint16(10,files.length,true);z.setUint32(12,cs,true);z.setUint32(16,off,true);
    return new Blob([...P,...C,new Uint8Array(z.buffer)],{type:"application/zip"});
  }

  /* ---- OBJ + MTL writer ---- */
  const f6=v=>{const s=(+v).toFixed(6);return s.replace(/\.?0+$/,"")||"0"};
  function build(ms,o,base){
    const sc=o.scale,zup=o.up==="z",T=(x,y,z)=>zup?[x*sc,-z*sc,y*sc]:[x*sc,y*sc,z*sc],TN=(x,y,z)=>zup?[x,-z,y]:[x,y,z];
    const L=["# BlendX3D OBJ export","# Up axis: "+(zup?"Z":"Y")+"  Scale: "+sc];
    if(o.mtl)L.push("mtllib "+base+".mtl");
    const M=["# BlendX3D material export"],used=new Set();let vo=1,to=1,no=1,tris=0;
    ms.forEach((m,mi)=>{
      let nm=(m.name||"Mesh").replace(/[^\w.-]+/g,"_");
      L.push("o "+nm+(ms.filter(q=>q.name===m.name).length>1?"_"+mi:""));
      const n=m.pos.length/3,vmap=new Map(),tmap=new Map(),nmap=new Map(),vi=new Int32Array(n),ti=new Int32Array(n),ni=new Int32Array(n),V=[],VT=[],VN=[];
      for(let i=0;i<n;i++){
        const p=T(m.pos[i*3],m.pos[i*3+1],m.pos[i*3+2]),k=p.map(f6).join(" ");
        if(o.weld&&vmap.has(k))vi[i]=vmap.get(k);else{vi[i]=V.length;V.push("v "+k);if(o.weld)vmap.set(k,vi[i])}
        if(o.uv&&m.hasUV){const u=f6(m.uv[i*2])+" "+f6(m.uv[i*2+1]);if(tmap.has(u))ti[i]=tmap.get(u);else{ti[i]=VT.length;VT.push("vt "+u);tmap.set(u,ti[i])}}
        if(o.nor){const q=TN(m.nor[i*3],m.nor[i*3+1],m.nor[i*3+2]).map(f6).join(" ");if(nmap.has(q))ni[i]=nmap.get(q);else{ni[i]=VN.length;VN.push("vn "+q);nmap.set(q,ni[i])}}}
      L.push(...V);L.push(...VT);L.push(...VN);
      if(o.mtl){const mn=nm+"_mat";if(!used.has(mn)){used.add(mn);const c=m.col||{r:.8,g:.8,b:.8},r=m.rough==null?.5:m.rough,mt=m.metal||0;
        M.push("","newmtl "+mn,"Ns "+f6(Math.pow(1-Math.min(1,r),2)*900),"Ka 0 0 0","Kd "+f6(c.r)+" "+f6(c.g)+" "+f6(c.b),"Ks "+f6(.5*(1-r)+mt*.5)+" "+f6(.5*(1-r)+mt*.5)+" "+f6(.5*(1-r)+mt*.5),"Ke 0 0 0","Ni 1.45","d 1","illum 2","# PBR: roughness "+f6(r)+" metallic "+f6(mt),"Pr "+f6(r),"Pm "+f6(mt))}
        L.push("usemtl "+mn)}
      L.push("s "+(o.nor?"1":"off"));
      const ref=i=>{const a=[vo+vi[i]];if(o.uv&&m.hasUV)a.push(to+ti[i]);else a.push("");if(o.nor)a.push(no+ni[i]);return o.nor||(o.uv&&m.hasUV)?a[0]+"/"+a[1]+(o.nor?"/"+a[2]:""):""+a[0]};
      for(let i=0;i<m.idx.length;i+=3){const a=m.idx[i],b=m.idx[i+1],c=m.idx[i+2];if(vi[a]===vi[b]||vi[b]===vi[c]||vi[a]===vi[c])continue;
        L.push("f "+ref(a)+" "+ref(b)+" "+ref(c));tris++}
      vo+=V.length;to+=VT.length;no+=VN.length});
    return{obj:L.join("\n")+"\n",mtl:M.join("\n")+"\n",tris};
  }

  /* ---- dialog ---- */
  const chk=(id,l,on)=>'<div class="row"><span>'+l+'</span><input type="checkbox" id="'+id+'"'+(on?" checked":"")+'></div>';
  function mk(){
    const d=document.createElement("div");d.id="objx";
    d.innerHTML='<div class="ah"><span>Export</span><u id="objxx"><svg class="ic" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></u></div>'
    +'<h4>File</h4><div class="row"><span>Format</span><select id="objxf"><option value="fbx">FBX (.fbx)</option><option value="glb">glTF Binary (.glb)</option><option value="gltf">glTF (.gltf)</option><option value="obj">Wavefront (.obj)</option><option value="stl">STL (.stl)</option><option value="ply">PLY (.ply)</option><option value="dae">Collada (.dae)</option></select></div><div class="row"><span>Name</span><input type="text" id="objxn" value="blendx3d" autocapitalize="off" spellcheck="false"></div>'
    +'<div class="row oo"><span>Download as</span><select id="objxd"><option value="sep">.obj + .mtl</option><option value="zip">.zip (obj + mtl)</option><option value="obj">.obj only</option></select></div>'
    +'<h4>Include</h4>'+chk("objxs","Selection only",false)+chk("objxno","Normals",true).replace('class="row"','class="row oo"')+chk("objxu","UV coordinates",true).replace('class="row"','class="row oo"')+chk("objxm","Materials (.mtl)",true).replace('class="row"','class="row oo"')+chk("objxw","Merge duplicate vertices",true).replace('class="row"','class="row oo"')
    +'<h4>Transform</h4><div class="row"><span>Up axis</span><select id="objxa"><option value="y">Y up (Blender default)</option><option value="z">Z up</option></select></div>'
    +'<div class="row"><span>Scale</span><input type="number" id="objxsc" value="1" step="0.1" min="0.0001"></div>'
    +'<div id="objxst"></div><button id="objxgo" type="button">Export</button>';
    document.body.appendChild(d);
    g("objxx").onclick=()=>d.classList.remove("on");
    g("objxgo").onclick=run;g("objxf").onchange=sync;return d}
  let dlg;
  function sync(){const f=g("objxf").value;if(f!=="obj"){const ax=g("objxa");if(ax)ax.value=(f==="stl"||f==="ply")?"z":"y"}dlg.querySelectorAll(".oo").forEach(e=>e.style.display=f==="obj"?"":"none");g("objxgo").textContent="Export "+f.toUpperCase();g("objxst").textContent=""}
  function open(fmt){const m=g("menu");if(m)m.style.display="none";dlg=dlg||mk();g("objxs").checked=!!expSel;g("objxf").value=typeof fmt==="string"?fmt:"fbx";sync();dlg.classList.add("on")}
  const sv=(b,n)=>{const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=n;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},6000)};
  function run(){
    const st=g("objxst");
    try{
      const old=expSel;expSel=g("objxs").checked;let ms;try{ms=getMeshes()}finally{expSel=old}
      if(!ms.length){st.textContent="Nothing to export (no visible meshes).";return}
      const fmt=g("objxf").value;
      if(fmt!=="obj"){
        const sc=parseFloat(g("objxsc").value)||1,zup=g("objxa").value==="z",b0=(g("objxn").value||"blendx3d").trim().replace(/\.\w{2,4}$/,"").replace(/[^\w.-]+/g,"_")||"blendx3d";
        const ts=ms.map(m=>{const c=Object.assign({},m),P=new Float32Array(m.pos.length),N=new Float32Array(m.nor.length);
          for(let i=0;i<P.length;i+=3){const x=m.pos[i],y=m.pos[i+1],z=m.pos[i+2];P[i]=x*sc;P[i+1]=(zup?-z:y)*sc;P[i+2]=(zup?y:z)*sc}
          for(let i=0;i<N.length;i+=3){const x=m.nor[i],y=m.nor[i+1],z=m.nor[i+2];N[i]=x;N[i+1]=zup?-z:y;N[i+2]=zup?y:z}
          c.pos=P;c.nor=N;return c});
        let bl;
        if(fmt==="glb")bl=new Blob([toGLTF(ts,true)],{type:"model/gltf-binary"});
        else if(fmt==="gltf")bl=new Blob([toGLTF(ts,false)],{type:"model/gltf+json"});
        else if(fmt==="fbx")bl=new Blob([toFBX(ts)],{type:"application/octet-stream"});
        else if(fmt==="stl")bl=new Blob([toSTL(ts)],{type:"model/stl"});
        else if(fmt==="dae")bl=new Blob([toDAE(ts,zup)],{type:"model/vnd.collada+xml"});else bl=new Blob([toPLY(ts)],{type:"text/plain"});
        sv(bl,b0+"."+fmt);
        const m2="Exported "+b0+"."+fmt+" · "+ts.length+" mesh"+(ts.length>1?"es":"")+" · "+(bl.size/1024).toFixed(1)+" KB";
        st.textContent=m2;toast(m2);setTimeout(()=>dlg.classList.remove("on"),900);return}
      const base=(g("objxn").value||"blendx3d").trim().replace(/\.obj$/i,"").replace(/[^\w.-]+/g,"_")||"blendx3d",
        mode=g("objxd").value,o={nor:g("objxno").checked,uv:g("objxu").checked,mtl:g("objxm").checked&&mode!=="obj",weld:g("objxw").checked,up:g("objxa").value,scale:parseFloat(g("objxsc").value)||1};
      const r=build(ms,o,base),en=new TextEncoder(),ob=en.encode(r.obj);
      if(mode==="zip"){const fl=[{name:base+".obj",data:ob}];if(o.mtl)fl.push({name:base+".mtl",data:en.encode(r.mtl)});sv(zip(fl),base+".zip")}
      else{sv(new Blob([ob],{type:"model/obj"}),base+".obj");if(o.mtl)setTimeout(()=>sv(new Blob([r.mtl],{type:"text/plain"}),base+".mtl"),500)}
      const msg="Exported "+base+(mode==="zip"?".zip":".obj")+" · "+ms.length+" mesh"+(ms.length>1?"es":"")+" · "+r.tris+" tris";
      st.textContent=msg;toast(msg);setTimeout(()=>dlg.classList.remove("on"),900);
    }catch(e){st.textContent="Export failed: "+e.message;log("OBJ export failed: "+e.message,"error")}
  }
  /* remembered settings, live stats, shortcuts */
  const KEYS=["objxf","objxn","objxd","objxs","objxno","objxu","objxm","objxw","objxa","objxsc"],SK="bx_exp";
  const loadS=()=>{try{const v=JSON.parse(localStorage.getItem(SK)||"{}");KEYS.forEach(k=>{if(v[k]==null)return;const e=g(k);if(e.type==="checkbox")e.checked=!!v[k];else e.value=v[k]})}catch(e){}};
  const saveS=()=>{try{const v={};KEYS.forEach(k=>{const e=g(k);v[k]=e.type==="checkbox"?e.checked:e.value});localStorage.setItem(SK,JSON.stringify(v))}catch(e){}};
  function info(){const el=g("objxinfo");try{const old=expSel;expSel=g("objxs").checked;let ms;try{ms=getMeshes()}finally{expSel=old}
    let t=0;ms.forEach(m=>t+=m.idx.length/3);el.textContent=ms.length?ms.length+" mesh"+(ms.length>1?"es":"")+" \u00b7 "+t.toLocaleString()+" triangles":(g("objxs").checked?"Nothing selected - select a mesh or turn off Selection only":"No visible meshes to export")}catch(e){el.textContent=""}}
  const o0=open;
  open=function(fmt){const had=!!dlg;o0(fmt);
    if(!had){const i=document.createElement("div");i.id="objxinfo";i.style.cssText="margin:12px 2px 0;font-size:12.5px;color:var(--tx2)";dlg.querySelector("#objxst").before(i);
      dlg.addEventListener("change",()=>{saveS();info()});dlg.addEventListener("input",saveS);
      g("objxn").addEventListener("keydown",e=>{if(e.key==="Enter")run()});
      dlg.addEventListener("pointerdown",e=>e.stopPropagation())}
    const want=typeof fmt==="string"?fmt:null;loadS();if(want)g("objxf").value=want;sync();info()};
  document.addEventListener("pointerdown",e=>{if(dlg&&dlg.classList.contains("on")&&!dlg.contains(e.target)&&!e.target.closest("#menu"))dlg.classList.remove("on")},true);
  addEventListener("keydown",e=>{
    if(e.key==="Escape"&&dlg&&dlg.classList.contains("on")){dlg.classList.remove("on");return}
    if((e.ctrlKey||e.metaKey)&&e.shiftKey&&e.code==="KeyE"&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){e.preventDefault();open()}});
  window.openObjExport=open;

  /* swap the menu entry for the new dialog */
  MENUS.File=(f=>()=>f().map(x=>{if(!x||!x.l)return x;const q=x.l.match(/^Export (FBX|glTF Binary|glTF|OBJ|STL|PLY)/);if(!q)return x;
    const k={"FBX":"fbx","glTF Binary":"glb","glTF":"gltf","OBJ":"obj","STL":"stl","PLY":"ply"}[q[1]];return mi(x.l.replace(/\s*\(.*\)/,"")+(k==="obj"?" + .mtl":"")+"…",()=>open(k))}))(MENUS.File);
  /* keep the API/automation export (single .obj) consistent */
})();
