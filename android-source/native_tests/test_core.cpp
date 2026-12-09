#include "../app/src/main/cpp/bxcore.hpp"
#include <cassert>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <thread>
using namespace bx;
static int fails = 0, runs = 0;
#define CHECK(c) do { ++runs; if (!(c)) { ++fails; std::printf("FAIL %s:%d  %s\n", __FILE__, __LINE__, #c); } } while (0)

static PolyMesh cubeQuads() {
  PolyMesh m;
  float v[] = {-1,-1,-1, 1,-1,-1, 1,1,-1, -1,1,-1, -1,-1,1, 1,-1,1, 1,1,1, -1,1,1};
  m.pos.assign(v, v + 24);
  uint32_t f[][4] = {{0,3,2,1},{4,5,6,7},{0,1,5,4},{2,3,7,6},{1,2,6,5},{0,4,7,3}};
  m.faceStart.push_back(0);
  for (auto& q : f) { for (int i = 0; i < 4; ++i) m.faceIdx.push_back(q[i]); m.faceStart.push_back((uint32_t)m.faceIdx.size()); }
  return m;
}
static double triArea(const PolyMesh& m, const std::vector<uint32_t>& t) {
  double s = 0;
  for (size_t i = 0; i < t.size(); i += 3) {
    const float *a = &m.pos[t[i]*3], *b = &m.pos[t[i+1]*3], *c = &m.pos[t[i+2]*3];
    double e1[3] = {b[0]-a[0], b[1]-a[1], b[2]-a[2]}, e2[3] = {c[0]-a[0], c[1]-a[1], c[2]-a[2]};
    double n[3] = {e1[1]*e2[2]-e1[2]*e2[1], e1[2]*e2[0]-e1[0]*e2[2], e1[0]*e2[1]-e1[1]*e2[0]};
    s += 0.5 * std::sqrt(n[0]*n[0] + n[1]*n[1] + n[2]*n[2]);
  }
  return s;
}

static void testTopology() {
  PolyMesh c = cubeQuads();
  HalfEdgeMesh he; std::string err;
  CHECK(he.build(c, &err));
  TopologyInfo t = he.info();
  CHECK(t.vertices == 8 && t.edges == 12 && t.faces == 6 && t.quads == 6);
  CHECK(t.euler == 2 && t.closed && t.manifold && t.components == 1 && t.boundaryEdges == 0);
  CHECK(he.faceNeighbors(0).size() == 4);
  // open: drop one face
  PolyMesh o = c; o.faceStart.pop_back(); o.faceIdx.resize(20);
  HalfEdgeMesh h2; CHECK(h2.build(o)); CHECK(!h2.info().closed && h2.info().boundaryEdges == 4);
  // non-manifold: three faces on one edge
  PolyMesh n; n.pos = {0,0,0, 1,0,0, 0,1,0, 0,-1,0, 0,0,1};
  n.faceStart = {0,3,6,9}; n.faceIdx = {0,1,2, 1,0,3, 0,1,4};
  HalfEdgeMesh h3; CHECK(h3.build(n)); CHECK(h3.info().nonManifoldEdges == 1 && !h3.info().manifold);
  // two components
  PolyMesh two = c; size_t base = two.vertexCount();
  for (size_t i = 0; i < 24; ++i) two.pos.push_back(c.pos[i] + 5.f);
  for (size_t f = 0; f < 6; ++f) { for (uint32_t i = c.faceStart[f]; i < c.faceStart[f+1]; ++i) two.faceIdx.push_back(c.faceIdx[i] + (uint32_t)base); two.faceStart.push_back((uint32_t)two.faceIdx.size()); }
  HalfEdgeMesh h4; CHECK(h4.build(two)); CHECK(h4.info().components == 2 && h4.info().euler == 4);
  // N-gon counted
  PolyMesh p; p.pos = {0,0,0, 1,0,0, 1.5f,1,0, 0.5f,1.6f,0, -0.5f,1,0}; p.faceStart = {0,5}; p.faceIdx = {0,1,2,3,4};
  HalfEdgeMesh h5; CHECK(h5.build(p)); CHECK(h5.info().ngons == 1 && h5.info().boundaryEdges == 5);
}
static void testValidation() {
  std::string e;
  PolyMesh bad; bad.pos = {0,0,0, 1,0,0, 0,1,0}; bad.faceStart = {0,3}; bad.faceIdx = {0,1,7};
  CHECK(!validate(bad, &e)); CHECK(e.find("out of range") != std::string::npos);
  bad.faceIdx = {0,1,1}; CHECK(!validate(bad, &e));
  bad.faceStart = {0,2}; bad.faceIdx = {0,1}; CHECK(!validate(bad, &e));
  PolyMesh ok = cubeQuads(); CHECK(validate(ok, &e));
}
static void testTriangulate() {
  PolyMesh c = cubeQuads(); std::vector<uint32_t> tf;
  auto t = triangulate(c, &tf);
  CHECK(t.size() == 36 && tf.size() == 12);
  CHECK(std::fabs(triArea(c, t) - 24.0) < 1e-4);
  // concave L-shaped hexagon, area 3
  PolyMesh l; l.pos = {0,0,0, 2,0,0, 2,1,0, 1,1,0, 1,2,0, 0,2,0};
  l.faceStart = {0,6}; l.faceIdx = {0,1,2,3,4,5};
  auto tl = triangulate(l); CHECK(tl.size() == 12); CHECK(std::fabs(triArea(l, tl) - 3.0) < 1e-6);
  // winding preserved (CCW => +Z normals)
  for (size_t i = 0; i < tl.size(); i += 3) {
    const float *a = &l.pos[tl[i]*3], *b = &l.pos[tl[i+1]*3], *cc = &l.pos[tl[i+2]*3];
    CHECK((b[0]-a[0])*(cc[1]-a[1]) - (b[1]-a[1])*(cc[0]-a[0]) > 0);
  }
  // clockwise polygon in a vertical plane keeps its own winding
  PolyMesh w; w.pos = {0,0,0, 0,1,0, 0,1,1, 0,0,1, -0.2f,0.5f,0.5f}; w.faceStart = {0,5}; w.faceIdx = {0,1,2,4,3};
  auto tw = triangulate(w); CHECK(tw.size() == 9);
  // concave quad (dart) must not produce an overlapping triangle
  PolyMesh d; d.pos = {0,0,0, 2,-1,0, 1,0,0, 2,1,0}; d.faceStart = {0,4}; d.faceIdx = {0,1,2,3};
  auto td = triangulate(d); CHECK(td.size() == 6); CHECK(std::fabs(triArea(d, td) - 1.0) < 1e-6);
  // 200-gon
  PolyMesh g; g.faceStart = {0, 200};
  for (int i = 0; i < 200; ++i) { double a = i * 6.283185307 / 200; g.pos.push_back((float)std::cos(a)); g.pos.push_back((float)std::sin(a)); g.pos.push_back(0); g.faceIdx.push_back(i); }
  auto tg = triangulate(g); CHECK(tg.size() == 198 * 3); CHECK(std::fabs(triArea(g, tg) - 3.14143) < 2e-3);
}
static void testWeldAndNormals() {
  std::vector<float> p = {0,0,0, 0.000001f,0,0, 1,0,0, 1,0.000001f,0.0f};
  auto r = weld(p, 1e-4f); CHECK(p.size() == 6 && r[0] == r[1] && r[2] == r[3] && r[0] != r[2]);
  // cube from quads: flat => 24 verts, smooth(180) => 8 verts, 40deg crease => 24
  PolyMesh c = cubeQuads(); auto t = triangulate(c);
  auto flat = buildRender(c.pos, t, 0.f); CHECK(flat.pos.size()/3 == 24 && flat.idx.size() == 36);
  auto crease = buildRender(c.pos, t, 40.f); CHECK(crease.pos.size()/3 == 24);
  auto smooth = buildRender(c.pos, t, 180.f); CHECK(smooth.pos.size()/3 == 8);
  for (size_t i = 0; i < smooth.nrm.size(); i += 3) {
    double l = std::sqrt(smooth.nrm[i]*smooth.nrm[i] + smooth.nrm[i+1]*smooth.nrm[i+1] + smooth.nrm[i+2]*smooth.nrm[i+2]);
    CHECK(std::fabs(l - 1.0) < 1e-4);
    CHECK(std::fabs(std::fabs(smooth.nrm[i]) - 0.57735) < 1e-3);  // corner normal of a cube
  }
  // outward normals for CCW-from-outside quads
  for (size_t i = 0; i < flat.pos.size(); i += 3) CHECK(flat.pos[i]*flat.nrm[i] + flat.pos[i+1]*flat.nrm[i+1] + flat.pos[i+2]*flat.nrm[i+2] > 0);
  CHECK(flat.box.valid && flat.box.mn[0] == -1 && flat.box.mx[2] == 1);
  CHECK(std::fabs(flat.sphere[3] - std::sqrt(3.0)) < 1e-4);
  // degenerate triangles dropped
  std::vector<float> dp = {0,0,0, 1,0,0, 2,0,0, 0,1,0}; std::vector<uint32_t> di = {0,1,2, 0,1,3};
  auto dr = buildRender(dp, di, 40.f); CHECK(dr.idx.size() == 3);
}
static void testOptimize() {
  PolyMesh c = cubeQuads(); auto t = triangulate(c);
  auto rb = buildRender(c.pos, t, 180.f);
  std::vector<float> beforeP = rb.pos; auto beforeI = rb.idx;
  optimize(rb);
  CHECK(rb.idx.size() == beforeI.size() && rb.pos.size() == beforeP.size());
  // geometry identical after remap: every triangle's vertex positions as a multiset unchanged
  auto sig = [](const RenderBuffers& r) { double s = 0; for (size_t i = 0; i < r.idx.size(); ++i) for (int k = 0; k < 3; ++k) s += r.pos[r.idx[i]*3+k] * (1 + (i % 3)) * 0.37; return s; };
  RenderBuffers orig; orig.pos = beforeP; orig.idx = beforeI;
  CHECK(std::fabs(sig(rb) - sig(orig)) < 1e-3);
  for (auto i : rb.idx) CHECK(i < rb.pos.size()/3);
}
static void testCullPickBounds() {
  // perspective-ish VP: simple orthographic [-1,1] cube frustum (identity)
  float vp[16] = {1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1};
  float bx[18] = {-0.5f,-0.5f,-0.5f, 0.5f,0.5f,0.5f,   2,2,2, 3,3,3,   0.9f,0,0, 1.5f,1,1};
  uint8_t out[3] = {9,9,9}; cullAabbs(vp, bx, 3, out);
  CHECK(out[0] == 1 && out[1] == 0 && out[2] == 1);
  // large parallel path
  std::vector<float> many; for (int i = 0; i < 50000; ++i) { float x = (i % 2) ? 0.f : 5.f; many.insert(many.end(), {x,0,0, x+0.1f,0.1f,0.1f}); }
  std::vector<uint8_t> o2(50000); cullAabbs(vp, many.data(), 50000, o2.data());
  bool okp = true; for (int i = 0; i < 50000; ++i) if (o2[i] != ((i % 2) ? 1 : 0)) okp = false; CHECK(okp);
  PolyMesh c = cubeQuads(); auto t = triangulate(c);
  float o[3] = {0,0,5}, d[3] = {0,0,-1}, tt; uint32_t tri;
  CHECK(rayMesh(o, d, c.pos.data(), t.data(), t.size()/3, &tt, &tri)); CHECK(std::fabs(tt - 4.f) < 1e-5);
  float o2b[3] = {5,5,5}; CHECK(!rayMesh(o2b, d, c.pos.data(), t.data(), t.size()/3, &tt, &tri));
  Aabb b = computeAabb(c.pos.data(), 8); float tb; CHECK(rayAabb(o, d, b, &tb) && std::fabs(tb - 4.f) < 1e-5);
  float tm[16] = {1,0,0,0, 0,1,0,0, 0,0,1,0, 10,0,0,1}; Aabb w; transformAabb(tm, b, w);
  CHECK(w.mn[0] == 9 && w.mx[0] == 11 && w.mn[1] == -1);
}
static uint32_t rd32(const uint8_t* p) { return p[0] | p[1] << 8 | p[2] << 16 | (uint32_t)p[3] << 24; }
static void testGlb() {
  PolyMesh c = cubeQuads(); BuildOptions o; o.creaseDeg = 40; o.material.rgba[0] = 0.25f; o.material.metallic = 0.5f;
  std::vector<uint8_t> glb; BuildStats st; std::string err;
  CHECK(buildGlbFromPoly(c, o, glb, &st, &err));
  CHECK(glb.size() > 100 && rd32(&glb[0]) == 0x46546C67 && rd32(&glb[4]) == 2 && rd32(&glb[8]) == glb.size());
  uint32_t jl = rd32(&glb[12]); CHECK(rd32(&glb[16]) == 0x4E4F534A && jl % 4 == 0);
  std::string json((const char*)&glb[20], jl);
  CHECK(json.find("\"POSITION\":0") != std::string::npos && json.find("\"count\":24") != std::string::npos);
  CHECK(json.find("\"count\":36") != std::string::npos && json.find("5123") != std::string::npos);
  CHECK(json.find("0.25") != std::string::npos && json.find("\"metallicFactor\":0.5") != std::string::npos);
  size_t bo = 20 + jl; CHECK(rd32(&glb[bo + 4]) == 0x004E4942 && bo + 8 + rd32(&glb[bo]) == glb.size());
  CHECK(st.vertices == 24 && st.triangles == 12 && st.bytes == glb.size());
  // soup path (non-indexed, split cube) welds and smooths
  auto tri = triangulate(c); std::vector<float> soup; for (auto i : tri) soup.insert(soup.end(), &c.pos[i*3], &c.pos[i*3] + 3);
  BuildOptions s; s.creaseDeg = 180; std::vector<uint8_t> g2; CHECK(buildGlbFromTriangles(soup.data(), soup.size()/3, nullptr, 0, s, g2, &st, &err));
  CHECK(st.vertices == 8 && st.triangles == 12);
  // errors
  CHECK(!buildGlbFromTriangles(soup.data(), 4, nullptr, 0, s, g2, nullptr, &err));
  uint32_t badIdx[3] = {0, 1, 99}; CHECK(!buildGlbFromTriangles(c.pos.data(), 8, badIdx, 3, s, g2, nullptr, &err) && err == "index out of range");
  CHECK(!buildGlbFromTriangles(nullptr, 0, nullptr, 0, s, g2, nullptr, &err));
  // large indices -> u32
  std::vector<float> big; std::vector<uint32_t> bi; const int N = 70000;
  for (int i = 0; i < N; ++i) { big.insert(big.end(), {(float)i, (float)(i % 7), (float)(((long long)i * i) % 13)}); }
  for (int i = 0; i + 2 < N; i += 3) bi.insert(bi.end(), {(uint32_t)i, (uint32_t)i + 1, (uint32_t)i + 2});
  BuildOptions f; f.creaseDeg = 0; f.optimize = false; std::vector<uint8_t> g3;
  CHECK(buildGlbFromTriangles(big.data(), N, bi.data(), bi.size(), f, g3, &st, &err));
  { uint32_t jl3 = rd32(&g3[12]); std::string j3((const char*)&g3[20], jl3); CHECK(j3.find("5125") != std::string::npos); }
}
static void testCache() {
  MeshCache c(1000);
  c.put(1, 1, std::vector<uint8_t>(400)); c.put(2, 1, std::vector<uint8_t>(400));
  CHECK(c.entries() == 2 && c.bytes() == 800);
  CHECK(c.get(1, 1) != nullptr); CHECK(c.get(1, 2) == nullptr);   // revision mismatch
  c.put(3, 1, std::vector<uint8_t>(400));                          // evicts LRU (id 2, since 1 was touched)
  CHECK(c.get(2, 1) == nullptr && c.get(1, 1) && c.get(3, 1));
  c.put(1, 2, std::vector<uint8_t>(100)); CHECK(c.get(1, 2) && c.bytes() == 500);
  c.erase(3); CHECK(c.bytes() == 100); c.setBudget(50); CHECK(c.entries() == 0); c.clear();
  // concurrent use
  MeshCache cc(1 << 20); std::vector<std::thread> th;
  for (int t = 0; t < 4; ++t) th.emplace_back([&, t] { for (int i = 0; i < 2000; ++i) { cc.put(t * 1000 + i % 50, i, std::vector<uint8_t>(64)); cc.get(i % 50, i); } });
  for (auto& x : th) { x.join(); }
  CHECK(cc.bytes() <= (1 << 20));
}
static void testPerf() {
  // 250k-quad grid: topology + triangulate + GLB must stay well under a few seconds on a host
  const int G = 500; PolyMesh m;
  for (int y = 0; y <= G; ++y) for (int x = 0; x <= G; ++x) m.pos.insert(m.pos.end(), {(float)x, (float)y, std::sin(x * 0.05f) * std::cos(y * 0.05f)});
  m.faceStart.push_back(0);
  for (int y = 0; y < G; ++y) for (int x = 0; x < G; ++x) { uint32_t a = y * (G + 1) + x; m.faceIdx.insert(m.faceIdx.end(), {a, a + 1, a + G + 2, a + G + 1}); m.faceStart.push_back((uint32_t)m.faceIdx.size()); }
  HalfEdgeMesh he; CHECK(he.build(m)); CHECK(he.info().boundaryEdges == (uint32_t)(4 * G) && he.info().euler == 1);
  BuildOptions o; std::vector<uint8_t> g; BuildStats st; std::string e;
  CHECK(buildGlbFromPoly(m, o, g, &st, &e)); CHECK(st.triangles == 2u * G * G);
  std::printf("perf: %u verts, %u tris, GLB %u bytes, build %.1f ms (meshopt=%d)\n", st.vertices, st.triangles, st.bytes, st.ms, (int)st.usedMeshopt);
}
static void testAnalyzeTriangles() {
  PolyMesh c = cubeQuads(); auto t = triangulate(c); TopologyInfo ti; std::string e;
  CHECK(analyzeTriangles(c.pos.data(), 8, t.data(), t.size(), 1e-6f, &ti, &e));
  CHECK(ti.faces == 12 && ti.vertices == 8 && ti.edges == 18 && ti.euler == 2 && ti.closed);
  uint32_t bad[3] = {0, 1, 9}; CHECK(!analyzeTriangles(c.pos.data(), 8, bad, 3, 0, &ti, &e));
  float dup[9] = {0,0,0, 0,0,0, 1,0,0}; CHECK(analyzeTriangles(dup, 3, nullptr, 0, 1e-4f, &ti, &e) && ti.faces == 0);  // collapsed by weld
}
int main() {
  testValidation(); testTopology(); testTriangulate(); testWeldAndNormals(); testOptimize();
  testCullPickBounds(); testGlb(); testCache(); testAnalyzeTriangles(); testPerf();
  std::printf("%d checks, %d failed\n", runs, fails);
  return fails ? 1 : 0;
}
