#!/usr/bin/env bash
set -euo pipefail

APP=/work/app
ABIS="${TRIPSPLIT_ABIS:-arm64-v8a}"
export CI=1 EXPO_NO_TELEMETRY=1

echo '==> Đồng bộ mã nguồn (giữ node_modules Linux)'
mkdir -p "$APP"
find "$APP" -mindepth 1 -maxdepth 1 ! -name node_modules -exec rm -rf {} +
tar -C /src \
  --exclude=./node_modules --exclude=./android --exclude=./ios --exclude=./.git \
  --exclude=./dist --exclude=./dist-apk --exclude=./.expo \
  --exclude=./credentials --exclude=./credentials.json \
  -cf - . | tar -C "$APP" -xf -
cd "$APP"

LOCK_HASH=$(sha1sum package-lock.json | cut -d' ' -f1)
if [ -d node_modules ] && [ -f node_modules/.lock-hash ] && [ "$(cat node_modules/.lock-hash)" = "$LOCK_HASH" ]; then
  echo '==> node_modules đã có sẵn'
else
  echo '==> npm ci (Linux)'
  npm ci --no-audit --no-fund
  echo "$LOCK_HASH" > node_modules/.lock-hash
fi

export NODE_ENV=production
echo '==> expo prebuild (Android)'
npx expo prebuild --platform android --clean --no-install

if [ "${TRIPSPLIT_SIGNING:-}" = eas ]; then
  echo '==> Ký bằng keystore EAS'
  eval "$(node -e '
    const c = require("/src/credentials.json").android.keystore;
    const q = (s) => "\x27" + String(s).replace(/\x27/g, "\x27\\\x27\x27") + "\x27";
    console.log("export TRIPSPLIT_KEYSTORE_PATH=" + q(require("path").resolve("/src", c.keystorePath)));
    console.log("export TRIPSPLIT_KEYSTORE_PASSWORD=" + q(c.keystorePassword));
    console.log("export TRIPSPLIT_KEY_ALIAS=" + q(c.keyAlias));
    console.log("export TRIPSPLIT_KEY_PASSWORD=" + q(c.keyPassword));
  ')"
  test -f "$TRIPSPLIT_KEYSTORE_PATH"
  cat >> android/app/build.gradle <<'GRADLE'

// Local release signing; generated files are not committed.
android {
    signingConfigs {
        tripsplitRelease {
            storeFile file(System.getenv("TRIPSPLIT_KEYSTORE_PATH"))
            storePassword System.getenv("TRIPSPLIT_KEYSTORE_PASSWORD")
            keyAlias System.getenv("TRIPSPLIT_KEY_ALIAS")
            keyPassword System.getenv("TRIPSPLIT_KEY_PASSWORD")
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.tripsplitRelease
        }
    }
}
GRADLE
else
  echo '==> Ký bằng debug key (chỉ dùng để kiểm tra)'
fi

echo "==> Gradle assembleRelease (ABIs: $ABIS, versionCode: $ANDROID_VERSION_CODE)"
cd android
./gradlew assembleRelease \
  -PreactNativeArchitectures="$ABIS" \
  --no-daemon --console=plain \
  -Dorg.gradle.jvmargs='-Xmx4g -XX:MaxMetaspaceSize=1g -Dfile.encoding=UTF-8'

APK=app/build/outputs/apk/release/app-release.apk
VERSION=$(node -p "require('$APP/app.json').expo.version")
SUFFIX=$([ "${TRIPSPLIT_SIGNING:-}" = eas ] && echo '' || echo '-DEBUG-SIGNED')
OUT="/src/dist-apk/ChiaTienNhom-${VERSION}-vc${ANDROID_VERSION_CODE}${SUFFIX}.apk"
mkdir -p /src/dist-apk
cp "$APK" "$OUT"

echo '==> Kiểm tra chữ ký APK'
apksigner verify --print-certs "$OUT" | grep -E 'SHA-256|DN'
echo '==> Thông tin package/versionCode'
"$ANDROID_HOME/build-tools/35.0.0/aapt2" dump badging "$OUT" | sed -n '1p'
echo "==> Xong: $OUT ($(du -h "$OUT" | cut -f1))"
