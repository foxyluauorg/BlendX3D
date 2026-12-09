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
