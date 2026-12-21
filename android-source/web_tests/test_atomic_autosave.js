const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('app/src/main/assets/index.html','utf8');
const start=html.indexOf('let versionBusy=false;async function autosave()'),end=html.indexOf('\nsetInterval(autosave',start);
assert(start>=0&&end>start);
let scene='A',records=new Map(),fail=false,calls=0,warnings=0;
const ctx=vm.createContext({snapStr:()=>scene,console:{warn(){warnings++}},tx:async(mode,fn)=>{assert.equal(mode,'readwrite');calls++;const staged=new Map(records);const req={};fn({get(id){req.result=staged.get(id);return req},put(r){staged.set(r.id,r)}});req.onsuccess();if(fail)throw Error('abort');records=staged;}});
vm.runInContext('let last="";'+html.slice(start,end)+';this.save=autosave;',ctx);
(async()=>{await ctx.save();assert.equal(records.get('auto').data,'A');assert.equal(records.has('auto_prev'),false);scene='B';await ctx.save();assert.equal(records.get('auto_prev').data,'A');assert.equal(records.get('auto').data,'B');scene='C';fail=true;await ctx.save();assert.equal(records.get('auto').data,'B');assert.equal(records.get('auto_prev').data,'A');assert.equal(warnings,1);fail=false;await ctx.save();assert.equal(records.get('auto').data,'C');assert.equal(records.get('auto_prev').data,'B');await ctx.save();assert.equal(calls,4);console.log('PASS: atomic autosave mock rollback, retry, backup rotation and deduplication');})().catch(e=>{console.error(e);process.exitCode=1});
