
/* ribbon "Show" group: Explorer / Properties / Output toggles (like Roblox Studio's View tab) */
(function(){
  const rib=document.getElementById("rib"),body=document.body,out=document.getElementById("output");if(!rib)return;
  if(typeof IC!=="undefined"&&!IC.sliders)IC.sliders='<path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10M20 18h0"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>';
  const I=n=>(typeof IC!=="undefined"&&IC[n]&&typeof ic==="function")?ic(n):"";
  let ex=body.classList.contains("dock"),pr=ex;
  const g=document.createElement("div");g.className="rg";const row=document.createElement("div");row.className="rbs";
  const mk=(l,ico,f)=>{const b=document.createElement("button");b.type="button";b.className="rb";b.innerHTML=(I(ico)||I("dot"))+"<span>"+l+"</span>";b.onclick=e=>{e.stopPropagation();f()};row.appendChild(b);return b};
  const bE=mk("Explorer","list",()=>{ex=!ex;apply()}),bP=mk("Properties","sliders",()=>{pr=!pr;apply()}),bO=mk("Output","terminal",()=>{if(out)out.classList.toggle("open");sync()}),bA=mk("Animator","play",()=>{if(window.ANIMUI)ANIMUI.toggle();sync()});
  if(window.ANIM_LOGO)bA.innerHTML=window.ANIM_LOGO("r")+"<span>Animator</span>";
  const lb=document.createElement("div");lb.className="rgl";lb.textContent="Show";g.append(row,lb);rib.insertBefore(g,rib.firstChild);
  function sync(){bE.classList.toggle("on",ex);bP.classList.toggle("on",pr);bO.classList.toggle("on",!!(out&&out.classList.contains("open")));bA.classList.toggle("on",body.classList.contains("anim"))}
  function apply(){body.classList.toggle("hide-outl",!ex);body.classList.toggle("hide-props",!pr);body.classList.toggle("dock",ex||pr);sync()}
  new MutationObserver(()=>{const d=body.classList.contains("dock");if(d!==(ex||pr)){ex=pr=d;apply()}else sync()}).observe(body,{attributes:true,attributeFilter:["class"]});
  if(out)new MutationObserver(sync).observe(out,{attributes:true,attributeFilter:["class"]});
  apply();
})();
