let runtime;
self.onmessage=async ({data})=>{
 try{
 if(!runtime){importScripts('../vendor/python/pyodide.js');runtime=await loadPyodide({indexURL:'../vendor/python/'});}
 runtime.setStdout({batched:s=>self.postMessage({log:s})});runtime.setStderr({batched:s=>self.postMessage({log:s})});
 const scope=runtime.toPy({});
 try{scope.set('scene_json',JSON.stringify(data.scene));await runtime.runPythonAsync(`import json, types, sys
commands=[]
bx=types.ModuleType('blendx3d')
bx.objects=lambda: json.loads(scene_json)
def add(primitive='Cube', name='Object', location=(0,0,0)):
    commands.append(dict(op='add', primitive=primitive, name=name, location=list(location)))
def transform(name, location=None, rotation=None, scale=None):
    commands.append(dict(op='transform', name=name, location=location, rotation=rotation, scale=scale))
bx.add=add
bx.transform=transform
sys.modules['blendx3d']=bx`,{globals:scope});await runtime.runPythonAsync(data.code,{globals:scope});const result=runtime.runPython('json.dumps(commands)',{globals:scope});self.postMessage({commands:JSON.parse(result)});}finally{scope.destroy()}
 }catch(e){self.postMessage({error:String(e)})}
};
