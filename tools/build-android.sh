#!/usr/bin/env bash
# tools/build-android.sh debug    -> release/goods-arrange-puzzle-3d-test.apk (test ads, for your phone)
# tools/build-android.sh release  -> release/goods-arrange-puzzle-3d.aab for Google Play (needs android/keystore.properties and ads.properties)
set -euo pipefail
cd "$(dirname "$0")/.."; kind="${1:-debug}"; export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
jdk() { [ -x "$1/bin/javac" ] && [ "$("$1/bin/javac" -version 2>&1 | grep -oE '[0-9]+' | head -1)" -ge 21 ]; }
for j in "${JAVA_HOME:-}" /usr/lib/jvm/*21* /opt/android-studio/jbr; do if jdk "$j"; then export JAVA_HOME="$j"; found=1; break; fi; done
[ -n "${found:-}" ] || { echo "JDK 21 not found. Install one or set JAVA_HOME." >&2; exit 1; }
npm run -s build; npx cap sync android; mkdir -p release; cd android; g="./gradlew --no-daemon --max-workers=2 --console=plain"
if [ "$kind" = release ]; then
  [ -f keystore.properties ] || echo "NOTE: no android/keystore.properties, so the bundle is NOT signed and Google Play will refuse it. See README." >&2
  $g bundleRelease; cp app/build/outputs/bundle/release/app-release.aab ../release/goods-arrange-puzzle-3d.aab; echo "Made release/goods-arrange-puzzle-3d.aab"
else $g assembleDebug; cp app/build/outputs/apk/debug/app-debug.apk ../release/goods-arrange-puzzle-3d-test.apk; echo "Made release/goods-arrange-puzzle-3d-test.apk"; fi
