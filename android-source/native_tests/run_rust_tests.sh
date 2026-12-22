#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
cargo test --manifest-path ../native-rust/Cargo.toml --locked --offline
cargo build --manifest-path ../native-rust/Cargo.toml --locked --offline --release
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
"${CXX:-g++}" -std=c++17 -O2 -Wall -Wextra -DBX_WITH_RUST=1 -Ijni_mock \
  test_jni.cpp ../app/src/main/cpp/bx_jni.cpp ../app/src/main/cpp/bxcore.cpp \
  ../native-rust/target/release/libblendx3d_core.a -ldl -lm -pthread -o "$out/test_jni"
BX_TEST_GLB="$out/cube.glb" "$out/test_jni"
python3 check_glb.py "$out/cube.glb"
