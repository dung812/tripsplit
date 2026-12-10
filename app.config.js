// Bản build Docker đặt versionCode trước khi Expo tạo thư mục Android.
// Build EAS tiếp tục dùng bộ đếm versionCode trên máy chủ EAS.
module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    ...(process.env.ANDROID_VERSION_CODE
      ? { versionCode: Number(process.env.ANDROID_VERSION_CODE) }
      : {}),
  },
});
