
/* Blender-style status readout in the bottom bar: objects / verts / tris / selection */
(function(){
  try{
    const b=document.getElementById("bottom");if(!b||document.getElementById("bstat"))return;
    const st=document.createElement("span");st.id="bstat";const o=document.getElementById("bOut");b.insertBefore(st,o||null);
    const f=n=>n>=1e6?(n/1e6).toFixed(1)+"M":n>=1e3?(n/1e3).toFixed(1)+"k":String(n);let last="";
    setInterval(()=>{try{
      if(typeof objs==="undefined")return;let v=0,t=0;
      objs.forEach(m=>{if(m.isMesh&&m.geometry&&m.geometry.attributes&&m.geometry.attributes.position){const n=m.geometry.attributes.position.count;v+=n;t+=m.geometry.index?m.geometry.index.count/3:n/3}});
      const sel=(typeof selObj!=="undefined"&&selObj)?selObj.name:"None";
      const h="Objects <b>"+objs.length+"</b>  Verts <b>"+f(v)+"</b>  Tris <b>"+f(Math.round(t))+"</b>  Active <b>"+sel.replace(/[<>&]/g,"")+"</b>";
      if(h!==last){last=h;st.innerHTML=h}
    }catch(e){}},700);
  }catch(e){console.error("status: "+e.message)}
})();
