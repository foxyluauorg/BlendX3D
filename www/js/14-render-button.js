
/* move the Render button into the top bar */
(function(){
  function mv(){const r=document.getElementById("rbtn"),h=document.getElementById("hdr");if(!r||!h)return false;if(r.parentNode!==h)h.appendChild(r);return true}
  if(mv())return;
  const mo=new MutationObserver(()=>{if(mv())mo.disconnect()});mo.observe(document.body,{childList:true,subtree:true});
  setTimeout(()=>mo.disconnect(),15000);
})();
