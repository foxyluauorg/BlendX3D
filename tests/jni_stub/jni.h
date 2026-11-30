// Minimal host mock of the JNI surface used by jni.cpp so the glue can be compiled and run without a JDK/NDK.
#pragma once
#include <vector>
#include <cstdint>
#include <cstring>
typedef int32_t jint; typedef int32_t jsize; typedef int8_t jbyte; typedef void* jobject;
struct jarr{size_t elem;std::vector<uint8_t> raw;};
typedef jarr* jfloatArray; typedef jarr* jintArray; typedef jarr* jbyteArray;
#define JNIEXPORT
#define JNICALL
struct JNIEnv{
 jsize GetArrayLength(jarr* a){return jsize(a->raw.size()/a->elem);}
 void GetFloatArrayRegion(jfloatArray a,jsize s,jsize n,float* b){std::memcpy(b,a->raw.data()+size_t(s)*4,size_t(n)*4);}
 void GetIntArrayRegion(jintArray a,jsize s,jsize n,jint* b){std::memcpy(b,a->raw.data()+size_t(s)*4,size_t(n)*4);}
 void GetByteArrayRegion(jbyteArray a,jsize s,jsize n,jbyte* b){std::memcpy(b,a->raw.data()+s,size_t(n));}
 bool ExceptionCheck(){return false;}
 jfloatArray NewFloatArray(jsize n){return new jarr{4,std::vector<uint8_t>(size_t(n)*4)};}
 jbyteArray NewByteArray(jsize n){return new jarr{1,std::vector<uint8_t>(size_t(n))};}
 void SetFloatArrayRegion(jfloatArray a,jsize s,jsize n,const float* b){std::memcpy(a->raw.data()+size_t(s)*4,b,size_t(n)*4);}
 void SetByteArrayRegion(jbyteArray a,jsize s,jsize n,const jbyte* b){std::memcpy(a->raw.data()+s,b,size_t(n));}
};
