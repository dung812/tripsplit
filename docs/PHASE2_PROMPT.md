# Task: Phase 1 hardening + Phase 2 for "Chia tiền nhóm"

You are working inside the source of **Chia tiền nhóm**, a personal offline-first Android app (Expo SDK 52, React Native 0.76 New Architecture, React 18.3, TypeScript strict, expo-router 4, expo-sqlite sync API, react-native-reanimated 3).

**Before doing anything, read `AGENTS.md` and `README.md` in full.** They describe the architecture, the money rules, the design system ("Sổ cái lặng"), the commands and the hard constraints. The approved design boards are in `docs/design/` (A system, B screens, C motion, D exports, E onboarding). Treat them as the visual source of truth, but ignore the example names and the sample trip shown on them (see Part B).

The owner is Vietnamese. **Every user-facing string stays Vietnamese. Your final report to the owner must be in Vietnamese.** Prompts, code comments and commit messages may be English.

Work in three parts, **in order**. Do not start a part until the previous part passes its gate.

---

## Hard constraints (repeat of AGENTS.md, do not violate)

- Dev machine: **Node 18.20.8 on Windows**. Do not upgrade Expo SDK / React / RN. Do not add any package that needs Node ≥ 20. Install native/Expo packages only with `npx expo install <pkg>`.
- Do not remove `package.json > overrides` for `@react-navigation/*`.
- Keep `android.package = com.tripsplit.app`, the EAS project and keystore. Updates must keep user data.
- DB migrations are **append-only** (`PRAGMA user_version`). Never edit an old migration.
- Money is integer đồng. **No rounding to 1.000 ₫ in the app's own calculations or Summary screen.** Each friend's share is the exact equal split, expressed to the nearest đồng. The treasurer takes the sub-đồng remainder so that the sum of shares equals total expense. Optional rounding exists **only in exported reports** (Part C2).
- Fonts are embedded via the expo-font plugin. On Android the font family is the file name; never combine `fontWeight` with those families.
- No heavy JS work at startup.
- Every animation must respect `useReducedMotion()`.

---

## What Phase 1 delivered (context)

- Redesign per boards A–E: theme tokens (`src/theme/tokens.ts`), UI kit in `src/ui/`, and these screens:
  - `src/app/index.tsx`: onboarding gate + trip list.
  - `src/app/trip/new.tsx`
  - `src/app/trip/[id]/index.tsx`: fund hero, sticky `Segmented` tabs, FAB / export bar.
  - `src/app/trip/[id]/expense.tsx`
  - `src/app/settings.tsx`
  - `src/app/onboarding.tsx`
- Features in `src/features/`:
  - Onboarding with 4 pages, shown once via setting `onboarded`.
  - `trip/*` tabs and sheets.
  - `ShareCard` (PNG).
  - `ExportSheet`.
- Exports in `src/export/`:
  - PNG: react-native-view-shot on an off-screen `ShareCard`.
  - PDF: `pdfHtml.ts` + expo-print, fonts embedded as base64.
  - XLSX: own writer in `xlsx.ts` + `zip.ts`, with real formulas. It was verified by recalculating in LibreOffice.
  - Text: `reportText`.
  - Save to device: MediaLibrary for PNG, SAF folder for PDF/XLSX.
  - All four exports use `buildReport()` in `src/domain/report.ts`.
- Animations:
  - `Appear` (rise + stagger).
  - `Pressy` (press scale), built as `Animated.createAnimatedComponent(Pressable)` with an animated transform on the Pressable itself.
  - Spring tab pill.
  - `useCountUp`.
  - `Bar`.
  - `Sheet`, a RN `Modal` with an animated slide that unmounts after the close animation via `runOnJS`.
  - Haptics.
- Tests: `npm test` (domain + report, Node 18) and `npm run test:db` (repo on node:sqlite, needs Node ≥ 22.5; skip it if unavailable and say so).
- The app installs and renders correctly on a Samsung S24 Ultra.

---

## Part A: Review and fix all Phase 1 code (owner feedback)

### A1. Taps not registering (highest priority bug)

The owner reports: **"some UI buttons don't respond when I tap them."** Example from the owner's screenshot of the **New trip** screen:
- Saved friend chips are shown, but the member count still reads "1 người".
- The chips look unselected, so tapping the chips appears to do nothing.

Treat this as app-wide until proven otherwise. Investigate and fix the root cause. Do not paper over it.

Suspects to check, most likely first:

1. **`Pressy` in `src/ui/controls.tsx`.** It animates `transform: scale` on an `Animated.createAnimatedComponent(Pressable)` during `onPressIn`. On Fabric (New Architecture) Android, animating the Pressable's own transform during a press can cancel or skip `onPress`.
   - Restructure it so a plain `Pressable` owns the touch.
   - Put the scale animation on an inner `Animated.View`.
   - Keep the exact visual behaviour: scale 0.96 over 90 ms, spring back.
   - `Pressy` is used by `Chip`, `Button`, `IconButton`, `Fab`, the trip rows, the export tiles and more, so this fix should cover most screens.
2. `SharerToggle` in `expense.tsx` and `Toggle` in `controls.tsx`. Check the same pattern there.
3. **Invisible overlays that swallow touches:**
   - A `Sheet` `Modal` that stays mounted after closing: `runOnJS(setMounted)(false)` only runs when the animation finishes; interrupted animations or a `visible` toggle during the animation may leave a transparent Modal on top. Make unmounting robust.
   - `LinearGradient` bottom bars with `pointerEvents="box-none"`. Verify the prop is honoured; wrap in a `View` if needed.
   - `Fab` wrapper.
   - The off-screen `ShareCard` container.
   - Sticky segmented header.
4. **Keyboard:** the screen has an `autoFocus` TextInput and `keyboardShouldPersistTaps="handled"`. Make sure the first tap while the keyboard is open is not eaten anywhere.
5. Check `hitSlop` and the minimum touch target (≥ 44 dp) on every interactive element.

Write down the root cause you found and how you confirmed it. Then **audit every interactive element in every screen and sheet** and list the ones you checked in the report.

### A2. Remove the sample trip and the example names

The names Hoàng, Đức, Duy and the "Đà Lạt" trip were only an example used to explain the idea. The owner does not want them in the app.

- **Remove the sample-trip feature completely:**
  - `createSampleTrip()` in `src/db/repo.ts`.
  - "Xem thử với chuyến mẫu" on the last onboarding page.
  - "Thử với chuyến mẫu" on the empty trip list.
  - "Tạo chuyến mẫu" in Settings, together with its confirm sheet.
  - The `sample` option of `Onboarding.onDone`.
  - Any related copy.
- **Clean up data already on the owner's phone with a new append-only migration:**
  - Delete trips created by the sample feature: name exactly `Chuyến mẫu Đà Lạt` or `Chuyến mẫu`, together with their members, expenses and deposits (cascade).
  - Then delete the rows `Hoàng`, `Đức`, `Duy` from the `friends` table **only if** no remaining trip has a member with that name.
  - Do not touch anything else.
- **New trip screen:** saved-friend suggestions must come only from the owner's own real trips. Add a long-press on a suggestion chip that offers "Xóa khỏi gợi ý" (a confirm sheet, not `Alert`), so the owner can remove any saved name.
- **Onboarding illustrations** (`src/features/OnboardingIllustrations.tsx`) currently draw Hoàng / Đức / Duy and "Đà Lạt":
  - Replace them with neutral generic names (e.g. "An", "Bình", "Chi") and a generic trip title.
  - Recompute any amounts shown so they stay arithmetically consistent.
- **Tests:**
  - Keep the domain tests that use the owner's original numbers as fixtures (the numbers are valid test data).
  - Rewrite `src/db/repo.test.ts` so it builds its trip directly through `createTrip` / `saveExpense` / `addDeposit` instead of `createSampleTrip`.
  - Add a test for the cleanup migration.
- **README checklist:** replace "use the sample trip" verification with a short manual scenario the owner can type in himself. Keep the expected numbers: 4 people, deposit 2.000.000 for 3 friends, then these expenses:
  - 284.000 for everyone.
  - 320.000 for everyone.
  - 238.000 excluding the 3rd person.
  - 595.000 for the treasurer and the 3rd person.

  Expected result:
  - Friends refunded 1.769.667 / 1.551.500 / 1.769.667.
  - The treasurer tops up 527.834.

### A3. Full code review of Phase 1

Review every file under `src/` for correctness, Android behaviour and consistency with the design boards. At minimum verify and fix:

1. **Data and logic**
   - `useLiveQuery` refresh after every mutation.
   - Expense edit and delete.
   - Delete member is blocked when the member has data.
   - Deposits.
   - Rename trip.
   - Date and time pickers, including changing the date of an existing expense.
   - "Lưu & tiếp" resets the right fields.
   - The trip-list hero badge logic ("Hôm nay / Ngày N").
2. **Sheets**
   - The Android back button closes the top sheet.
   - The keyboard never covers a sheet's input or its primary button (deposit, prompt sheets).
   - Two sheets opened in sequence (menu → prompt) work.
3. **Exports on a real device** (code-level review plus defensive handling):
   - PNG capture of the off-screen card works in release builds. If capturing off-screen is unreliable, render the card inside the export sheet as a visible scaled preview and capture that.
   - The MediaLibrary write-only permission flow on Android 13/14.
   - SAF folder re-request when the saved URI has expired.
   - PDF font assets load in release builds, with the system-font fallback kept.
   - Every error shows a Vietnamese message. Nothing fails silently.
4. **Performance**
   - No re-render storms. `useCountUp` should not run when values do not change.
   - The off-screen `ShareCard` should not re-render on every keystroke elsewhere.
   - Startup does nothing heavy.
5. **Accessibility**
   - Labels and roles on icon buttons, toggles and tabs.
   - Contrast in the light theme.
   - Reduce motion is honoured.
6. **Code hygiene**
   - Remove dead code: unused imports, old helpers, anything left over from the TripSplit era.
   - No hard-coded colours in screens, except paper/Excel mock-ups in illustrations and exports.
   - Consistent file structure.

### Gate A (must pass before Part B)

- `npx tsc --noEmit` clean.
- `npm test` all pass.
- `npm run test:db` passes, or you state that Node < 22.5 prevented it.
- `npx expo export --platform android --output-dir <tmp>` bundles successfully (delete the output afterwards).
- Write a short interim list of what you fixed in Part A. It goes into the final report.

---

## Part B: Phase 2 features agreed earlier

### B1. Secondary motion from board C

1. **Coin into the fund (board C, row M2, last frame).**
   - After an expense is saved and the user returns to the trip screen, a small saffron coin flies from the bottom-right (FAB area) into the fund hero card.
   - The hero amount counts down to the new value (600 ms), and the ring updates.
   - Trigger it from a lightweight "just saved" signal (e.g. a module-level event or a route param), not from polling.
2. **FAB → entry sheet feel (M2).** True shared-element morphing across routes is not required. Make the expense screen's entrance feel like it grows from the FAB: a custom scale/fade from the bottom-right, or the closest stable equivalent. Stability beats fidelity; if it risks jank, keep `slide_from_bottom` and explain why.
3. **Export progress (M5).**
   - While a file is generated, the primary button turns into a progress ring with "Đang tạo…".
   - On success it shows a self-drawing check ("Đã xong") in sage.
   - A file card drops in from the top: file icon, file name, size, and a "Chia sẻ" action.
   - Durations as on board C: 1.4 s total at most.
4. All of the above use reanimated on the UI thread. With reduce motion on, they fall back to a 120 ms fade.

### B2. Empty and edge states

- Trip with no deposits.
- Trip with only the treasurer.
- A friend who joined no expense.
- A negative fund ("Quỹ đang âm").
- Very long names and trip titles (truncate gracefully).
- More than 7 members: avatar stacks and the sharer grid wrap correctly.
- Amounts up to 999.999.999 fit on every card.

Each of these must look intentional and match the design language.

### B3. Version

Bump `expo.version` to `1.2.0`.

---

## Part C: New features requested by the owner

### C1. "Hướng dẫn sử dụng" (user guide)

- Add a new screen `src/app/guide.tsx`. Open it from:
  - a "Hướng dẫn sử dụng" row in Settings (above "Xem lại giới thiệu");
  - a small "?" `IconButton` in the trip-list header, next to the settings gear.
- Layout:
  - Same visual language as the rest of the app.
  - A short intro, then collapsible sections (accordion) with a spring chevron and a smooth height animation.
  - Use small illustrative UI snippets (real components such as `AmountField` preview, `Chip`, avatars) where they help, not screenshots.
- Content in Vietnamese, concise and practical. Cover:
  1. **Bắt đầu nhanh:** create a trip, add friends, deposits.
  2. **Ghi một khoản chi trong vài giây:**
     - The amount in "nghìn" mode.
     - Title suggestions and auto icon.
     - Unticking people who did not join.
     - "Lưu & tiếp".
  3. **Khi bạn bè trả hộ ("Ai trả"):** how an advance is counted as their contribution and is not deducted from the fund.
  4. **Thu cọc và sửa, xóa:** deposits, editing or deleting an expense, renaming or removing members.
  5. **Hiểu trang Tổng kết:**
     - Đã đóng, Phần chi, Hoàn lại / Đóng thêm.
     - The treasurer's line.
     - Đối chiếu quỹ.
     - Explicitly: amounts are exact equal splits to the đồng, with no hidden rounding.
  6. **Xuất báo cáo:** the 4 formats, "Lưu máy" vs "Chia sẻ", the optional rounding (C2) and how it is calculated.
  7. **Dữ liệu của bạn:** offline, stored only on this phone; updating the app keeps data; uninstalling deletes it.
- Keep the copy in one data structure (e.g. `src/features/guide/content.ts`) so it is easy to edit later.

### C2. Optional rounding when exporting

Add an **optional** rounding control to `ExportSheet`. It affects **only exported output**. It must never change stored data or the in-app Summary tab.

**UI**
- A toggle "Làm tròn kết quả", default **off**.
- When on, step chips appear: **1.000 ₫** (default) · **5.000 ₫** · **10.000 ₫**.
- A one-line live preview under the chips, e.g. "Hoàng hoàn 1.769.667 → 1.770.000 · Chênh lệch người cầm quỹ: −1.166 ₫" (for the owner's example: −333 −500 −333).
- Remember the last choice in settings (key `exportRounding`, e.g. `off` | `1000` | `5000` | `10000`).
- Applies to PNG, PDF, Excel and Text.

**Rule (fair to everyone, including the treasurer). Implement exactly this:**
1. Round each **friend's result** (balance = contributed − share) **to the nearest multiple of the step**. This is unbiased: per person the error is at most half a step, in either direction, so nobody is systematically favoured.
2. **An exact half-step tie is resolved in the friend's favour:** a refund rounds up, an extra payment rounds down (toward zero). The treasurer is the one organising the money, so he carries the tiny tie cost, never the friends.
3. The treasurer's line is **recomputed so the cash still reconciles**: `holderNetRounded = fundCash − Σ roundedRefunds + Σ roundedCollects`.
4. The difference `holderNetRounded − holderNetExact` must be shown openly in every rounded export as a line "Chênh lệch do làm tròn (người cầm quỹ)": signed, can be + or −, with a plain-language note. Never hide it and never fold it into anything else.
5. A friend whose rounded result is 0 is shown as "Đã đều".
6. Shares (Phần chi) themselves are **not** rounded. Only the settlement amounts are.

**Put the logic in `src/domain/rounding.ts`** as a pure function over `TripSummary` / `Report`, for example `applyExportRounding(report, step | null)`. Unit-test it in `src/domain/domain.test.ts`. Required cases:
- The owner's example at step 1.000. Expected:
  - Refunds become 1.770.000 / 1.552.000 / 1.770.000; 1.551.500 is a tie, so it rounds up in the friend's favour.
  - The treasurer difference equals −(sum of the rounding adjustments).
- A negative balance with a tie (−1.500 → −1.000).
- Steps 5.000 and 10.000.
- A zero result.
- Reconciliation: Σ rounded refunds − Σ rounded collects + holderNetRounded = fundCash.

**Every export must say clearly that it was rounded and keep the exact figure visible:**
- **PNG card:** the rounded amount large; the exact amount small underneath ("chính xác 1.769.667"); footer "Đã làm tròn tới 1.000 ₫".
- **PDF:** the summary table gets "Kết quả" (exact) and "Làm tròn" columns. The reconciliation block adds the difference line, and a note explains the rule in one sentence.
- **Excel:**
  - The summary sheet gets a "Làm tròn" column with a **real formula** that implements the same tie-in-friend's-favour rule, and the step in a labelled input cell (so the owner can change it in Excel).
  - The treasurer row and the reconciliation block reference the rounded column.
  - Recalculate the file with LibreOffice headless (if available) or another evaluator and confirm the values match the app exactly; describe how you verified it.
- **Text:** e.g. `Hoàng: đóng 2.000.000, chi 230.333 → HOÀN 1.770.000 ₫ (chính xác 1.769.667)`, plus one footer line stating the step and the treasurer difference.
- When rounding is **off**, every export looks exactly as it does now (exact numbers, no rounding wording).

---

## Final gate and delivery

1. `npx tsc --noEmit` clean.
2. `npm test` passes, with new tests for the migration, rounding and anything else you changed.
3. `npm run test:db` passes, or you state why it could not run.
4. `npx expo export --platform android` bundles.
5. Update the docs:
   - `AGENTS.md`: architecture, rounding rule, phase status → "Phase 2 done".
   - `README.md`: the Vietnamese build steps stay. Replace the checklist with a Phase 2 checklist.
6. Do not run an EAS build yourself. The owner builds with `npx eas-cli@16 build -p android --profile preview` and installs over the existing app.

**Report to the owner in Vietnamese** with:
- **Phần A:** the root cause of the tap bug and how it was fixed; the list of interactive elements audited; other bugs found and fixed in the review; what was removed (sample trip, example names, data cleanup migration).
- **Phần B / C:** what was added (motion, edge states, user guide, export rounding with its rule explained in 3–4 plain sentences).
- Files changed (grouped), and how each part was verified.
- Anything you could not do or chose not to do, with the reason.
- **Checklist kiểm tra trên điện thoại**, step by step, covering:
  - every previously failing tap target;
  - the data cleanup after updating;
  - the guide;
  - every export format with rounding on and off;
  - the new animations;
  - reduce motion.
