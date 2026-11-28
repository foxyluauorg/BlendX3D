const fs=require('node:fs');
fs.mkdirSync('www/vendor',{recursive:true});
for(const [src,dst] of [['node_modules/three/build/three.min.js','three.min.js'],['node_modules/three/LICENSE','THREE-LICENSE.txt']]) fs.copyFileSync(src,'www/vendor/'+dst);
fs.mkdirSync('www/vendor/python',{recursive:true});
for(const name of ['pyodide.js','pyodide.asm.js','pyodide.asm.wasm','python_stdlib.zip','pyodide-lock.json'])fs.copyFileSync('node_modules/pyodide/'+name,'www/vendor/python/'+name);
