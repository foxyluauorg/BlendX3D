(()=>{
 const modes={Low:.75,Balanced:1,High:2};
 const panel=document.createElement('div');panel.style.cssText='position:fixed;right:8px;bottom:8px;z-index:10000;background:#252525;color:white;padding:6px;border-radius:6px;font:12px sans-serif';
 const label=document.createElement('label');label.textContent='Viewport ';const select=document.createElement('select');
 Object.keys(modes).forEach(k=>select.add(new Option(k,k)));label.append(select);panel.append(label);document.body.append(panel);
 try{select.value=localStorage.getItem('bx.viewportQuality')||'Balanced'}catch{} if(!modes[select.value])select.value='Balanced';
 function apply(){const r=typeof BX!=='undefined'&&BX.renderer;if(!r)return;const size=r.getSize(new THREE.Vector2());r.setPixelRatio(Math.min(devicePixelRatio||1,modes[select.value]));r.setSize(size.x,size.y,false);try{localStorage.setItem('bx.viewportQuality',select.value)}catch{}}
 select.addEventListener('change',apply);apply();
 const canvas=document.getElementById('view');if(canvas){canvas.addEventListener('webglcontextlost',()=>{panel.title='Graphics context lost. Save your project if possible and reload.';label.firstChild.textContent='GPU lost · '});canvas.addEventListener('webglcontextrestored',()=>{label.firstChild.textContent='Viewport ';apply()});}
})();
