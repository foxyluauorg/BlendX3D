(()=>{
const $=id=>document.getElementById(id), body=document.body;
const mapping={Modeling:'Mesh',Sculpting:'Sculpt','UV Editing':'Material','Texture Paint':'Material',Shading:'Material',Animation:'Anim',Rendering:'Render',Rigging:'Rig'};
const header=$('hdr'); if(!header)return;
const rig=document.createElement('span');rig.className='tab';rig.textContent='Rigging';header.insertBefore(rig,header.querySelector('.bxchip'));
const tabs=[...header.querySelectorAll('.tab')];
function closeStudio(){const p=$('stu');if(p&&p.style.display==='block'){const close=[...p.querySelectorAll('button')].find(b=>b.textContent==='✕');close?.click()}}
function activate(name){closeStudio();$('bxShader')?.remove();window.ANIMUI?.show(name==='Animation');$('output')?.classList.toggle('open',name==='Scripting');tabs.forEach(t=>{const active=t.textContent===name;t.classList.toggle('on',active);t.setAttribute('aria-selected',String(active))});if(mapping[name])window.BXStudio?.open(mapping[name]);if(name==='Compositing')toast('Compositing is not implemented');if(name==='Scripting')toast('Python scripting workspace');}
for(const t of tabs){t.setAttribute('role','tab');t.tabIndex=0;t.setAttribute('aria-selected',String(t.classList.contains('on')));t.onclick=()=>activate(t.textContent);t.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();t.click()}}}
const bar=document.createElement('div');bar.id='bxWorkspaceControls';const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;bar.append(b);return b};
button('Panels',()=> $('bDock')?.click());button('Nodes',()=>window.BXShader?.open());button('Timeline',()=>window.ANIMUI?.toggle());
const focus=button('Focus',()=>{const on=body.classList.toggle('bx-focus');if(on)closeStudio();focus.textContent=on?'Exit focus':'Focus';focus.setAttribute('aria-pressed',String(on));});
body.append(bar);addEventListener('keydown',e=>{if(e.key==='Escape'&&body.classList.contains('bx-focus'))focus.click()});
const handle=document.createElement('div');handle.id='bxDockResize';handle.title='Drag to resize panels';handle.setAttribute('role','separator');handle.setAttribute('aria-orientation','vertical');handle.tabIndex=0;$('dock')?.append(handle);
function width(v){document.documentElement.style.setProperty('--dockw',Math.round(Math.max(120,Math.min(innerWidth*.65,v)))+'px');dispatchEvent(new Event('resize'))}
handle.onpointerdown=e=>{handle.setPointerCapture(e.pointerId);e.preventDefault()};handle.onpointermove=e=>{if(handle.hasPointerCapture(e.pointerId))width(innerWidth-e.clientX)};handle.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();width($('dock').getBoundingClientRect().width+(e.key==='ArrowLeft'?20:-20))}};matchMedia('(orientation: landscape)').addEventListener('change',()=>document.documentElement.style.removeProperty('--dockw'));
})();
