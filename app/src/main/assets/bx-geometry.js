(function(root){
  'use strict';
  root.BXRecalculateNormals = function(g){
    try {
      const p = g.attributes.position;
      if((root.BXNative||root.BXGeometry) && p && !p.isInterleavedBufferAttribute && !p.normalized && p.itemSize===3 && p.count<=30000 && (!g.index || g.index.count<=180000)) {
        const indices = g.index ? Array.from(g.index.array) : Array.from({length:p.count},(_,i)=>i);
        let n=null;
        // preferred path: the unified native command router (JS -> Kotlin -> C++); legacy direct bridge kept as fallback
        if(root.BXNative && root.BXNativeBridge){const r=root.BXNative.exec('geometry.normals',{positions:Array.from(p.array),indices});if(r.ok)n=r.result}
        else if(root.BXGeometry){const raw=root.BXGeometry.normals(JSON.stringify(Array.from(p.array)),JSON.stringify(indices));if(raw)n=JSON.parse(raw)}
        if(n){
          if(Array.isArray(n) && n.length===p.count*3 && n.every(v=>typeof v==='number' && Number.isFinite(v) && Math.abs(v)<=1.001)){
            g.setAttribute('normal',new root.THREE.BufferAttribute(new Float32Array(n),3));
            return 'native';
          }
        }
      }
    } catch(e) { /* preserve browser and unsupported mesh behavior */ }
    g.computeVertexNormals();
    return 'three';
  };
})(globalThis);
