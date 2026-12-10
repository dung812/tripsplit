# Build APK Android trên máy

`npm run build:local` dùng Docker Desktop để tạo APK release bằng Expo Prebuild và Gradle. Quá trình này chạy trên máy, không dùng lượt build EAS. Docker chứa Node 18.20.8, JDK 17 và Android SDK/NDK; Windows không cần cài Android SDK. Lần đầu tải image và các gói Gradle sẽ tốn thời gian và vài GB dung lượng.

Trên máy hiện tại, project `@knguyn16/tripsplit` đã được liên kết, keystore EAS đã tải về và APK local đầu tiên đã build thành công với `versionCode` 1. Để build bản tiếp theo, mở Docker Desktop rồi chạy `npm run build:local`. Dùng APK trong `dist-apk/` **không có** hậu tố `-DEBUG-SIGNED` để cài trên điện thoại.

## Chuẩn bị một lần

1. Mở Docker Desktop và đợi đến khi Docker Engine chạy.
2. Chạy `npm install` trong thư mục TripSplit.
3. Nếu chuyển sang máy khác, dùng đúng project EAS `@knguyn16/tripsplit` và tải lại **keystore đã ký bản đang cài**. `app.json` đã có `extra.eas.projectId`; không chạy `eas init` để tạo project khác.

```powershell
npx eas-cli@16.32.0 login
$env:EAS_NO_VCS = '1'
npx eas-cli@16.32.0 credentials --platform android
```

Trong `credentials`, chọn profile `preview` → `credentials.json: Upload/Download credentials between EAS servers and your local json` → `Download credentials from EAS to credentials.json`. Kiểm tra có `credentials.json` và file keystore mà nó chỉ tới. Hai loại file này đã được `.gitignore` bỏ qua; giữ riêng, không chia sẻ. Việc tải keystore không tạo build EAS.

## Chọn versionCode cho bản ký đầu tiên

Android chỉ cài đè nếu `versionCode` của APK mới **lớn hơn** bản đang cài. Xem bản đang cài bằng ADB (nếu có):

```powershell
adb shell dumpsys package com.tripsplit.app | Select-String 'versionCode='
```

Hoặc xem bộ đếm EAS (sau khi liên kết đúng project):

```powershell
npx eas-cli@16.32.0 build:version:get --platform android --profile preview
```

Chỉ khi bắt đầu với bộ đếm local mới, truyền một số lớn hơn bản đang cài. Ví dụ **chỉ khi bản đang cài là 2**, dùng `--version-code 3`:

```powershell
node tools/android-local/build-apk.js --version-code 3
```

Sau khi build thành công, `tools/android-local/version-code.json` lưu số vừa dùng. Các lần sau chỉ cần:

```powershell
npm run build:local
```

APK nằm ở `dist-apk/ChiaTienNhom-<version>-vc<versionCode>.apk`. Mặc định chỉ build `arm64-v8a` cho Samsung S24 Ultra. Nếu cần APK cho các kiến trúc khác:

```powershell
node tools/android-local/build-apk.js --all-abis
```

## Build thử khi chưa có keystore

```powershell
node tools/android-local/build-apk.js --debug-sign
```

Lệnh này vẫn tạo APK release để kiểm tra biên dịch, nhưng ký bằng debug key và đặt hậu tố `-DEBUG-SIGNED`. **Không cài đè được bản EAS đang chứa dữ liệu.** Dùng máy giả lập hoặc thiết bị chưa cài TripSplit; không gỡ app cũ chỉ để cài bản thử. Build thử không tăng bộ đếm local.

## Khi quay lại EAS

Trước khi tạo bản EAS tiếp theo, đặt bộ đếm EAS cao hơn `lastLocal` trong `tools/android-local/version-code.json`:

```powershell
npx eas-cli@16.32.0 build:version:set --platform android --profile preview
```

Giữ nguyên `android.package` là `com.tripsplit.app` và dùng cùng keystore để cài đè mà không mất dữ liệu SQLite.
