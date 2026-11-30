cmake_minimum_required(VERSION 3.22.1)
project(bxcore LANGUAGES CXX)
add_library(bxcore SHARED jni.cpp)
target_compile_features(bxcore PRIVATE cxx_std_17)
target_compile_options(bxcore PRIVATE -O2 -fvisibility=hidden -Wall)
# Android 15 (16 KB page size) compatibility
target_link_options(bxcore PRIVATE -Wl,-z,max-page-size=16384)
