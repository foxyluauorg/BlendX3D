
(function(){
  var T=document.getElementById("tools");if(!T||document.getElementById("toolpad"))return;
  var q=function(l){return [].slice.call(T.children).find(function(d){return d.dataset.label===l})};
  function mkTool(id,icon,label){
    var d=document.createElement("div");d.className="tl";d.innerHTML=ic(icon);d.title=label;d.dataset.label=label;d.dataset.tool=id;
    d.onclick=function(){tool=id;T.querySelectorAll(".tl").forEach(function(c){c.classList.remove("on")});d.classList.add("on");log("Tool: "+id)};
    return d}
  function sep(){var s=document.createElement("div");s.className="tsep";return s}
  [["Select","select"],["Cursor","cursor"],["Move","move"],["Rotate","rotate"],["Scale","scale"]].forEach(function(p){var d=q(p[0]);if(d)d.dataset.tool=p[1]});
  var move=q("Move"),scale=q("Scale"),add=q("Add");if(!move||!scale||!add)return;
  T.insertBefore(sep(),move);
  IC.xform='<circle cx="12" cy="12" r="3.500"/><path d="M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3"/>';
  var xf=mkTool("xform","xform","Transform"),an=mkTool("annot","annot","Annotate"),me=mkTool("measure","measure","Measure");
  scale.after(xf,sep(),an,me);
  an.classList.add("green");me.classList.add("green");
  add.title="Add Cube / mesh";add.classList.add("green");
  add.innerHTML='<svg class="ic" viewBox="0 0 24 24"><path d="m14 7 7 3.500v7L14 21l-7-3.500v-7zM7 10.500l7 3.500 7-3.500M14 14v7"/><path d="M5 2v7M1.500 5.500h7"/></svg>';
  add.after(sep(),q("Undo"));
  [q("Select"),scale,an,add].forEach(function(d){if(d)d.classList.add("more")});
  var kids=[].slice.call(T.children);
  kids.forEach(function(d,i){if(d.classList.contains("tsep"))return;
    var a=kids[i-1],b=kids[i+1];
    d.classList.toggle("gs",!a||a.classList.contains("tsep"));d.classList.toggle("ge",!b||b.classList.contains("tsep"))});

  /* ---------- annotate + measure ---------- */
  var pad=document.createElement("canvas");pad.id="toolpad";document.body.appendChild(pad);
  var opt=document.createElement("div");opt.id="toolopt";document.body.appendChild(opt);
  var g=pad.getContext("2d"),strokes=[],marks=[],COLORS=["#5fe0b0","#4d9bff","#ffd24a","#ff5a4d"],color=COLORS[0];
  var cur=null,pid=null,fingers=new Map(),nav=null,shown="";
  function ray(e){var r=new THREE.Raycaster();r.params.Line.threshold=.05;
    r.setFromCamera(new THREE.Vector2(e.clientX/innerWidth*2-1,-(e.clientY/innerHeight)*2+1),BX.cam);return r}
  function viewPlane(through){var n=new THREE.Vector3();BX.cam.getWorldDirection(n);return new THREE.Plane().setFromNormalAndCoplanarPoint(n,through)}
  function onView(e,through){return ray(e).ray.intersectPlane(viewPlane(through),new THREE.Vector3())}
  /* measure points stick to a surface, else the grid floor, else the view plane */
  function pick(e){var r=ray(e),h=r.intersectObjects(objs.filter(function(o){return o.visible}),true)[0];
    if(h)return h.point.clone();
    var f=r.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),new THREE.Vector3());
    return f||onView(e,BX.s.target)}
  function screen(p){var v=p.clone().project(BX.cam);return v.z>1||v.z<-1?null:[(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]}
  function options(){
    var live=tool==="annot"||tool==="measure";
    pad.classList.toggle("live",live);opt.classList.toggle("on",live);
    if(tool===shown)return;shown=tool;cur=null;pid=null;fingers.clear();nav=null;if(!live)return;
    opt.innerHTML="<span>"+(tool==="annot"?"Annotation:":"Measure:")+"</span>";
    var list=tool==="annot"?strokes:marks;
    if(tool==="annot")COLORS.forEach(function(c){var i=document.createElement("i");i.style.background=c;if(c===color)i.className="on";
      i.onclick=function(){color=c;opt.querySelectorAll("i").forEach(function(x){x.classList.toggle("on",x===i)})};opt.appendChild(i)});
    [["Undo",function(){list.pop()}],["Clear",function(){list.length=0}]].forEach(function(p){var b=document.createElement("button");b.type="button";b.textContent=p[0];b.onclick=p[1];opt.appendChild(b)});
  }
  function pair(){var p=Array.from(fingers.values());return{d:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y),x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2}}
  function drop(){if(cur){var l=cur.a?marks:strokes,i=l.indexOf(cur);if(i>=0)l.splice(i,1)}cur=null;pid=null}
  pad.addEventListener("pointerdown",function(e){
    e.preventDefault();pad.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(fingers.size===2){drop();nav=pair();return}
    if(fingers.size>2||e.button!==0||!BX)return;
    if(tool==="annot"){var o=BX.s.target.clone(),p=onView(e,o);if(!p)return;cur={c:color,o:o,p:[p]};strokes.push(cur)}
    else{var a=pick(e);if(!a)return;cur={a:a,b:a.clone()};marks.push(cur)}
    pid=e.pointerId});
  pad.addEventListener("pointermove",function(e){
    var f=fingers.get(e.pointerId);if(!f)return;var dx=e.clientX-f.x,dy=e.clientY-f.y;f.x=e.clientX;f.y=e.clientY;
    /* two fingers: pinch zooms, drag orbits. Right / middle mouse orbits. */
    if(fingers.size===2&&nav){var n=pair();if(n.d>0)BX.s.r=Math.min(1500,Math.max(.05,BX.s.r*nav.d/n.d));BX.orbitStep(-(n.x-nav.x)*.01,-(n.y-nav.y)*.01);nav=n;return}
    if(e.pointerType==="mouse"&&(e.buttons&6)){BX.orbitStep(-dx*.01,-dy*.01);return}
    if(e.pointerId!==pid||!cur)return;
    if(cur.a){var b=pick(e);if(b)cur.b=b}else{var p=onView(e,cur.o);if(p)cur.p.push(p)}});
  function lift(e){fingers.delete(e.pointerId);if(fingers.size<2)nav=null;
    if(e.pointerId===pid){if(cur&&cur.a&&cur.a.distanceTo(cur.b)<1e-4)drop();cur=null;pid=null}}
  pad.addEventListener("pointerup",lift);pad.addEventListener("pointercancel",lift);
  pad.addEventListener("contextmenu",function(e){e.preventDefault()});
  pad.addEventListener("wheel",function(e){e.preventDefault();document.getElementById("view").dispatchEvent(new WheelEvent("wheel",e))},{passive:false});
  function draw(){
    var k=Math.min(devicePixelRatio||1,2),W=Math.round(innerWidth*k),H=Math.round(innerHeight*k);
    if(pad.width!==W||pad.height!==H){pad.width=W;pad.height=H}
    g.setTransform(k,0,0,k,0,0);g.clearRect(0,0,innerWidth,innerHeight);if(!BX)return;
    g.lineCap=g.lineJoin="round";
    strokes.forEach(function(s){g.strokeStyle=s.c;g.lineWidth=3;g.beginPath();var on=false;
      s.p.forEach(function(p){var v=screen(p);if(!v){on=false;return}if(on)g.lineTo(v[0],v[1]);else{g.moveTo(v[0],v[1]);g.lineTo(v[0]+.01,v[1]);on=true}});g.stroke()});
    marks.forEach(function(m){var a=screen(m.a),b=screen(m.b);if(!a||!b)return;
      g.strokeStyle="#fff";g.lineWidth=2;g.setLineDash([7,5]);g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.stroke();g.setLineDash([]);
      [a,b].forEach(function(v){g.fillStyle="#ffa028";g.beginPath();g.arc(v[0],v[1],4.5,0,6.2832);g.fill()});
      var t=m.a.distanceTo(m.b).toFixed(3)+" m",x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;
      g.font="600 13px Inter,system-ui,sans-serif";var w=g.measureText(t).width+14;
      g.fillStyle="rgba(0,0,0,.8)";g.fillRect(x-w/2,y-26,w,20);g.fillStyle="#fff";g.textAlign="center";g.textBaseline="middle";g.fillText(t,x,y-16)});
  }

  /* ---------- transform: move arrows + rotate ring + scale handle ---------- */
  var NS="http://www.w3.org/2000/svg",svg=document.createElementNS(NS,"svg");svg.id="xfg";
  function el(n,c){var e=document.createElementNS(NS,n);if(c)e.setAttribute("class",c);svg.appendChild(e);return e}
  var ring=el("circle","ring"),hit=el("circle","hit"),knob=el("rect");document.body.appendChild(svg);
  var C=null,grab=null;
  function place(){
    var o=selObj,v=null;
    if(tool==="xform"&&BX&&o&&o.visible)v=screen(o.getWorldPosition(new THREE.Vector3()));
    svg.style.display=v?"block":"none";if(!v){grab=null;return}
    C=v;var R=Math.round(Math.min(innerWidth,innerHeight)*.2);
    [ring,hit].forEach(function(c){c.setAttribute("cx",v[0]);c.setAttribute("cy",v[1]);c.setAttribute("r",R)});
    knob.setAttribute("x",v[0]+R*.707-9);knob.setAttribute("y",v[1]+R*.707-9);knob.setAttribute("width",18);knob.setAttribute("height",18);
  }
  function start(mode){return function(e){e.preventDefault();e.stopPropagation();if(!C||!selObj)return;e.target.setPointerCapture(e.pointerId);
    grab={m:mode,id:e.pointerId,a:Math.atan2(e.clientY-C[1],e.clientX-C[0]),d:Math.max(8,Math.hypot(e.clientX-C[0],e.clientY-C[1]))}}}
  function drag(e){if(!grab||e.pointerId!==grab.id||!selObj)return;
    if(grab.m==="r"){var a=Math.atan2(e.clientY-C[1],e.clientX-C[0]),da=Math.atan2(Math.sin(a-grab.a),Math.cos(a-grab.a));grab.a=a;
      var above=BX.cam.position.y>=selObj.position.y?1:-1;selObj.rotateOnWorldAxis(new THREE.Vector3(0,1,0),-da*above)}
    else{var d=Math.max(8,Math.hypot(e.clientX-C[0],e.clientY-C[1]));selObj.scale.multiplyScalar(d/grab.d);grab.d=d}
    dirty=true}
  function stop(){grab=null}
  [[hit,"r"],[knob,"s"]].forEach(function(p){p[0].addEventListener("pointerdown",start(p[1]));p[0].addEventListener("pointermove",drag);p[0].addEventListener("pointerup",stop);p[0].addEventListener("pointercancel",stop)});

  var warned=false;
  (function loop(){requestAnimationFrame(loop);try{options();draw();place()}catch(x){if(!warned){warned=true;console.error("Tools: "+x.message)}}})();
})();
