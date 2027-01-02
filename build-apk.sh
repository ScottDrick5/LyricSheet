#!/bin/bash
# Builds LyricSheet.apk for Android. Needs Java 21 and the Android SDK (GitHub's build machines have both).
# Release builds set LYRIC_VERSION and LYRIC_BUILD_NUMBER. ANDROID_KEYSTORE (base64) is the signing key.
set -e
cd "$(dirname "$0")"

npx cap sync android
VERSION="${LYRIC_VERSION:-}"
perl -pi -e "s/__LYRIC_VERSION__/${VERSION:-dev}/g; s/__LYRIC_BUILT__/$(date -u +%Y-%m-%d)/g" android/app/src/main/assets/public/index.html

if [ -n "${ANDROID_KEYSTORE:-}" ]; then
  export LYRIC_KEYSTORE_FILE="$(mktemp)"
  trap 'rm -f "$LYRIC_KEYSTORE_FILE"' EXIT
  printf '%s' "$ANDROID_KEYSTORE" | tr -d ' \r\n' | base64 -d > "$LYRIC_KEYSTORE_FILE"
else
  echo "::warning::No ANDROID_KEYSTORE secret: this app can't be installed over an earlier one."
fi

(cd android && ./gradlew --no-daemon assembleRelease)
cp android/app/build/outputs/apk/release/app-release.apk LyricSheet.apk
echo "Done: $(pwd)/LyricSheet.apk"
