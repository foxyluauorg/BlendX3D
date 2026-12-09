// BlendX3D native geometry core. Pure C++17, no Android/JNI dependency (host-testable).
#pragma once
#include <cstddef>
#include <cstdint>
#include <functional>
#include <list>
#include <memory>
#include <mutex>
#include <string>
#include <unordered_map>
#include <vector>

namespace bx {

// ---- data types -----------------------------------------------------------
// Polygon mesh: faces of any size (tri, quad, N-gon). faceStart has faceCount+1 entries.
struct PolyMesh {
  std::vector<float> pos;            // xyz per vertex
  std::vector<uint32_t> faceStart;   // offsets into faceIdx
  std::vector<uint32_t> faceIdx;     // vertex indices
  size_t vertexCount() const { return pos.size() / 3; }
  size_t faceCount() const { return faceStart.empty() ? 0 : faceStart.size() - 1; }
};

struct Aabb { float mn[3]{0, 0, 0}; float mx[3]{0, 0, 0}; bool valid = false; };

struct RenderBuffers {
  std::vector<float> pos, nrm;
  std::vector<uint32_t> idx;
  Aabb box;
  float sphere[4]{0, 0, 0, 0};  // center xyz, radius
};

struct TopologyInfo {
  uint32_t vertices = 0, edges = 0, faces = 0, triangles = 0, quads = 0, ngons = 0;
  uint32_t boundaryEdges = 0, nonManifoldEdges = 0, components = 0;
  int euler = 0;
  bool closed = false, manifold = true;
};

struct Material { float rgba[4]{0.8f, 0.8f, 0.8f, 1.f}; float metallic = 0.f, roughness = 0.6f; };

struct BuildOptions {
  float creaseDeg = 40.f;     // <=0 flat, >=180 fully smooth
  float weldEps = 0.f;        // >0 welds coincident vertices first
  bool optimize = true;       // vertex cache / fetch optimisation
  Material material;
};
struct BuildStats { uint32_t vertices = 0, triangles = 0, bytes = 0; double ms = 0; bool usedMeshopt = false; };

// ---- half-edge topology ---------------------------------------------------
class HalfEdgeMesh {
 public:
  // Returns false only for invalid input (index out of range, degenerate face). Non-manifold
  // input still builds; offending edges are counted in nonManifoldEdges().
  bool build(const PolyMesh& m, std::string* err = nullptr);
  size_t halfEdgeCount() const { return next_.size(); }
  int32_t next(size_t h) const { return next_[h]; }
  int32_t twin(size_t h) const { return twin_[h]; }
  uint32_t origin(size_t h) const { return org_[h]; }
  uint32_t face(size_t h) const { return face_[h]; }
  TopologyInfo info() const { return info_; }
  // faces sharing an edge with face f
  std::vector<uint32_t> faceNeighbors(uint32_t f) const;
 private:
  std::vector<int32_t> next_, twin_;
  std::vector<uint32_t> org_, face_;
  std::vector<uint32_t> faceFirst_;
  TopologyInfo info_;
};

// ---- operations -----------------------------------------------------------
bool validate(const PolyMesh& m, std::string* err);
// Triangulates tri/quad/N-gon faces (ear clipping for N>4). triFace gets source face per tri.
std::vector<uint32_t> triangulate(const PolyMesh& m, std::vector<uint32_t>* triFace = nullptr);
// Weld vertices closer than eps; returns remap (old->new) and rewrites pos.
std::vector<uint32_t> weld(std::vector<float>& pos, float eps);
RenderBuffers buildRender(const std::vector<float>& pos, const std::vector<uint32_t>& tris, float creaseDeg);
// Vertex fetch/cache optimisation (meshoptimizer when compiled in, else first-use reorder).
bool optimize(RenderBuffers& rb);
Aabb computeAabb(const float* pos, size_t vertexCount);
void transformAabb(const float* m16colMajor, const Aabb& in, Aabb& out);
// Frustum culling: vp is column-major (Three.js/Filament). aabbs = 6 floats each (min,max).
// out[i]=1 if possibly visible. Multithreaded for large counts.
void cullAabbs(const float* vp16, const float* aabbs, size_t count, uint8_t* out);
// Topology of a triangle mesh (welds coincident vertices first, drops degenerate triangles).
bool analyzeTriangles(const float* pos, size_t vertexCount, const uint32_t* idx, size_t indexCount, float weldEps,
                      TopologyInfo* out, std::string* err);
// Closest ray hit against triangles. Returns true and sets t / tri.
bool rayMesh(const float o[3], const float d[3], const float* pos, const uint32_t* idx, size_t triCount,
             float* tOut, uint32_t* triOut);
bool rayAabb(const float o[3], const float d[3], const Aabb& b, float* tOut);

// ---- glTF output ----------------------------------------------------------
std::vector<uint8_t> writeGlb(const RenderBuffers& rb, const Material& mat);
// One-shot pipelines used by the JNI layer.
bool buildGlbFromTriangles(const float* pos, size_t vertexCount, const uint32_t* idx, size_t indexCount,
                           const BuildOptions& opt, std::vector<uint8_t>& glb, BuildStats* st, std::string* err);
bool buildGlbFromPoly(const PolyMesh& m, const BuildOptions& opt, std::vector<uint8_t>& glb, BuildStats* st,
                      std::string* err);

// ---- cache ----------------------------------------------------------------
class MeshCache {
 public:
  explicit MeshCache(size_t budgetBytes = 64u << 20) : budget_(budgetBytes) {}
  std::shared_ptr<const std::vector<uint8_t>> get(uint64_t id, uint64_t revision);
  void put(uint64_t id, uint64_t revision, std::vector<uint8_t> glb);
  void erase(uint64_t id);
  void clear();
  size_t bytes() const;
  size_t entries() const;
  void setBudget(size_t b);  // low-memory trim
 private:
  struct Entry { uint64_t id, rev; std::shared_ptr<const std::vector<uint8_t>> data; };
  void evict();
  mutable std::mutex mu_;
  std::list<Entry> lru_;
  std::unordered_map<uint64_t, std::list<Entry>::iterator> map_;
  size_t budget_, bytes_ = 0;
};

// Splits [0,n) over hardware threads when n >= minParallel.
void parallelFor(size_t n, size_t minParallel, const std::function<void(size_t, size_t)>& fn);

}  // namespace bx
