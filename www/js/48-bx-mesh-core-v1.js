
/* BlendX3D Mesh Core v1 — non-destructive topology foundation.
   Keeps the existing Three.js scene and editor intact. Current source meshes
   are imported as triangle faces; the data model also accepts polygon loops. */
(function () {
  'use strict';
  if (window.BXTopology) return;

  const VERSION = '1.0.0';
  const edgeKey = (a, b) => a < b ? a + ':' + b : b + ':' + a;
  const finite3 = p => p && p.length >= 3 && Number.isFinite(+p[0]) && Number.isFinite(+p[1]) && Number.isFinite(+p[2]);
  const cross = (a, b, c) => [
    (b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]),
    (b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]),
    (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
  ];
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];

  function create(vertices, faces) {
    const mesh = {
      version: VERSION,
      vertices: vertices.map(v => [+v[0], +v[1], +v[2]]),
      faces: faces.map(f => Array.from(f, Number)),
      edges: [],
      edgeMap: Object.create(null)
    };
    rebuildEdges(mesh);
    return mesh;
  }

  function rebuildEdges(mesh) {
    const map = new Map();
    mesh.faces.forEach((face, fi) => {
      for (let i = 0; i < face.length; i++) {
        const a = face[i], b = face[(i + 1) % face.length];
        if (!Number.isInteger(a) || !Number.isInteger(b) || a === b) continue;
        const key = edgeKey(a,b);
        let e = map.get(key);
        if (!e) { e = { key, a: Math.min(a,b), b: Math.max(a,b), faces: [] }; map.set(key,e); }
        e.faces.push(fi);
      }
    });
    mesh.edges = Array.from(map.values());
    mesh.edgeMap = Object.create(null);
    mesh.edges.forEach(e => { mesh.edgeMap[e.key] = e; });
    return mesh;
  }

  function fromGeometry(geometry, epsilon) {
    if (!geometry || !geometry.attributes || !geometry.attributes.position)
      throw new Error('A BufferGeometry with a position attribute is required.');
    epsilon = Number.isFinite(epsilon) && epsilon > 0 ? epsilon : 1e-5;
    const p = geometry.attributes.position, idx = geometry.index;
    const vertices = [], remap = new Array(p.count), buckets = new Map();
    for (let i=0; i<p.count; i++) {
      const v = [p.getX(i),p.getY(i),p.getZ(i)];
      const key = v.map(x => Math.round(x/epsilon)).join(',');
      let found = buckets.get(key);
      if (found === undefined) { found = vertices.length; vertices.push(v); buckets.set(key,found); }
      remap[i] = found;
    }
    const count = idx ? idx.count : p.count, faces = [];
    for (let i=0; i+2<count; i+=3) {
      const f = [0,1,2].map(k => remap[idx ? idx.getX(i+k) : i+k]);
      if (new Set(f).size === 3) faces.push(f);
    }
    return create(vertices,faces);
  }

  function fromStudioModel(model) {
    if (!model || !Array.isArray(model.V) || !Array.isArray(model.F))
      throw new Error('The selected object does not expose a BlendX3D Studio mesh.');
    const vertices = model.V.map(v => [v.x,v.y,v.z]);
    return create(vertices,model.F);
  }

  function validate(mesh) {
    const issues = [], edgeUse = new Map();
    mesh.vertices.forEach((v,i) => { if (!finite3(v)) issues.push({type:'invalid-vertex',index:i}); });
    mesh.faces.forEach((f,fi) => {
      if (!Array.isArray(f) || f.length < 3) { issues.push({type:'short-face',face:fi}); return; }
      if (new Set(f).size !== f.length) issues.push({type:'repeated-vertex',face:fi});
      let bad = false;
      f.forEach(i => { if (!Number.isInteger(i) || i < 0 || i >= mesh.vertices.length) bad = true; });
      if (bad) { issues.push({type:'invalid-index',face:fi}); return; }
      const a=mesh.vertices[f[0]], b=mesh.vertices[f[1]], c=mesh.vertices[f[2]];
      if (Math.hypot(...cross(a,b,c)) < 1e-12) issues.push({type:'degenerate-face',face:fi});
      for (let k=0;k<f.length;k++) {
        const key=edgeKey(f[k],f[(k+1)%f.length]);
        edgeUse.set(key,(edgeUse.get(key)||0)+1);
      }
    });
    edgeUse.forEach((n,key) => { if (n===1) issues.push({type:'boundary-edge',edge:key}); else if (n>2) issues.push({type:'non-manifold-edge',edge:key,faces:n}); });
    return {
      valid: issues.length===0,
      vertexCount: mesh.vertices.length,
      edgeCount: mesh.edges.length,
      faceCount: mesh.faces.length,
      triangleCount: triangulate(mesh).length,
      boundaryEdges: issues.filter(x=>x.type==='boundary-edge').length,
      nonManifoldEdges: issues.filter(x=>x.type==='non-manifold-edge').length,
      degenerateFaces: issues.filter(x=>x.type==='degenerate-face').length,
      issues
    };
  }

  // Ear-clipping triangulation after projecting a polygon onto its dominant plane.
  function triangulateFace(vertices, face) {
    if (face.length===3) return [[face[0],face[1],face[2]]];
    const pts = face.map(i=>vertices[i]);
    let n=[0,0,0];
    for(let i=0;i<pts.length;i++) {
      const a=pts[i], b=pts[(i+1)%pts.length];
      n[0]+=(a[1]-b[1])*(a[2]+b[2]);
      n[1]+=(a[2]-b[2])*(a[0]+b[0]);
      n[2]+=(a[0]-b[0])*(a[1]+b[1]);
    }
    const drop = Math.abs(n[0])>Math.abs(n[1]) && Math.abs(n[0])>Math.abs(n[2]) ? 0 : Math.abs(n[1])>Math.abs(n[2]) ? 1 : 2;
    const xy = p => drop===0?[p[1],p[2]]:drop===1?[p[0],p[2]]:[p[0],p[1]];
    const q=pts.map(xy);
    let area=0; for(let i=0;i<q.length;i++) area+=q[i][0]*q[(i+1)%q.length][1]-q[(i+1)%q.length][0]*q[i][1];
    const orient=area>=0?1:-1, remaining=face.map((_,i)=>i), out=[];
    const turn=(a,b,c)=>(q[b][0]-q[a][0])*(q[c][1]-q[a][1])-(q[b][1]-q[a][1])*(q[c][0]-q[a][0]);
    const inside=(p,a,b,c)=>{
      const s1=(q[b][0]-q[a][0])*(p[1]-q[a][1])-(q[b][1]-q[a][1])*(p[0]-q[a][0]);
      const s2=(q[c][0]-q[b][0])*(p[1]-q[b][1])-(q[c][1]-q[b][1])*(p[0]-q[b][0]);
      const s3=(q[a][0]-q[c][0])*(p[1]-q[c][1])-(q[a][1]-q[c][1])*(p[0]-q[c][0]);
      return orient*s1>=-1e-10 && orient*s2>=-1e-10 && orient*s3>=-1e-10;
    };
    let guard=face.length*face.length;
    while(remaining.length>3 && guard-->0) {
      let clipped=false;
      for(let j=0;j<remaining.length;j++) {
        const ia=remaining[(j+remaining.length-1)%remaining.length], ib=remaining[j], ic=remaining[(j+1)%remaining.length];
        if(orient*turn(ia,ib,ic)<=1e-12) continue;
        let contains=false;
        for(const k of remaining) if(k!==ia&&k!==ib&&k!==ic&&inside(q[k],ia,ib,ic)){contains=true;break;}
        if(contains) continue;
        out.push([face[ia],face[ib],face[ic]]); remaining.splice(j,1); clipped=true; break;
      }
      if(!clipped) break;
    }
    if(remaining.length===3) out.push(remaining.map(i=>face[i]));
    // Degenerate/non-simple polygons fall back to a fan rather than disappearing.
    if(out.length!==face.length-2) { out.length=0; for(let i=1;i<face.length-1;i++) out.push([face[0],face[i],face[i+1]]); }
    return out;
  }

  function triangulate(mesh) {
    const out=[];
    mesh.faces.forEach(f=>{ if(f.length>=3 && f.every(i=>Number.isInteger(i)&&i>=0&&i<mesh.vertices.length)) out.push(...triangulateFace(mesh.vertices,f)); });
    return out;
  }

  function toBufferGeometry(mesh) {
    const g = new THREE.BufferGeometry(), pos = new Float32Array(mesh.vertices.length*3), idx=[];
    mesh.vertices.forEach((v,i)=>{pos.set(v,i*3);});
    triangulate(mesh).forEach(f=>idx.push(f[0],f[1],f[2]));
    g.setAttribute('position',new THREE.BufferAttribute(pos,3));
    g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }

  function inspectObject(object) {
    if (!object || !object.isMesh) throw new Error('Select a mesh object first.');
    let mesh;
    if (window.BXStudio && typeof window.BXStudio.mdl==='function') {
      try { mesh=fromStudioModel(window.BXStudio.mdl(object)); } catch (_) {}
    }
    if (!mesh) mesh=fromGeometry(object.geometry);
    return {mesh,report:validate(mesh)};
  }

  window.BXTopology = {version:VERSION,create,fromGeometry,fromStudioModel,rebuildEdges,validate,triangulate,toBufferGeometry,inspectObject};

  // Add a small, read-only topology report to the existing Mesh workspace.
  function installPanel() {
    if (!window.BXStudio || typeof window.BXStudio.tabs!=='function') return false;
    const original=window.BXStudio.tabs;
    if (original.__bxTopologyWrapped) return true;
    function wrapped() {
      const result=original.apply(this,arguments);
      const tabButtons=Array.from(document.querySelectorAll('#stu > div:first-child button'));
      const active=tabButtons.find(b=>/71, 114, 179|#4772b3/i.test(b.getAttribute('style')||''));
      const tab=active ? active.textContent.trim() : (arguments[0]||'');
      if (tab==='Mesh') {
        const body=document.querySelector('#stu > div:nth-child(2)');
        if(body && !body.querySelector('#bx-topology-v1')) {
          const section=document.createElement('section'); section.id='bx-topology-v1';
          section.style.cssText='margin:10px 2px 4px;padding:10px;border:1px solid #444;border-radius:7px;background:#1c1c1c;color:#ddd;font:12px Inter,system-ui,sans-serif';
          const heading=document.createElement('div'); heading.textContent='Mesh Core v1 · Topology'; heading.style.cssText='font-weight:700;margin-bottom:7px;color:#fff';
          const note=document.createElement('div'); note.textContent='Read-only analysis of vertices, edges, faces and mesh integrity.'; note.style.cssText='opacity:.72;line-height:1.4;margin-bottom:8px';
          const button=document.createElement('button'); button.type='button'; button.textContent='Analyze selected mesh';
          button.style.cssText='border:1px solid #555;border-radius:5px;padding:7px 10px;background:#343434;color:#fff;font-weight:600';
          const output=document.createElement('pre'); output.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;margin:8px 0 0;color:#bfc8d2;font:11px/1.5 ui-monospace,monospace';
          button.onclick=function(){
            try {
              const object=(typeof selObj!=='undefined'&&selObj&&selObj.isMesh)?selObj:null;
              const result=inspectObject(object),r=result.report;
              const studioModel=(object&&object.userData&&object.userData.M)?object.userData.M:null;
              const polygonCount=studioModel&&studioModel.P?studioModel.P.length:r.faceCount;
              output.textContent='Vertices: '+r.vertexCount+'\nEdges: '+r.edgeCount+'\nPolygon faces: '+polygonCount+'\nTriangle faces: '+r.faceCount+'\nTriangles for viewport/export: '+r.triangleCount+'\nBoundary edges: '+r.boundaryEdges+'\nNon-manifold edges: '+r.nonManifoldEdges+'\nDegenerate faces: '+r.degenerateFaces+'\nStatus: '+(r.valid?'No topology issues detected':'Issues found ('+r.issues.length+')');
              output.textContent += r.issues.length ? '\n\nFirst issues:\n'+r.issues.slice(0,12).map(x=>x.type+(x.face!==undefined?' · face '+x.face:x.edge?' · edge '+x.edge:'')).join('\n') : '';
            } catch(e) { output.textContent=e.message||String(e); }
          };
          section.append(heading,note,button,output); body.appendChild(section);
        }
      }
      return result;
    }
    wrapped.__bxTopologyWrapped=true; window.BXStudio.tabs=wrapped; return true;
  }
  if(!installPanel()) {
    let tries=0; const timer=setInterval(()=>{if(installPanel()||++tries>80)clearInterval(timer);},250);
  }
})();

