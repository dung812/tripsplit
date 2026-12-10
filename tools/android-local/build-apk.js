#!/usr/bin/env node
// Build an Android release APK in Docker, using the EAS keystore by default.
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '../..');
const image = 'tripsplit-android-builder:1';
const versionFile = path.join(__dirname, 'version-code.json');
const args = process.argv.slice(2);
const allowed = new Set(['--debug-sign', '--all-abis', '--rebuild-image', '--version-code']);

function fail(message) {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

for (let i = 0; i < args.length; i++) {
  if (!allowed.has(args[i])) fail(`Tùy chọn không hỗ trợ: ${args[i]}`);
  if (args[i] === '--version-code') i++;
}

const has = (flag) => args.includes(flag);
const versionArgIndex = args.indexOf('--version-code');
const requestedVersion = versionArgIndex < 0 ? undefined : args[versionArgIndex + 1];
const debugSign = has('--debug-sign');
const credentialsFile = path.join(root, 'credentials.json');

if (spawnSync('docker', ['info'], { stdio: 'ignore' }).status !== 0) {
  fail('Docker Desktop chưa chạy. Mở Docker Desktop rồi chạy lại.');
}

if (!debugSign) {
  if (!fs.existsSync(credentialsFile)) {
    fail('Chưa có credentials.json và keystore EAS. Chạy npx --yes eas-cli@16.32.0 credentials --platform android, chọn profile preview, rồi tải credentials về máy. Xem README.md.');
  }
  try {
    const key = JSON.parse(fs.readFileSync(credentialsFile, 'utf8')).android.keystore;
    if (!key || !key.keystorePath || !key.keystorePassword || !key.keyAlias || !key.keyPassword ||
        !fs.existsSync(path.resolve(root, key.keystorePath))) {
      fail('credentials.json hoặc file keystore chưa đầy đủ. Hãy tải lại credentials từ EAS.');
    }
  } catch (error) {
    fail(`Không đọc được credentials.json: ${error.message}`);
  }
}

const state = JSON.parse(fs.readFileSync(versionFile, 'utf8'));
if (!debugSign && requestedVersion === undefined && state.lastLocal === 0) {
  fail('Lần build ký EAS đầu tiên cần --version-code <số lớn hơn APK đang cài>. Xem docs/BUILD-LOCAL.md.');
}
const versionCode = requestedVersion === undefined
  ? (debugSign ? 1 : state.lastLocal + 1)
  : Number(requestedVersion);
if (!Number.isSafeInteger(versionCode) || versionCode < 1) fail('versionCode phải là số nguyên dương.');
if (!debugSign && versionCode <= state.lastLocal) {
  fail(`versionCode phải lớn hơn bản local trước (${state.lastLocal}).`);
}

function run(command, commandArgs) {
  const result = spawnSync(command, commandArgs, { stdio: 'inherit' });
  if (result.error) fail(result.error.message);
  if (result.status !== 0) fail(`${command} thất bại (mã ${result.status}). Xem log phía trên.`);
}

if (spawnSync('docker', ['image', 'inspect', image], { stdio: 'ignore' }).status !== 0 || has('--rebuild-image')) {
  console.log(`==> Tạo Docker image ${image}`);
  run('docker', ['build', '-t', image, __dirname]);
}

console.log(`==> Build APK versionCode ${versionCode} (${debugSign ? 'debug key' : 'EAS keystore'})`);
run('docker', [
  'run', '--rm',
  '--mount', `type=bind,source=${root},target=/src`,
  '-v', 'tripsplit-gradle:/root/.gradle',
  '-v', 'tripsplit-npm:/root/.npm',
  '-v', 'tripsplit-work:/work',
  '-e', `ANDROID_VERSION_CODE=${versionCode}`,
  '-e', `TRIPSPLIT_SIGNING=${debugSign ? 'debug' : 'eas'}`,
  '-e', `TRIPSPLIT_ABIS=${has('--all-abis') ? 'armeabi-v7a,arm64-v8a,x86,x86_64' : 'arm64-v8a'}`,
  image, 'bash', '-c',
  "sed 's/\\r$//' /src/tools/android-local/build-in-container.sh > /tmp/build.sh && bash /tmp/build.sh",
]);

if (!debugSign) {
  fs.writeFileSync(versionFile, JSON.stringify({ ...state, lastLocal: versionCode }, null, 2) + '\n');
}
console.log(`\n✔ APK đã tạo trong dist-apk/ (versionCode ${versionCode}).`);
