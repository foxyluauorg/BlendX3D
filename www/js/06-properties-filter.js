
/* Properties filter bar */
(function(){
  const pm=document.getElementById("pmain"),pn=document.getElementById("pname"),pb=document.getElementById("pbody");if(!pm||!pn||!pb)return;
  const f=document.createElement("div");f.id="pfilt";
  f.innerHTML='<input id="pfin" placeholder="Filter Properties (Ctrl+Shift+P)" autocomplete="off" autocapitalize="off" spellcheck="false">';
  pn.after(f);
  const inp=document.getElementById("pfin");
  function apply(){
    const q=inp.value.trim().toLowerCase();
    pb.querySelectorAll(".fr").forEach(r=>{const l=r.querySelector("label"),t=l?l.textContent:r.textContent;r.style.display=!q||t.toLowerCase().includes(q)?"":"none"});
    pb.querySelectorAll(".pp").forEach(c=>{const any=[...c.querySelectorAll(".fr")].some(r=>r.style.display!=="none");c.style.display=!q||any?"":"none";if(q&&any)c.classList.remove("c")})}
  inp.addEventListener("input",apply);
  new MutationObserver(apply).observe(pb,{childList:true,subtree:true});
  addEventListener("keydown",e=>{if(e.ctrlKey&&e.shiftKey&&e.code==="KeyP"){e.preventDefault();inp.focus()}});
})();
