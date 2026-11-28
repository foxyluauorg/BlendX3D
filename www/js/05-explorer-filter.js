
/* Roblox-style Explorer: filter bar + "+" on the selected row */
(function(){
  const outl=document.getElementById("outl"),tree=document.getElementById("tree");if(!outl||!tree)return;
  const f=document.createElement("div");f.id="xfilt";
  f.innerHTML='<input id="xfin" placeholder="Filter workspace (Ctrl+Shift+X)" autocomplete="off" autocapitalize="off" spellcheck="false">';
  outl.insertBefore(f,tree);
  const inp=document.getElementById("xfin");
  function apply(){
    const q=inp.value.trim().toLowerCase();
    tree.querySelectorAll(".row").forEach(r=>{const n=r.querySelector(".nm");r.style.display=!q||(n&&n.textContent.toLowerCase().includes(q))?"":"none"});
    tree.querySelectorAll(".row.sel").forEach(r=>{
      if(!r.querySelector(".xplus")){const b=document.createElement("span");b.className="xplus";b.textContent="+";b.title="Add object";
        b.onclick=e=>{e.stopPropagation();const a=document.getElementById("addp");if(a)a.classList.add("on")};
        const eye=r.querySelector(".eye");if(eye)r.insertBefore(b,eye);else r.appendChild(b)}})}
  inp.addEventListener("input",apply);
  new MutationObserver(apply).observe(tree,{childList:true});
  addEventListener("keydown",e=>{if(e.ctrlKey&&e.shiftKey&&e.code==="KeyX"){e.preventDefault();inp.focus()}});
  apply();
})();
