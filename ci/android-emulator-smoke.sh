#!/usr/bin/env bash
set -euo pipefail

# A deliberate WebView renderer crash can briefly make the emulator's ADB
# transport report "offline". Reconnect the transport before collecting logs
# or relaunching the app; do not treat the expected renderer death as an app
# process failure.
wait_for_adb() {
  for attempt in {1..60}; do
    adb start-server >/dev/null 2>&1 || true
    adb reconnect offline >/dev/null 2>&1 || true
    state=$(adb -s emulator-5554 get-state 2>/dev/null || true)
    if [[ "$state" == "device" ]]; then
      return 0
    fi
    sleep 2
  done
  adb devices -l
  echo "Emulator ADB transport did not recover after renderer termination" >&2
  return 1
}

apk=$(find "$GITHUB_WORKSPACE/apk-output" -name '*.apk' -print -quit)
test -n "$apk"
mkdir -p "$GITHUB_WORKSPACE/test-output"
# Emulator boot can finish before ADB has left its transient offline state.
# Poll for a fully connected device and restart the ADB server between attempts.
ready=0
for attempt in {1..30}; do
  state=$(adb get-state 2>/dev/null || true)
  if [[ "$state" == "device" ]]; then ready=1; break; fi
  adb start-server >/dev/null 2>&1 || true
  sleep 2
done
test "$ready" -eq 1 || { adb devices -l; echo "Emulator never became ADB-ready" >&2; exit 1; }
adb wait-for-device
adb install -r "$apk"
adb shell svc wifi disable
adb shell svc data disable
adb logcat -c
adb shell am start -W -n com.blendx3d.studio/.HybridActivity
sleep 30
adb shell pidof com.blendx3d.studio > /tmp/bx-start-pid
test -s /tmp/bx-start-pid
adb shell input tap 100 100
adb shell input swipe 250 350 450 350 500
adb shell input swipe 450 350 250 450 500
adb shell input keyevent KEYCODE_HOME
sleep 3
adb shell am start -W -n com.blendx3d.studio/.HybridActivity
sleep 10
adb shell pidof com.blendx3d.studio > /tmp/bx-resume-pid
diff -u /tmp/bx-start-pid /tmp/bx-resume-pid
sleep 5
adb shell dumpsys meminfo com.blendx3d.studio > /tmp/bx-meminfo-before.txt
awk '/TOTAL PSS:/ { for (i=1; i<=NF; i++) if ($i ~ /^[0-9]+$/) { print $i; exit } }' /tmp/bx-meminfo-before.txt > /tmp/bx-pss-before.txt
grep -Eq '^[0-9]+$' /tmp/bx-pss-before.txt || { cat /tmp/bx-meminfo-before.txt; exit 1; }
for cycle in {1..10}; do
  adb shell input swipe 250 350 450 350 400
  adb shell input keyevent KEYCODE_HOME
  sleep 2
  adb shell am start -W -n com.blendx3d.studio/.HybridActivity
  sleep 5
  adb shell pidof com.blendx3d.studio > /tmp/bx-cycle-pid
  diff -u /tmp/bx-start-pid /tmp/bx-cycle-pid
  echo "Endurance cycle $cycle"
done
adb shell dumpsys meminfo com.blendx3d.studio > /tmp/bx-meminfo-after.txt
awk '/TOTAL PSS:/ { for (i=1; i<=NF; i++) if ($i ~ /^[0-9]+$/) { print $i; exit } }' /tmp/bx-meminfo-after.txt > /tmp/bx-pss-after.txt
grep -Eq '^[0-9]+$' /tmp/bx-pss-after.txt || { cat /tmp/bx-meminfo-after.txt; exit 1; }
python3 -c "from pathlib import Path; b=int(Path('/tmp/bx-pss-before.txt').read_text()); a=int(Path('/tmp/bx-pss-after.txt').read_text()); g=a-b; print(f'Lifecycle PSS growth: {g} KB (baseline={b} KB final={a} KB)'); raise SystemExit(1 if g>51200 else 0)"
adb logcat -d > /tmp/bx-startup-log.txt
grep -F "Low-memory viewport: true" /tmp/bx-startup-log.txt
adb shell am force-stop com.blendx3d.studio
adb shell am start -W -n com.blendx3d.studio/.HybridActivity
sleep 20
adb shell pidof com.blendx3d.studio > /tmp/bx-restart-pid
test -s /tmp/bx-restart-pid
adb shell screencap -p /sdcard/bx-startup.png
adb pull /sdcard/bx-startup.png "$GITHUB_WORKSPACE/test-output/startup.png"
adb shell dumpsys meminfo com.blendx3d.studio > "$GITHUB_WORKSPACE/test-output/app-meminfo.txt"
cp /tmp/bx-startup-log.txt "$GITHUB_WORKSPACE/test-output/"
pid=$(adb shell pidof com.blendx3d.studio | tr -d '\r')
socket="webview_devtools_remote_$pid"
adb shell cat /proc/net/unix | grep -F "@$socket"
adb forward tcp:9222 "localabstract:$socket"
curl --fail --retry 10 --retry-all-errors --retry-delay 2 --max-time 5 http://127.0.0.1:9222/json/list > /tmp/bx-targets.json
python3 -m pip install --quiet websocket-client
python3 -c 'import json,websocket; t=json.load(open("/tmp/bx-targets.json")); p=next(x for x in t if x.get("type")=="page" and "/assets/index.html" in x.get("url","")); w=websocket.create_connection(p["webSocketDebuggerUrl"],timeout=10,suppress_origin=True); w.send(json.dumps({"id":1,"method":"Page.crash"})); w.close()'
sleep 10
wait_for_adb
adb logcat -d > "$GITHUB_WORKSPACE/test-output/renderer-recovery.txt"
grep -F "WebView renderer terminated" "$GITHUB_WORKSPACE/test-output/renderer-recovery.txt"
adb forward --remove tcp:9222
adb shell am start -W -n com.blendx3d.studio/.HybridActivity
sleep 20
adb shell pidof com.blendx3d.studio
adb logcat -b crash -d > "$GITHUB_WORKSPACE/test-output/crash-log.txt"
if grep -qE 'FATAL EXCEPTION|Fatal signal' "$GITHUB_WORKSPACE/test-output/crash-log.txt"; then exit 1; fi
