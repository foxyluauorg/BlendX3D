
/* Roblox Studio style ribbon: grouped buttons under the menu row */
(function(){
  const h=document.getElementById("hdr");if(!h||document.getElementById("rib"))return;
  const rib=document.createElement("div");rib.id="rib";h.after(rib);
  const I=n=>(typeof IC!=="undefined"&&IC[n]&&typeof ic==="function")?ic(n):"";
  const aiBtn=()=>[...h.children].find(c=>c.title==="AI / MCP");
  const G=[
    ["Insert",[["Cube","cube",()=>addPrim("Cube")],["Sphere","sphere",()=>addPrim("UV Sphere")],["Cylinder","cyl",()=>addPrim("Cylinder")],["More","plus",b=>openMenu(b,MENUS.Add()),1]]],
    ["Edit",[["Undo","undo",()=>undo()],["Redo","redo",()=>redo()],["Duplicate","copy",()=>dup()],["Delete","trash",()=>del()]]],
    ["File",[["Save","save",()=>saveProj()],["Open","folder",()=>document.getElementById("fin").click()],["Export","upload",()=>openObjExport("fbx"),1]]],
    ["Render",[["Image","camera",()=>MENUS.Render()[0].f()]]],
    ["Settings",[["AI / MCP","plug",()=>{const b=aiBtn();if(b)b.click()}],["Settings","gear",b=>openMenu(b,MENUS.Window())]]]];
  G.forEach(([name,btns])=>{
    const g=document.createElement("div");g.className="rg";
    const row=document.createElement("div");row.className="rbs";
    btns.forEach(([l,ico,fn,a])=>{const b=document.createElement("button");b.type="button";b.className="rb"+(a?" acc":"");
      b.innerHTML=(I(ico)||I("dot"))+"<span>"+l+"</span>";
      b.onclick=e=>{e.stopPropagation();try{fn(b)}catch(x){console.error(x.message)}};row.appendChild(b)});
    const lb=document.createElement("div");lb.className="rgl";lb.textContent=name;
    g.append(row,lb);rib.appendChild(g)});
})();
