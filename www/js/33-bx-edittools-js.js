
(function(){
var W='#efefef',G='#7de0b2',L='#d9c9f2',LD='#b9a6dc',PK='#f08ab4';
function sv(b){return '<svg class="ic bxti" viewBox="0 0 32 32">'+b+'</svg>'}
function P(d,o){o=o||{};return '<path d="'+d+'" style="stroke:'+(o.s||'none')+';stroke-width:'+(o.w||1.6)+';fill:'+(o.f||'none')+';stroke-linecap:'+(o.c||'round')+';stroke-linejoin:round'+(o.da?';stroke-dasharray:'+o.da:'')+'"/>'}
function PG(pts,f,s){return '<polygon points="'+pts+'" style="fill:'+(f||'none')+';stroke:'+(s||'none')+';stroke-width:1.3;stroke-linejoin:round"/>'}
function C(x,y,r,f){return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" style="fill:'+f+'"/>'}
function cube(t,f,sd){return PG('8,14 12,10 25,10 21,14',t,W)+PG('8,14 21,14 21,27 8,27',f,W)+PG('21,14 25,10 25,23 21,27',sd||f,W)}
function ar(d,c,w){return P(d,{s:c||G,w:w||1.8})}
var T=[
['Extrude Region',cube(L,'none')+ar('M16.5 8V2M13.5 5l3-3 3 3')],
['Extrude Manifold',cube(L,L,LD)+ar('M16.5 8V2M13.5 5l3-3 3 3')],
['Extrude Along Normals',cube('none',L,'none')+ar('M22 19h7M26 16l3 3-3 3')],
['Inset Faces',PG('5,5 27,5 27,27 5,27','none',W)+PG('11,11 21,11 21,21 11,21',G)],
['Bevel',PG('6,10 20,10 26,16 26,27 6,27','none',W)+PG('20,10 26,16 26,19 17,10',G)],
['Loop Cut',cube('none','none')+P('M8 20.5h13l4-4',{s:G,w:1.8})+C(8,20.5,1.6,G)+C(21,20.5,1.6,G)],
['Offset Edge Slide',cube('none','none')+P('M8 19h13l4-4M8 23h13l4-4',{s:G,w:1.6})],
['Knife',PG('5,27 22,6 26,9.5 9,29','none',W)+P('M2 17h28',{s:G,w:1.8,da:'3 2.5'})],
['Bisect',PG('4,22 11,10 28,10 21,22',L,W)+P('M5 16h24',{s:G,w:1.8})+ar('M16 16V28M13 25l3 3 3-3')],
['Poly Build','<polygon points="8,14 19,8 26,16 22,26 9,24" style="fill:'+G+'"/>'+C(8,14,2,W)+C(19,8,2,W)+C(26,16,2,W)+C(22,26,2,W)+C(9,24,2,W)],
['Spin','<path d="M16 17V5A12 12 0 1 0 28 17Z" style="fill:'+G+'"/>'+P('M19 3.5A13.5 13.5 0 0 1 29.5 14',{s:W,w:1.8})+PG('27,9.5 31,15 25,15',W)],
['Spin Duplicates','<path d="M16 17V6A11 11 0 1 0 27 17Z" style="fill:'+G+';opacity:.55"/><path d="M17 16V6A10 10 0 0 1 27 16Z" style="fill:none;stroke:'+G+';stroke-width:1.5;stroke-dasharray:2.5 2"/>'+P('M20 3.5A13 13 0 0 1 29.5 13',{s:W,w:1.8})],
['Smooth','<circle cx="16" cy="16" r="11" style="fill:'+L+'"/>'+P('M8 13c3-3 5 3 8 0s5 3 8 0M8 19c3-3 5 3 8 0s5 3 8 0',{s:W,w:1.5})],
['Randomize',PG('4,21 9,9 17,14 24,5 28,17 20,27 9,27',L,W)+ar('M6 5l4 4M26 26l3 3',PK,1.8)],
['Edge Slide',cube('none',L)+P('M6 14h17M9 11l-3 3 3 3M20 11l3 3-3 3',{s:W,w:1.8})],
['Shrink/Fatten',cube('none','none')+P('M13 6H5M8 3L5 6l3 3',{s:W,w:1.8})],
['Push/Pull',PG('6,12 26,12 26,22 6,22',L,W)+P('M16 10V3M13 6l3-3 3 3M16 24v6M13 27l3 3 3-3',{s:W,w:1.8})],
['Shear',PG('9,11 27,11 23,22 5,22',L,W)+P('M3 7h10M10 4l3 3-3 3M29 26H19M22 23l-3 3 3 3',{s:PK,w:1.8})],
['To Sphere',cube(L,L,LD)+ar('M16 8V3M16 28v-1M4 18h-1M28 18h2',PK)+P('M13 5l3-3 3 3M26 12l3-3M5 12L2 9M26 25l3 3M5 25l-3 3',{s:PK,w:1.8})],
['Rip Region',PG('4,25 13,7 13,25',L,W)+PG('19,7 28,25 19,25',L,W)+P('M16 10v14',{s:G,w:1.8,da:'2 2'})],
['Rip Edge',PG('4,25 13,7 13,25',L,W)+PG('19,7 28,25 19,25',L,W)+ar('M16 7v18M13 22l3 3 3-3',PK)]
];
function go(){
 var Tb=document.getElementById('tools');if(!Tb||!Tb.querySelector('.tl')||!document.getElementById('vpframe'))return false;
 if(Tb.dataset.bxe)return true;
 var add=[].slice.call(Tb.children).find(function(c){return (c.title||'').indexOf('Add Cube')===0});
 if(!add)return false;Tb.dataset.bxe=1;
 var prev=add,sp=document.createElement('div');sp.className='tsep';prev.after(sp);prev=sp;
 T.forEach(function(t){
  var d=document.createElement('div');d.className='tl bxe';d.title=t[0];d.dataset.label=t[0].split(/[ \/]/)[0];d.innerHTML=sv(t[1]);
  d.onclick=function(){[].slice.call(Tb.querySelectorAll('.tl')).forEach(function(c){c.classList.remove('on')});d.classList.add('on');
   if(typeof toast==='function')toast(t[0]+': edit-mode tool (Edit Mode not available yet)')};
  prev.after(d);prev=d});
 return true}
var n=0,iv=setInterval(function(){if(go()||++n>200)clearInterval(iv)},150);
})();
