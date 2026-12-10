# Chia tiền nhóm — project context for AI coding agents

Personal Android app (single user, offline-first) to log shared expenses during group trips and settle with friends.
The owner is the **treasurer**: friends give him a deposit (cọc); expenses are split equally among selected people;
at the end the app shows who gets a refund and who pays extra. Display name "Chia tiền nhóm" (formerly "TripSplit").

## Hard constraints
- **UI language: Vietnamese.** Every user-facing string is Vietnamese. Reports the agent writes back to the owner: **Vietnamese**.
- Stack: Expo **SDK 52**, React Native **0.76** (New Architecture on), React **18.3**, TypeScript strict, expo-router **4.0.x**, expo-sqlite (sync API). Android first (Samsung S24 Ultra).
- Dev machine: **Node 18.20.8 on Windows**. Do NOT upgrade Expo SDK / React / React Native. Do not add packages that need Node >= 20 to install/build. EAS CLI must be run as `npx eas-cli@16 …` (newer eas-cli needs Node 20).
- Always install native/Expo packages with `npx expo install <pkg>` (SDK-compatible versions).
- `package.json > overrides` pins `@react-navigation/*` to versions contemporary with expo-router 4.0.22 (newer core lacks `query-string`, which breaks bundling). Do not remove.
- Builds: EAS, `npx eas-cli@16 build -p android --profile preview` → APK installed directly. Keep `android.package` = `com.tripsplit.app` and the EAS-managed keystore, otherwise updates lose data.
- No PIN, no encryption, no heavy JS work at startup. Opening the DB + migrations is synchronous and small. Fonts are **embedded at build time** (expo-font config plugin), never loaded at runtime.
- **Touch safety (RN 0.76 + Reanimated 3.16, New Architecture):**
  - Do NOT use RN `<Modal>` for sheets/dialogs: on Android its 0×0 → real-size state update can be lost (view is preallocated and the dialog shows before React commits), leaving content collapsed in the top-left corner. All sheets render through `<SheetHost/>` (mounted once in `src/app/_layout.tsx`); `<Sheet>` only registers props.
  - Never animate `transform` on a view that CONTAINS pressables. Reanimated writes transform/opacity straight to native views, not to the shadow tree, and Pressable measures its press region from the shadow tree, so the press is cancelled on the first finger move. Animate layout props instead (`top`, as in `Sheet` / `Appear`), or put the transform on a child inside the Pressable (as in `Pressy`, `Fab`).
- Dark mode first (default); light "paper" theme supported. Colors only from `useTheme().colors` (tokens in `src/theme/tokens.ts`). Never hard-code colors in screens (illustrations/export previews that mimic paper/Excel are the only exceptions).

## Money & settlement rules (single source of truth: `src/domain/`)
- All money = **integer đồng**. Never store/compute floats for money. Display with `formatVND` / `groupDigits` (`1.769.000 ₫`).
- Amount entry: default "nghìn" mode (type `284` => 284.000 ₫), toggle to full-đồng mode (`src/ui/AmountField.tsx`).
- Each expense: amount, title, time (epoch ms), `paidBy` (null = from the fund held by treasurer; otherwise a friend who advanced the money), `sharerIds` (split **equally**; treasurer may be excluded).
- Per friend: `contributed = deposits + advanced`; `share` = exact sum of amount/n over their expenses (BigInt fractions), expressed **to the nearest đồng** (VND has no smaller unit); `balance = contributed - share` (> 0 refund, < 0 pays extra).
- Màn Tổng kết và dữ liệu lưu luôn dùng số chính xác tới đồng. Khi xuất báo cáo, người dùng có thể tùy chọn làm tròn kết quả từng bạn đến bội gần nhất của 1.000 / 5.000 / 10.000 ₫. Đúng nửa bước nghiêng về phía bạn bè (hoàn tăng, đóng thêm giảm); người cầm quỹ nhận chênh lệch công khai. Không làm tròn phần chi.
- Treasurer: `share = (sum of shared expenses) - (sum of friends' shares)` so the ledger always balances exactly (he absorbs sub-đồng remainders, at most a few đồng); `holderNet = fundCash - totalRefund + totalCollect` (negative = he tops up = his own share).
- Do not change these rules without the owner's confirmation. Tests in `src/domain/domain.test.ts` encode the owner's real example (Hoàng 1.769.667, Đức 1.551.500, Duy 1.769.667 refunded; treasurer tops up 527.834).

## Trip planning (lịch trình + địa điểm) — separate from money
- Tables `plan_items`, `places` and column `trips.plan_days` (migration v3). Logic in `src/domain/plan.ts`, UI in `src/features/plan/`, exports `src/export/planPdf.ts`, `planXlsx.ts`.
- **Hard rule (owner-confirmed 2026-11-23):** planning and money are two independent sources. Estimated costs (`est_amount`) are reference text only: never summed, never fed into settlement/report/exports of the Summary, never used to create expenses or suggest deposits. `settlement.ts`, `report.ts`, `xlsx.ts`, `pdfHtml.ts`, `useTripData.ts` must not read plan data (guarded by `plan.test.ts`).
- Shared plan exports (PNG/PDF/XLSX/text) never contain settlement numbers; estimates are OFF by default (`DEFAULT_SHARE_OPTIONS`) and always go through `filterPlanDoc`.

## Design system — "Sổ cái lặng" (Quiet Ledger)
- Ink-dark surfaces, hairline borders, ONE accent (saffron `#F2B84B`); sage = refund (hoàn lại), coral = pay extra / top up (đóng thêm / bù thêm).
- Numbers in **Fraunces** serif (`<T v="num">`, `<Money>`), UI text in **Be Vietnam Pro** (`<T>` variants). On Android, font family = file name (`BeVietnamPro-SemiBold`, `Fraunces-Medium`…); never combine `fontWeight` with these families.
- Member colours: treasurer ivory with a saffron dot, friends rotate `colors.hues` by order (`memberHue`).
- Category icon is inferred from the expense title (`src/domain/category.ts`, accent-insensitive keywords) — no category field in DB.
- Motion (react-native-reanimated 3, UI thread): rise-in 18 px + fade with 70 ms stagger (`Appear`), spring tab pill (damping 20 / stiffness 260), press scale 0.96 (`Pressy`), count-up 600 ms (`useCountUp`), bars grow (`Bar`), sheets slide 320 ms (`Sheet`). Every animation honours `useReducedMotion()` (fade only). Haptics via `src/ui/haptics.ts`.
- Design boards (PNG) were approved by the owner; keep new UI consistent with them.

## Architecture
```
src/app/                    expo-router screens (custom headers, headerShown:false)
  index.tsx                 onboarding gate (setting 'onboarded') + trip list
  onboarding.tsx            "Xem lại giới thiệu" from Settings
  trip/new.tsx              create trip
  trip/[id]/index.tsx       trip detail: fund hero + next-up strip + sticky Segmented tabs (Khoản chi / Tổng kết / Thành viên / Kế hoạch) + FAB / export bar
  trip/[id]/expense.tsx     add / edit expense (slide_from_bottom)
  settings.tsx
  guide.tsx                hướng dẫn dạng accordion
src/features/               Onboarding (+ illustrations built from app components), trip/* tabs & sheets, ShareCard
src/ui/                     design-system components (Text T, Money, Avatar, controls, Sheet, Segmented, Fab, AmountField, motion, Icon (SVG))
src/export/                 report exports: pdfHtml.ts (expo-print HTML), xlsx.ts (own minimal XLSX writer with real formulas), zip.ts, exporter.ts (files, share, save)
src/domain/                 pure logic + tests: money, dates (no Intl), settlement, labels, category, report, rounding (chỉ bản xuất)
src/db/                     SQLite (APPEND-ONLY migrations via PRAGMA user_version), repo (sync queries; every mutation calls notifyChange()), live (useLiveQuery)
src/theme/                  tokens.ts (palettes, fonts, radius, motion) + theme.tsx (ThemeProvider reads mode synchronously)
assets/fonts/               embedded TTFs (also read as base64 to embed into PDFs)
```
Settings keys: `theme`, `myName`, `onboarded` ('1'), `exportDir` (SAF directory URI for saving PDF/XLSX), `exportRounding` (`off` / `1000` / `5000` / `10000`).

## Exports (all four use `buildReport()` so numbers always match the Summary tab)
- PNG: `ShareCard` rendered off-screen in the trip screen, captured with react-native-view-shot; save → MediaLibrary.
- PDF: `buildPdfHtml()` → `expo-print printToFileAsync` (A4), fonts embedded as base64 @font-face, fallback to system fonts.
- XLSX: `buildXlsx()` → 4 sheets (Tổng kết, Khoản chi, Cọc, Từng người) with real formulas + cached values; verified by recalculating in LibreOffice.
- Text: `reportText()` → clipboard / Share.
- Save PDF/XLSX to device via Storage Access Framework (user picks a folder once).
- Bốn định dạng đều nhận cùng bản `applyExportRounding(report, step)` khi người dùng bật tùy chọn; bản gốc vẫn giữ nguyên cho màn Tổng kết.

## Commands
```
npm install
npx tsc --noEmit            # must be clean
npm test                    # domain + report tests (Node 18 OK)
npm run test:db             # repo tests on node:sqlite (needs Node >= 22.5, dev-only)
npx expo export --platform android --output-dir <tmp>   # verifies Metro bundling
```
Run typecheck + tests before declaring a task done. UI cannot be run in CI; list phone-verification steps for the owner.

## Delivery protocol
After each task the agent reports to the owner **in Vietnamese**: what changed, files touched, how it was verified, and what to check on the phone.

## Phase status
- Phase 1 (done, by Claude; corrected 2026-11-14 to remove round-up-to-1.000 logic): redesign per approved boards (A system, B screens, C motion, D exports, E onboarding); rename to "Chia tiền nhóm"; onboarding shown once; new icon/splash; main animations + haptics; export PNG / PDF / Excel / text; save to device.
- Phase 2 (done): sửa thao tác chạm, bỏ chuyến mẫu và dọn dữ liệu bằng migration v2; hướng dẫn sử dụng; chuyển động đồng xu và tiến trình xuất; trạng thái rìa; làm tròn tùy chọn chỉ trong bản xuất.
- Phase 3 (2026-11-23, chờ thử trên máy): tab Kế hoạch — lịch trình theo ngày, kho địa điểm (dán nhiều dòng, mở bản đồ/link, trạng thái), dải "Tiếp theo" khi đang đi, chia sẻ lịch trình PNG/PDF/Excel/văn bản; migration v3.
- Phase 4A (2026-11-23, chờ thử trên máy): nhập nhanh một dòng (`src/domain/quickAdd.ts`, `features/trip/QuickAdd.tsx`; mặc định chia đều cả nhóm kể cả thủ quỹ, trả từ quỹ, owner xác nhận), mẫu khoản chi theo chuyến (bảng `expense_templates`, migration v4), nhân bản (`?fromId=`), lặp theo ngày (`createExpenses`). Mọi export có khối thương hiệu (`src/export/brand.ts`).
- Phase 4B (2026-11-23, chờ thử trên máy): ảnh hóa đơn (tối đa 3 ảnh/khoản, nén cạnh dài 1280px JPEG 0.7, file ở `documentDirectory/receipts`, DB chỉ giữ tên file; migration v5 `expense_receipts` + `expenses.receipts_cleared`). "Giải phóng ảnh hóa đơn" theo chuyến (menu chuyến) và hàng loạt (Cài đặt); xóa khoản chi / xóa chuyến xóa luôn file qua `setReceiptFileCleaner` (đăng ký ở `_layout`). Nhắc nợ: `ReminderSheet` + mã VietQR sinh offline (`domain/vietqr.ts`, BIN trong `domain/banks.ts` lấy từ api.vietqr.io/v2/banks, `ui/QrCode.tsx` dùng `qrcode-generator`); tài khoản nhận tiền ở settings `bankBin` / `bankAccount` / `bankHolder`. Số trong nhắc nợ theo `exportRounding`. Ảnh hóa đơn KHÔNG vào export.
- Phase 4C (2026-11-23, chờ build + thử trên máy): phím tắt giữ icon (`expo-quick-actions` 4.0.2, ghim đúng bản này cho Expo 52; đặt ở `_layout.tsx`, định tuyến bằng `useQuickActionRouting` trong `app/index.tsx`) và widget "Thêm khoản chi" viết native thuần bằng config plugin `plugins/withQuickAddWidget.js` (bấm = deep link `tripsplit://quick`). Cả hai mở `src/app/quick.tsx`: đúng một chuyến đang đi (`domain/quickTrip.ts`) thì vào thẳng `/trip/[id]?quick=1` (ô Nhập nhanh tự bật bàn phím), ngược lại cho chọn chuyến. KHÔNG dùng `react-native-android-widget`: nó vẽ widget qua Headless JS bằng `ReactNativeHost` kiểu cũ, chưa chắc chạy được với New Architecture/bridgeless (RN 0.76) và chưa có cách build thử. Chưa biên dịch Gradle thật (Docker chưa chạy): lần build APK đầu tiên là phép thử.
- Việc còn lại chưa làm (owner hoãn): thông báo có ô trả lời nhanh; dòng gợi ý dọn ảnh sau 14 ngày. KHÔNG làm: sao lưu/khôi phục, đồng bộ nhiều người, link web, đa tiền tệ, thông báo trả lời nhanh (hoãn), iOS/tiếng Anh (sau).
