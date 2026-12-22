cmake_minimum_required(VERSION 3.22.1)
project(bxcore LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_POSITION_INDEPENDENT_CODE ON)

# meshoptimizer is fetched at configure time (needs network in CI / first local build).
# Configure with -DBX_WITH_MESHOPT=OFF to build fully offline using the built-in fallback.
option(BX_WITH_MESHOPT "Use meshoptimizer for vertex cache/fetch optimisation" ON)

add_library(bxcore SHARED bx_jni.cpp bxcore.cpp)
target_compile_options(bxcore PRIVATE -O2 -fvisibility=hidden -Wall)
target_link_options(bxcore PRIVATE -Wl,-z,max-page-size=16384)  # Android 15 16 KB pages

if(BX_WITH_MESHOPT)
  include(FetchContent)
  set(MESHOPT_BUILD_DEMO OFF CACHE BOOL "" FORCE)
  set(MESHOPT_BUILD_GLTFPACK OFF CACHE BOOL "" FORCE)
  set(MESHOPT_BUILD_SHARED_LIBS OFF CACHE BOOL "" FORCE)
  FetchContent_Declare(meshoptimizer GIT_REPOSITORY https://github.com/zeux/meshoptimizer.git GIT_TAG v0.22 GIT_SHALLOW TRUE)
  FetchContent_MakeAvailable(meshoptimizer)
  target_link_libraries(bxcore PRIVATE meshoptimizer)
  target_compile_definitions(bxcore PRIVATE BX_WITH_MESHOPT)
endif()

find_library(log-lib log)
target_link_libraries(bxcore PRIVATE ${log-lib})

# Rust handles topology, picking, culling and GLB generation.
# Keep a build-time C++ escape hatch while the migration is validated.
option(BX_WITH_RUST "Build and link the Rust geometry core" ON)
if(BX_WITH_RUST)
  find_program(BX_CARGO cargo REQUIRED)
  if(ANDROID_ABI STREQUAL "arm64-v8a")
    set(BX_RUST_TARGET aarch64-linux-android)
  elseif(ANDROID_ABI STREQUAL "armeabi-v7a")
    set(BX_RUST_TARGET armv7-linux-androideabi)
  elseif(ANDROID_ABI STREQUAL "x86_64")
    set(BX_RUST_TARGET x86_64-linux-android)
  else()
    message(FATAL_ERROR "Rust: unsupported Android ABI: ${ANDROID_ABI}")
  endif()
  get_filename_component(BX_RUST_DIR "${CMAKE_CURRENT_SOURCE_DIR}/../../../../native-rust" ABSOLUTE)
  set(BX_RUST_OUT "${CMAKE_CURRENT_BINARY_DIR}/rust-target")
  set(BX_RUST_LIB "${BX_RUST_OUT}/${BX_RUST_TARGET}/release/libblendx3d_core.a")
  add_custom_command(OUTPUT "${BX_RUST_LIB}"
    COMMAND "${BX_CARGO}" build --release --locked --offline
          --manifest-path "${BX_RUST_DIR}/Cargo.toml"
          --target "${BX_RUST_TARGET}" --target-dir "${BX_RUST_OUT}"
    DEPENDS "${BX_RUST_DIR}/Cargo.toml" "${BX_RUST_DIR}/Cargo.lock" "${BX_RUST_DIR}/src/lib.rs" "${BX_RUST_DIR}/src/export.rs" "${BX_RUST_DIR}/src/edit.rs"
    VERBATIM)
  add_custom_target(bxrust_build DEPENDS "${BX_RUST_LIB}")
  add_library(bxrust STATIC IMPORTED GLOBAL)
  set_target_properties(bxrust PROPERTIES IMPORTED_LOCATION "${BX_RUST_LIB}")
  add_dependencies(bxrust bxrust_build)
  add_dependencies(bxcore bxrust_build)
  target_compile_definitions(bxcore PRIVATE BX_WITH_RUST=1)
  target_link_libraries(bxcore PRIVATE bxrust dl m)
endif()
