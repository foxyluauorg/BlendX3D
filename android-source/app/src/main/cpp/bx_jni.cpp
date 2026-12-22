// JNI bindings for bxcore. Kotlin side: com.blendx3d.studio.nativecore.NativeGeometry
#include <jni.h>

#include <cstring>
#include <string>
#include <vector>

#include "bxcore.hpp"
#ifdef BX_WITH_RUST
#include "bx_rust.h"
#ifdef BX_WITH_MESHOPT
#include <meshoptimizer.h>
#endif
#endif

namespace {
bx::MeshCache gCache(96u << 20);
thread_local std::string gLastError;

template <typename T, typename A, void (JNIEnv::*Get)(A, jsize, jsize, T*)>
bool readArray(JNIEnv* env, A arr, std::vector<T>& out) {
  if (!arr) return false;
  jsize n = env->GetArrayLength(arr);
  out.resize((size_t)n);
  if (n) (env->*Get)(arr, 0, n, out.data());
  return true;
}
bool readF(JNIEnv* e, jfloatArray a, std::vector<float>& o) { return readArray<jfloat, jfloatArray, &JNIEnv::GetFloatArrayRegion>(e, a, o); }
bool readI(JNIEnv* e, jintArray a, std::vector<int32_t>& o) { return readArray<jint, jintArray, &JNIEnv::GetIntArrayRegion>(e, a, o); }

uint64_t fnv(uint64_t h, const void* p, size_t n) {
  const uint8_t* b = (const uint8_t*)p;
  for (size_t i = 0; i < n; ++i) { h ^= b[i]; h *= 1099511628211ull; }
  return h;
}
bool readMaterial(JNIEnv* env, jfloatArray arr, bx::Material& m) {
  std::vector<float> v;
  if (!readF(env, arr, v) || v.size() < 6) return false;
  std::memcpy(m.rgba, v.data(), 4 * sizeof(float));
  m.metallic = v[4]; m.roughness = v[5];
  return true;
}
jbyteArray toJava(JNIEnv* env, const std::vector<uint8_t>& d) {
  jbyteArray out = env->NewByteArray((jsize)d.size());
  if (out) env->SetByteArrayRegion(out, 0, (jsize)d.size(), (const jbyte*)d.data());
  return out;
}
uint64_t cacheRev(uint64_t revision, const bx::BuildOptions& o) {
  uint64_t h = 1469598103934665603ull ^ revision;
  h = fnv(h, &o.creaseDeg, 4); h = fnv(h, &o.weldEps, 4); h = fnv(h, &o.optimize, 1); h = fnv(h, &o.material, sizeof o.material);
  return h;
}
#ifdef BX_WITH_RUST
bool rustGlb(const std::vector<float>& p, const std::vector<int32_t>& starts,
             const std::vector<int32_t>& indices, int mode, const bx::BuildOptions& opt,
             std::vector<uint8_t>& out) {
  const auto& m = opt.material;
  const float mat[] = {m.rgba[0], m.rgba[1], m.rgba[2], m.rgba[3], m.metallic, m.roughness};
  BxOptimize reorder = nullptr;
#ifdef BX_WITH_MESHOPT
  if (opt.optimize) reorder = [](uint32_t* t, size_t n, size_t vertices) {
    meshopt_optimizeVertexCache(t, t, n, vertices);
  };
#endif
  auto emit = [](void* ctx, const uint8_t* data, size_t len, int32_t ok) {
    if (ok) static_cast<std::vector<uint8_t>*>(ctx)->assign(data, data + len);
    else gLastError.assign(reinterpret_cast<const char*>(data), len);
  };
  return bxrust_glb(p.data(), p.size(), reinterpret_cast<const uint32_t*>(starts.data()),
      starts.size(), reinterpret_cast<const uint32_t*>(indices.data()), indices.size(),
      mode, opt.creaseDeg, opt.weldEps, mat, reorder, &out, emit);
}
#endif
}  // namespace

extern "C" {

JNIEXPORT jbyteArray JNICALL Java_com_blendx3d_studio_nativecore_NativeGeometry_nativeBuildGlbTriangles(
    JNIEnv* env, jclass, jlong id, jlong revision, jfloatArray positions, jintArray indices, jfloat crease, jfloat weldEps,
    jfloatArray material, jboolean optimize) {
  std::vector<float> pos; std::vector<int32_t> idx;
  bx::BuildOptions opt; opt.creaseDeg = crease; opt.weldEps = weldEps; opt.optimize = optimize;
  if (!readF(env, positions, pos) || !readMaterial(env, material, opt.material)) { gLastError = "bad arguments"; return nullptr; }
  bool hasIdx = readI(env, indices, idx);
  uint64_t rk = cacheRev((uint64_t)revision, opt);
  if (id != 0) if (auto hit = gCache.get((uint64_t)id, rk)) return toJava(env, *hit);
  std::vector<uint8_t> glb;
#ifdef BX_WITH_RUST
  if (!rustGlb(pos, {}, idx, hasIdx ? 1 : 0, opt, glb)) return nullptr;
#else
  std::string err;
  bool ok = bx::buildGlbFromTriangles(pos.data(), pos.size() / 3, hasIdx ? (const uint32_t*)idx.data() : nullptr,
                                      hasIdx ? idx.size() : 0, opt, glb, nullptr, &err);
  if (!ok) { gLastError = err; return nullptr; }
#endif
  jbyteArray out = toJava(env, glb);
  if (id != 0) gCache.put((uint64_t)id, rk, std::move(glb));
  return out;
}

JNIEXPORT jbyteArray JNICALL Java_com_blendx3d_studio_nativecore_NativeGeometry_nativeBuildGlbPoly(
    JNIEnv* env, jclass, jlong id, jlong revision, jfloatArray positions, jintArray faceStart, jintArray faceIdx, jfloat crease,
    jfloatArray material, jboolean optimize) {
  bx::PolyMesh m; std::vector<int32_t> fs, fi;
  bx::BuildOptions opt; opt.creaseDeg = crease; opt.optimize = optimize;
  if (!readF(env, positions, m.pos) || !readI(env, faceStart, fs) || !readI(env, faceIdx, fi) || !readMaterial(env, material, opt.material)) {
    gLastError = "bad arguments"; return nullptr;
  }
  for (int32_t v : fs) if (v < 0) { gLastError = "negative faceStart"; return nullptr; }
  for (int32_t v : fi) if (v < 0) { gLastError = "negative face index"; return nullptr; }
  uint64_t rk = cacheRev((uint64_t)revision, opt) ^ 0x504f4c59ULL;
  if (id != 0) if (auto hit = gCache.get((uint64_t)id, rk)) return toJava(env, *hit);
  std::vector<uint8_t> glb;
#ifdef BX_WITH_RUST
  if (!rustGlb(m.pos, fs, fi, 2, opt, glb)) return nullptr;
#else
  m.faceStart.assign(fs.begin(), fs.end()); m.faceIdx.assign(fi.begin(), fi.end());
  std::string err;
  if (!bx::buildGlbFromPoly(m, opt, glb, nullptr, &err)) { gLastError = err; return nullptr; }
#endif
  jbyteArray out = toJava(env, glb);
  if (id != 0) gCache.put((uint64_t)id, rk, std::move(glb));
  return out;
}

JNIEXPORT jintArray JNICALL Java_com_blendx3d_studio_nativecore_NativeGeometry_nativeAnalyze(
    JNIEnv* env, jclass, jfloatArray positions, jintArray faceStart, jintArray faceIdx) {
  bx::PolyMesh m; std::vector<int32_t> fs, fi;
  if (!readF(env, positions, m.pos) || !readI(env, faceStart, fs) || !readI(env, faceIdx, fi)) { gLastError = "bad arguments"; return nullptr; }
  for (int32_t v : fs) if (v < 0) { gLastError = "negative faceStart"; return nullptr; }
  for (int32_t v : fi) if (v < 0) { gLastError = "negative face index"; return nullptr; }
  m.faceStart.assign(fs.begin(), fs.end()); m.faceIdx.assign(fi.begin(), fi.end());
#ifdef BX_WITH_RUST
  jint v[12];
  if (!bxrust_analyze_poly(m.pos.data(), m.pos.size(), m.faceStart.data(), m.faceStart.size(),
                           m.faceIdx.data(), m.faceIdx.size(), v)) {
    gLastError = "Rust: invalid polygon mesh"; return nullptr;
  }
#else
  bx::HalfEdgeMesh he; std::string err;
  if (!he.build(m, &err)) { gLastError = err; return nullptr; }
  bx::TopologyInfo t = he.info();
  jint v[12] = {(jint)t.vertices, (jint)t.edges, (jint)t.faces, (jint)t.triangles, (jint)t.quads, (jint)t.ngons,
                (jint)t.boundaryEdges, (jint)t.nonManifoldEdges, (jint)t.components, t.euler, t.closed ? 1 : 0, t.manifold ? 1 : 0};
#endif
  jintArray out = env->NewIntArray(12);
  if (out) env->SetIntArrayRegion(out, 0, 12, v);
  return out;
}

JNIEXPORT jintArray JNICALL Java_com_blendx3d_studio_nativecore_NativeGeometry_nativeAnalyzeTriangles(
    JNIEnv* env, jclass, jfloatArray positions, jintArray indices, jfloat weldEps) {
  std::vector<float> p; std::vector<int32_t> ix;
  if (!readF(env, positions, p)) { gLastError = "bad arguments"; return nullptr; }
  bool hasIdx = readI(env, indices, ix);
  for (int32_t v : ix) if (v < 0) { gLastError = "negative index"; return nullptr; }
#ifdef BX_WITH_RUST
  jint v[12];
  if (!bxrust_analyze_triangles(p.data(), p.size(), reinterpret_cast<const uint32_t*>(ix.data()), ix.size(),
                                hasIdx ? 1 : 0, weldEps, v)) {
    gLastError = "Rust: invalid triangle mesh"; return nullptr;
  }
#else
  bx::TopologyInfo t; std::string err;
  if (!bx::analyzeTriangles(p.data(), p.size() / 3, hasIdx ? (const uint32_t*)ix.data() : nullptr, hasIdx ? ix.size() : 0, weldEps, &t, &err)) {
    gLastError = err; return nullptr;
  }
  jint v[12] = {(jint)t.vertices, (jint)t.edges, (jint)t.faces, (jint)t.triangles, (jint)t.quads, (jint)t.ngons,
                (jint)t.boundaryEdges, (jint)t.nonManifoldEdges, (jint)t.components, t.euler, t.closed ? 1 : 0, t.manifold ? 1 : 0};
#endif
  jintArray out = env->NewIntArray(12);
  if (out) env->SetIntArrayRegion(out, 0, 12, v);
  return out;
}

JNIEXPORT jbyteArray JNICALL Java_com_blendx3d_studio_nativecore_NativeGeometry_nativeCull(
    JNIEnv* env, jclass, jfloatArray vp, jfloatArray aabbs) {
  std::vector<float> m, b;
  if (!readF(env, vp, m) || m.size() != 16 || !readF(env, aabbs, b) || b.size() % 6) { gLastError = "bad cull arguments"; return nullptr; }
  std::vector<uint8_t> out(b.size() / 6);
#ifdef BX_WITH_RUST
  if (!bxrust_cull(m.data(), b.data(), b.size(), out.data())) {
    gLastError = "Rust: invalid frustum or bounds"; return nullptr;
  }
#else
  bx::cullAabbs(m.data(), b.data(), out.size(), out.data());
#endif
  return toJava(env, out);
}

JNIEXPORT jfloatArray JNICALL Java_com_blendx3d_studio_nativecore_NativeGeometry_nativePick(
    JNIEnv* env, jclass, jfloatArray origin, jfloatArray dir, jfloatArray positions, jintArray indices) {
  std::vector<float> o, d, p; std::vector<int32_t> ix;
  if (!readF(env, origin, o) || o.size() != 3 || !readF(env, dir, d) || d.size() != 3 || !readF(env, positions, p) || !readI(env, indices, ix) || ix.size() % 3) {
    gLastError = "bad pick arguments"; return nullptr;
  }
  for (int32_t v : ix) if (v < 0 || (size_t)v >= p.size() / 3) { gLastError = "pick index out of range"; return nullptr; }
  float t; uint32_t tri;
#ifdef BX_WITH_RUST
  const int status = bxrust_pick(o.data(), d.data(), p.data(), p.size(),
                                reinterpret_cast<const uint32_t*>(ix.data()), ix.size(), &t, &tri);
  if (status == 0) gLastError = "Rust: invalid ray mesh";
  if (status != 1) return nullptr;
#else
  if (!bx::rayMesh(o.data(), d.data(), p.data(), (const uint32_t*)ix.data(), ix.size() / 3, &t, &tri)) return nullptr;
#endif
  jfloat r[2] = {t, (jfloat)tri};
  jfloatArray out = env->NewFloatArray(2);
  if (out) env->SetFloatArrayRegion(out, 0, 2, r);
  return out;
}

JNIEXPORT void JNICALL Java_com_blendx3d_studio_nativecore_NativeGeometry_nativeCacheErase(JNIEnv*, jclass, jlong id) { gCache.erase((uint64_t)id); }
JNIEXPORT void JNICALL Java_com_blendx3d_studio_nativecore_NativeGeometry_nativeCacheTrim(JNIEnv*, jclass, jlong bytes) { gCache.setBudget((size_t)bytes); }
JNIEXPORT jlongArray JNICALL Java_com_blendx3d_studio_nativecore_NativeGeometry_nativeCacheStats(JNIEnv* env, jclass) {
  jlong v[2] = {(jlong)gCache.bytes(), (jlong)gCache.entries()};
  jlongArray out = env->NewLongArray(2);
  if (out) env->SetLongArrayRegion(out, 0, 2, v);
  return out;
}
JNIEXPORT jstring JNICALL Java_com_blendx3d_studio_nativecore_NativeGeometry_nativeLastError(JNIEnv* env, jclass) { return env->NewStringUTF(gLastError.c_str()); }
JNIEXPORT jboolean JNICALL Java_com_blendx3d_studio_nativecore_NativeGeometry_nativeHasRust(JNIEnv*, jclass) {
#ifdef BX_WITH_RUST
  return JNI_TRUE;
#else
  return JNI_FALSE;
#endif
}
JNIEXPORT jboolean JNICALL Java_com_blendx3d_studio_nativecore_NativeGeometry_nativeHasMeshopt(JNIEnv*, jclass) {
#ifdef BX_WITH_MESHOPT
  return JNI_TRUE;
#else
  return JNI_FALSE;
#endif
}

}  // extern "C"

#ifdef BX_WITH_RUST
extern "C" JNIEXPORT jfloatArray JNICALL Java_com_blendx3d_studio_nativecore_NativeGeometry_nativeEdit(
    JNIEnv* env, jclass, jint op, jfloatArray input, jfloatArray normals, jintArray edges, jfloatArray args) {
  std::vector<float> p, n, a;
  std::vector<int32_t> e;
  if (!readF(env, input, p) || !readF(env, args, a)) return nullptr;
  if (normals) readF(env, normals, n);
  if (edges) readI(env, edges, e);
  std::vector<float> result(op == 2 ? 9 : p.size());
  if (!bxrust_edit(op, p.data(), p.size(), n.data(), n.size(),
      reinterpret_cast<const uint32_t*>(e.data()), e.size(), a.data(), a.size(),
      result.data(), result.size())) return nullptr;
  auto output = env->NewFloatArray(static_cast<jsize>(result.size()));
  if (output && !result.empty()) env->SetFloatArrayRegion(output, 0, static_cast<jsize>(result.size()), result.data());
  return output;
}
#endif
