(function(root){
'use strict';
// Sends PNG-encoded, size-capped texture payloads to the native TextureMirror (keys come from BXMapKeys).
const sent=new Set();
const LIMIT_EDGE=()=>{try{const v=root.BXTextureMirror.maxEdge();return v>=64&&v<=4096?v:1024}catch(e){return 1024}};
function drawToCanvas(img,maxEdge){
 const w0=img.videoWidth||img.naturalWidth||img.width,h0=img.videoHeight||img.naturalHeight||img.height;
 if(!(w0>0&&h0>0))return null;
 const s=Math.min(1,maxEdge/Math.max(w0,h0));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w0*s));c.height=Math.max(1,Math.round(h0*s));
 const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0,c.width,c.height);return c;
}
function toBase64Png(c){const u=c.toDataURL('image/png');const i=u.indexOf(',');return i>0?u.slice(i+1):null}
function composeMR(rough,metal,maxEdge){
 const a=rough&&rough.image?drawToCanvas(rough.image,maxEdge):null,b=metal&&metal.image?drawToCanvas(metal.image,maxEdge):null;
 const base=a||b;if(!base)return null;const w=base.width,h=base.height;
 const out=document.createElement('canvas');out.width=w;out.height=h;const ctx=out.getContext('2d',{willReadFrequently:true});
 const da=a?a.getContext('2d').getImageData(0,0,w,h).data:null;
 let db=null;if(b){const t=document.createElement('canvas');t.width=w;t.height=h;t.getContext('2d').drawImage(b,0,0,w,h);db=t.getContext('2d').getImageData(0,0,w,h).data}
 const o=ctx.createImageData(w,h);
 for(let i=0;i<o.data.length;i+=4){o.data[i]=255;o.data[i+1]=da?da[i+1]:255;o.data[i+2]=db?db[i+2]:255;o.data[i+3]=255}
 ctx.putImageData(o,0,0);return out;
}
function sync(objects){
 const bridge=root.BXTextureMirror;if(!bridge)return false;
 const edge=LIMIT_EDGE();let ok=true;const live=new Set();
 for(const o of objects){
  if(!o||!o.isMesh)continue;const m=Array.isArray(o.material)?o.material[0]:o.material;if(!m)continue;
  const keys=root.BXMapKeys(m);
  const slots=[['base',m.map],['normal',m.normalMap],['emissive',m.emissiveMap],['occlusion',m.aoMap]];
  for(const [slot,t] of slots){const k=keys[slot];if(!k)continue;live.add(k);if(sent.has(k))continue;
   const c=drawToCanvas(t.image,edge);const b64=c&&toBase64Png(c);
   if(b64&&bridge.put(k,'image/png',b64))sent.add(k);else ok=false;}
  if(keys.metalRough){live.add(keys.metalRough);if(!sent.has(keys.metalRough)){const c=composeMR(m.roughnessMap,m.metalnessMap,edge);const b64=c&&toBase64Png(c);if(b64&&bridge.put(keys.metalRough,'image/png',b64))sent.add(keys.metalRough);else ok=false;}}
 }
 for(const k of Array.from(sent))if(!live.has(k)){if(bridge.remove(k))sent.delete(k);else ok=false;}
 return ok;
}
root.BXSyncTextures=function(objects){try{return sync(objects)}catch(e){return false}};
root.BXTextureSyncReset=()=>sent.clear();
})(globalThis);
