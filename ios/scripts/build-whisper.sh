#!/bin/bash
# «اكتشف الآية»: builds whisper.cpp (pinned, the same version Android uses) as a static
# xcframework for the iPhone and the simulator, CPU only. Output: ios/Vendor/whisper.xcframework
# (not committed; the iOS workflow builds or restores it before generating the project).
set -euo pipefail
VERSION=v1.9.6
IOS_MIN=16.0
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/Vendor/whisper.xcframework"
if [ -d "$OUT" ]; then echo "whisper.xcframework is ready"; exit 0; fi
WORK="$(mktemp -d)"
git clone -q --depth 1 --branch "$VERSION" https://github.com/ggml-org/whisper.cpp "$WORK/src"

build() { # name sdk
  local dir="$WORK/$1"
  cmake -S "$WORK/src" -B "$dir" -DCMAKE_BUILD_TYPE=Release \
    -DCMAKE_SYSTEM_NAME=iOS -DCMAKE_OSX_SYSROOT="$2" -DCMAKE_OSX_ARCHITECTURES=arm64 -DCMAKE_SYSTEM_PROCESSOR=arm64 \
    -DCMAKE_OSX_DEPLOYMENT_TARGET="$IOS_MIN" -DBUILD_SHARED_LIBS=OFF \
    -DWHISPER_BUILD_EXAMPLES=OFF -DWHISPER_BUILD_TESTS=OFF -DWHISPER_BUILD_SERVER=OFF \
    -DGGML_METAL=OFF -DGGML_BLAS=OFF -DGGML_NATIVE=OFF -DGGML_OPENMP=OFF > "$WORK/$1.log"
  cmake --build "$dir" --config Release -j "$(sysctl -n hw.ncpu)" >> "$WORK/$1.log" || { tail -40 "$WORK/$1.log"; exit 1; }
  mkdir -p "$dir/out/include"
  libtool -static -o "$dir/out/libwhisper.a" $(find "$dir" -name '*.a' -not -path "$dir/out/*")
  cp "$WORK/src/include/whisper.h" "$WORK/src/ggml/include/"*.h "$dir/out/include/"
  printf 'module whisper {\n  header "whisper.h"\n  link "c++"\n  export *\n}\n' > "$dir/out/include/module.modulemap"
}
build device iphoneos
build sim iphonesimulator
mkdir -p "$ROOT/Vendor"
xcodebuild -create-xcframework \
  -library "$WORK/device/out/libwhisper.a" -headers "$WORK/device/out/include" \
  -library "$WORK/sim/out/libwhisper.a" -headers "$WORK/sim/out/include" \
  -output "$OUT"
rm -rf "$WORK"
echo "built $OUT"
