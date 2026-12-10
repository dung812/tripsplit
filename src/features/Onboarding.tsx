import React, { useRef, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import Animated, {
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { font, useTheme } from '../theme/theme';
import { Button } from '../ui/controls';
import { haptic } from '../ui/haptics';
import { Icon } from '../ui/Icon';
import { Logo } from '../ui/Logo';
import { T } from '../ui/Text';
import { ILL_H, ILL_W, Ill1, Ill2, Ill3, Ill4, Ill5 } from './OnboardingIllustrations';

const PAGES: { Ill: () => React.JSX.Element; title: [string, string, string]; body?: string; checks?: string[] }[] = [
  { Ill: Ill1, title: ['Ghi chi tiêu ', 'nhanh', '\nnhư note điện thoại'], body: 'Gõ số tiền, chạm bỏ người không tham gia, lưu.\nNgày giờ tự điền sẵn.' },
  { Ill: Ill2, title: ['Ai dùng thì ', 'chia', ',\nai vắng thì thôi'], body: 'Chia đều cho người có mặt. Bạn ứng tiền hộ\nkhi bạn vắng? Chọn “Ai trả” là xong.' },
  { Ill: Ill3, title: ['Cầm quỹ,\ntính ', 'sòng phẳng', ''], body: 'Cuối chuyến biết ngay ai được hoàn, ai bù.\nTính tới từng đồng, minh bạch cho cả nhóm.' },
  { Ill: Ill5, title: ['Lên ', 'kế hoạch', '\ncho cả nhóm'], body: 'Lịch trình theo ngày, gom quán ăn, cafe, điểm đến.\nGửi nhóm bằng ảnh, PDF hoặc Excel.\nTách riêng phần tiền, đổi lịch thoải mái.' },
  {
    Ill: Ill4,
    title: ['Xuất báo cáo ', 'một chạm', ''],
    checks: ['Ảnh bảng gửi thẳng vào nhóm chat', 'PDF A4 để in và lưu trữ', 'Excel có công thức, sửa số tự tính lại', 'Chạy offline, dữ liệu nằm trên máy bạn'],
  },
];

function Dot({ i, x, w }: { i: number; x: SharedValue<number>; w: number }) {
  const { colors } = useTheme();
  const a = useAnimatedStyle(() => {
    const d = Math.abs(x.value / w - i);
    const k = Math.max(0, 1 - d);
    return { width: 6 + 20 * k, opacity: 0.35 + 0.65 * k };
  });
  return <Animated.View style={[{ height: 6, borderRadius: 3, backgroundColor: colors.accent }, a]} />;
}

function Page({ i, x, w, h }: { i: number; x: SharedValue<number>; w: number; h: number }) {
  const { colors } = useTheme();
  const reduce = useReducedMotion();
  const P = PAGES[i];
  const cardW = w - 40;
  const cardH = Math.min(ILL_H * (cardW / ILL_W), h);
  const k = Math.min(cardW / ILL_W, cardH / ILL_H);

  // Hình minh họa trôi chậm hơn chữ (0,6×) => cảm giác chiều sâu.
  const ill = useAnimatedStyle(() => ({
    transform: [{ translateX: reduce ? 0 : (x.value - i * w) * 0.4 }, { scale: k }],
  }));
  const txt = useAnimatedStyle(() => ({
    opacity: interpolate(Math.abs(x.value - i * w), [0, w * 0.6], [1, 0], 'clamp'),
  }));

  return (
    <View style={{ width: w }}>
      <View style={{ marginHorizontal: 20, height: cardH, borderRadius: 34, overflow: 'hidden', backgroundColor: colors.bgRaised, borderWidth: 1, borderColor: colors.line2 }}>
        <Animated.View style={[{ position: 'absolute', width: ILL_W, height: ILL_H, left: (cardW - ILL_W) / 2, top: (cardH - ILL_H) / 2 }, ill]}>
          <P.Ill />
        </Animated.View>
      </View>
      <Animated.View style={[{ paddingHorizontal: 26, paddingTop: P.checks ? 20 : 28, alignItems: 'center' }, txt]}>
        <T style={{ fontFamily: font.serif, fontSize: P.checks ? 28 : 30, lineHeight: P.checks ? 34 : 36, textAlign: 'center', color: colors.text, letterSpacing: -0.3 }}>
          {P.title[0]}
          <T style={{ fontFamily: font.serifItalic, fontSize: P.checks ? 28 : 30, color: colors.accent }}>{P.title[1]}</T>
          {P.title[2]}
        </T>
        {P.body ? (
          <T v="body" color={colors.mist} align="center" style={{ marginTop: 12, fontSize: 14.5, lineHeight: 23 }}>
            {P.body}
          </T>
        ) : null}
        {P.checks ? (
          <View style={{ marginTop: 10, gap: 8, alignSelf: 'center' }}>
            {P.checks.map((c) => (
              <View key={c} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 20, height: 20, borderRadius: 7, backgroundColor: colors.positiveSoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="check" size={13} color={colors.positive} strokeWidth={2.6} />
                </View>
                <T v="body" style={{ fontSize: 13.5 }} color={colors.text}>
                  {c}
                </T>
              </View>
            ))}
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

/**
 * Các trang giới thiệu (gồm trang Kế hoạch). Chỉ hiện lần đầu mở app (cờ `onboarded` trong SQLite),
 * hoặc khi chọn Cài đặt → Xem lại giới thiệu.
 */
export function Onboarding({ onDone }: { onDone: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: w, height: H } = useWindowDimensions();
  const ref = useRef<Animated.ScrollView>(null);
  const x = useSharedValue(0);
  const [page, setPage] = useState(0);
  const last = page === PAGES.length - 1;

  const onScroll = useAnimatedScrollHandler((e) => {
    x.value = e.contentOffset.x;
  });

  // Trang hiện tại suy ra từ vị trí cuộn (đúng cả khi vuốt tay lẫn khi bấm Tiếp tục).
  const onPage = (p: number) => {
    setPage((cur) => {
      if (cur !== p) haptic.select();
      return p;
    });
  };
  useAnimatedReaction(
    () => Math.round(x.value / w),
    (p, prev) => {
      if (p !== prev) runOnJS(onPage)(Math.max(0, Math.min(PAGES.length - 1, p)));
    },
    [w],
  );

  // Chừa chỗ cho tiêu đề trên + chữ + nút dưới
  const illH = Math.max(260, Math.min(372, H - insets.top - insets.bottom - 430));

  const next = () => {
    haptic.light();
    if (last) onDone();
    else ref.current?.scrollTo({ x: (page + 1) * w, animated: true });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 24, height: 56 }}>
        <Logo size={22} />
        <T v="title" style={{ fontSize: 15.5 }}>
          Chia tiền nhóm
        </T>
        <T v="mono" style={{ marginLeft: 'auto' }}>
          {String(page + 1).padStart(2, '0')} / {String(PAGES.length).padStart(2, '0')}
        </T>
        {!last ? (
          <Pressable onPress={onDone} hitSlop={12} accessibilityRole="button" style={{ marginLeft: 16 }}>
            <T v="label" color={colors.mist}>
              Bỏ qua
            </T>
          </Pressable>
        ) : null}
      </View>

      <Animated.ScrollView
        ref={ref}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        style={{ flexGrow: 0, marginTop: 8 }}
      >
        {PAGES.map((_, i) => (
          <Page key={i} i={i} x={x} w={w} h={illH} />
        ))}
      </Animated.ScrollView>

      <View style={{ flex: 1 }} />
      <View style={{ paddingHorizontal: 20, paddingBottom: insets.bottom + (last ? 14 : 32) }}>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 20 }}>
          {PAGES.map((_, i) => (
            <Dot key={i} i={i} x={x} w={w} />
          ))}
        </View>
        <Button title={last ? 'Bắt đầu' : 'Tiếp tục'} onPress={next} />
      </View>
    </View>
  );
}
