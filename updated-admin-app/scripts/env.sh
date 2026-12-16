# Shared settings for the build scripts (sourced, not run).
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# Which site this app wraps, and how the app is named (see app.env).
source "$APP_DIR/app.env"
SITE_DIR="${SITE_DIR:-$APP_DIR/$SITE}"
export APP_ID APP_NAME APK_NAME ART_LABEL DOMAIN ROLE BRAND BAR_COLOR UPDATE_FEED

# Java 21 and the Android SDK (Homebrew locations unless already set).
export JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home}"
export ANDROID_HOME="${ANDROID_HOME:-/opt/homebrew/share/android-commandlinetools}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"

# The API the app talks to. Default: the local test server on this Mac,
# reached over Wi-Fi (phones and emulators can't use "localhost" for it).
if [ -z "${LOGO_API_ORIGIN:-}" ]; then
  MAC_IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)"
  LOGO_API_ORIGIN="http://${MAC_IP:-10.0.2.2}:5055"
fi
export LOGO_API_ORIGIN="${LOGO_API_ORIGIN%/}"
