
/* BX is a top-level "let", so window.BX was undefined: expose it */
try{if(!Object.prototype.hasOwnProperty.call(window,"BX"))Object.defineProperty(window,"BX",{get:()=>BX,configurable:true})}catch(_){}
