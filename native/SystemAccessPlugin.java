package com.blendx3d.app;
import android.content.Intent;
import java.io.*;
import android.util.Base64;
import java.util.Arrays;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.Settings;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
@CapacitorPlugin(name="SystemAccess", permissions={
 @Permission(alias="camera",strings={"android.permission.CAMERA"}),
 @Permission(alias="microphone",strings={"android.permission.RECORD_AUDIO"}),
 @Permission(alias="notifications",strings={"android.permission.POST_NOTIFICATIONS"})})
public class SystemAccessPlugin extends Plugin {
 @PluginMethod public void storageStatus(PluginCall call){ JSObject r=new JSObject(); r.put("supported",Build.VERSION.SDK_INT>=30); r.put("granted",Build.VERSION.SDK_INT>=30 && Environment.isExternalStorageManager()); call.resolve(r); }
 @PluginMethod public void openStorageSettings(PluginCall call){ if(Build.VERSION.SDK_INT<30){call.reject("Requires Android 11 or later");return;} try{ getActivity().startActivity(new Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION,Uri.parse("package:"+getContext().getPackageName()))); call.resolve(); }catch(Exception e){call.reject(e.getMessage());} }
 @PluginMethod public void requestOptional(PluginCall call){String a=call.getString("permission", ""); if(!a.equals("camera")&&!a.equals("microphone")&&!a.equals("notifications")){call.reject("Unknown permission");return;} if(a.equals("notifications")&&Build.VERSION.SDK_INT<33){JSObject r=new JSObject();r.put("state","not-required");call.resolve(r);return;} requestPermissionForAlias(a,call,"permissionResult");}
 @PermissionCallback private void permissionResult(PluginCall call){JSObject r=new JSObject();r.put("state",getPermissionState(call.getString("permission")).toString());call.resolve(r);}
 private File root() throws IOException { if(Build.VERSION.SDK_INT<30 || !Environment.isExternalStorageManager()) throw new IOException("Grant All Files Access on Android 11+"); return Environment.getExternalStorageDirectory().getCanonicalFile(); }
 private File safe(String path) throws IOException { File r=root(); File f=new File(r,path).getCanonicalFile(); if(!f.equals(r)&&!f.getPath().startsWith(r.getPath()+File.separator))throw new IOException("Outside shared storage"); return f; }
 private String relative(File f) throws IOException {String r=root().getPath();return f.getPath().equals(r)?"":f.getPath().substring(r.length()+1);}
 private static final int LIMIT=16*1024*1024;
 @PluginMethod public void listFiles(PluginCall c){try{File dir=safe(c.getString("path",""));File[] files=dir.listFiles();if(files==null)throw new IOException("Folder unavailable");Arrays.sort(files,(a,b)->a.getName().compareToIgnoreCase(b.getName()));JSArray items=new JSArray();for(File f:files){if(items.length()>=2000)break;try{File x=safe(relative(f));JSObject item=new JSObject();item.put("name",f.getName());item.put("path",relative(x));item.put("directory",x.isDirectory());item.put("size",x.length());items.put(item);}catch(Exception ignored){}}JSObject out=new JSObject();out.put("items",items);out.put("path",relative(dir));out.put("truncated",files.length>2000);c.resolve(out);}catch(Exception e){c.reject(e.getMessage());}}
 @PluginMethod public void makeFolder(PluginCall c){try{File f=safe(c.getString("path",""));if(!f.mkdir())throw new IOException("Cannot create folder (may already exist)");c.resolve();}catch(Exception e){c.reject(e.getMessage());}}
 @PluginMethod public void readFile(PluginCall c){try{File f=safe(c.getString("path",""));if(!f.isFile()||f.length()>LIMIT)throw new IOException("File unavailable or exceeds 16 MiB");ByteArrayOutputStream out=new ByteArrayOutputStream();try(InputStream in=new FileInputStream(f)){byte[] buf=new byte[8192];int n;while((n=in.read(buf))!=-1){if(out.size()+n>LIMIT)throw new IOException("File exceeds limit");out.write(buf,0,n);}}JSObject r=new JSObject();r.put("data",Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP));c.resolve(r);}catch(Exception e){c.reject(e.getMessage());}}
 @PluginMethod public void writeFile(PluginCall c){try{File f=safe(c.getString("path",""));String data=c.getString("data","");if(data.length()>((LIMIT+2)/3)*4)throw new IOException("File exceeds 16 MiB");byte[] bytes=Base64.decode(data,Base64.DEFAULT);if(bytes.length>LIMIT)throw new IOException("File exceeds limit");if(!f.createNewFile())throw new IOException("File already exists; choose another name");try(FileOutputStream out=new FileOutputStream(f)){out.write(bytes);}catch(Exception e){f.delete();throw e;}c.resolve();}catch(Exception e){c.reject(e.getMessage());}}
}
