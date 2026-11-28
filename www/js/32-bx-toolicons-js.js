
(function(){
var W='#efefef',G='#7de0b2',O='#f0b640',R='#a8343a',GR='#b9b9b9';
function sv(b){return '<svg class="ic bxti" viewBox="0 0 32 32">'+b+'</svg>'}
function P(d,o){o=o||{};return '<path d="'+d+'" style="stroke:'+(o.s||'none')+';stroke-width:'+(o.w||2)+';fill:'+(o.f||'none')+';stroke-linecap:'+(o.c||'butt')+';stroke-linejoin:'+(o.j||'miter')+(o.da?';stroke-dasharray:'+o.da:'')+'"/>'}
function PG(pts,f){return '<polygon points="'+pts+'" style="fill:'+(f||W)+';stroke:none"/>'}
var tk='',vt='';for(var i=0;i<7;i++){vt+='M5.5 '+(7+i*2.6)+'h2.4 ';}
var ht='';for(var j=0;j<7;j++){ht+='M'+(12+j*2.6)+' 23v2.4 ';}
var I={
select:sv('<rect x="4.5" y="4.5" width="21" height="21" rx="3" style="fill:none;stroke:'+O+';stroke-width:2.2;stroke-dasharray:3.4 3"/>'+PG('11.5,8.5 24,16.5 11.5,24.5 14.8,16.5','#f4f4f4')),
cursor:sv('<circle cx="16" cy="16" r="11" style="fill:none;stroke:'+R+';stroke-width:3"/><circle cx="16" cy="16" r="11" style="fill:none;stroke:#fff;stroke-width:3;stroke-dasharray:3.45 3.45"/>'+P('M16 8.5v5M16 18.5v5M8.5 16h5M18.5 16h5',{s:GR,w:2.2})),
move:sv(P('M16 11v4M16 17v4M11 16h4M17 16h4',{s:W,w:2.2})+PG('16,3 11.5,9 20.5,9')+PG('16,29 11.5,23 20.5,23')+PG('3,16 9,11.5 9,20.5')+PG('29,16 23,11.5 23,20.5')),
rotate:sv(P('M7 15A10.5 10.5 0 0 1 25 11.5',{s:W,w:2})+P('M25 17A10.5 10.5 0 0 1 7 20.5',{s:W,w:2})+PG('3,15 11,15 7,21.5')+PG('21,17 29,17 25,10.5')+PG('16,11 21,16 16,21 11,16','#a6a6a6')),
scale:sv(P('M6 14.5V6h12',{s:W,w:1.9})+P('M26 14v12H17',{s:W,w:1.9})+'<rect x="6" y="14" width="12" height="12" style="fill:'+W+'"/>'+P('M15 17L24.5 7.5',{s:W,w:2})+PG('27,5 27,11.5 20.5,5')),
transform:sv('<circle cx="16" cy="16" r="11.5" style="fill:none;stroke:'+W+';stroke-width:2;stroke-dasharray:14 4.1;stroke-dashoffset:16.2"/><rect x="10.5" y="10.5" width="11" height="11" style="fill:'+W+'"/>'+PG('16,4.8 12.8,9 19.2,9')+PG('16,27.2 12.8,23 19.2,23')+PG('4.8,16 9,12.8 9,19.2')+PG('27.2,16 23,12.8 23,19.2')),
annotate:sv('<g transform="translate(16 14) rotate(45)"><rect x="-3.2" y="-10" width="6.4" height="16" rx="1.2" style="fill:#f2f2f2"/><rect x="-3.2" y="-13" width="6.4" height="4" rx="1" style="fill:#d9dde6"/><polygon points="-3.2,6 3.2,6 0,11" style="fill:#f2f2f2"/></g>'+P('M4.5 26c4 1.6 9 .6 13-3 3-2.8 6-3 9.5-1.2',{s:'#37d3b0',w:2.2,c:'round'})),
measure:sv('<rect x="4.5" y="4" width="5" height="23" style="fill:#ececec"/><rect x="4.5" y="22.5" width="24" height="4.5" style="fill:#ececec"/><path d="M9.5 22.5V12A10.5 10.5 0 0 1 20 22.5Z" style="fill:#95e6c4"/>'+P('M9.5 9.5A13 13 0 0 1 23 22.5',{s:'#58d3a3',w:1.3})+P(vt,{s:'#4a4a4a',w:.9})+P(ht,{s:'#4a4a4a',w:.9})),
add:sv(P('M9 12.5h14.5V26H9zM9 12.5l5-5h14.5V21l-5 5M23.5 12.5l5-5',{s:G,w:1.7})+P('M5.5 2.5v7M2 6h7',{s:G,w:2.6}))
};
function go(){
 var T=document.getElementById('tools');if(!T||!T.querySelector('.tl')||!document.getElementById('vpframe'))return false;
 if(T.dataset.bx)return true;T.dataset.bx=1;
 var by=function(t){return [].slice.call(T.children).find(function(c){return (c.title||'').indexOf(t)===0})};
 var m={Select:'select',Cursor:'cursor',Move:'move',Rotate:'rotate',Scale:'scale',Transform:'transform',Annotate:'annotate',Measure:'measure','Add Cube':'add'};
 Object.keys(m).forEach(function(k){var d=by(k);if(d)d.innerHTML=I[m[k]]});
 return true}
var n=0,iv=setInterval(function(){if(go()||++n>200)clearInterval(iv)},150);
})();
