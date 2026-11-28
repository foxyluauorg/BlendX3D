
/* ================= BlendX3D · Import (OBJ, glTF/GLB, STL, PLY) + Collada export ================= */
(function(){
  const E_=(m)=>{console.error("import: "+m)};
  const zy=a=>{for(let i=0;i<a.length;i+=3){const y=a[i+1],z=a[i+2];a[i+1]=z;a[i+2]=-y}return a};   /* Z-up (Blender/CAD) -> Y-up (scene) */
  const std=(o)=>new THREE.MeshStandardMaterial(Object.assign({color:0xb4b4b4,roughness:.65,metalness:0},o||{}));
  const idxAttr=(arr,vc)=>new THREE.BufferAttribute(vc>65535?Uint32Array.from(arr):Uint16Array.from(arr),1);
  const mkObj=(geo,mat,name)=>{const m=new THREE.Mesh(geo,mat);m.name=uniq(name||"Mesh");m.userData.kind="cube";
    m.add(new THREE.Points(dotG(),new THREE.PointsMaterial({color:0xffa028,size:6,sizeAttenuation:false})));return m};
  const base=n=>n.replace(/\.[^.]+$/,"");

  /* ---------- OBJ (+ MTL) ---------- */
  function parseMTL(txt,out){let cur=null;
    txt.split(/\r?\n/).forEach(l=>{l=l.trim();if(!l||l[0]==="#")return;const p=l.split(/\s+/),k=p[0].toLowerCase();
      if(k==="newmtl"){cur=out[p.slice(1).join(" ")]={}}else if(!cur)return;
      else if(k==="kd")cur.color=[+p[1],+p[2],+p[3]];
      else if(k==="ns")cur.rough=1-Math.sqrt(Math.max(0,Math.min(1000,+p[1]))/1000);
      else if(k==="pr")cur.rough=+p[1];else if(k==="pm")cur.metal=+p[1]})}
  function parseOBJ(text,mtls){
    const V=[],T=[],N=[],G=new Map();let obj="Object",mat="";
    const idx=(s,a)=>{if(s===""||s===undefined)return -1;const i=parseInt(s,10);return i<0?a.length+i:i-1};
    text.split(/\r?\n/).forEach(line=>{line=line.trim();if(!line||line[0]==="#")return;const p=line.split(/\s+/),k=p[0];
      if(k==="v")V.push([+p[1],+p[2],+p[3]]);else if(k==="vt")T.push([+p[1],+p[2]]);else if(k==="vn")N.push([+p[1],+p[2],+p[3]]);
      else if(k==="o"||k==="g")obj=p.slice(1).join(" ")||"Object";else if(k==="usemtl")mat=p.slice(1).join(" ");
      else if(k==="f"){const key=obj+"\0"+mat;let g=G.get(key);if(!g){g={name:obj,mat,pos:[],nor:[],uv:[],hn:0,ht:0,map:new Map(),idx:[]};G.set(key,g)}
        const ids=p.slice(1).map(tok=>{const a=tok.split("/"),vi=idx(a[0],V),ti=idx(a[1],T),ni=idx(a[2],N),kk=vi+"/"+ti+"/"+ni;let id=g.map.get(kk);
          if(id===undefined){id=g.pos.length/3;g.map.set(kk,id);const v=V[vi]||[0,0,0],t=T[ti],n=N[ni];g.pos.push(v[0],v[1],v[2]);g.uv.push(t?t[0]:0,t?t[1]:0);g.nor.push(n?n[0]:0,n?n[1]:0,n?n[2]:0);if(t)g.ht=1;if(n)g.hn=1}return id});
        for(let i=1;i<ids.length-1;i++)g.idx.push(ids[0],ids[i],ids[i+1])}});
    const out=[];G.forEach(g=>{if(!g.idx.length)return;const geo=new THREE.BufferGeometry(),vc=g.pos.length/3;
      geo.setAttribute("position",new THREE.BufferAttribute(Float32Array.from(g.pos),3));
      if(g.ht)geo.setAttribute("uv",new THREE.BufferAttribute(Float32Array.from(g.uv),2));
      geo.setIndex(idxAttr(g.idx,vc));
      if(g.hn)geo.setAttribute("normal",new THREE.BufferAttribute(Float32Array.from(g.nor),3));else geo.computeVertexNormals();
      const mm=mtls[g.mat]||{},c=mm.color;
      out.push({name:G.size>1&&g.mat&&!/^(Object|)$/.test(g.name)?g.name:g.name,geo,mat:std({color:c?new THREE.Color(c[0],c[1],c[2]):0xb4b4b4,roughness:mm.rough!=null?mm.rough:.65,metalness:mm.metal||0})})});
    return out}

  /* ---------- STL (binary + ascii), Z-up ---------- */
  function parseSTL(buf,name){
    const dv=new DataView(buf),n=buf.byteLength>=84?dv.getUint32(80,true):0;let pos;
    if(buf.byteLength===84+n*50){pos=new Float32Array(n*9);let o=84;for(let i=0;i<n;i++){o+=12;for(let k=0;k<9;k++){pos[i*9+k]=dv.getFloat32(o,true);o+=4}o+=2}}
    else{const t=new TextDecoder().decode(buf),re=/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g,a=[];let m;while((m=re.exec(t)))a.push(+m[1],+m[2],+m[3]);pos=Float32Array.from(a)}
    if(!pos.length)throw new Error("No triangles found in STL");
    const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.BufferAttribute(zy(pos),3));geo.computeVertexNormals();
    return [{name,geo,mat:std()}]}

  /* ---------- PLY (ascii / binary), Z-up ---------- */
  function parsePLY(buf,name){
    const u8=new Uint8Array(buf),td=new TextDecoder(),head=td.decode(u8.subarray(0,Math.min(u8.length,8192))),m=head.match(/end_header\r?\n/);
    if(!m||!/^ply/.test(head))throw new Error("Not a valid PLY file");
    const hend=m.index+m[0].length,els=[];let fmt="ascii";
    head.slice(0,m.index).split(/\r?\n/).forEach(l=>{const p=l.trim().split(/\s+/);
      if(p[0]==="format")fmt=p[1];else if(p[0]==="element")els.push({name:p[1],n:+p[2],props:[]});
      else if(p[0]==="property"&&els.length){const e=els[els.length-1];if(p[1]==="list")e.props.push({list:1,ct:p[2],it:p[3],name:p[4]});else e.props.push({t:p[1],name:p[2]})}});
    const SZ={char:1,int8:1,uchar:1,uint8:1,short:2,int16:2,ushort:2,uint16:2,int:4,int32:4,uint:4,uint32:4,float:4,float32:4,double:8,float64:8};
    const le=fmt!=="binary_big_endian",dv=new DataView(buf,hend);let o=0,tk=null,ti=0;
    if(fmt==="ascii")tk=td.decode(u8.subarray(hend)).split(/\s+/).filter(Boolean);
    const rd=t=>{if(tk)return parseFloat(tk[ti++]);let v;switch(t){case"char":case"int8":v=dv.getInt8(o);break;case"uchar":case"uint8":v=dv.getUint8(o);break;case"short":case"int16":v=dv.getInt16(o,le);break;case"ushort":case"uint16":v=dv.getUint16(o,le);break;case"int":case"int32":v=dv.getInt32(o,le);break;case"uint":case"uint32":v=dv.getUint32(o,le);break;case"float":case"float32":v=dv.getFloat32(o,le);break;case"double":case"float64":v=dv.getFloat64(o,le);break;default:throw new Error("PLY type "+t)}o+=SZ[t];return v};
    let pos=[],nor=[],col=[],uv=[],idx=[],hn=0,hc=0,ht=0;
    els.forEach(e=>{for(let i=0;i<e.n;i++){const r={};
      e.props.forEach(pr=>{if(pr.list){const c=rd(pr.ct),a=[];for(let k=0;k<c;k++)a.push(rd(pr.it));r[pr.name]=a}else r[pr.name]=rd(pr.t)});
      if(e.name==="vertex"){pos.push(r.x,r.y,r.z);if(r.nx!==undefined){hn=1;nor.push(r.nx,r.ny,r.nz)}else nor.push(0,0,0);
        if(r.red!==undefined){hc=1;col.push(r.red/255,r.green/255,r.blue/255)}else col.push(1,1,1);
        const s=r.s!==undefined?r.s:r.u,t=r.t!==undefined?r.t:r.v;if(s!==undefined){ht=1;uv.push(s,t)}else uv.push(0,0)}
      else if(e.name==="face"){const f=r.vertex_indices||r.vertex_index||[];for(let k=1;k<f.length-1;k++)idx.push(f[0],f[k],f[k+1])}}});
    if(!pos.length)throw new Error("No vertices in PLY");
    const geo=new THREE.BufferGeometry(),vc=pos.length/3;
    geo.setAttribute("position",new THREE.BufferAttribute(zy(Float32Array.from(pos)),3));
    if(hc)geo.setAttribute("color",new THREE.BufferAttribute(Float32Array.from(col),3));
    if(ht)geo.setAttribute("uv",new THREE.BufferAttribute(Float32Array.from(uv),2));
    if(idx.length)geo.setIndex(idxAttr(idx,vc));
    if(hn)geo.setAttribute("normal",new THREE.BufferAttribute(zy(Float32Array.from(nor)),3));else geo.computeVertexNormals();
    return [{name,geo,mat:std({vertexColors:!!hc})}]}

  /* ---------- glTF / GLB ---------- */
  const CT={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4},NC={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16};
  const getN=(dv,o,ct)=>ct===5126?dv.getFloat32(o,true):ct===5125?dv.getUint32(o,true):ct===5123?dv.getUint16(o,true):ct===5122?dv.getInt16(o,true):ct===5121?dv.getUint8(o):dv.getInt8(o);
  const b64u8=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u};
  async function parseGLTF(buf,fname,files){
    let json,bin=null;const u8=new Uint8Array(buf);
    if(u8[0]===0x67&&u8[1]===0x6c&&u8[2]===0x54&&u8[3]===0x46){const dv=new DataView(buf);let off=12;
      while(off+8<=buf.byteLength){const len=dv.getUint32(off,true),ty=dv.getUint32(off+4,true),d=buf.slice(off+8,off+8+len);
        if(ty===0x4E4F534A)json=JSON.parse(new TextDecoder().decode(d));else if(ty===0x004E4942&&!bin)bin=d;off+=8+len}}
    else json=JSON.parse(new TextDecoder().decode(buf));
    if(!json||!json.asset)throw new Error("Not a valid glTF file");
    if((json.extensionsRequired||[]).some(x=>/draco|meshopt/i.test(x)))throw new Error("Compressed glTF (Draco/Meshopt) isn't supported - export without compression");
    const ext=async uri=>{if(/^data:/.test(uri))return b64u8(uri.split(",")[1]).buffer;
      const f=files.get(decodeURIComponent(uri).split("/").pop().toLowerCase());if(!f)throw new Error("Missing file: "+uri+" (select it together with the .gltf)");return await f.arrayBuffer()};
    const bufs=[];for(let i=0;i<(json.buffers||[]).length;i++){const b=json.buffers[i];bufs.push(b.uri===undefined?bin:await ext(b.uri))}
    const bvBytes=i=>{const v=json.bufferViews[i];return new Uint8Array(bufs[v.buffer],v.byteOffset||0,v.byteLength)};
    function acc(i,asInt){const a=json.accessors[i],n=NC[a.type],cs=CT[a.componentType],out=asInt?new Uint32Array(a.count*n):new Float32Array(a.count*n);
      if(a.bufferView===undefined)return out;
      const v=json.bufferViews[a.bufferView],dv=new DataView(bufs[v.buffer]),stride=v.byteStride||cs*n,o0=(v.byteOffset||0)+(a.byteOffset||0);
      const norm=!asInt&&a.normalized&&a.componentType!==5126,mx=a.componentType===5121?255:a.componentType===5123?65535:a.componentType===5120?127:32767;
      for(let i2=0;i2<a.count;i2++)for(let k=0;k<n;k++){let x=getN(dv,o0+i2*stride+k*cs,a.componentType);if(norm)x=Math.max(x/mx,-1);out[i2*n+k]=x}
      return out}
    const texC={};
    async function tex(ref){if(!ref)return null;const ti=ref.index;if(texC[ti]!==undefined)return texC[ti];
      try{const t=json.textures[ti],im=json.images[t.source];let bytes,mime=im.mimeType||"image/png";
        if(im.bufferView!==undefined)bytes=bvBytes(im.bufferView);else if(/^data:/.test(im.uri)){mime=im.uri.slice(5,im.uri.indexOf(";"));bytes=new Uint8Array(await ext(im.uri))}
        else{bytes=new Uint8Array(await ext(im.uri));if(/\.jpe?g$/i.test(im.uri))mime="image/jpeg"}
        const url=URL.createObjectURL(new Blob([bytes],{type:mime})),img=new Image();
        await new Promise((res,rej)=>{img.onload=res;img.onerror=()=>rej(new Error("bad image"));img.src=url});URL.revokeObjectURL(url);
        const T=new THREE.Texture(img),sm=t.sampler!==undefined?(json.samplers||[])[t.sampler]||{}:{},W=w=>w===33071?THREE.ClampToEdgeWrapping:w===33648?THREE.MirroredRepeatWrapping:THREE.RepeatWrapping;
        T.flipY=false;T.wrapS=W(sm.wrapS);T.wrapT=W(sm.wrapT);T.anisotropy=4;T.needsUpdate=true;return texC[ti]=T}catch(e){E_(e.message);return texC[ti]=null}}
    const matC={};
    async function material(i){if(i===undefined)return std();if(matC[i])return matC[i];
      const g=json.materials[i],p=g.pbrMetallicRoughness||{},bc=p.baseColorFactor||[1,1,1,1];
      const m=std({color:new THREE.Color(bc[0],bc[1],bc[2]),roughness:p.roughnessFactor!==undefined?p.roughnessFactor:1,metalness:p.metallicFactor!==undefined?p.metallicFactor:1});
      m.name=g.name||"";if(g.doubleSided)m.side=THREE.DoubleSide;
      if(g.alphaMode==="BLEND"){m.transparent=true;m.opacity=bc[3]}else if(g.alphaMode==="MASK")m.alphaTest=g.alphaCutoff!==undefined?g.alphaCutoff:.5;
      if(g.emissiveFactor)m.emissive=new THREE.Color(g.emissiveFactor[0],g.emissiveFactor[1],g.emissiveFactor[2]);
      const [a,b,c,d]=await Promise.all([tex(p.baseColorTexture),tex(p.metallicRoughnessTexture),tex(g.normalTexture),tex(g.emissiveTexture)]);
      if(a)m.map=a;if(b){m.roughnessMap=b;m.metalnessMap=b}if(c)m.normalMap=c;if(d){m.emissiveMap=d;if(!g.emissiveFactor)m.emissive=new THREE.Color(1,1,1)}
      m.needsUpdate=true;return matC[i]=m}
    const geoC={};
    function prim(mi,pi){const k=mi+"_"+pi;if(geoC[k])return geoC[k];const pr=json.meshes[mi].primitives[pi],mode=pr.mode===undefined?4:pr.mode;
      if(mode<4||!pr.attributes||pr.attributes.POSITION===undefined)return null;
      const geo=new THREE.BufferGeometry(),A=pr.attributes,pos=acc(A.POSITION),vc=pos.length/3;
      geo.setAttribute("position",new THREE.BufferAttribute(pos,3));
      if(A.NORMAL!==undefined)geo.setAttribute("normal",new THREE.BufferAttribute(acc(A.NORMAL),3));
      if(A.TEXCOORD_0!==undefined)geo.setAttribute("uv",new THREE.BufferAttribute(acc(A.TEXCOORD_0),2));
      let ix=pr.indices!==undefined?Array.from(acc(pr.indices,true)):Array.from({length:vc},(_,i)=>i);
      if(mode===5){const t=[];for(let i=0;i<ix.length-2;i++)t.push(...(i%2?[ix[i+1],ix[i],ix[i+2]]:[ix[i],ix[i+1],ix[i+2]]));ix=t}
      else if(mode===6){const t=[];for(let i=1;i<ix.length-1;i++)t.push(ix[0],ix[i],ix[i+1]);ix=t}
      geo.setIndex(idxAttr(ix,vc));if(A.NORMAL===undefined)geo.computeVertexNormals();return geoC[k]=geo}
    const out=[],sc=(json.scenes||[])[json.scene||0],roots=sc?sc.nodes:(json.nodes||[]).map((_,i)=>i),skipped={anim:(json.animations||[]).length,skin:(json.skins||[]).length};
    const walk=async(ni,pm)=>{const n=json.nodes[ni],lm=new THREE.Matrix4();
      if(n.matrix)lm.fromArray(n.matrix);else lm.compose(new THREE.Vector3().fromArray(n.translation||[0,0,0]),new THREE.Quaternion().fromArray(n.rotation||[0,0,0,1]),new THREE.Vector3().fromArray(n.scale||[1,1,1]));
      const wm=new THREE.Matrix4().multiplyMatrices(pm,lm);
      if(n.mesh!==undefined){const me=json.meshes[n.mesh];
        for(let pi=0;pi<me.primitives.length;pi++){const geo=prim(n.mesh,pi);if(!geo)continue;
          const mat=await material(me.primitives[pi].material);out.push({name:n.name||me.name||base(fname),geo,mat,world:wm.clone()})}}
      for(const c of (n.children||[]))await walk(c,wm)};
    for(const r of roots)await walk(r,new THREE.Matrix4());
    out.skipped=skipped;return out}

  /* ---------- orchestrate ---------- */
  function frame(list){try{const b=new THREE.Box3();list.forEach(o=>{o.updateMatrixWorld(true);b.expandByObject(o)});if(b.isEmpty())return;
    const c=b.getCenter(new THREE.Vector3()),z=b.getSize(new THREE.Vector3()),s=BX.s;s.target.copy(c);s.r=Math.max(.05,Math.min(1500,Math.max(z.length(),.5)/Math.tan(BX.cam.fov*Math.PI/360)*.55))}catch(e){E_(e.message)}}
  async function importFiles(fl){
    const files=[...fl];if(!files.length)return;
    const byName=new Map(files.map(f=>[f.name.toLowerCase(),f])),main=files.filter(f=>/\.(glb|gltf|obj|stl|ply|fbx|dae|blend|usdz?|3ds|abc)$/i.test(f.name));
    if(!main.length){toast("Pick a .glb, .gltf, .obj, .stl or .ply file");return}
    const made=[];let tris=0,notes=[];
    for(const f of main){const nm=base(f.name);
      try{if(f.size>64*1024*1024)throw new Error("Model exceeds 64 MB mobile limit");let items;
        if(/\.obj$/i.test(f.name)){const mt={};for(const m of files.filter(x=>/\.mtl$/i.test(x.name)))parseMTL(await m.text(),mt);items=parseOBJ(await f.text(),mt);if(!items.length)throw new Error("No faces found in OBJ");if(items.length===1)items[0].name=items[0].name==="Object"?nm:items[0].name}
        else if(/\.stl$/i.test(f.name))items=parseSTL(await f.arrayBuffer(),nm);
        else if(/\.ply$/i.test(f.name))items=parsePLY(await f.arrayBuffer(),nm);
        else if(/\.(glb|gltf)$/i.test(f.name)){items=await parseGLTF(await f.arrayBuffer(),f.name,byName);if(!items.length)throw new Error("No triangle meshes in this file");
          if(items.skipped.anim)notes.push(items.skipped.anim+" animation(s) not imported");if(items.skipped.skin)notes.push("skins/rigs not imported")}
        else{const ext=f.name.split(".").pop().toUpperCase();const m=ext+" import isn't supported yet - convert to .glb (in Blender: File > Export > glTF 2.0) and import that";log(m,"warn");toast(m);continue}
        items.forEach(it=>{const a=it.geo.attributes.position;if(!a||!a.count||!a.array.every(Number.isFinite))throw new Error("Invalid mesh positions");});
        items.forEach(it=>{const o=mkObj(it.geo,it.mat,it.name);if(it.world){const P=new THREE.Vector3(),Q=new THREE.Quaternion(),S=new THREE.Vector3();it.world.decompose(P,Q,S);o.position.copy(P);o.quaternion.copy(Q);o.scale.copy(S)}
          BX.scene.add(o);objs.push(o);FIX[o.name]=o;made.push(o);const g=it.geo;tris+=(g.index?g.index.count:g.attributes.position.count)/3})
      }catch(e){log("Import failed ("+f.name+"): "+e.message,"error");toast("Import failed: "+e.message)}}
    if(made.length){dirty=true;select(made[made.length-1]);frame(made);
      toast("Imported "+made.length+" object"+(made.length>1?"s":"")+" · "+Math.round(tris).toLocaleString()+" triangles"+(notes.length?" · "+notes.join(", "):""))}}
  window.importModelFiles=importFiles;
  const inp=document.createElement("input");inp.type="file";inp.multiple=true;inp.hidden=true;inp.id="fimp";document.body.appendChild(inp);
  inp.onchange=e=>{importFiles(e.target.files);e.target.value=""};
  addEventListener("dragover",e=>{if(e.dataTransfer&&[...e.dataTransfer.types].includes("Files"))e.preventDefault()});
  addEventListener("drop",e=>{if(e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files.length){e.preventDefault();importFiles(e.dataTransfer.files)}});
  MENUS.File=(f=>()=>{const a=f(),i=a.findIndex(x=>x&&x.l&&/^Open Project/.test(x.l));a.splice(i<0?2:i+1,0,mi("Import Model (.glb .gltf .obj .stl .ply)…",()=>inp.click()));
    const j=a.findIndex(x=>x&&x.l&&/^Export PLY/.test(x.l));if(j>=0)a.splice(j+1,0,mi("Export Collada…",()=>window.openObjExport&&window.openObjExport("dae")));return a})(MENUS.File);

  /* ---------- Collada (.dae) export ---------- */
  window.toDAE=function(ms,zup){
    const esc=t=>String(t).replace(/[<>&"']/g,c=>({"<":"&lt;",">":"&gt;","&":"&amp;",'"':"&quot;","'":"&apos;"}[c])),fa=a=>Array.from(a,v=>+(+v).toFixed(6)).join(" "),
      src=(id,arr,st,nm)=>'<source id="'+id+'"><float_array id="'+id+'-array" count="'+arr.length+'">'+fa(arr)+'</float_array><technique_common><accessor source="#'+id+'-array" count="'+arr.length/st+'" stride="'+st+'">'+nm.map(x=>'<param name="'+x+'" type="float"/>').join("")+'</accessor></technique_common></source>';
    let ef="",mt="",ge="",nd="";
    ms.forEach((m,i)=>{const n=("m"+i+"_"+m.name).replace(/[^\w.-]/g,"_"),c=m.col;
      ef+='<effect id="'+n+'-effect"><profile_COMMON><technique sid="common"><phong><diffuse><color sid="diffuse">'+c.r+' '+c.g+' '+c.b+' 1</color></diffuse><specular><color sid="specular">0.3 0.3 0.3 1</color></specular><shininess><float sid="shininess">'+Math.round((1-m.rough)*100)+'</float></shininess></phong></technique></profile_COMMON></effect>';
      mt+='<material id="'+n+'-material" name="'+esc(m.name)+'"><instance_effect url="#'+n+'-effect"/></material>';
      ge+='<geometry id="'+n+'-mesh" name="'+esc(m.name)+'"><mesh>'+src(n+"-positions",m.pos,3,["X","Y","Z"])+src(n+"-normals",m.nor,3,["X","Y","Z"])+(m.hasUV?src(n+"-uv",m.uv,2,["S","T"]):"")+
        '<vertices id="'+n+'-vertices"><input semantic="POSITION" source="#'+n+'-positions"/></vertices><triangles material="mat" count="'+m.idx.length/3+'"><input semantic="VERTEX" source="#'+n+'-vertices" offset="0"/><input semantic="NORMAL" source="#'+n+'-normals" offset="0"/>'+(m.hasUV?'<input semantic="TEXCOORD" source="#'+n+'-uv" offset="0" set="0"/>':"")+'<p>'+Array.from(m.idx).join(" ")+'</p></triangles></mesh></geometry>';
      nd+='<node id="'+n+'" name="'+esc(m.name)+'" type="NODE"><instance_geometry url="#'+n+'-mesh"><bind_material><technique_common><instance_material symbol="mat" target="#'+n+'-material"/></technique_common></bind_material></instance_geometry></node>'});
    const t=new Date().toISOString();
    return '<?xml version="1.0" encoding="utf-8"?>\n<COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema" version="1.4.1"><asset><contributor><authoring_tool>BlendX3D</authoring_tool></contributor><created>'+t+'</created><modified>'+t+'</modified><unit name="meter" meter="1"/><up_axis>'+(zup?"Z_UP":"Y_UP")+'</up_axis></asset><library_effects>'+ef+'</library_effects><library_materials>'+mt+'</library_materials><library_geometries>'+ge+'</library_geometries><library_visual_scenes><visual_scene id="Scene" name="Scene">'+nd+'</visual_scene></library_visual_scenes><scene><instance_visual_scene url="#Scene"/></scene></COLLADA>'};
})();
