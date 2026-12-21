#!/usr/bin/env bash
set -euo pipefail
apk=$(find app/build/outputs/apk/debug -name '*.apk' -print -quit)
adb install -r "$apk"
adb logcat -c
adb shell am start -W -n com.blendx3d.studio/.HybridActivity
sleep 20
adb logcat -b crash -d | tee /tmp/bx-crash.log
adb shell pidof com.blendx3d.studio
adb shell dumpsys activity activities | grep -E 'mResumedActivity|topResumedActivity' | grep com.blendx3d.studio
if [[ "${BX_REQUIRE_RUST:-0}" == "1" ]]; then
  adb logcat -d -s BXRust:I '*:S' | tee /tmp/bx-rust.log
  grep -q 'Rust geometry self-test: PASS' /tmp/bx-rust.log
  ! grep -q 'Rust geometry self-test: FAIL' /tmp/bx-rust.log
fi
! grep -q 'FATAL EXCEPTION\|Fatal signal' /tmp/bx-crash.log
