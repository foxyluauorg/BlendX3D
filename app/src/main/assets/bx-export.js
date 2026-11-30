(function(){
'use strict';
if(typeof document==='undefined'||!globalThis.BXExport)return;
const original=HTMLAnchorElement.prototype.click;
HTMLAnchorElement.prototype.click=function(){
 if(!this.download||! /^(blob:|data:)/.test(this.href))return original.call(this);
 const name=this.download, url=this.href;
 (async()=>{try{
 const response=await fetch(url); const blob=await response.blob();
 if(blob.size>16*1024*1024)throw Error('Export exceeds 16 MiB');
 const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=reject;r.readAsDataURL(blob)});
 if(!BXExport.save(name,blob.type||'application/octet-stream',data))throw Error('Another export is pending or export rejected');
 }catch(e){alert('Export failed: '+e.message)}})();
};
})();
