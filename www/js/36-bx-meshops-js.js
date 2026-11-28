
/* BlendX3D mesh tools: makes the edit-shelf buttons reshape the selected mesh (whole-mesh ops) */
(function(){
var sub=function(a,b){return[a[0]-b[0],a[1]-b[1],a[2]-b[2]]},add=function(a,b){return[a[0]+b[0],a[1]+b[1],a[2]+b[2]]},mul=function(a,k){return[a[0]*k,a[1]*k,a[2]*k]},
cr=function(a,b){return[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]},nrm=function(a){var l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},lerp=function(a,b,k){return add(mul(a,1-k),mul(b,k))};
function load(o){var g=o.geometry,P=g.attributes.position,I=g.index,m=new Map(),V=[],T=[],CA=g.attributes.color,C=CA?[]:null;
 function id(i){var x=P.getX(i),y=P.getY(i),z=P.getZ(i),k=Math.round(x*1e4)+','+Math.round(y*1e4)+','+Math.round(z*1e4),j=m.get(k);if(j===undefined){j=V.length;m.set(k,j);V.push([x,y,z]);if(CA)C.push([CA.getX(i),CA.getY(i),CA.getZ(i)])}return j}
 var n=I?I.count:P.count;for(var i=0;i<n;i+=3){var a=id(I?I.getX(i):i),b=id(I?I.getX(i+1):i+1),c=id(I?I.getX(i+2):i+2);if(a!==b&&b!==c&&a!==c)T.push([a,b,c])}
 var c0=[0,0,0];V.forEach(function(v){c0=add(c0,v)});c0=mul(c0,1/(V.length||1));var s=0;V.forEach(function(v){s=Math.max(s,Math.hypot.apply(null,sub(v,c0)))});
 return{V:V,T:T,c:c0,s:s||1,C:C}}
function vn(M){var N=M.V.map(function(){return[0,0,0]});M.T.forEach(function(t){var f=cr(sub(M.V[t[1]],M.V[t[0]]),sub(M.V[t[2]],M.V[t[0]]));t.forEach(function(i){N[i]=add(N[i],f)})});return N.map(nrm)}
function push(k){return function(M){var N=vn(M);M.V=M.V.map(function(v,i){return add(v,mul(N[i],k*M.s))})}}
function smooth(M){var S=M.V.map(function(){return[0,0,0]}),C=M.V.map(function(){return 0});M.T.forEach(function(t){for(var k=0;k<3;k++){var a=t[k],b=t[(k+1)%3];S[a]=add(S[a],M.V[b]);S[b]=add(S[b],M.V[a]);C[a]++;C[b]++}});
 M.V=M.V.map(function(v,i){return C[i]?lerp(v,mul(S[i],1/C[i]),.5):v})}
function rand(M){M.V=M.V.map(function(v){return add(v,[(Math.random()-.5)*.1*M.s,(Math.random()-.5)*.1*M.s,(Math.random()-.5)*.1*M.s])})}
function sphere(M){M.V=M.V.map(function(v){var d=sub(v,M.c);return add(M.c,lerp(d,mul(nrm(d),M.s),.5))})}
function shear(M){M.V=M.V.map(function(v){return[v[0]+.3*(v[1]-M.c[1]),v[1],v[2]]})}
function faces(h,ins){return function(M){var V=M.V.slice(),T=[];M.T.forEach(function(t){var a=M.V[t[0]],b=M.V[t[1]],c=M.V[t[2]],n=nrm(cr(sub(b,a),sub(c,a))),g=mul(add(add(a,b),c),1/3),q=t.map(function(i,k){var p=M.V[i];if(ins)p=lerp(p,g,.25);if(h)p=add(p,mul(n,h*M.s));V.push(p);return V.length-1});
  T.push([q[0],q[1],q[2]]);for(var k=0;k<3;k++){var j=(k+1)%3;T.push([t[k],t[j],q[j]],[t[k],q[j],q[k]])}});M.V=V;M.T=T}}
function subdiv(M){var m=new Map(),T=[];function mid(a,b){var k=a<b?a+'_'+b:b+'_'+a,j=m.get(k);if(j===undefined){M.V.push(mul(add(M.V[a],M.V[b]),.5));j=M.V.length-1;m.set(k,j)}return j}
 M.T.forEach(function(t){var a=mid(t[0],t[1]),b=mid(t[1],t[2]),c=mid(t[2],t[0]);T.push([t[0],a,c],[a,t[1],b],[c,b,t[2]],[a,b,c])});M.T=T}
function withC(M,g){if(M.C&&M.C.length===M.V.length){var c=[];M.C.forEach(function(x){c.push(x[0],x[1],x[2])});g.c=c}return g}
function cur(){return typeof selObj!=='undefined'?selObj:null}
var ED={on:false,o:null,gv:-1,sel:new Set(),M:null,pa:null,ps:null,ov:null,b1:null,b2:null};
function edClear(){[ED.pa,ED.ps].forEach(function(p){if(p){if(p.parent)p.parent.remove(p);p.geometry.dispose()}});ED.pa=ED.ps=null}
function edPts(col,sz,o){var p=new THREE.Points(new THREE.BufferGeometry(),new THREE.PointsMaterial({color:col,size:sz,sizeAttenuation:false,depthTest:false,transparent:true}));p.renderOrder=999;p.frustumCulled=false;o.add(p);return p}
function edUpd(){var a=[],b=[];ED.M.V.forEach(function(v,i){(ED.sel.has(i)?b:a).push(v[0],v[1],v[2])});ED.pa.geometry.setAttribute('position',new THREE.Float32BufferAttribute(a,3));ED.ps.geometry.setAttribute('position',new THREE.Float32BufferAttribute(b,3));ED.b1.textContent='Select verts: ON ('+ED.sel.size+')'}
function edBuild(keep){var o=cur();edClear();if(!o||!o.isMesh||!o.userData.prim){ED.o=null;return}
 ED.o=o;ED.gv=o.userData.gv;ED.M=load(o);if(!keep)ED.sel=new Set();ED.pa=edPts(0xdddddd,7,o);ED.ps=edPts(0xff8a00,11,o);edUpd()}
function edSet(on){if(on&&!(cur()&&cur().isMesh&&cur().userData.prim)){toast('Select a mesh object first');return}
 ED.on=on;ED.ov.style.display=on?'block':'none';ED.b2.style.display=on?'flex':'none';
 if(on)edBuild(false);else{edClear();ED.sel=new Set();ED.b1.textContent='Select verts: OFF'}}
function edPick(x,y){var o=ED.o;if(!o)return;o.updateMatrixWorld(true);var r=document.getElementById('view').getBoundingClientRect(),best=-1,bd=36;
 ED.M.V.forEach(function(v,i){var q=new THREE.Vector3(v[0],v[1],v[2]).applyMatrix4(o.matrixWorld).project(BX.cam);if(q.z>=1)return;
  var d=Math.hypot(r.left+(q.x+1)/2*r.width-x,r.top+(1-q.y)/2*r.height-y);if(d<bd){bd=d;best=i}});
 if(best<0)return;ED.sel.has(best)?ED.sel.delete(best):ED.sel.add(best);edUpd()}
function edInit(){var css='cursor:pointer;white-space:nowrap;flex:none;touch-action:manipulation';
 var b1=document.createElement('div'),b2=document.createElement('div'),ov=document.createElement('div');
 b1.className='dd';b2.className='dd';b1.id='edSelVerts';b2.id='edSelAll';b1.style.cssText=css;b2.style.cssText=css+';display:none';b1.textContent='Select verts: OFF';b2.textContent='All / None';
 ov.style.cssText='position:fixed;z-index:35;left:0;right:0;top:64px;bottom:60px;display:none;touch-action:none';
 document.body.appendChild(ov);var hb=document.getElementById('hdr2');if(hb){var ref=hb.children[1]||null;hb.insertBefore(b1,ref);hb.insertBefore(b2,ref)}else{document.body.appendChild(b1);document.body.appendChild(b2)}ED.ov=ov;ED.b1=b1;ED.b2=b2;
 b1.onclick=function(){edSet(!ED.on)};
 b2.onclick=function(){if(!ED.M)return;if(ED.sel.size)ED.sel=new Set();else ED.M.V.forEach(function(v,i){ED.sel.add(i)});edUpd()};
 var d=null;ov.onpointerdown=function(e){d={x:e.clientX,y:e.clientY,t:Date.now()}};
 ov.onpointerup=function(e){if(d){var mv=Math.abs(e.clientX-d.x)+Math.abs(e.clientY-d.y);if(KN&&mv>=24){KN=false;knifeDo(d.x,d.y,e.clientX,e.clientY)}else if(!KN&&mv<12&&Date.now()-d.t<600)edPick(e.clientX,e.clientY)}d=null};
 setInterval(function(){if(ED.on&&(cur()!==ED.o||(ED.o&&ED.o.userData.gv!==ED.gv)))edBuild(false)},300)}
var K=null,KN=false;
function knifeOp(M){if(!K)throw new Error('drag a line first');var m=new Map(),d=M.V.map(function(v){return(v[0]-K.lc[0])*K.n[0]+(v[1]-K.lc[1])*K.n[1]+(v[2]-K.lc[2])*K.n[2]}),T=[],V=M.V.slice();M.pick=new Set();
 function mid(a,b){if(d[a]*d[b]>=0)return-1;var k=a<b?a+'_'+b:b+'_'+a;if(m.has(k))return m.get(k);var t=d[a]/(d[a]-d[b]),P=lerp(M.V[a],M.V[b],t),u=K.u(P),j=-1;
  if(u>=0&&u<=1){V.push(P);j=V.length-1;M.pick.add(P.map(function(x){return Math.round(+x.toFixed(4)*1e4)}).join(','))}m.set(k,j);return j}
 M.T.forEach(function(t){var s=[mid(t[0],t[1]),mid(t[1],t[2]),mid(t[2],t[0])],c=s.filter(function(x){return x>=0}).length;
  if(c===0||c===3){T.push(t);return}
  if(c===1){var k=s.findIndex(function(x){return x>=0}),A=t[k],B=t[(k+1)%3],C=t[(k+2)%3],q=s[k];T.push([A,q,C],[q,B,C]);return}
  var k=s.findIndex(function(x){return x<0}),Q=t[k],R=t[(k+1)%3],P=t[(k+2)%3],m1=s[(k+1)%3],m2=s[(k+2)%3];T.push([m1,P,m2],[Q,R,m1],[Q,m1,m2])});
 if(!M.pick.size)throw new Error('the line did not cross the mesh');M.V=V;M.T=T}
function knifeDo(x0,y0,x1,y1){var o=ED.o;if(!o)return;o.updateMatrixWorld(true);BX.cam.updateMatrixWorld(true);var r=document.getElementById('view').getBoundingClientRect();
 function N(x,y,z){return new THREE.Vector3((x-r.left)/r.width*2-1,1-(y-r.top)/r.height*2,z)}function L(q){return o.worldToLocal(q.unproject(BX.cam)).toArray()}
 var a=N(x0,y0,0),b=N(x1,y1,0),A0=L(N(x0,y0,-.5)),A1=L(N(x0,y0,.8)),B0=L(N(x1,y1,-.5));
 K={lc:A0,n:cr(sub(A1,A0),sub(B0,A0)),u:function(P){var q=new THREE.Vector3(P[0],P[1],P[2]).applyMatrix4(o.matrixWorld).project(BX.cam),dx=b.x-a.x,dy=b.y-a.y;return((q.x-a.x)*dx+(q.y-a.y)*dy)/(dx*dx+dy*dy)}};
 run('Knife',knifeOp)}
function startKnife(){if(!ED.on)edSet(true);if(!ED.on)return;KN=true;toast('Knife: drag a line across the mesh')}
var PT={rgb:[.91,.53,.23]};
var SC={mode:null,on:false,brush:'draw',R:60,o:null,M:null,P:null,scr:null,fr:null,nm:null,N:null,act:false,orbit:false,ov:null,pn:null,bt:{}};
function commit(o,M){var p=[],t=[];M.V.forEach(function(v){p.push(+v[0].toFixed(4),+v[1].toFixed(4),+v[2].toFixed(4))});M.T.forEach(function(a){t.push(a[0],a[1],a[2])});BXG.apply(o,withC(M,{p:p,t:t}))}
function scPrep(o,paint){var M=load(o);if(paint&&!M.C)M.C=M.V.map(function(){return[1,1,1]});if(M.T.length>30000)throw new Error('mesh too dense to sculpt');commit(o,M);
 SC.o=o;SC.M=M;SC.P=o.geometry.attributes.position;SC.CA=o.geometry.attributes.color;SC.nm=vn(M);SC.N=M.V.map(function(){return[]});
 M.T.forEach(function(t){for(var k=0;k<3;k++){SC.N[t[k]].push(t[(k+1)%3],t[(k+2)%3])}});
 o.updateMatrixWorld(true);BX.cam.updateMatrixWorld(true);var r=document.getElementById('view').getBoundingClientRect(),c=o.worldToLocal(BX.cam.position.clone());
 SC.scr=[];SC.fr=[];M.V.forEach(function(v,i){var q=new THREE.Vector3(v[0],v[1],v[2]).applyMatrix4(o.matrixWorld).project(BX.cam),n=SC.nm[i];
  SC.scr.push([r.left+(q.x+1)/2*r.width,r.top+(1-q.y)/2*r.height,q.z<1]);SC.fr.push(n[0]*(c.x-v[0])+n[1]*(c.y-v[1])+n[2]*(c.z-v[2])>0)})}
function scWrite(){var a=SC.P.array,T=SC.M.T,V=SC.M.V,j=0;for(var i=0;i<T.length;i++)for(var k=0;k<3;k++){var v=V[T[i][k]];a[j++]=v[0];a[j++]=v[1];a[j++]=v[2]}
 SC.P.needsUpdate=true;SC.o.geometry.computeVertexNormals();SC.o.geometry.computeBoundingSphere()}
function pDab(x,y){var M=SC.M,col=PT.rgb;for(var i=0;i<M.V.length;i++){var s=SC.scr[i];if(!s[2]||!SC.fr[i])continue;var d=Math.hypot(s[0]-x,s[1]-y);if(d>=SC.R)continue;M.C[i]=lerp(M.C[i],col,Math.min(1,(1-d/SC.R)*2))}
 var a=SC.CA.array,T=M.T,j=0;for(var i=0;i<T.length;i++)for(var k=0;k<3;k++){var c=M.C[T[i][k]];a[j++]=c[0];a[j++]=c[1];a[j++]=c[2]}SC.CA.needsUpdate=true}
function scDab(x,y){if(SC.mode==='paint')return pDab(x,y);var M=SC.M,sg=SC.brush==='dent'?-1:1,st=.03*M.s,out=M.V.slice();
 for(var i=0;i<M.V.length;i++){var s=SC.scr[i];if(!s[2]||!SC.fr[i])continue;var d=Math.hypot(s[0]-x,s[1]-y);if(d>=SC.R)continue;var w=1-d/SC.R;w*=w;
  if(SC.brush==='smooth'){var L=SC.N[i];if(!L.length)continue;var a=[0,0,0];L.forEach(function(j){a=add(a,M.V[j])});out[i]=lerp(M.V[i],mul(a,1/L.length),w*.5)}
  else out[i]=add(M.V[i],mul(SC.nm[i],sg*w*st))}
 M.V=out;scWrite()}
function scEnd(){if(SC.act){SC.act=false;commit(SC.o,SC.M)}}
function scOn(mode){SC.mode=mode;SC.on=!!mode;SC.orbit=false;SC.ov.style.pointerEvents='auto';SC.ov.style.display=mode?'block':'none';SC.pn.style.display=mode==='sculpt'?'block':'none';SC.pp.style.display=mode==='paint'?'block':'none';if(mode&&ED.on)edSet(false)}
function scInit(){var css='display:inline-block;margin:2px;padding:8px 10px;border:1px solid #000;border-radius:6px;background:#383838;color:#fff;font:600 12px Inter,system-ui,sans-serif;touch-action:manipulation';
 var pn=document.createElement('div'),ov=document.createElement('div');pn.style.cssText='position:fixed;z-index:120;left:70px;bottom:110px;max-width:260px;display:none';
 ov.style.cssText='position:fixed;z-index:35;left:0;right:0;top:64px;bottom:60px;display:none;touch-action:none';
 function hl(){['draw','dent','smooth'].forEach(function(b){SC.bt[b].style.background=SC.brush===b?'#4772b3':'#383838'})}
 function mk(txt,f,key){var b=document.createElement('div');b.style.cssText=css;b.textContent=txt;b.onclick=function(){f(b)};pn.appendChild(b);if(key)SC.bt[key]=b;return b}
 mk('Draw',function(){SC.brush='draw';hl()},'draw');mk('Dent',function(){SC.brush='dent';hl()},'dent');mk('Smooth',function(){SC.brush='smooth';hl()},'smooth');
 mk('Subdivide',function(){run('Subdivide',subdiv)});mk('Size -',function(){SC.R=Math.max(25,SC.R-15);toast('Brush size '+SC.R)});mk('Size +',function(){SC.R=Math.min(160,SC.R+15);toast('Brush size '+SC.R)});
 mk('Orbit: off',function(b){SC.orbit=!SC.orbit;b.textContent='Orbit: '+(SC.orbit?'on':'off');ov.style.pointerEvents=SC.orbit?'none':'auto'});
 document.body.appendChild(pn);document.body.appendChild(ov);SC.pn=pn;SC.ov=ov;hl();
 var pp=document.createElement('div');pp.style.cssText=pn.style.cssText;document.body.appendChild(pp);SC.pp=pp;
 function pm(txt,f){var b=document.createElement('div');b.style.cssText=css;b.textContent=txt;b.onclick=function(){f(b)};pp.appendChild(b);return b}
 ['#e8453c','#e8873a','#f2d13c','#4caf50','#3b82f6','#8b5cf6','#ffffff','#111111'].forEach(function(h){var b=pm('',function(){PT.rgb=[parseInt(h.substr(1,2),16)/255,parseInt(h.substr(3,2),16)/255,parseInt(h.substr(5,2),16)/255];toast('Paint color '+h)});b.style.background=h;b.style.width='22px';b.style.height='22px';b.style.padding='4px'});
 pm('Fill all',function(){var o=cur();if(!o||!o.isMesh||!o.userData.prim)return toast('Select a mesh object first');var M=load(o);M.C=M.V.map(function(){return PT.rgb.slice()});commit(o,M);toast('Filled with the paint color')});
 pm('Subdivide',function(){run('Subdivide',subdiv)});pm('Size -',function(){SC.R=Math.max(25,SC.R-15);toast('Brush size '+SC.R)});pm('Size +',function(){SC.R=Math.min(160,SC.R+15);toast('Brush size '+SC.R)});
 pm('Orbit: off',function(b){SC.orbit=!SC.orbit;b.textContent='Orbit: '+(SC.orbit?'on':'off');ov.style.pointerEvents=SC.orbit?'none':'auto'});
 var oa=BXG.apply;BXG.apply=function(o,g){oa.apply(this,arguments);var geo=typeof g==='number'?o.userData.geo:g,gm=o.geometry;if(!gm)return;
  if(geo&&geo.c){var T=geo.t,c=geo.c,a=new Float32Array(T.length*3);for(var i=0;i<T.length;i++){a[i*3]=c[T[i]*3];a[i*3+1]=c[T[i]*3+1];a[i*3+2]=c[T[i]*3+2]}
   gm.setAttribute('color',new THREE.BufferAttribute(a,3));if(o.material&&!o.material.vertexColors){o.material.vertexColors=true;o.material.needsUpdate=true}}
  else if(o.material&&o.material.vertexColors&&!gm.attributes.color){o.material.vertexColors=false;o.material.needsUpdate=true}};
 ov.onpointerdown=function(e){if(SC.orbit)return;var o=cur();if(!o||!o.isMesh||!o.userData.prim)return toast('Select a mesh object first');
  try{scPrep(o,SC.mode==='paint')}catch(x){return toast(x.message)}SC.act=true;try{ov.setPointerCapture(e.pointerId)}catch(_){}scDab(e.clientX,e.clientY)};
 ov.onpointermove=function(e){if(SC.act)scDab(e.clientX,e.clientY)};ov.onpointerup=ov.onpointercancel=function(){scEnd()};
 document.querySelectorAll('.tab').forEach(function(t){t.addEventListener('click',function(){var w=t.textContent.trim();scOn(w==='Sculpting'?'sculpt':w==='Texture Paint'?'paint':null)})});
 if(typeof log==='function'){var ol=log;log=function(m){if(/Workspace (Sculpting|Texture Paint)/.test(m))return;return ol.apply(this,arguments)}}}
var SELOPS={'Offset Edge Slide':1,'Edge Slide':1,'Extrude Along Normals':1,'Smooth':1,'Randomize':1,'Shrink/Fatten':1,'Push/Pull':1,'Shear':1,'To Sphere':1};
function run(name,f){var o=cur();if(!o||!o.isMesh||!o.userData.prim)return toast('Select a mesh object first');
 var M=load(o);if(M.T.length>40000)return toast('Mesh too dense for '+name);var old=null;if(ED.on&&ED.o===o&&ED.sel.size&&SELOPS[name])old=M.V.map(function(v){return v.slice()});
 try{f(M)}catch(e){return toast(name+': '+(e.message==='dense'?'mesh too dense':e.message))}
 if(old&&M.V.length===old.length)M.V.forEach(function(v,i){if(!ED.sel.has(i))M.V[i]=old[i]});else old=null;
 var p=[],t=[];M.V.forEach(function(v){p.push(+v[0].toFixed(4),+v[1].toFixed(4),+v[2].toFixed(4))});M.T.forEach(function(a){t.push(a[0],a[1],a[2])});
 BXG.apply(o,withC(M,{p:p,t:t}));if(ED.on){edBuild(!!old);if(M.pick){M.V.forEach(function(){});ED.M.V.forEach(function(v,i){if(M.pick.has(v.map(function(x){return Math.round(+x.toFixed(4)*1e4)}).join(',')))ED.sel.add(i)});edUpd()}}toast(name+(name==='Knife'?' cut along your line; the cut points are selected':(name==='Rip Region'||name==='Rip Edge'||name==='Bevel'||name==='Poly Build'||name==='Extrude'||name==='Delete'||name==='Merge')?' applied to the selected vertices':old?' applied to '+ED.sel.size+' selected vertices':' applied to whole mesh ('+M.T.length+' faces)')+'. Undo to revert')}
function bisect(M){var cy=M.c[1],V=M.V.slice(),T=[],seg=[];
 function X(a,b){var k=(cy-a[1])/(b[1]-a[1]);return[a[0]+(b[0]-a[0])*k,cy,a[2]+(b[2]-a[2])*k]}
 M.T.forEach(function(t){var P=t.map(function(i){return M.V[i]}),poly=[],cut=[];
  for(var k=0;k<3;k++){var a=P[k],b=P[(k+1)%3],ia=a[1]<=cy,ib=b[1]<=cy;if(ia)poly.push(a);if(ia!==ib){var x=X(a,b);poly.push(x);cut.push(x)}}
  if(poly.length<3)return;var base=V.length;poly.forEach(function(v){V.push(v)});for(var k=1;k<poly.length-1;k++)T.push([base,base+k,base+k+1]);
  if(cut.length===2)seg.push(cut)});
 var cn=[M.c[0],cy,M.c[2]];V.push(cn);var ci=V.length-1;
 seg.forEach(function(sg){var p=sg[0],q=sg[1];V.push(q);V.push(p);T.push([ci,V.length-2,V.length-1])});
 M.V=V;M.T=T}
function spindup(M){if(M.T.length*8>40000)throw new Error('dense');var r=1.5*M.s,ax=M.c[0]+r,az=M.c[2],V=[],T=[],n=8;
 for(var k=0;k<n;k++){var a=k*2*Math.PI/n,co=Math.cos(a),si=Math.sin(a),b=V.length;
  M.V.forEach(function(v){var x=v[0]-ax,z=v[2]-az;V.push([ax+x*co+z*si,v[1],az-x*si+z*co])});
  M.T.forEach(function(t){T.push([t[0]+b,t[1]+b,t[2]+b])})}
 M.V=V;M.T=T}
function spin(M){var D=new Set(),B=[],n=16,nv=M.V.length,mx=1e9;
 M.T.forEach(function(t){for(var k=0;k<3;k++)D.add(t[k]+'_'+t[(k+1)%3])});
 M.T.forEach(function(t){for(var k=0;k<3;k++){var a=t[k],b=t[(k+1)%3];if(!D.has(b+'_'+a))B.push([a,b])}});
 if(!B.length)throw new Error('Spin needs an open mesh (closed meshes have no edge to sweep). Try Bisect first');
 if(nv*n>60000||B.length*n*2>40000)throw new Error('dense');
 M.V.forEach(function(v){mx=Math.min(mx,v[0])});var ax=mx-.5*M.s,az=M.c[2],V=[],T=[];
 for(var k=0;k<n;k++){var an=k*2*Math.PI/n,co=Math.cos(an),si=Math.sin(an);M.V.forEach(function(v){var x=v[0]-ax,z=v[2]-az;V.push([ax+x*co+z*si,v[1],az-x*si+z*co])})}
 for(var k=0;k<n;k++){var A=k*nv,C=((k+1)%n)*nv;B.forEach(function(e){T.push([e[0]+A,e[1]+A,e[1]+C],[e[0]+A,e[1]+C,e[0]+C])})}
 var vol=0;T.forEach(function(t){var a=V[t[0]],b=V[t[1]],c=V[t[2]];vol+=a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0])});
 if(vol<0)T=T.map(function(t){return[t[0],t[2],t[1]]});M.V=V;M.T=T}
function slide(M,K){if(!ED.on||!ED.sel.size)throw new Error('turn on Select verts and pick vertices first');
 var N=M.V.map(function(){return new Set()}),nm=vn(M);M.T.forEach(function(t){for(var k=0;k<3;k++){var a=t[k],b=t[(k+1)%3];N[a].add(b);N[b].add(a)}});
 var out=M.V.map(function(v){return v.slice()});
 ED.sel.forEach(function(i){var L=[];N[i].forEach(function(j){if(!ED.sel.has(j))L.push(j)});if(!L.length)N[i].forEach(function(j){L.push(j)});if(!L.length)return;
  var a=[0,0,0];L.forEach(function(j){a=add(a,M.V[j])});a=mul(a,1/L.length);var d=sub(a,M.V[i]),n=nm[i],dn=d[0]*n[0]+d[1]*n[1]+d[2]*n[2];d=sub(d,mul(n,dn));out[i]=add(M.V[i],mul(d,K||.3))});
 M.V=out}
function rip(M){if(!ED.on||!ED.sel.size)throw new Error('turn on Select verts and pick the vertices of a face first');
 var nm=vn(M),nv=M.V.length,map=new Map(),V=M.V.slice(),T=[],c=0,n=[0,0,0];
 M.T.forEach(function(t){if(t.every(function(i){return ED.sel.has(i)}))c++});if(!c)throw new Error('select all 3 corners of at least one face');
 ED.sel.forEach(function(i){n=add(n,nm[i])});n=mul(nrm(n),.08*M.s);
 M.T.forEach(function(t){if(!t.every(function(i){return ED.sel.has(i)})){T.push(t);return}
  T.push(t.map(function(i){if(!map.has(i)){V.push(add(M.V[i],n));map.set(i,V.length-1)}return map.get(i)}))});
 M.V=V;M.T=T}
function ripedge(M){if(!ED.on||ED.sel.size<2)throw new Error('turn on Select verts and pick 2 or more connected vertices');
 var inc=M.V.map(function(){return[]}),T2=M.T.map(function(t){return t.slice()}),V=M.V.slice(),cuts=0,did=0;
 M.T.forEach(function(t,ti){t.forEach(function(v){inc[v].push(ti)});for(var k=0;k<3;k++)if(ED.sel.has(t[k])&&ED.sel.has(t[(k+1)%3]))cuts++});
 if(!cuts)throw new Error('the selected vertices need to be connected by an edge');
 ED.sel.forEach(function(v){var L=inc[v],par=L.map(function(_,i){return i});function f(i){while(par[i]!==i)i=par[i]=par[par[i]];return i}
  var W=new Map();L.forEach(function(ti,i){M.T[ti].forEach(function(w){if(w===v)return;if(!W.has(w))W.set(w,[]);W.get(w).push(i)})});
  W.forEach(function(a,w){if(a.length===2&&!ED.sel.has(w))par[f(a[0])]=f(a[1])});
  var G=new Map();L.forEach(function(ti,i){var r=f(i);if(!G.has(r))G.set(r,[]);G.get(r).push(ti)});if(G.size<2)return;
  var first=true;G.forEach(function(tl){if(first){first=false;return}
   var c=[0,0,0];tl.forEach(function(ti){M.T[ti].forEach(function(w){c=add(c,M.V[w])})});c=mul(c,1/(tl.length*3));
   V.push(add(M.V[v],mul(sub(c,M.V[v]),.15)));var nvx=V.length-1;did++;
   tl.forEach(function(ti){var k=M.T[ti].indexOf(v);T2[ti][k]=nvx})})});
 if(!did)throw new Error('nothing to tear: select a line of vertices that cuts across the mesh');
 M.V=V;M.T=T2}
function bevel(M){if(!ED.on||!ED.sel.size)throw new Error('turn on Select verts and pick the vertices to bevel first');
 var V=M.V.slice(),E=new Map(),T=[],nm=vn(M),ring=new Map();
 function e(v,w){var k=v+'_'+w,j=E.get(k);if(j===undefined){V.push(lerp(M.V[v],M.V[w],.25));j=V.length-1;E.set(k,j);if(!ring.has(v))ring.set(v,[]);ring.get(v).push(j)}return j}
 M.T.forEach(function(t){var P=[];for(var k=0;k<3;k++){var v=t[k];if(ED.sel.has(v))P.push(e(v,t[(k+2)%3]),e(v,t[(k+1)%3]));else P.push(v)}
  for(var k=1;k<P.length-1;k++)T.push([P[0],P[k],P[k+1]])});
 ring.forEach(function(L,v){var n=nm[v],a=Math.abs(n[0])<.9?[1,0,0]:[0,1,0],u=nrm(cr(n,a)),w=cr(n,u),c=M.V[v];
  function ang(j){var p=sub(V[j],c);return Math.atan2(p[0]*w[0]+p[1]*w[1]+p[2]*w[2],p[0]*u[0]+p[1]*u[1]+p[2]*u[2])}
  L.sort(function(A,B){return ang(A)-ang(B)});for(var k=1;k<L.length-1;k++)T.push([L[0],L[k],L[k+1]])});
 M.V=V;M.T=T}
function poly(M){var S=[];ED.sel.forEach(function(i){S.push(i)});if(!ED.on||S.length<3||S.length>12)throw new Error('turn on Select verts and pick 3 to 12 vertices to make a face');
 var P=S.map(function(i){return M.V[i]}),c=[0,0,0],n=null,best=1e-9;P.forEach(function(p){c=add(c,p)});c=mul(c,1/P.length);
 P.forEach(function(a){P.forEach(function(b){var x=cr(sub(a,c),sub(b,c)),l=Math.hypot(x[0],x[1],x[2]);if(l>best){best=l;n=nrm(x)}})});
 if(!n)throw new Error('those vertices are in a straight line');
 var u=nrm(sub(P[0],c)),w=cr(n,u);function ang(i){var p=sub(M.V[i],c);return Math.atan2(p[0]*w[0]+p[1]*w[1]+p[2]*w[2],p[0]*u[0]+p[1]*u[1]+p[2]*u[2])}
 S.sort(function(a,b){return ang(a)-ang(b)});var d=sub(c,M.c);if(n[0]*d[0]+n[1]*d[1]+n[2]*d[2]<0)S.reverse();
 for(var k=1;k<S.length-1;k++)M.T.push([S[0],S[k],S[k+1]])}

function cluster(M,d,avg){var cell=new Map(),map=[],nv=[],cnt=[],q=function(x){return Math.round(x/d)};
 M.V.forEach(function(v,i){var k=q(v[0])+','+q(v[1])+','+q(v[2]),j=cell.get(k);if(j===undefined){j=nv.length;cell.set(k,j);nv.push(v.slice());cnt.push(1)}else if(avg){var c=cnt[j];nv[j]=[(nv[j][0]*c+v[0])/(c+1),(nv[j][1]*c+v[1])/(c+1),(nv[j][2]*c+v[2])/(c+1)];cnt[j]++}map[i]=j});
 var T=[];M.T.forEach(function(t){var a=map[t[0]],b=map[t[1]],c=map[t[2]];if(a!==b&&b!==c&&a!==c)T.push([a,b,c])});M.V=nv;M.T=T}
function mergeDist(M){cluster(M,Math.max(M.s*.01,1e-4),true)}
function decimate(M){cluster(M,M.s*.06,true)}
function solidify(M){var N=vn(M),n=M.V.length,t=M.s*.04;M.V.forEach(function(v,i){M.V.push(add(v,mul(N[i],-t)))});var T=M.T.slice();M.T.forEach(function(f){T.push([f[0]+n,f[2]+n,f[1]+n])});M.T=T}
function mirrorApply(M){var n=M.V.length,T=M.T.slice();M.V.forEach(function(v){M.V.push([-v[0],v[1],v[2]])});M.T.forEach(function(f){T.push([f[2]+n,f[1]+n,f[0]+n])});M.T=T;mergeDist(M)}
function collapseSel(M){if(!ED.on||ED.sel.size<2)throw new Error('select 2+ vertices in Edit Mode');var c=[0,0,0],f=-1;ED.sel.forEach(function(i){c=add(c,M.V[i]);if(f<0)f=i});c=mul(c,1/ED.sel.size);M.V[f]=c;var map=M.V.map(function(_,i){return ED.sel.has(i)?f:i});
 var T=[];M.T.forEach(function(t){var a=map[t[0]],b=map[t[1]],d=map[t[2]];if(a!==b&&b!==d&&a!==d)T.push([a,b,d])});M.T=T}
window.BXMesh={'Merge by Distance':function(){run('Merge by Distance',mergeDist)},'Decimate':function(){run('Decimate',decimate)},'Solidify':function(){run('Solidify',solidify)},'Mirror (apply X)':function(){run('Mirror',mirrorApply)},'Dissolve (collapse selected)':function(){run('Dissolve',collapseSel)}};
var MAP={'Offset Edge Slide':function(M){slide(M,-.3)},'Poly Build':poly,'Bevel':bevel,'Rip Edge':ripedge,'Rip Region':rip,'Edge Slide':slide,'Spin':spin,'Spin Duplicates':spindup,'Bisect':bisect,'Extrude Region':faces(.12,0),'Extrude Manifold':faces(.12,0),'Extrude Along Normals':push(.06),'Inset Faces':faces(0,1),'Loop Cut':subdiv,'Smooth':smooth,'Randomize':rand,'Shrink/Fatten':push(-.06),'Push/Pull':push(.06),'Shear':shear,'To Sphere':sphere};
edInit();scInit();
/* ===== Modeling workspace v1: select modes, box select, grab, extrude, inset, delete, merge ===== */
var MD={mode:'v',tool:null,ws:false,bar:null,btn:{},rect:null,bx:null,ln:null,fc:null,wr:null},GR=null;
function mdNeed(){if(!ED.on||!ED.M||!ED.o){toast('Select a mesh object and open the Modeling tab (or Select verts) first');return false}return true}
function mdView(){return document.getElementById('view').getBoundingClientRect()}
function mdProj(){var o=ED.o,r=mdView();o.updateMatrixWorld(true);BX.cam.updateMatrixWorld(true);
 return ED.M.V.map(function(v){var q=new THREE.Vector3(v[0],v[1],v[2]).applyMatrix4(o.matrixWorld).project(BX.cam);return[r.left+(q.x+1)/2*r.width,r.top+(1-q.y)/2*r.height,q.z,q.z<1]})}
function mdNbrs(M){var N=M.V.map(function(){return new Set()});M.T.forEach(function(t){for(var k=0;k<3;k++){var a=t[k],b=t[(k+1)%3];N[a].add(b);N[b].add(a)}});return N}
function ekey(a,b){return a<b?a*1048576+b:b*1048576+a}
/* selection ops */
function selAll(){if(!mdNeed())return;ED.M.V.forEach(function(v,i){ED.sel.add(i)});edUpd()}
function selNone(){if(!mdNeed())return;ED.sel=new Set();edUpd()}
function selInv(){if(!mdNeed())return;var s=new Set();ED.M.V.forEach(function(v,i){if(!ED.sel.has(i))s.add(i)});ED.sel=s;edUpd()}
function selGrow(){if(!mdNeed())return;var N=mdNbrs(ED.M),s=new Set(ED.sel);ED.sel.forEach(function(i){N[i].forEach(function(j){s.add(j)})});ED.sel=s;edUpd()}
function selShrink(){if(!mdNeed())return;var N=mdNbrs(ED.M),s=new Set();ED.sel.forEach(function(i){var ok=true;N[i].forEach(function(j){if(!ED.sel.has(j))ok=false});if(ok)s.add(i)});ED.sel=s;edUpd()}
/* picking by vertex / edge / face */
function dseg(px,py,a,b){var dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy,t=l?((px-a[0])*dx+(py-a[1])*dy)/l:0;t=Math.max(0,Math.min(1,t));return Math.hypot(px-a[0]-t*dx,py-a[1]-t*dy)}
function inTri(px,py,a,b,c){var d1=(px-b[0])*(a[1]-b[1])-(a[0]-b[0])*(py-b[1]),d2=(px-c[0])*(b[1]-c[1])-(b[0]-c[0])*(py-c[1]),d3=(px-a[0])*(c[1]-a[1])-(c[0]-a[0])*(py-a[1]);return!((d1<0||d2<0||d3<0)&&(d1>0||d2>0||d3>0))}
function togg(ids){var all=ids.every(function(i){return ED.sel.has(i)});ids.forEach(function(i){all?ED.sel.delete(i):ED.sel.add(i)})}
edPick=function(x,y){if(!ED.o||!ED.M)return;var S=mdProj(),M=ED.M,m=MD.mode;
 if(m==='v'){var b=-1,bd=36;S.forEach(function(s,i){if(!s[3])return;var d=Math.hypot(s[0]-x,s[1]-y);if(d<bd){bd=d;b=i}});if(b<0)return;togg([b])}
 else if(m==='e'){var best=null,bd2=30,seen=new Set();M.T.forEach(function(t){for(var k=0;k<3;k++){var a=t[k],b=t[(k+1)%3],key=ekey(a,b);if(seen.has(key))continue;seen.add(key);if(!S[a][3]||!S[b][3])continue;var d=dseg(x,y,S[a],S[b]);if(d<bd2){bd2=d;best=[a,b]}}});if(!best)return;togg(best)}
 else{var bf=null,bz=1e9;M.T.forEach(function(t){var a=S[t[0]],b=S[t[1]],c=S[t[2]];if(!a[3]||!b[3]||!c[3])return;if(inTri(x,y,a,b,c)){var z=(a[2]+b[2]+c[2])/3;if(z<bz){bz=z;bf=t}}});
  if(!bf){var cd=30;M.T.forEach(function(t){var a=S[t[0]],b=S[t[1]],c=S[t[2]];if(!a[3]||!b[3]||!c[3])return;var d=Math.hypot((a[0]+b[0]+c[0])/3-x,(a[1]+b[1]+c[1])/3-y);if(d<cd){cd=d;bf=t}})}
  if(!bf)return;togg(bf.slice())}
 edUpd()};
/* overlay: selected edges, selected faces, faint wireframe */
var _eu=edUpd,_ec=edClear,_es=edSet;
function mdKill(){[MD.ln,MD.fc,MD.wr].forEach(function(p){if(p){if(p.parent)p.parent.remove(p);p.geometry.dispose()}});MD.ln=MD.fc=MD.wr=null}
function mdMk(C,mat,o){var p=new C(new THREE.BufferGeometry(),mat);p.renderOrder=997;p.frustumCulled=false;o.add(p);return p}
function mdPos(g,a){g.setAttribute('position',new THREE.Float32BufferAttribute(a,3))}
function mdDraw(){var o=ED.o,M=ED.M;if(!o||!M||!ED.pa)return;
 if(!MD.ln||MD.ln.parent!==o){mdKill();
  MD.ln=mdMk(THREE.LineSegments,new THREE.LineBasicMaterial({color:0xff8a00,depthTest:false,transparent:true}),o);
  MD.fc=mdMk(THREE.Mesh,new THREE.MeshBasicMaterial({color:0xff8a00,opacity:.35,transparent:true,depthTest:false,side:THREE.DoubleSide}),o);
  MD.wr=mdMk(THREE.LineSegments,new THREE.LineBasicMaterial({color:0x000000,opacity:.25,transparent:true,depthTest:false}),o)}
 var l=[],f=[],w=[],seen=new Set(),V=M.V,S=ED.sel,wire=M.T.length<=6000;
 M.T.forEach(function(t){if(S.has(t[0])&&S.has(t[1])&&S.has(t[2]))t.forEach(function(i){f.push(V[i][0],V[i][1],V[i][2])});
  for(var k=0;k<3;k++){var a=t[k],b=t[(k+1)%3],key=ekey(a,b);if(seen.has(key))continue;seen.add(key);
   if(S.has(a)&&S.has(b))l.push(V[a][0],V[a][1],V[a][2],V[b][0],V[b][1],V[b][2]);else if(wire)w.push(V[a][0],V[a][1],V[a][2],V[b][0],V[b][1],V[b][2])}});
 mdPos(MD.ln.geometry,l);mdPos(MD.fc.geometry,f);mdPos(MD.wr.geometry,w)}
edUpd=function(){_eu();mdDraw()};
edClear=function(){_ec();mdKill()};
/* grab: drag selected vertices in the screen plane */
function grabStart(e){var o=ED.o,M=ED.M;try{commit(o,M);ED.gv=o.userData.gv}catch(x){return toast(x.message)}
 var c=[0,0,0];ED.sel.forEach(function(i){c=add(c,M.V[i])});c=mul(c,1/ED.sel.size);
 GR={x:e.clientX,y:e.clientY,cw:o.localToWorld(new THREE.Vector3(c[0],c[1],c[2])),orig:new Map(),P:o.geometry.attributes.position,moved:false};
 ED.sel.forEach(function(i){GR.orig.set(i,M.V[i].slice())});try{ED.ov.setPointerCapture(e.pointerId)}catch(_){}}
function grabMove(e){if(!GR)return;var o=ED.o,M=ED.M,cam=BX.cam,r=mdView(),dx=e.clientX-GR.x,dy=e.clientY-GR.y;if(Math.abs(dx)+Math.abs(dy)<6&&!GR.moved)return;GR.moved=true;
 var wpp=cam.isOrthographicCamera?(cam.top-cam.bottom)/cam.zoom/r.height:2*cam.position.distanceTo(GR.cw)*Math.tan(cam.fov*Math.PI/360)/r.height;
 var rt=new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld,0),up=new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld,1);
 var mv=rt.multiplyScalar(dx*wpp).add(up.multiplyScalar(-dy*wpp)),a=o.worldToLocal(GR.cw.clone()),b=o.worldToLocal(GR.cw.clone().add(mv)),d=[b.x-a.x,b.y-a.y,b.z-a.z];
 GR.orig.forEach(function(v,i){M.V[i]=add(v,d)});
 var A=GR.P.array,T=M.T,V=M.V,j=0;for(var i=0;i<T.length;i++)for(var k=0;k<3;k++){var v=V[T[i][k]];A[j++]=v[0];A[j++]=v[1];A[j++]=v[2]}
 GR.P.needsUpdate=true;o.geometry.computeVertexNormals();o.geometry.computeBoundingSphere();edUpd()}
function grabEnd(e,cancel){if(!GR)return;var g=GR;GR=null;
 if(!g.moved){if(!cancel)edPick(e.clientX,e.clientY);return}
 commit(ED.o,ED.M);ED.gv=ED.o.userData.gv;edUpd();toast('Moved '+ED.sel.size+' vertices. Undo to revert')}
/* box select */
function boxStart(e){MD.bx={x:e.clientX,y:e.clientY};try{ED.ov.setPointerCapture(e.pointerId)}catch(_){}}
function boxMove(e){var b=MD.bx;if(!b)return;var s=MD.rect.style;s.display='block';s.left=Math.min(b.x,e.clientX)+'px';s.top=Math.min(b.y,e.clientY)+'px';s.width=Math.abs(e.clientX-b.x)+'px';s.height=Math.abs(e.clientY-b.y)+'px'}
function boxEnd(e,cancel){var b=MD.bx;if(!b)return;MD.bx=null;MD.rect.style.display='none';if(cancel)return;
 var l=Math.min(b.x,e.clientX),r=Math.max(b.x,e.clientX),t=Math.min(b.y,e.clientY),bm=Math.max(b.y,e.clientY);
 if(r-l<8&&bm-t<8)return edPick(e.clientX,e.clientY);
 var S=mdProj(),M=ED.M,ins=function(i){var s=S[i];return s[3]&&s[0]>=l&&s[0]<=r&&s[1]>=t&&s[1]<=bm},out=new Set();
 if(MD.mode==='v')M.V.forEach(function(v,i){if(ins(i))out.add(i)});
 else M.T.forEach(function(tr){if(MD.mode==='f'){if(ins(tr[0])&&ins(tr[1])&&ins(tr[2]))tr.forEach(function(i){out.add(i)})}
  else for(var k=0;k<3;k++){var a=tr[k],c=tr[(k+1)%3];if(ins(a)&&ins(c)){out.add(a);out.add(c)}}});
 ED.sel=out;edUpd();toast(out.size+' vertices selected')}
/* mesh operations that respect the selection */
function mdKey(p){return p.map(function(x){return Math.round(+x.toFixed(4)*1e4)}).join(',')}
function compact(M,T){var map=new Map(),V=[],C=M.C?[]:null;var T2=T.map(function(t){return t.map(function(i){var j=map.get(i);if(j===undefined){j=V.length;map.set(i,j);V.push(M.V[i]);if(C)C.push(M.C[i])}return j})});M.V=V;M.T=T2;if(C)M.C=C}
function delSel(M){if(!ED.on||!ED.sel.size)throw new Error('select vertices, edges or faces first');var S=ED.sel,keep=M.T.filter(function(t){
  if(MD.mode==='f')return!(S.has(t[0])&&S.has(t[1])&&S.has(t[2]));
  if(MD.mode==='e')return!((S.has(t[0])&&S.has(t[1]))||(S.has(t[1])&&S.has(t[2]))||(S.has(t[2])&&S.has(t[0])));
  return!(S.has(t[0])||S.has(t[1])||S.has(t[2]))});
 if(keep.length===M.T.length)throw new Error('nothing to delete for this selection mode');if(!keep.length)throw new Error('that would delete the whole mesh');compact(M,keep)}
function extrudeSel(M){if(!ED.on||!ED.sel.size)throw new Error('pick faces first: Face mode, then tap a face');var S=ED.sel,R=M.T.filter(function(t){return S.has(t[0])&&S.has(t[1])&&S.has(t[2])});
 if(!R.length)throw new Error('select all corners of at least one face (Face mode makes this easy)');
 var n=[0,0,0];R.forEach(function(t){n=add(n,cr(sub(M.V[t[1]],M.V[t[0]]),sub(M.V[t[2]],M.V[t[0]])))});var off=mul(nrm(n),.15*M.s);
 var rs=new Set(R),V=M.V.slice(),C=M.C?M.C.slice():null,T=M.T.filter(function(t){return!rs.has(t)}),D=new Set(),map=new Map(),pick=new Set();
 R.forEach(function(t){for(var k=0;k<3;k++)D.add(t[k]+'_'+t[(k+1)%3])});
 function dup(i){var j=map.get(i);if(j===undefined){var p=add(M.V[i],off);V.push(p);if(C)C.push(M.C[i]);j=V.length-1;map.set(i,j);pick.add(mdKey(p))}return j}
 R.forEach(function(t){T.push([dup(t[0]),dup(t[1]),dup(t[2])]);for(var k=0;k<3;k++){var a=t[k],b=t[(k+1)%3];if(!D.has(b+'_'+a))T.push([a,b,dup(b)],[a,dup(b),dup(a)])}});
 M.V=V;M.T=T;if(C)M.C=C;M.pick=pick}
function facesSel(h,ins){return function(M){if(!ED.on||!ED.sel.size)return faces(h,ins)(M);var S=ED.sel,V=M.V.slice(),T=[];
 M.T.forEach(function(t){if(!(S.has(t[0])&&S.has(t[1])&&S.has(t[2]))){T.push(t);return}
  var a=M.V[t[0]],b=M.V[t[1]],c=M.V[t[2]],n=nrm(cr(sub(b,a),sub(c,a))),g=mul(add(add(a,b),c),1/3),q=t.map(function(i){var p=M.V[i];if(ins)p=lerp(p,g,.25);if(h)p=add(p,mul(n,h*M.s));V.push(p);return V.length-1});
  T.push([q[0],q[1],q[2]]);for(var k=0;k<3;k++){var j=(k+1)%3;T.push([t[k],t[j],q[j]],[t[k],q[j],q[k]])}});M.V=V;M.T=T}}
MAP['Extrude Region']=MAP['Extrude Manifold']=function(M){if(ED.on&&ED.sel.size)extrudeSel(M);else faces(.12,0)(M)};
MAP['Inset Faces']=facesSel(0,1);
/* tool bar */
function mdSetMode(m){MD.mode=m;mdHl();toast({v:'Vertex',e:'Edge',f:'Face'}[m]+' select mode')}
function mdSetTool(t){MD.tool=MD.tool===t?null:t;if(ED.ov)ED.ov.style.pointerEvents=MD.tool==='nav'?'none':'auto';mdHl();
 toast(MD.tool==='box'?'Box select: drag a rectangle':MD.tool==='grab'?'Grab: drag to move the selected points':MD.tool==='nav'?'Navigate: drag orbits the view':'Tap to select')}
function mdHl(){var on='#4772b3',off='#383838';['v','e','f'].forEach(function(k){MD.btn[k].style.background=MD.mode===k?on:off});['box','grab','nav'].forEach(function(k){MD.btn[k].style.background=MD.tool===k?on:off})}
function mdLabel(){var m=document.querySelector('#hdr2 .bxmode');if(m)[].slice.call(m.childNodes).forEach(function(n){if(n.nodeType===3&&/(Object|Edit) Mode/.test(n.nodeValue))n.nodeValue=ED.on?'Edit Mode':'Object Mode'})}
edSet=function(on){_es(on);if(!ED.on){MD.tool=null;MD.bx=null;GR=null;if(ED.ov)ED.ov.style.pointerEvents='auto';mdKill()}MD.bar.style.display=ED.on?'flex':'none';mdLabel();mdHl()};
(function(){var css='flex:none;padding:7px 10px;border:1px solid #000;border-radius:6px;background:#383838;color:#fff;font:600 12px Inter,system-ui,sans-serif;touch-action:manipulation',
 bar=document.createElement('div');MD.bar=bar;bar.id='mdlbar';
 bar.style.cssText='position:fixed;z-index:121;left:calc(46px*var(--ui));right:4px;bottom:calc(var(--bt) + var(--sb) + 4px);display:none;gap:4px;align-items:center;overflow-x:auto;white-space:nowrap;touch-action:pan-x;scrollbar-width:none;padding:2px';
 function B(key,txt,f){var b=document.createElement('div');b.style.cssText=css;b.textContent=txt;b.onclick=f;bar.appendChild(b);if(key)MD.btn[key]=b;return b}
 function S(){var s=document.createElement('i');s.style.cssText='flex:none;width:1px;height:20px;background:#666;margin:0 2px';bar.appendChild(s)}
 B('v','Vert',function(){mdSetMode('v')});B('e','Edge',function(){mdSetMode('e')});B('f','Face',function(){mdSetMode('f')});S();
 B('box','Box',function(){mdSetTool('box')});B('grab','Grab',function(){mdSetTool('grab')});B('nav','Nav',function(){mdSetTool('nav')});S();
 B(0,'All',selAll);B(0,'None',selNone);B(0,'Invert',selInv);B(0,'Grow',selGrow);B(0,'Shrink',selShrink);S();
 B(0,'Extrude',function(){run('Extrude',extrudeSel)});B(0,'Inset',function(){run('Inset Faces',MAP['Inset Faces'])});B(0,'Bevel',function(){run('Bevel',bevel)});
 B(0,'Delete',function(){run('Delete',delSel)});B(0,'Merge',function(){run('Merge',collapseSel)});B(0,'Subdivide',function(){run('Subdivide',subdiv)});S();
 B(0,'Undo',function(){undo()});B(0,'Redo',function(){redo()});
 document.body.appendChild(bar);
 var rc=document.createElement('div');rc.style.cssText='position:fixed;z-index:122;display:none;border:1px dashed #fff;background:rgba(71,114,179,.25);pointer-events:none';document.body.appendChild(rc);MD.rect=rc;mdHl()})();
(function(){var ov=ED.ov,od=ov.onpointerdown,ou=ov.onpointerup;
 ov.onpointerdown=function(e){if(!KN&&ED.o&&ED.M){if(MD.tool==='grab'&&ED.sel.size)return grabStart(e);if(MD.tool==='box')return boxStart(e)}od(e)};
 ov.onpointermove=function(e){if(GR)grabMove(e);else if(MD.bx)boxMove(e)};
 ov.onpointerup=function(e){if(GR)return grabEnd(e,false);if(MD.bx)return boxEnd(e,false);ou(e)};
 ov.onpointercancel=function(e){if(GR)return grabEnd(e,true);if(MD.bx)return boxEnd(e,true)}})();
/* menus: Select menu gains mesh-selection commands while editing */
try{var _ms=MENUS.Select;MENUS.Select=function(){var b=_ms();if(!ED.on)return b;
 return[mi('All',selAll),mi('None',selNone),mi('Invert',selInv),mi('Grow',selGrow),mi('Shrink',selShrink),SEP,mi('Vertex Mode',function(){mdSetMode('v')},MD.mode==='v'),mi('Edge Mode',function(){mdSetMode('e')},MD.mode==='e'),mi('Face Mode',function(){mdSetMode('f')},MD.mode==='f'),SEP].concat(b)}}catch(e){}
/* Modeling workspace tab */
(function(){var ol=log;log=function(m){if(/^Workspace Modeling: not implemented/.test(String(m)))return;return ol.apply(this,arguments)};
 document.querySelectorAll('.tab').forEach(function(t){t.addEventListener('click',function(){var w=t.textContent.trim();
  if(w==='Modeling'){MD.ws=true;var o=cur();if(!(o&&o.isMesh&&o.userData.prim)){var f=objs.find(function(x){return x.isMesh&&x.userData.prim});if(f){select(f);o=f}}
   if(o&&o.isMesh&&o.userData.prim){if(!ED.on)edSet(true);toast('Modeling: tap to select, use Face mode + Extrude to build')}else toast('Modeling needs a mesh: add one from the Add menu first')}
  else if(MD.ws){MD.ws=false;if(ED.on)edSet(false)}})})})();
var n=0,iv=setInterval(function(){var els=document.querySelectorAll('#tools .tl.bxe');
 if(els.length){clearInterval(iv);els.forEach(function(d){d.onclick=function(){els.forEach(function(c){c.classList.remove('on')});d.classList.add('on');if(d.title==='Knife'){startKnife();return}var f=MAP[d.title];
  if(f)run(d.title==='Loop Cut'?'Subdivide':d.title,f);else toast(d.title+' needs per-vertex selection (Edit Mode is not built yet)')}})}else if(++n>300)clearInterval(iv)},200);
})();
