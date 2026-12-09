// MINIMAL host-side stand-in for <jni.h>: just the types and JNIEnv members that bx_jni.cpp uses, with the same
// signatures as the real header. Lets us compile and exercise the JNI glue on a PC. NOT a full JNI implementation.
#pragma once
#include <cstdint>
#include <cstring>
#include <string>
#include <vector>
typedef int32_t jint; typedef int64_t jlong; typedef float jfloat; typedef int8_t jbyte; typedef uint8_t jboolean; typedef jint jsize;
#define JNI_TRUE 1
#define JNI_FALSE 0
#define JNIEXPORT __attribute__((visibility("default")))
#define JNICALL
struct _jobject {}; typedef _jobject* jobject; typedef _jobject* jclass; typedef _jobject* jstring;
struct _jarr : _jobject { std::vector<uint8_t> data; size_t elem; };
typedef _jarr* jarray; typedef _jarr* jfloatArray; typedef _jarr* jintArray; typedef _jarr* jbyteArray; typedef _jarr* jlongArray;
struct JNIEnv {
  std::vector<_jarr*> owned; std::string lastString;
  ~JNIEnv() { for (auto* a : owned) delete a; }
  jsize GetArrayLength(jarray a) { return (jsize)(a->data.size() / a->elem); }
  template <typename A> A mk(size_t n, size_t elem) { auto* a = new _jarr(); a->elem = elem; a->data.resize(n * elem); owned.push_back(a); return a; }
  jfloatArray NewFloatArray(jsize n) { return mk<jfloatArray>(n, 4); }
  jintArray NewIntArray(jsize n) { return mk<jintArray>(n, 4); }
  jbyteArray NewByteArray(jsize n) { return mk<jbyteArray>(n, 1); }
  jlongArray NewLongArray(jsize n) { return mk<jlongArray>(n, 8); }
  void GetFloatArrayRegion(jfloatArray a, jsize s, jsize l, jfloat* b) { std::memcpy(b, a->data.data() + s * 4, l * 4); }
  void GetIntArrayRegion(jintArray a, jsize s, jsize l, jint* b) { std::memcpy(b, a->data.data() + s * 4, l * 4); }
  void SetFloatArrayRegion(jfloatArray a, jsize s, jsize l, const jfloat* b) { std::memcpy(a->data.data() + s * 4, b, l * 4); }
  void SetIntArrayRegion(jintArray a, jsize s, jsize l, const jint* b) { std::memcpy(a->data.data() + s * 4, b, l * 4); }
  void SetByteArrayRegion(jbyteArray a, jsize s, jsize l, const jbyte* b) { std::memcpy(a->data.data() + s, b, l); }
  void SetLongArrayRegion(jlongArray a, jsize s, jsize l, const jlong* b) { std::memcpy(a->data.data() + s * 8, b, l * 8); }
  jstring NewStringUTF(const char* s) { lastString = s; return nullptr; }
};
