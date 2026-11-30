#!/bin/sh
# Host-side regression suite (no Android SDK needed). Run from the project root.
set -e
g++ -std=c++17 -O2 tests/geometry.cpp -o /tmp/bx-test && /tmp/bx-test
g++ -std=c++17 -O2 -fsanitize=address,undefined tests/render.cpp -o /tmp/bx-render && /tmp/bx-render
node tests/glb-validate.js
g++ -std=c++17 -O1 -fsanitize=address,undefined -Itests/jni_stub tests/jni_host.cpp -o /tmp/bx-jni && ASAN_OPTIONS=detect_leaks=0 /tmp/bx-jni
node tests/glb-validate.js /tmp/bx-jni.glb jni
for t in bridge scene-sync mesh-sync render-sync native-integration; do node tests/$t.js; done
