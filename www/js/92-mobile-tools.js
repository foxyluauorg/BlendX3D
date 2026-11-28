(()=>{'use strict';
function tapTracker(){let active=new Set(),start=null;return {down(e){active.add(e.pointerId);start=active.size===1&&e.button===0&&!e.altKey?{id:e.pointerId,x:e.clientX,y:e.clientY,t:e.timeStamp,limit:e.pointerType==='touch'?14:8}:null;},move(e){if(start&&start.id===e.pointerId&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>start.limit)start=null;},end(e,cancel=false){const a=start;start=null;active.delete(e.pointerId);return !cancel&&!!a&&a.id===e.pointerId&&Math.hypot(e.clientX-a.x,e.clientY-a.y)<=a.limit&&e.timeStamp-a.t<=450;},reset(){active.clear();start=null;}};}
if(typeof module!=='undefined'){module.exports={tapTracker};return;}
window.BXTapTracker=tapTracker;
})();
