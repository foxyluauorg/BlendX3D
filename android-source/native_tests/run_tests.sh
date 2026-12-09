#!/usr/bin/env bash
# Host-side tests for the native geometry core (no Android needed).
set -euo pipefail
cd "$(dirname "$0")"
CXX=${CXX:-g++}
echo "== ASan+UBSan build"; $CXX -std=c++17 -O1 -g -Wall -Wextra -fsanitize=address,undefined -fno-omit-frame-pointer test_core.cpp ../app/src/main/cpp/bxcore.cpp -o /tmp/bx_test_san -pthread
/tmp/bx_test_san
echo "== -O2 build"; $CXX -std=c++17 -O2 -Wall -Wextra test_core.cpp ../app/src/main/cpp/bxcore.cpp -o /tmp/bx_test_opt -pthread
/tmp/bx_test_opt
echo "== JNI glue (mock jni.h)"; $CXX -std=c++17 -O1 -g -Wall -Wextra -fsanitize=address,undefined -Ijni_mock test_jni.cpp ../app/src/main/cpp/bx_jni.cpp ../app/src/main/cpp/bxcore.cpp -o /tmp/bx_test_jni -pthread
/tmp/bx_test_jni
