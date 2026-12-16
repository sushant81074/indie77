// Release signing: when ANDROID_KEYSTORE_FILE (and its passwords and alias) are set,
// the release build is signed with that key. The values are read from the environment
// at build time, so no secret is ever written into the project. Run after `cap sync`.
const fs = require("fs");
const path = require("path");

const gradlePath = path.join(__dirname, "..", "android", "app", "build.gradle");
let gradle = fs.readFileSync(gradlePath, "utf8");
const MARK = "// release signing (scripts/android-signing.js)";
if (!gradle.includes(MARK)) {
  gradle = gradle.replace(
    /android\s*\{/,
    `android {
    ${MARK}
    signingConfigs {
        release {
            if (System.getenv("ANDROID_KEYSTORE_FILE")) {
                storeFile file(System.getenv("ANDROID_KEYSTORE_FILE"))
                storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
                keyAlias System.getenv("ANDROID_KEY_ALIAS")
                keyPassword System.getenv("ANDROID_KEY_PASSWORD")
            }
        }
    }`,
  );
  gradle = gradle.replace(/(buildTypes\s*\{\s*release\s*\{)/, `$1\n            signingConfig signingConfigs.release`);
  fs.writeFileSync(gradlePath, gradle);
}
const missing = ["ANDROID_KEYSTORE_FILE", "ANDROID_KEYSTORE_PASSWORD", "ANDROID_KEY_ALIAS", "ANDROID_KEY_PASSWORD"].filter((k) => !process.env[k]);
if (process.env.ANDROID_KEYSTORE_FILE && missing.length) {
  console.error(`Release signing needs ${missing.join(", ")}`);
  process.exit(1);
}
console.log(process.env.ANDROID_KEYSTORE_FILE ? "Android: release build, signed with the release key" : "Android: debug build (no release key set)");
