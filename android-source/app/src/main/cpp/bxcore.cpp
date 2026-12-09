#include "bxcore.hpp"

#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <thread>
#include <numeric>

#ifdef BX_WITH_MESHOPT
#include <meshoptimizer.h>
#endif

namespace bx {

// ---------------------------------------------------------------- utilities
void parallelFor(size_t n, size_t minParallel, const std::function<void(size_t, size_t)>& fn) {
  if (n == 0) return;
  unsigned hw = std::thread::hardware_concurrency();
  size_t threads = std::min<size_t>(std::max(1u, hw), 8);
  if (n < minParallel || threads == 1) { fn(0, n); return; }
  size_t chunk = (n + threads - 1) / threads;
  std::vector<std::thread> pool;
  for (size_t t = 0; t < threads; ++t) {
    size_t a = t * chunk, b = std::min(n, a + chunk);
    if (a >= b) break;
    pool.emplace_back([=, &fn] { fn(a, b); });
  }
  for (auto& th : pool) th.join();
}

static inline uint64_t ekey(uint32_t a, uint32_t b) { return (uint64_t(a) << 32) | b; }
static inline uint64_t ukey(uint32_t a, uint32_t b) { return a < b ? ekey(a, b) : ekey(b, a); }

// ---------------------------------------------------------------- validation
bool validate(const PolyMesh& m, std::string* err) {
  auto fail = [&](const std::string& s) { if (err) *err = s; return false; };
  if (m.pos.size() % 3) return fail("position array not a multiple of 3");
  if (m.faceStart.empty()) { return m.faceIdx.empty() ? true : fail("faceIdx without faceStart"); }
  if (m.faceStart.front() != 0 || m.faceStart.back() != m.faceIdx.size()) return fail("faceStart does not span faceIdx");
  size_t nv = m.vertexCount();
  for (size_t f = 0; f + 1 < m.faceStart.size(); ++f) {
    uint32_t a = m.faceStart[f], b = m.faceStart[f + 1];
    if (b < a) return fail("faceStart not monotonic");
    if (b - a < 3) return fail("face " + std::to_string(f) + " has fewer than 3 vertices");
    for (uint32_t i = a; i < b; ++i) {
      if (m.faceIdx[i] >= nv) return fail("face " + std::to_string(f) + " index out of range");
      for (uint32_t j = i + 1; j < b; ++j)
        if (m.faceIdx[i] == m.faceIdx[j]) return fail("face " + std::to_string(f) + " repeats a vertex");
    }
  }
  return true;
}

// ---------------------------------------------------------------- half-edge
bool HalfEdgeMesh::build(const PolyMesh& m, std::string* err) {
  next_.clear(); twin_.clear(); org_.clear(); face_.clear(); faceFirst_.clear(); info_ = TopologyInfo();
  if (!validate(m, err)) return false;
  size_t nf = m.faceCount();
  size_t nh = m.faceIdx.size();
  next_.assign(nh, -1); twin_.assign(nh, -1); org_.assign(nh, 0); face_.assign(nh, 0);
  faceFirst_.assign(m.faceStart.begin(), m.faceStart.end());
  std::unordered_map<uint64_t, int32_t> directed;
  directed.reserve(nh * 2);
  std::unordered_map<uint64_t, uint32_t> undirectedCount;
  undirectedCount.reserve(nh * 2);
  std::vector<bool> dupDirected;  // undirected edges with a repeated directed edge
  std::unordered_map<uint64_t, bool> badEdge;
  for (size_t f = 0; f < nf; ++f) {
    uint32_t a = m.faceStart[f], b = m.faceStart[f + 1], n = b - a;
    for (uint32_t k = 0; k < n; ++k) {
      uint32_t h = a + k;
      org_[h] = m.faceIdx[h];
      face_[h] = (uint32_t)f;
      next_[h] = (int32_t)(a + (k + 1) % n);
      uint32_t v0 = m.faceIdx[h], v1 = m.faceIdx[a + (k + 1) % n];
      auto it = directed.find(ekey(v0, v1));
      if (it != directed.end()) badEdge[ukey(v0, v1)] = true;  // two faces use the same direction
      else directed[ekey(v0, v1)] = (int32_t)h;
      undirectedCount[ukey(v0, v1)]++;
    }
  }
  uint32_t boundary = 0, nonMan = 0;
  for (size_t h = 0; h < nh; ++h) {
    uint32_t v0 = org_[h], v1 = org_[next_[h]];
    auto it = directed.find(ekey(v1, v0));
    uint64_t uk = ukey(v0, v1);
    if (undirectedCount[uk] == 2 && !badEdge.count(uk) && it != directed.end()) twin_[h] = it->second;
  }
  for (auto& kv : undirectedCount) {
    if (kv.second > 2 || badEdge.count(kv.first)) ++nonMan;
    else if (kv.second == 1) ++boundary;
  }
  // components + used vertices via union-find
  size_t nv = m.vertexCount();
  std::vector<uint32_t> parent(nv);
  std::iota(parent.begin(), parent.end(), 0u);
  std::function<uint32_t(uint32_t)> find = [&](uint32_t x) {
    while (parent[x] != x) { parent[x] = parent[parent[x]]; x = parent[x]; }
    return x;
  };
  std::vector<uint8_t> used(nv, 0);
  for (size_t f = 0; f < nf; ++f) {
    uint32_t a = m.faceStart[f], b = m.faceStart[f + 1];
    for (uint32_t i = a; i < b; ++i) {
      used[m.faceIdx[i]] = 1;
      uint32_t r0 = find(m.faceIdx[a]), r1 = find(m.faceIdx[i]);
      if (r0 != r1) parent[r1] = r0;
    }
    uint32_t n = b - a;
    if (n == 3) info_.triangles++; else if (n == 4) info_.quads++; else info_.ngons++;
  }
  uint32_t usedCount = 0, comps = 0;
  for (size_t v = 0; v < nv; ++v)
    if (used[v]) { ++usedCount; if (find((uint32_t)v) == v) ++comps; }
  info_.vertices = usedCount;
  info_.edges = (uint32_t)undirectedCount.size();
  info_.faces = (uint32_t)nf;
  info_.boundaryEdges = boundary;
  info_.nonManifoldEdges = nonMan;
  info_.components = comps;
  info_.euler = (int)usedCount - (int)info_.edges + (int)nf;
  info_.manifold = nonMan == 0;
  info_.closed = nf > 0 && boundary == 0 && nonMan == 0;
  return true;
}

std::vector<uint32_t> HalfEdgeMesh::faceNeighbors(uint32_t f) const {
  std::vector<uint32_t> out;
  if (f + 1 >= faceFirst_.size()) return out;
  for (uint32_t h = faceFirst_[f]; h < faceFirst_[f + 1]; ++h)
    if (twin_[h] >= 0) {
      uint32_t g = face_[twin_[h]];
      if (std::find(out.begin(), out.end(), g) == out.end()) out.push_back(g);
    }
  return out;
}

// ---------------------------------------------------------------- triangulation
namespace {
struct P2 { double u, v; };
double cross2(const P2& a, const P2& b, const P2& c) { return (b.u - a.u) * (c.v - a.v) - (b.v - a.v) * (c.u - a.u); }
bool inTri(const P2& p, const P2& a, const P2& b, const P2& c) {
  double d1 = cross2(a, b, p), d2 = cross2(b, c, p), d3 = cross2(c, a, p);
  bool neg = d1 < 0 || d2 < 0 || d3 < 0, pos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(neg && pos);
}
}  // namespace

std::vector<uint32_t> triangulate(const PolyMesh& m, std::vector<uint32_t>* triFace) {
  std::vector<uint32_t> out;
  if (triFace) triFace->clear();
  size_t nf = m.faceCount();
  out.reserve(m.faceIdx.size());
  for (size_t f = 0; f < nf; ++f) {
    uint32_t a = m.faceStart[f], n = m.faceStart[f + 1] - a;
    if (n < 3) continue;
    const uint32_t* fi = &m.faceIdx[a];
    auto emit = [&](uint32_t x, uint32_t y, uint32_t z) {
      out.push_back(x); out.push_back(y); out.push_back(z);
      if (triFace) triFace->push_back((uint32_t)f);
    };
    if (n == 3) { emit(fi[0], fi[1], fi[2]); continue; }
    // Newell normal
    double N[3] = {0, 0, 0};
    for (uint32_t i = 0; i < n; ++i) {
      const float* p = &m.pos[fi[i] * 3];
      const float* q = &m.pos[fi[(i + 1) % n] * 3];
      N[0] += (double(p[1]) - q[1]) * (double(p[2]) + q[2]);
      N[1] += (double(p[2]) - q[2]) * (double(p[0]) + q[0]);
      N[2] += (double(p[0]) - q[0]) * (double(p[1]) + q[1]);
    }
    int drop = 0;
    if (std::fabs(N[1]) > std::fabs(N[drop])) drop = 1;
    if (std::fabs(N[2]) > std::fabs(N[drop])) drop = 2;
    if (std::fabs(N[drop]) < 1e-30) {  // fully degenerate: plain fan
      for (uint32_t i = 1; i + 1 < n; ++i) emit(fi[0], fi[i], fi[i + 1]);
      continue;
    }
    int ua = (drop + 1) % 3, va = (drop + 2) % 3;
    double sgn = N[drop] > 0 ? 1.0 : -1.0;
    std::vector<P2> pt(n);
    for (uint32_t i = 0; i < n; ++i) {
      const float* p = &m.pos[fi[i] * 3];
      pt[i] = {sgn * p[ua], double(p[va])};
    }
    // all coordinates are now counter-clockwise for the polygon
    if (n == 4) {
      auto ok = [&](int a0, int b0, int c0) { return cross2(pt[a0], pt[b0], pt[c0]) > 0; };
      bool d02 = ok(0, 1, 2) && ok(0, 2, 3), d13 = ok(1, 2, 3) && ok(1, 3, 0);
      auto len2 = [&](int a0, int b0) {
        const float* p = &m.pos[fi[a0] * 3]; const float* q = &m.pos[fi[b0] * 3];
        double dx = p[0] - q[0], dy = p[1] - q[1], dz = p[2] - q[2];
        return dx * dx + dy * dy + dz * dz;
      };
      if (d02 || d13) {
        bool use02 = d02 && (!d13 || len2(0, 2) <= len2(1, 3));
        if (use02) { emit(fi[0], fi[1], fi[2]); emit(fi[0], fi[2], fi[3]); }
        else { emit(fi[1], fi[2], fi[3]); emit(fi[1], fi[3], fi[0]); }
        continue;
      }
    }
    std::vector<uint32_t> poly(n);
    std::iota(poly.begin(), poly.end(), 0u);
    size_t guard = 0;
    while (poly.size() > 3 && guard++ < n * n + 8) {
      size_t k = poly.size();
      bool clipped = false;
      for (size_t i = 0; i < k && !clipped; ++i) {
        uint32_t ip = poly[(i + k - 1) % k], ic = poly[i], in = poly[(i + 1) % k];
        if (cross2(pt[ip], pt[ic], pt[in]) <= 1e-18) continue;
        bool inside = false;
        for (size_t j = 0; j < k && !inside; ++j) {
          uint32_t t = poly[j];
          if (t == ip || t == ic || t == in) continue;
          if (inTri(pt[t], pt[ip], pt[ic], pt[in])) inside = true;
        }
        if (inside) continue;
        emit(fi[ip], fi[ic], fi[in]);
        poly.erase(poly.begin() + i);
        clipped = true;
      }
      if (!clipped) {  // numerically degenerate polygon: drop a vertex to guarantee progress
        emit(fi[poly[k - 1]], fi[poly[0]], fi[poly[1]]);
        poly.erase(poly.begin());
      }
    }
    if (poly.size() == 3) emit(fi[poly[0]], fi[poly[1]], fi[poly[2]]);
  }
  return out;
}

// ---------------------------------------------------------------- weld
std::vector<uint32_t> weld(std::vector<float>& pos, float eps) {
  size_t nv = pos.size() / 3;
  std::vector<uint32_t> remap(nv);
  if (eps <= 0 || nv == 0) { std::iota(remap.begin(), remap.end(), 0u); return remap; }
  struct CellKey { int64_t x, y, z; };
  auto hash = [](int64_t x, int64_t y, int64_t z) {
    return uint64_t(x) * 73856093ull ^ uint64_t(y) * 19349663ull ^ uint64_t(z) * 83492791ull;
  };
  std::unordered_map<uint64_t, std::vector<uint32_t>> grid;  // cell hash -> new vertex ids
  grid.reserve(nv * 2);
  std::vector<float> outPos;
  outPos.reserve(pos.size());
  double inv = 1.0 / eps;
  float e2 = eps * eps;
  for (size_t i = 0; i < nv; ++i) {
    const float* p = &pos[i * 3];
    int64_t cx = (int64_t)std::floor(p[0] * inv), cy = (int64_t)std::floor(p[1] * inv), cz = (int64_t)std::floor(p[2] * inv);
    int64_t found = -1;
    for (int dx = -1; dx <= 1 && found < 0; ++dx)
      for (int dy = -1; dy <= 1 && found < 0; ++dy)
        for (int dz = -1; dz <= 1 && found < 0; ++dz) {
          auto it = grid.find(hash(cx + dx, cy + dy, cz + dz));
          if (it == grid.end()) continue;
          for (uint32_t cand : it->second) {
            const float* q = &outPos[cand * 3];
            float ddx = p[0] - q[0], ddy = p[1] - q[1], ddz = p[2] - q[2];
            if (ddx * ddx + ddy * ddy + ddz * ddz <= e2) { found = cand; break; }
          }
        }
    if (found < 0) {
      found = (int64_t)(outPos.size() / 3);
      outPos.insert(outPos.end(), p, p + 3);
      grid[hash(cx, cy, cz)].push_back((uint32_t)found);
    }
    remap[i] = (uint32_t)found;
  }
  pos.swap(outPos);
  return remap;
}

// ---------------------------------------------------------------- bounds
Aabb computeAabb(const float* pos, size_t n) {
  Aabb b;
  if (!n) return b;
  for (int k = 0; k < 3; ++k) b.mn[k] = b.mx[k] = pos[k];
  for (size_t i = 1; i < n; ++i)
    for (int k = 0; k < 3; ++k) { b.mn[k] = std::min(b.mn[k], pos[i * 3 + k]); b.mx[k] = std::max(b.mx[k], pos[i * 3 + k]); }
  b.valid = true;
  return b;
}

void transformAabb(const float* m, const Aabb& in, Aabb& out) {
  out = Aabb();
  if (!in.valid) return;
  for (int c = 0; c < 8; ++c) {
    float x = (c & 1) ? in.mx[0] : in.mn[0], y = (c & 2) ? in.mx[1] : in.mn[1], z = (c & 4) ? in.mx[2] : in.mn[2];
    float w[3];
    for (int r = 0; r < 3; ++r) w[r] = m[0 * 4 + r] * x + m[1 * 4 + r] * y + m[2 * 4 + r] * z + m[3 * 4 + r];
    if (!out.valid) { for (int k = 0; k < 3; ++k) out.mn[k] = out.mx[k] = w[k]; out.valid = true; }
    else for (int k = 0; k < 3; ++k) { out.mn[k] = std::min(out.mn[k], w[k]); out.mx[k] = std::max(out.mx[k], w[k]); }
  }
}

void cullAabbs(const float* vp, const float* aabbs, size_t count, uint8_t* out) {
  float pl[6][4];
  auto row = [&](int r, float* o) { for (int c = 0; c < 4; ++c) o[c] = vp[c * 4 + r]; };
  float r0[4], r1[4], r2[4], r3[4];
  row(0, r0); row(1, r1); row(2, r2); row(3, r3);
  for (int c = 0; c < 4; ++c) {
    pl[0][c] = r3[c] + r0[c]; pl[1][c] = r3[c] - r0[c];
    pl[2][c] = r3[c] + r1[c]; pl[3][c] = r3[c] - r1[c];
    pl[4][c] = r3[c] + r2[c]; pl[5][c] = r3[c] - r2[c];
  }
  parallelFor(count, 4096, [&](size_t a, size_t b) {
    for (size_t i = a; i < b; ++i) {
      const float* bb = aabbs + i * 6;
      bool vis = true;
      for (int p = 0; p < 6 && vis; ++p) {
        float x = pl[p][0] >= 0 ? bb[3] : bb[0], y = pl[p][1] >= 0 ? bb[4] : bb[1], z = pl[p][2] >= 0 ? bb[5] : bb[2];
        if (pl[p][0] * x + pl[p][1] * y + pl[p][2] * z + pl[p][3] < 0) vis = false;
      }
      out[i] = vis ? 1 : 0;
    }
  });
}

// ---------------------------------------------------------------- render buffers
RenderBuffers buildRender(const std::vector<float>& pos, const std::vector<uint32_t>& trisIn, float creaseDeg) {
  RenderBuffers rb;
  size_t nv = pos.size() / 3;
  // drop degenerate triangles, compute unit + area-weighted normals
  std::vector<uint32_t> tris;
  std::vector<float> un, wn;  // unit normal, area-weighted (unnormalised cross)
  tris.reserve(trisIn.size());
  for (size_t t = 0; t + 2 < trisIn.size(); t += 3) {
    const float* a = &pos[trisIn[t] * 3]; const float* b = &pos[trisIn[t + 1] * 3]; const float* c = &pos[trisIn[t + 2] * 3];
    double e1[3] = {b[0] - a[0], b[1] - a[1], b[2] - a[2]}, e2[3] = {c[0] - a[0], c[1] - a[1], c[2] - a[2]};
    double n[3] = {e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]};
    double l = std::sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]);
    if (l < 1e-20) continue;
    tris.insert(tris.end(), {trisIn[t], trisIn[t + 1], trisIn[t + 2]});
    for (int k = 0; k < 3; ++k) { un.push_back((float)(n[k] / l)); wn.push_back((float)n[k]); }
  }
  size_t nt = tris.size() / 3;
  std::vector<float> ang(tris.size());  // interior angle at each triangle corner
  for (size_t t = 0; t < nt; ++t)
    for (int k = 0; k < 3; ++k) {
      const float* p0 = &pos[tris[t * 3 + k] * 3];
      const float* p1 = &pos[tris[t * 3 + (k + 1) % 3] * 3];
      const float* p2 = &pos[tris[t * 3 + (k + 2) % 3] * 3];
      double a[3] = {p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]}, b[3] = {p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]};
      double la = std::sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]), lb = std::sqrt(b[0] * b[0] + b[1] * b[1] + b[2] * b[2]);
      double c = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / std::max(1e-30, la * lb);
      ang[t * 3 + k] = (float)std::acos(std::max(-1.0, std::min(1.0, c)));
    }
  // vertex -> triangles (CSR)
  std::vector<uint32_t> start(nv + 1, 0);
  for (uint32_t v : tris) start[v + 1]++;
  for (size_t i = 0; i < nv; ++i) start[i + 1] += start[i];
  std::vector<uint32_t> fill(start.begin(), start.end() - 1), adj(tris.size());
  for (size_t t = 0; t < nt; ++t) for (int k = 0; k < 3; ++k) adj[fill[tris[t * 3 + k]]++] = (uint32_t)t;
  float cosC = creaseDeg >= 180.f ? -2.f : std::cos(creaseDeg * 3.14159265358979f / 180.f);
  bool flat = creaseDeg <= 0.f;
  std::vector<float> cn(tris.size() * 3);  // corner normals
  parallelFor(nt, 20000, [&](size_t a, size_t b) {
    for (size_t t = a; t < b; ++t)
      for (int k = 0; k < 3; ++k) {
        float* o = &cn[(t * 3 + k) * 3];
        if (flat) { o[0] = un[t * 3]; o[1] = un[t * 3 + 1]; o[2] = un[t * 3 + 2]; continue; }
        uint32_t v = tris[t * 3 + k];
        double s[3] = {0, 0, 0};
        for (uint32_t j = start[v]; j < start[v + 1]; ++j) {
          uint32_t u = adj[j];
          float d = un[t * 3] * un[u * 3] + un[t * 3 + 1] * un[u * 3 + 1] + un[t * 3 + 2] * un[u * 3 + 2];
          if (d >= cosC) {
            // angle-weighted: independent of how polygons were triangulated
            int kk = 0;
            for (; kk < 3; ++kk) if (tris[u * 3 + kk] == v) break;
            float w = ang[u * 3 + (kk % 3)];
            s[0] += un[u * 3] * w; s[1] += un[u * 3 + 1] * w; s[2] += un[u * 3 + 2] * w;
          }
        }
        double l = std::sqrt(s[0] * s[0] + s[1] * s[1] + s[2] * s[2]);
        if (l < 1e-20) { o[0] = un[t * 3]; o[1] = un[t * 3 + 1]; o[2] = un[t * 3 + 2]; }
        else { o[0] = (float)(s[0] / l); o[1] = (float)(s[1] / l); o[2] = (float)(s[2] / l); }
      }
  });
  // dedupe corners per vertex by normal
  std::vector<int32_t> head(nv, -1), chain;
  rb.idx.resize(tris.size());
  for (size_t c = 0; c < tris.size(); ++c) {
    uint32_t v = tris[c];
    const float* n = &cn[c * 3];
    int32_t found = -1;
    for (int32_t o = head[v]; o >= 0; o = chain[o]) {
      const float* q = &rb.nrm[o * 3];
      if (std::fabs(q[0] - n[0]) < 1e-4f && std::fabs(q[1] - n[1]) < 1e-4f && std::fabs(q[2] - n[2]) < 1e-4f) { found = o; break; }
    }
    if (found < 0) {
      found = (int32_t)(rb.pos.size() / 3);
      rb.pos.insert(rb.pos.end(), &pos[v * 3], &pos[v * 3] + 3);
      rb.nrm.insert(rb.nrm.end(), n, n + 3);
      chain.push_back(head[v]);
      head[v] = found;
    }
    rb.idx[c] = (uint32_t)found;
  }
  rb.box = computeAabb(rb.pos.data(), rb.pos.size() / 3);
  if (rb.box.valid) {
    for (int k = 0; k < 3; ++k) rb.sphere[k] = 0.5f * (rb.box.mn[k] + rb.box.mx[k]);
    float r2 = 0;
    for (size_t i = 0; i < rb.pos.size() / 3; ++i) {
      float dx = rb.pos[i * 3] - rb.sphere[0], dy = rb.pos[i * 3 + 1] - rb.sphere[1], dz = rb.pos[i * 3 + 2] - rb.sphere[2];
      r2 = std::max(r2, dx * dx + dy * dy + dz * dz);
    }
    rb.sphere[3] = std::sqrt(r2);
  }
  return rb;
}

bool optimize(RenderBuffers& rb) {
  size_t vc = rb.pos.size() / 3;
  if (rb.idx.empty() || vc == 0) return false;
#ifdef BX_WITH_MESHOPT
  meshopt_optimizeVertexCache(rb.idx.data(), rb.idx.data(), rb.idx.size(), vc);
  std::vector<unsigned> remap(vc);
  size_t nv = meshopt_optimizeVertexFetchRemap(remap.data(), rb.idx.data(), rb.idx.size(), vc);
  meshopt_remapIndexBuffer(rb.idx.data(), rb.idx.data(), rb.idx.size(), remap.data());
  std::vector<float> np(nv * 3), nn(nv * 3);
  meshopt_remapVertexBuffer(np.data(), rb.pos.data(), vc, sizeof(float) * 3, remap.data());
  meshopt_remapVertexBuffer(nn.data(), rb.nrm.data(), vc, sizeof(float) * 3, remap.data());
  rb.pos.swap(np); rb.nrm.swap(nn);
  return true;
#else
  std::vector<int64_t> remap(vc, -1);
  std::vector<float> np, nn;
  np.reserve(rb.pos.size()); nn.reserve(rb.nrm.size());
  for (auto& i : rb.idx) {
    if (remap[i] < 0) {
      remap[i] = (int64_t)(np.size() / 3);
      np.insert(np.end(), &rb.pos[i * 3], &rb.pos[i * 3] + 3);
      nn.insert(nn.end(), &rb.nrm[i * 3], &rb.nrm[i * 3] + 3);
    }
    i = (uint32_t)remap[i];
  }
  rb.pos.swap(np); rb.nrm.swap(nn);
  return false;
#endif
}

// ---------------------------------------------------------------- ray tests
bool rayAabb(const float o[3], const float d[3], const Aabb& b, float* tOut) {
  if (!b.valid) return false;
  float t0 = 0, t1 = 3.4e38f;
  for (int k = 0; k < 3; ++k) {
    if (std::fabs(d[k]) < 1e-20f) { if (o[k] < b.mn[k] || o[k] > b.mx[k]) return false; continue; }
    float inv = 1.f / d[k], a = (b.mn[k] - o[k]) * inv, c = (b.mx[k] - o[k]) * inv;
    if (a > c) std::swap(a, c);
    t0 = std::max(t0, a); t1 = std::min(t1, c);
    if (t0 > t1) return false;
  }
  if (tOut) *tOut = t0;
  return true;
}

bool rayMesh(const float o[3], const float d[3], const float* pos, const uint32_t* idx, size_t triCount,
             float* tOut, uint32_t* triOut) {
  double best = 1e300; int64_t bi = -1;
  for (size_t t = 0; t < triCount; ++t) {
    const float* a = pos + idx[t * 3] * 3; const float* b = pos + idx[t * 3 + 1] * 3; const float* c = pos + idx[t * 3 + 2] * 3;
    double e1[3] = {b[0] - a[0], b[1] - a[1], b[2] - a[2]}, e2[3] = {c[0] - a[0], c[1] - a[1], c[2] - a[2]};
    double p[3] = {d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]};
    double det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2];
    if (std::fabs(det) < 1e-12) continue;
    double inv = 1.0 / det, s[3] = {o[0] - a[0], o[1] - a[1], o[2] - a[2]};
    double u = (s[0] * p[0] + s[1] * p[1] + s[2] * p[2]) * inv;
    if (u < 0 || u > 1) continue;
    double q[3] = {s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]};
    double v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) * inv;
    if (v < 0 || u + v > 1) continue;
    double tt = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) * inv;
    if (tt > 1e-9 && tt < best) { best = tt; bi = (int64_t)t; }
  }
  if (bi < 0) return false;
  if (tOut) *tOut = (float)best;
  if (triOut) *triOut = (uint32_t)bi;
  return true;
}

// ---------------------------------------------------------------- GLB
static void padTo4(std::vector<uint8_t>& v, uint8_t fill) { while (v.size() % 4) v.push_back(fill); }
static std::string num(double x) { char b[48]; std::snprintf(b, sizeof b, "%.9g", x); return b; }

std::vector<uint8_t> writeGlb(const RenderBuffers& rb, const Material& mat) {
  size_t vc = rb.pos.size() / 3, ic = rb.idx.size();
  bool u16 = vc < 65536;
  std::vector<uint8_t> bin;
  auto appendBytes = [&](const void* p, size_t n) { const uint8_t* b = (const uint8_t*)p; bin.insert(bin.end(), b, b + n); };
  size_t offPos = bin.size(); appendBytes(rb.pos.data(), rb.pos.size() * 4); padTo4(bin, 0);
  size_t offNrm = bin.size(); appendBytes(rb.nrm.data(), rb.nrm.size() * 4); padTo4(bin, 0);
  size_t offIdx = bin.size();
  if (u16) { std::vector<uint16_t> t(ic); for (size_t i = 0; i < ic; ++i) t[i] = (uint16_t)rb.idx[i]; appendBytes(t.data(), ic * 2); }
  else appendBytes(rb.idx.data(), ic * 4);
  size_t idxBytes = bin.size() - offIdx;
  padTo4(bin, 0);
  Aabb bb = rb.box.valid ? rb.box : Aabb();
  std::string j = "{\"asset\":{\"version\":\"2.0\",\"generator\":\"BlendX3D bxcore\"},\"scene\":0,\"scenes\":[{\"nodes\":[0]}],"
                  "\"nodes\":[{\"mesh\":0}],\"meshes\":[{\"primitives\":[{\"attributes\":{\"POSITION\":0,\"NORMAL\":1},\"indices\":2,\"material\":0,\"mode\":4}]}],";
  j += "\"materials\":[{\"pbrMetallicRoughness\":{\"baseColorFactor\":[" + num(mat.rgba[0]) + "," + num(mat.rgba[1]) + "," + num(mat.rgba[2]) + "," + num(mat.rgba[3]) +
       "],\"metallicFactor\":" + num(mat.metallic) + ",\"roughnessFactor\":" + num(mat.roughness) + "}" +
       (mat.rgba[3] < 0.999f ? ",\"alphaMode\":\"BLEND\"" : "") + ",\"doubleSided\":true}],";
  j += "\"accessors\":[{\"bufferView\":0,\"componentType\":5126,\"count\":" + std::to_string(vc) + ",\"type\":\"VEC3\",\"min\":[" +
       num(bb.mn[0]) + "," + num(bb.mn[1]) + "," + num(bb.mn[2]) + "],\"max\":[" + num(bb.mx[0]) + "," + num(bb.mx[1]) + "," + num(bb.mx[2]) + "]},"
       "{\"bufferView\":1,\"componentType\":5126,\"count\":" + std::to_string(vc) + ",\"type\":\"VEC3\"},"
       "{\"bufferView\":2,\"componentType\":" + (u16 ? "5123" : "5125") + ",\"count\":" + std::to_string(ic) + ",\"type\":\"SCALAR\"}],";
  j += "\"bufferViews\":[{\"buffer\":0,\"byteOffset\":" + std::to_string(offPos) + ",\"byteLength\":" + std::to_string(vc * 12) + ",\"target\":34962},"
       "{\"buffer\":0,\"byteOffset\":" + std::to_string(offNrm) + ",\"byteLength\":" + std::to_string(vc * 12) + ",\"target\":34962},"
       "{\"buffer\":0,\"byteOffset\":" + std::to_string(offIdx) + ",\"byteLength\":" + std::to_string(idxBytes) + ",\"target\":34963}],"
       "\"buffers\":[{\"byteLength\":" + std::to_string(bin.size()) + "}]}";
  std::vector<uint8_t> js(j.begin(), j.end());
  padTo4(js, 0x20);
  uint32_t total = 12 + 8 + (uint32_t)js.size() + 8 + (uint32_t)bin.size();
  std::vector<uint8_t> out;
  out.reserve(total);
  auto w32 = [&](uint32_t v) { for (int i = 0; i < 4; ++i) out.push_back((uint8_t)(v >> (8 * i))); };
  w32(0x46546C67); w32(2); w32(total);
  w32((uint32_t)js.size()); w32(0x4E4F534A); out.insert(out.end(), js.begin(), js.end());
  w32((uint32_t)bin.size()); w32(0x004E4942); out.insert(out.end(), bin.begin(), bin.end());
  return out;
}

// ---------------------------------------------------------------- pipelines
static bool finish(std::vector<float>& pos, std::vector<uint32_t>& tris, const BuildOptions& opt, std::vector<uint8_t>& glb,
                   BuildStats* st, std::string* err, std::chrono::steady_clock::time_point t0) {
  if (tris.size() < 3) { if (err) *err = "no triangles"; return false; }
  RenderBuffers rb = buildRender(pos, tris, opt.creaseDeg);
  if (rb.idx.empty()) { if (err) *err = "all triangles degenerate"; return false; }
  bool mo = opt.optimize ? optimize(rb) : false;
  glb = writeGlb(rb, opt.material);
  if (st) {
    st->vertices = (uint32_t)(rb.pos.size() / 3); st->triangles = (uint32_t)(rb.idx.size() / 3);
    st->bytes = (uint32_t)glb.size(); st->usedMeshopt = mo;
    st->ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count();
  }
  return true;
}

bool buildGlbFromTriangles(const float* pos, size_t vc, const uint32_t* idx, size_t ic, const BuildOptions& opt,
                           std::vector<uint8_t>& glb, BuildStats* st, std::string* err) {
  auto t0 = std::chrono::steady_clock::now();
  if (!pos || vc == 0) { if (err) *err = "empty positions"; return false; }
  std::vector<float> p(pos, pos + vc * 3);
  std::vector<uint32_t> tris;
  if (idx) {
    if (ic % 3) { if (err) *err = "index count not multiple of 3"; return false; }
    for (size_t i = 0; i < ic; ++i) if (idx[i] >= vc) { if (err) *err = "index out of range"; return false; }
    tris.assign(idx, idx + ic);
  } else {
    if (vc % 3) { if (err) *err = "non-indexed vertex count not multiple of 3"; return false; }
    tris.resize(vc);
    std::iota(tris.begin(), tris.end(), 0u);
  }
  float eps = opt.weldEps;
  if (!idx && eps <= 0) {
    Aabb b = computeAabb(p.data(), vc);
    double dx = b.mx[0] - b.mn[0], dy = b.mx[1] - b.mn[1], dz = b.mx[2] - b.mn[2];
    eps = std::max(1e-6f, (float)(1e-5 * std::sqrt(dx * dx + dy * dy + dz * dz)));
  }
  if (eps > 0) {
    auto remap = weld(p, eps);
    for (auto& t : tris) t = remap[t];
  }
  return finish(p, tris, opt, glb, st, err, t0);
}

bool buildGlbFromPoly(const PolyMesh& m, const BuildOptions& opt, std::vector<uint8_t>& glb, BuildStats* st, std::string* err) {
  auto t0 = std::chrono::steady_clock::now();
  if (!validate(m, err)) return false;
  std::vector<uint32_t> tris = triangulate(m);
  std::vector<float> p = m.pos;
  if (opt.weldEps > 0) { auto remap = weld(p, opt.weldEps); for (auto& t : tris) t = remap[t]; }
  return finish(p, tris, opt, glb, st, err, t0);
}

bool analyzeTriangles(const float* pos, size_t vc, const uint32_t* idx, size_t ic, float weldEps, TopologyInfo* out, std::string* err) {
  if (!pos || vc == 0 || !out) { if (err) *err = "empty mesh"; return false; }
  PolyMesh m; m.pos.assign(pos, pos + vc * 3);
  std::vector<uint32_t> tris;
  if (idx) {
    if (ic % 3) { if (err) *err = "index count not multiple of 3"; return false; }
    for (size_t i = 0; i < ic; ++i) if (idx[i] >= vc) { if (err) *err = "index out of range"; return false; }
    tris.assign(idx, idx + ic);
  } else {
    if (vc % 3) { if (err) *err = "non-indexed vertex count not multiple of 3"; return false; }
    tris.resize(vc); std::iota(tris.begin(), tris.end(), 0u);
  }
  if (weldEps > 0) { auto remap = weld(m.pos, weldEps); for (auto& t : tris) t = remap[t]; }
  m.faceStart.push_back(0);
  for (size_t t = 0; t + 2 < tris.size(); t += 3) {
    if (tris[t] == tris[t + 1] || tris[t + 1] == tris[t + 2] || tris[t] == tris[t + 2]) continue;  // collapsed by welding
    m.faceIdx.insert(m.faceIdx.end(), {tris[t], tris[t + 1], tris[t + 2]});
    m.faceStart.push_back((uint32_t)m.faceIdx.size());
  }
  HalfEdgeMesh he;
  if (!he.build(m, err)) return false;
  *out = he.info();
  return true;
}

// ---------------------------------------------------------------- cache
std::shared_ptr<const std::vector<uint8_t>> MeshCache::get(uint64_t id, uint64_t rev) {
  std::lock_guard<std::mutex> g(mu_);
  auto it = map_.find(id);
  if (it == map_.end() || it->second->rev != rev) return nullptr;
  lru_.splice(lru_.begin(), lru_, it->second);
  return it->second->data;
}
void MeshCache::put(uint64_t id, uint64_t rev, std::vector<uint8_t> glb) {
  std::lock_guard<std::mutex> g(mu_);
  auto it = map_.find(id);
  if (it != map_.end()) { bytes_ -= it->second->data->size(); lru_.erase(it->second); map_.erase(it); }
  bytes_ += glb.size();
  lru_.push_front({id, rev, std::make_shared<const std::vector<uint8_t>>(std::move(glb))});
  map_[id] = lru_.begin();
  evict();
}
void MeshCache::erase(uint64_t id) {
  std::lock_guard<std::mutex> g(mu_);
  auto it = map_.find(id);
  if (it == map_.end()) return;
  bytes_ -= it->second->data->size(); lru_.erase(it->second); map_.erase(it);
}
void MeshCache::clear() { std::lock_guard<std::mutex> g(mu_); lru_.clear(); map_.clear(); bytes_ = 0; }
size_t MeshCache::bytes() const { std::lock_guard<std::mutex> g(mu_); return bytes_; }
size_t MeshCache::entries() const { std::lock_guard<std::mutex> g(mu_); return lru_.size(); }
void MeshCache::setBudget(size_t b) { std::lock_guard<std::mutex> g(mu_); budget_ = b; evict(); }
void MeshCache::evict() {
  while (bytes_ > budget_ && !lru_.empty()) {
    auto& e = lru_.back();
    bytes_ -= e.data->size(); map_.erase(e.id); lru_.pop_back();
  }
}

}  // namespace bx
