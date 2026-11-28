
(function(){
  function boot(){
    if(typeof ic==="undefined"||typeof IC==="undefined"||document.getElementById("optbtn")||!document.getElementById("tools")||!document.querySelector("#tools .tl"))return false;
    IC.opt='<path d="m6 9 6 6 6-6"/>';
    /* ---- Options dropdown ---- */
    var ob=document.createElement("button");ob.id="optbtn";ob.type="button";ob.innerHTML='Options <svg class="ic" viewBox="0 0 24 24">'+IC.opt+'</svg>';document.body.appendChild(ob);
    var om=document.createElement("div");om.id="optmenu";document.body.appendChild(om);
    var opts=[
      ["Wireframe",function(){var b=document.querySelector('#vbar [title="Wireframe"]');if(b)b.click()},null],
      ["Grid",function(){var b=document.querySelector('#vbar [title="Grid"]');if(b)b.click()},null]
    ];
    opts.forEach(function(o){var d=document.createElement("div");d.innerHTML="<i></i>"+o[0];d.onclick=function(e){e.stopPropagation();o[1]()};om.appendChild(d)});
    ob.onclick=function(e){e.stopPropagation();om.classList.toggle("on")};
    document.addEventListener("pointerdown",function(e){if(!om.contains(e.target)&&e.target!==ob&&!ob.contains(e.target))om.classList.remove("on")},true);
    return true}
  var n=0,iv=setInterval(function(){if(boot()||++n>80)clearInterval(iv)},150);
})();
