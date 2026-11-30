#!/bin/sh
set -eu
p=app/src/main/java/com/blendx3d/studio
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
kotlinc "$p/EngineOps.kt" "$p/engine/Math3D.kt" "$p"/mesh/*.kt "$p"/animation/*.kt tests/EngineOpsTest.kt -include-runtime -d "$out/test.jar"
java -jar "$out/test.jar"
