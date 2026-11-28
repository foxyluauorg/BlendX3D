
/* ===== Humanoid primitives (Add > Humanoid) ===== */
(function(){
const P=Math.PI,V=(x,y,z)=>new THREE.Vector3(x,y,z);
const merge=l=>{l=l.map(g=>g.index?g.toNonIndexed():g);let n=0;l.forEach(g=>n+=g.attributes.position.array.length);const out=new THREE.BufferGeometry();
  ["position","normal","uv"].forEach(k=>{const sz=k==="uv"?2:3,a=new Float32Array(n/3*sz);let o=0;l.forEach(g=>{const at=g.attributes[k];if(at)a.set(at.array,o);o+=g.attributes.position.count*sz});out.setAttribute(k,new THREE.BufferAttribute(a,sz))});return out};
const sp=(r,x,y,z,sx,sy,sz)=>{const g=new THREE.SphereGeometry(r,16,12);g.applyMatrix4(new THREE.Matrix4().makeScale(sx||1,sy||1,sz||1));g.translate(x,y,z);return g};
const bx=(w,h,d,x,y,z)=>{const g=new THREE.BoxGeometry(w,h,d);g.translate(x,y,z);return g};
const limb=(a,b,r0,r1)=>{const d=b.clone().sub(a),L=d.length(),g=new THREE.CylinderGeometry(r1,r0,L,14,1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()));const m=a.clone().add(b).multiplyScalar(.5);g.translate(m.x,m.y,m.z);return g};
const head=()=>[sp(.105,0,1.66,.005,.95,1.2,1.05),sp(.07,0,1.6,.04,1,.8,.9),sp(.022,0,1.65,.11,1,1.3,1.4),sp(.025,-.1,1.66,0,.5,1,1),sp(.025,.1,1.66,0,.5,1,1),limb(V(0,1.5,0),V(0,1.6,0),.05,.048)];
const torso=()=>[sp(.17,0,1.32,0,1,1.1,.62),sp(.15,0,1.12,0,1,1,.62),sp(.165,0,.96,0,1,.8,.65)];
const hand=(c,s)=>{const o=[bx(.085,.09,.03,c.x,c.y,c.z)];for(let i=0;i<4;i++){const x=c.x-.03+i*.02,l=.05+(i===1||i===2?.012:0);o.push(limb(V(x,c.y-.045,c.z),V(x,c.y-.045-l,c.z),.0095,.008))}
  o.push(limb(V(c.x+s*.045,c.y-.01,c.z),V(c.x+s*.075,c.y-.05,c.z+.012),.011,.009));return o};
const arm=(s,ang)=>{const sh=V(s*.2,1.42,0),el=sh.clone().add(V(s*Math.sin(ang),-Math.cos(ang),0).multiplyScalar(.29)),wr=el.clone().add(V(s*Math.sin(ang*.9),-Math.cos(ang*.9),0).multiplyScalar(.26));
  const hc=wr.clone().add(V(s*Math.sin(ang*.9),-Math.cos(ang*.9),0).multiplyScalar(.05));
  return [sp(.055,sh.x,sh.y,sh.z),limb(sh,el,.052,.04),sp(.04,el.x,el.y,el.z),limb(el,wr,.04,.03),sp(.032,wr.x,wr.y,wr.z),sp(.042,hc.x,hc.y,hc.z,.9,1.3,.5)]};
const foot=(x)=>[sp(.042,x,.09,0),sp(.046,x,.035,.05,1,.62,2.3)];
const leg=s=>{const x=s*.09,hip=V(x,.92,0),kn=V(x,.5,.012),an=V(s*.085,.09,0);
  return [sp(.075,x,.92,0),limb(hip,kn,.075,.056),sp(.056,kn.x,kn.y,kn.z),limb(kn,an,.056,.038)].concat(foot(s*.085))};
const std=(parts,c,k)=>()=>{const g=merge(parts());g.translate(-c[0],-c[1],-c[2]);g.scale(k||3,k||3,k||3);return g};
const man=ang=>()=>merge([].concat(torso(),head(),arm(1,ang),arm(-1,ang),leg(1),leg(-1)));
const defs={
 "Human":man(.5),"Human T-Pose":man(P/2*.98),
 "Human Head":std(head,[0,1.62,0]),"Human Torso":std(torso,[0,1.15,0]),
 "Human Arm":std(()=>arm(1,.5),[.3,1.25,0]),"Human Leg":std(()=>leg(1),[.09,.5,0]),
 "Human Hand":std(()=>hand(V(0,0,0),1),[0,-.02,0],8),"Human Foot":std(()=>foot(0),[0,.06,.05],6)
};
Object.keys(defs).forEach(k=>{if(!PRIMS[k])Object.defineProperty(PRIMS,k,{value:defs[k],enumerable:false})});
const prev=MENUS.Add;
MENUS.Add=()=>[...prev(),SEP,{h:"Humanoid"}].concat(Object.keys(defs).map(k=>mi("Humanoid › "+k,()=>addPrim(k))));
})();
