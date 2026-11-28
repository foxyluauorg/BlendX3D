
(function(){
  var h=document.getElementById("hdr");if(!h||document.getElementById("hdrpin"))return;
  var chips=h.querySelectorAll(":scope>.bxchip");if(!chips.length)return;
  var p=document.createElement("div");p.id="hdrpin";
  chips.forEach(function(c){p.appendChild(c)});h.appendChild(p);
  /* no fade once the whole menu line is visible */
  function edge(){h.classList.toggle("at-end",h.scrollLeft+h.clientWidth>=h.scrollWidth-2)}
  h.addEventListener("scroll",edge,{passive:true});addEventListener("resize",edge);setInterval(edge,500);edge();
  /* mouse wheel scrolls the menu line on desktop */
  h.addEventListener("wheel",function(e){if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){h.scrollLeft+=e.deltaY;e.preventDefault()}},{passive:false});
})();
