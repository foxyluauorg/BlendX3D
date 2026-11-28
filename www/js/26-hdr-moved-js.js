
(function(){
  var h=document.getElementById("hdr"),rib=document.getElementById("rib");if(!h||!rib)return;
  var menus=h.querySelectorAll(":scope>.mn"),after=menus[menus.length-1];if(!after)return;
  var all=[].slice.call(rib.querySelectorAll(".rb"));
  ["Explorer","Properties","Output","Animator","Save","Open","Export","Image","AI / MCP","Settings"].forEach(function(name){
    var b=all.find(function(x){return x.textContent.trim()===name});if(!b)return;
    /* the same button moves, so its action and on/off state keep working */
    b.classList.remove("acc");b.classList.add("hm");after.after(b);after=b;
  });
  rib.querySelectorAll(".rg").forEach(function(g){if(!g.querySelector(".rb"))g.remove()});
})();
