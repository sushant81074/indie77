#!/usr/bin/env bash
# Builds the Android APK: the site (see app.env) into ./www, then the native project.
#   npm run build                                   test build for this Mac's API
#   LOGO_API_ORIGIN=https://api.example.com npm run build   for a hosted API
# The APK lands in ./dist. Runs on macOS and on Linux (the GitHub Actions build).
#
# Release signing (needed for in-place updates): set all four and the APK is signed
# with that key instead of the debug key. Every update must use the same key.
#   ANDROID_KEYSTORE_FILE  ANDROID_KEYSTORE_PASSWORD  ANDROID_KEY_ALIAS  ANDROID_KEY_PASSWORD
# VERSION_CODE / VERSION_NAME may be set (the pipeline gives player and admin the same
# version); otherwise they come from the clock.
set -euo pipefail
source "$(dirname "$0")/env.sh"
# Every build is a newer version (so Android always offers it as an update). The
# version name is the build date only: the server's address is never shown.
export VERSION_CODE="${VERSION_CODE:-$(( $(date +%s) / 60 ))}"
export VERSION_NAME="${VERSION_NAME:-$(date +%Y.%m.%d-%H%M)}"
bash "$APP_DIR/scripts/build-web.sh"
cd "$APP_DIR"
[ -d android ] || npx cap add android
npx cap sync android
# The app's name on the phone: cap add writes it once, so a renamed app (app.env APP_NAME) is set here.
APP_NAME="$APP_NAME" perl -0pi -e 'my $n = $ENV{APP_NAME}; $n =~ s/&/&amp;/g; $n =~ s/</&lt;/g; $n =~ s/\x27/\\\x27/g; s{(<string name="(?:app_name|title_activity_main)">)[^<]*(</string>)}{$1$n$2}g' android/app/src/main/res/values/strings.xml
node "$APP_DIR/scripts/android-network.js"
node "$APP_DIR/scripts/android-signing.js"
node "$APP_DIR/scripts/make-art.js"
perl -pi -e "s/versionCode \d+/versionCode $VERSION_CODE/; s/versionName \".*\"/versionName \"$VERSION_NAME\"/" android/app/build.gradle
cd android
chmod +x gradlew
if [ -n "${ANDROID_KEYSTORE_FILE:-}" ]; then
  ./gradlew --quiet assembleRelease
  BUILT=app/build/outputs/apk/release/app-release.apk
  SIGNED="release key"
else
  ./gradlew --quiet assembleDebug
  BUILT=app/build/outputs/apk/debug/app-debug.apk
  SIGNED="debug key (test only: can't update a release-signed install)"
fi
mkdir -p "$APP_DIR/dist"
# Named {domain}-{role}.apk (e.g. indie.club-player.apk); $APK_NAME.apk until
# app.env has the client's DOMAIN. The server's address is never in the name.
if [ -n "${DOMAIN:-}" ]; then OUT="$APP_DIR/dist/$DOMAIN-${ROLE:-app}.apk"; else OUT="$APP_DIR/dist/$APK_NAME.apk"; fi
find "$APP_DIR/dist" -maxdepth 1 -name '*.apk' -delete
cp "$BUILT" "$OUT"
# The same site as a live update (dist/web), and what the APK's native part is made of.
node "$APP_DIR/scripts/web-release.js"
echo "APK: $OUT (version $VERSION_NAME, code $VERSION_CODE, signed with the $SIGNED)"
