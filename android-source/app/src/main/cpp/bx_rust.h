#pragma once
#include <cstddef>
#include <cstdint>

// The C++ caller owns every buffer. The Rust static library borrows them for
// the duration of the call, and never retains a JNI reference or allocation.
extern "C" {
int32_t bxrust_analyze_poly(const float*, size_t, const uint32_t*, size_t, const uint32_t*, size_t, int32_t*);
int32_t bxrust_analyze_triangles(const float*, size_t, const uint32_t*, size_t, int32_t, float, int32_t*);
int32_t bxrust_cull(const float*, const float*, size_t, uint8_t*);
int32_t bxrust_pick(const float*, const float*, const float*, size_t, const uint32_t*, size_t, float*, uint32_t*);
}

// mode 0 = soup, 1 = indexed triangles, 2 = polygon offsets.
// The final callback borrows GLB bytes (1) or a diagnostic (0) synchronously.
using BxOptimize = void (*)(uint32_t*, size_t, size_t);
using BxEmit = void (*)(void*, const uint8_t*, size_t, int32_t);
extern "C" int32_t bxrust_glb(const float*, size_t, const uint32_t*, size_t,
    const uint32_t*, size_t, int32_t, float, float, const float*, BxOptimize, void*, BxEmit);
extern "C" int32_t bxrust_edit(int32_t, const float*, size_t, const float*, size_t,
    const uint32_t*, size_t, const float*, size_t, float*, size_t);
