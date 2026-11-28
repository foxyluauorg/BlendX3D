const fs=require('fs'); const path=require('path');
const root='android/app/src/main'; const manifest=path.join(root,'AndroidManifest.xml');
let xml=fs.readFileSync(manifest,'utf8');
const perms=['INTERNET','ACCESS_NETWORK_STATE','MANAGE_EXTERNAL_STORAGE','CAMERA','RECORD_AUDIO','POST_NOTIFICATIONS','WAKE_LOCK','FOREGROUND_SERVICE','FOREGROUND_SERVICE_DATA_SYNC'];
for(const p of perms){const n='android.permission.'+p;if(!xml.includes('"'+n+'"'))xml=xml.replace('</manifest>',`    <uses-permission android:name="${n}" />\n</manifest>`);}
for(const [p,max] of [['READ_EXTERNAL_STORAGE',32],['WRITE_EXTERNAL_STORAGE',28]]){const n='android.permission.'+p;if(!xml.includes('"'+n+'"'))xml=xml.replace('</manifest>',`    <uses-permission android:name="${n}" android:maxSdkVersion="${max}" />\n</manifest>`);}
for(const f of ['camera','microphone']){if(!xml.includes('android.hardware.'+f))xml=xml.replace('</manifest>',`    <uses-feature android:name="android.hardware.${f}" android:required="false" />\n</manifest>`);}
fs.writeFileSync(manifest,xml);const dest=path.join(root,'java/com/blendx3d/app');fs.mkdirSync(dest,{recursive:true});for(const f of ['MainActivity.java','SystemAccessPlugin.java'])fs.copyFileSync('native/'+f,path.join(dest,f));
