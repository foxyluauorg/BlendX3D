#include <cstdlib>
#include <fstream>
// Exercises the REAL bx_jni.cpp glue (marshalling, validation, cache) through the mock JNIEnv.
#include <jni.h>
#include <cmath>
#include <cstdio>
#define P(n) Java_com_blendx3d_studio_nativecore_NativeGeometry_##n
extern "C" {
jfloatArray P(nativeEdit)(JNIEnv*, jclass, jint, jfloatArray, jfloatArray, jintArray, jfloatArray);
jbyteArray P(nativeBuildGlbTriangles)(JNIEnv*, jclass, jlong, jlong, jfloatArray, jintArray, jfloat, jfloat, jfloatArray, jboolean);
jbyteArray P(nativeBuildGlbPoly)(JNIEnv*, jclass, jlong, jlong, jfloatArray, jintArray, jintArray, jfloat, jfloatArray, jboolean);
jintArray P(nativeAnalyze)(JNIEnv*, jclass, jfloatArray, jintArray, jintArray);
jintArray P(nativeAnalyzeTriangles)(JNIEnv*, jclass, jfloatArray, jintArray, jfloat);
jbyteArray P(nativeCull)(JNIEnv*, jclass, jfloatArray, jfloatArray);
jfloatArray P(nativePick)(JNIEnv*, jclass, jfloatArray, jfloatArray, jfloatArray, jintArray);
void P(nativeCacheErase)(JNIEnv*, jclass, jlong);
void P(nativeCacheTrim)(JNIEnv*, jclass, jlong);
jlongArray P(nativeCacheStats)(JNIEnv*, jclass);
jstring P(nativeLastError)(JNIEnv*, jclass);
jboolean P(nativeHasMeshopt)(JNIEnv*, jclass);
jboolean P(nativeHasRust)(JNIEnv*, jclass);
}
static int fails = 0, runs = 0;
#define CHECK(c) do { ++runs; if (!(c)) { ++fails; std::printf("FAIL line %d: %s\n", __LINE__, #c); } } while (0)
static jfloatArray F(JNIEnv& e, std::vector<float> v) { auto a = e.NewFloatArray((jsize)v.size()); if (!v.empty()) e.SetFloatArrayRegion(a, 0, (jsize)v.size(), v.data()); return a; }
static jintArray I(JNIEnv& e, std::vector<int> v) { auto a = e.NewIntArray((jsize)v.size()); if (!v.empty()) e.SetIntArrayRegion(a, 0, (jsize)v.size(), v.data()); return a; }
static uint32_t rd32(const uint8_t* p) { return p[0] | p[1] << 8 | p[2] << 16 | (uint32_t)p[3] << 24; }
int main() {
  JNIEnv env; jclass k = nullptr;
  std::vector<float> cube = {-1,-1,-1, 1,-1,-1, 1,1,-1, -1,1,-1, -1,-1,1, 1,-1,1, 1,1,1, -1,1,1};
  std::vector<int> fs = {0,4,8,12,16,20,24}, fi = {0,3,2,1, 4,5,6,7, 0,1,5,4, 2,3,7,6, 1,2,6,5, 0,4,7,3};
  auto mat = F(env, {0.8f, 0.2f, 0.1f, 1.f, 0.f, 0.5f});
  // poly -> GLB
  auto g = P(nativeBuildGlbPoly)(&env, k, 42, 1, F(env, cube), I(env, fs), I(env, fi), 40.f, mat, JNI_TRUE);
  CHECK(g != nullptr && rd32(&g->data[0]) == 0x46546C67 && rd32(&g->data[8]) == g->data.size());
#ifdef BX_WITH_RUST
  auto face = F(env, {0,0,0,1,0,0,0,1,0});
  auto moved = P(nativeEdit)(&env,k,0,face,nullptr,nullptr,F(env,{0.5f}));
  float z = 0;
  if (moved) env.GetFloatArrayRegion(moved,2,1,&z);
  CHECK(moved && z == 0.5f);
  CHECK(!P(nativeEdit)(&env,k,13,face,face,I(env,{0,3}),F(env,{0,0,0,0,0,0,1,1,0})));
  CHECK(P(nativeEdit)(&env,k,2,F(env,std::vector<float>(18)),nullptr,nullptr,F(env,{0.5f})));
  CHECK(g && std::string(g->data.begin(), g->data.end()).find("BlendX3D Rust") != std::string::npos);
  if (g && std::getenv("BX_TEST_GLB")) {
    std::ofstream file(std::getenv("BX_TEST_GLB"), std::ios::binary);
    file.write(reinterpret_cast<const char*>(g->data.data()), g->data.size());
    CHECK(file.good());
  }
  CHECK(P(nativeBuildGlbTriangles)(&env, k, 0, 1, F(env, cube), I(env, {}), 40.f, 0.f, mat, JNI_TRUE) == nullptr);
  auto triGlb = P(nativeBuildGlbTriangles)(&env, k, 0, 1, F(env, cube), I(env, {0,1,2}), 40.f, 0.f, mat, JNI_TRUE);
  CHECK(triGlb && std::string(triGlb->data.begin(), triGlb->data.end()).find("BlendX3D Rust") != std::string::npos);
#endif
  // cache hit: same id/revision/options returns identical bytes; stats show one entry
  auto g2 = P(nativeBuildGlbPoly)(&env, k, 42, 1, F(env, cube), I(env, fs), I(env, fi), 40.f, mat, JNI_TRUE);
  CHECK(g2 && g2->data == g->data);
  auto st = P(nativeCacheStats)(&env, k); long long ent; std::memcpy(&ent, st->data.data() + 8, 8); CHECK(ent == 1);
  // different options => cache miss path still works
  CHECK(P(nativeBuildGlbPoly)(&env, k, 42, 1, F(env, cube), I(env, fs), I(env, fi), 180.f, mat, JNI_TRUE) != nullptr);
  P(nativeCacheErase)(&env, k, 42); P(nativeCacheTrim)(&env, k, 1 << 20);
  // triangle soup (null indices)
  std::vector<float> soup = {0,0,0, 1,0,0, 0,1,0};
  CHECK(P(nativeBuildGlbTriangles)(&env, k, 0, 1, F(env, soup), nullptr, 50.f, 1e-5f, mat, JNI_TRUE) != nullptr);
  // validation / error paths
  CHECK(P(nativeBuildGlbTriangles)(&env, k, 0, 1, F(env, soup), I(env, {0, 1, 9}), 50.f, 0.f, mat, JNI_TRUE) == nullptr);
  CHECK(P(nativeBuildGlbTriangles)(&env, k, 0, 1, F(env, soup), nullptr, 50.f, 0.f, F(env, {1, 2}), JNI_TRUE) == nullptr);   // short material
  CHECK(P(nativeBuildGlbTriangles)(&env, k, 0, 1, nullptr, nullptr, 50.f, 0.f, mat, JNI_TRUE) == nullptr);
  CHECK(P(nativeBuildGlbPoly)(&env, k, 0, 1, F(env, cube), I(env, {0, 4}), I(env, {0, 1, 99, 3}), 40.f, mat, JNI_TRUE) == nullptr);
  CHECK(P(nativeBuildGlbPoly)(&env, k, 0, 1, F(env, cube), I(env, {0, 3}), I(env, {0, 1, -5}), 40.f, mat, JNI_TRUE) == nullptr);   // negative index
  CHECK(P(nativeBuildGlbPoly)(&env, k, 0, 1, F(env, cube), I(env, {-1, 3}), I(env, {0, 1, 2}), 40.f, mat, JNI_TRUE) == nullptr);   // negative faceStart
  // topology
  auto t = P(nativeAnalyze)(&env, k, F(env, cube), I(env, fs), I(env, fi));
  CHECK(t != nullptr); int v[12]; std::memcpy(v, t->data.data(), 48);
  CHECK(v[0] == 8 && v[1] == 12 && v[2] == 6 && v[4] == 6 && v[9] == 2 && v[10] == 1 && v[11] == 1);
  // triangle topology from a split-vertex cube (24 verts) welds back to a closed 8-vertex solid
  std::vector<float> sp; std::vector<int> si;
  int quad[6][4] = {{0,3,2,1},{4,5,6,7},{0,1,5,4},{2,3,7,6},{1,2,6,5},{0,4,7,3}};
  for (auto& q : quad) { int b = (int)sp.size() / 3; for (int i = 0; i < 4; ++i) sp.insert(sp.end(), &cube[q[i] * 3], &cube[q[i] * 3] + 3); si.insert(si.end(), {b, b+1, b+2, b, b+2, b+3}); }
  auto ta = P(nativeAnalyzeTriangles)(&env, k, F(env, sp), I(env, si), 1e-5f);
  CHECK(ta != nullptr); std::memcpy(v, ta->data.data(), 48);
  CHECK(v[0] == 8 && v[2] == 12 && v[9] == 2 && v[10] == 1 && v[8] == 1);
  auto tb = P(nativeAnalyzeTriangles)(&env, k, F(env, sp), I(env, si), 0.f);           // unwelded: every face is its own island
  std::memcpy(v, tb->data.data(), 48); CHECK(v[0] == 24 && v[10] == 0 && v[8] == 6);
  CHECK(P(nativeAnalyzeTriangles)(&env, k, F(env, sp), I(env, {0, 1, 500}), 0.f) == nullptr);
  // culling + picking
  float vp[16] = {1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1};
  auto c = P(nativeCull)(&env, k, F(env, std::vector<float>(vp, vp + 16)), F(env, {-.5f,-.5f,-.5f,.5f,.5f,.5f, 2,2,2,3,3,3}));
  CHECK(c && c->data.size() == 2 && c->data[0] == 1 && c->data[1] == 0);
  CHECK(P(nativeCull)(&env, k, F(env, {1, 2, 3}), F(env, {0, 0, 0, 1, 1, 1})) == nullptr);
  std::vector<int> tri; { int q[] = {0,3,2, 0,2,1}; tri.assign(q, q + 6); }
  auto pk = P(nativePick)(&env, k, F(env, {0.2f, 0.2f, 5}), F(env, {0, 0, -1}), F(env, cube), I(env, tri));
  CHECK(pk != nullptr); float r[2]; std::memcpy(r, pk->data.data(), 8); CHECK(std::fabs(r[0] - 6.f) < 1e-4f);
  CHECK(P(nativePick)(&env, k, F(env, {50, 50, 5}), F(env, {0, 0, -1}), F(env, cube), I(env, tri)) == nullptr);
  CHECK(P(nativePick)(&env, k, F(env, {0, 0, 5}), F(env, {0, 0, -1}), F(env, cube), I(env, {0, 1, 77})) == nullptr);
  CHECK(P(nativeHasMeshopt)(&env, k) == JNI_FALSE);  // host build has no meshoptimizer
#ifdef BX_WITH_RUST
  CHECK(P(nativeHasRust)(&env, k) == JNI_TRUE);
  CHECK(P(nativeAnalyze)(&env, k, F(env, cube), I(env, {0, 100, 3}), I(env, {0, 1, 2})) == nullptr);
  CHECK(P(nativeAnalyzeTriangles)(&env, k, F(env, {0,0,0,1,0,0,0,1,0,1}), nullptr, 0.f) == nullptr);
#else
  CHECK(P(nativeHasRust)(&env, k) == JNI_FALSE);
#endif
  P(nativeLastError)(&env, k); CHECK(!env.lastString.empty());
  std::printf("%d JNI glue checks, %d failed\n", runs, fails);
  return fails ? 1 : 0;
}
