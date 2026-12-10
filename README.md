# Chia tiền nhóm

App Android (Expo SDK 52 · React Native 0.76 · TypeScript) để ghi chi tiêu nhóm và tính ai được hoàn, ai đóng thêm. Chạy offline, dữ liệu lưu trong SQLite trên máy.

## 1. Chuẩn bị (làm một lần)

Máy Windows với Node 18.20.8:

```bash
npm install
```

Đăng nhập Expo nếu dùng EAS. Node 18 phải dùng EAS CLI 16:

```bash
npx eas-cli@16 login
```

## 2. Gắn EAS project

Project đã liên kết trong `app.json`: `@knguyn16/tripsplit`. Keystore EAS của `com.tripsplit.app` đã được tạo và tải về máy này. Không chạy `eas init` lại. Khi chuyển máy, giữ nguyên `extra.eas.projectId` và tải lại keystore theo [hướng dẫn build local](docs/BUILD-LOCAL.md).

## 3. Build APK

### Build trên máy

Mở Docker Desktop rồi chạy:

```bash
npx tsc --noEmit
npm test
npm run build:local
```

APK đã ký bằng keystore EAS nằm trong `dist-apk/`. Các bản local sau tự tăng `versionCode`. Xem [hướng dẫn build local](docs/BUILD-LOCAL.md) nếu chuyển máy hoặc cần tải lại keystore.

### Build trên EAS

```bash
npx tsc --noEmit
npm test
npx eas-cli@16 build -p android --profile preview
```

Trước khi quay lại build EAS sau bản local, tăng bộ đếm EAS theo [hướng dẫn build local](docs/BUILD-LOCAL.md). Mở link APK trên S24 Ultra và cài trực tiếp.

## 4. Cập nhật giữ dữ liệu

- Cài **đè** APK mới lên app cũ, **không gỡ app**.
- Giữ nguyên `android.package` = `com.tripsplit.app`, EAS project và keystore. Đổi tên hiển thị không ảnh hưởng dữ liệu.
- Bản này có migration dọn đúng các chuyến mẫu cũ. Dữ liệu các chuyến khác được giữ.
## 5. Checklist kiểm tra trên điện thoại (Phase 2)

**Cập nhật và dữ liệu**
- [ ] Cài đè APK mới, không gỡ bản cũ. Dữ liệu chuyến thật còn đủ; chuyến tên chính xác “Chuyến mẫu Đà Lạt” hoặc “Chuyến mẫu” đã được dọn.
- [ ] Mở lần đầu không còn nút tạo chuyến mẫu. Cài đặt không còn dòng tạo chuyến mẫu; hình giới thiệu dùng tên trung tính.
- [ ] Nhấn dấu ? ở danh sách chuyến và “Hướng dẫn sử dụng” trong Cài đặt; mở/đóng từng mục được.

**Thao tác chạm**
- [ ] Ở Chuyến mới: chạm từng chip bạn bè đã lưu, số người và màu chọn đổi ngay, kể cả lúc bàn phím đang mở. Giữ chip để xóa khỏi gợi ý; chuyến cũ không bị ảnh hưởng.
- [ ] Chạm các nút Tạo chuyến, Thêm bạn, Bắt đầu, tab Khoản chi/Tổng kết/Thành viên, FAB, gợi ý tên chi, avatar người chia, Ai trả, Lưu, Lưu & tiếp, sửa/xóa chi, Cọc, menu thành viên, đổi tên/xóa chuyến, ô xuất và Lưu máy/Chia sẻ.
- [ ] Mở menu rồi chọn Đổi tên hoặc Xóa: sheet tiếp theo hiện đúng; nút Back Android đóng sheet trên cùng. Bàn phím không che ô nhập hay nút lưu.

**Tự nhập chuyến kiểm tra**
- [ ] Tạo chuyến 4 người (bạn + 3 bạn), cọc 2.000.000 ₫ cho mỗi bạn. Ghi 284.000 và 320.000 cho cả 4; 238.000 bỏ người thứ 3; 595.000 chỉ chọn bạn và người thứ 3.
- [ ] Tổng kết hoàn lần lượt 1.769.667 / 1.551.500 / 1.769.667 ₫; bạn bù 527.834 ₫. Cọc 6.000.000, chi 1.437.000, quỹ còn 4.563.000 ₫.
- [ ] Thử chuyến chưa có cọc, chỉ có người cầm quỹ, người không tham gia khoản chi, quỹ âm, tên rất dài và trên 7 thành viên.

**Xuất và hiệu ứng**
- [ ] Với từng định dạng PNG, PDF, Excel, Văn bản: xuất khi làm tròn tắt và khi bật 1.000 / 5.000 / 10.000 ₫. Báo cáo làm tròn phải hiện số chính xác và chênh lệch người cầm quỹ; màn Tổng kết vẫn giữ số chính xác.
- [ ] Ở bước 1.000 ₫, ba bạn được hoàn 1.770.000 / 1.552.000 / 1.770.000 ₫ và chênh lệch người cầm quỹ −1.166 ₫. Trong Excel, đổi bước tại ô B3 và kiểm tra cột Làm tròn tự tính lại.
- [ ] PNG lưu vào Bộ sưu tập và chia sẻ được; PDF mở đúng dấu tiếng Việt; Excel có 4 sheet; Văn bản sao chép/dán được. Chọn thư mục PDF/Excel lần đầu, lần sau tự lưu; nếu mất quyền thư mục, app hỏi lại.
- [ ] Sau khi Lưu khoản chi, đồng xu bay vào quỹ, số quỹ đếm xuống, vòng phần trăm cập nhật. Khi xuất, vòng tiến trình/check và thẻ file hiện. Bật “Xóa hiệu ứng” trong Android để kiểm tra chuyển động rút gọn.

## Cấu trúc

Xem `AGENTS.md` để biết kiến trúc, quy tắc tính tiền, kiểm thử và trạng thái Phase 2.