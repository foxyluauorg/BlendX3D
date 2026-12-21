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
