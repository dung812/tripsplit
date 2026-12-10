import React, { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { motion, useTheme } from '../theme/theme';
import { IconButton } from './controls';
import { easeOut } from './motion';
import { T } from './Text';

/*
 * Tờ trượt từ đáy — KHÔNG dùng <Modal> của React Native.
 *
 * Hai lỗi nền tảng (RN 0.76.9 + Reanimated 3.16, kiến trúc mới, Android) khiến tờ dựng bằng Modal
 * hỏng chạm:
 * 1. Modal Android bắt đầu với kích thước 0×0; view native được "dựng trước" (preallocate) và
 *    hộp thoại hiện lên trước khi React commit, nên bản báo kích thước có thể rơi mất
 *    (UIManager::updateState không tìm thấy node) => nội dung co dúm ở góc trên trái.
 * 2. Reanimated đẩy transform/opacity thẳng xuống view native, không ghi vào shadow tree.
 *    Pressable lại đo vùng chạm bằng shadow tree => tờ trượt bằng translateY bị đo lệch 520 px,
 *    ngón tay hơi xê dịch là lượt bấm bị hủy (Lưu, chip, tờ Xuất báo cáo "không bấm được").
 *
 * Cách làm hiện tại:
 * - Mọi tờ được vẽ trong <SheetHost/> đặt ở gốc app (cùng cửa sổ với màn hình, không có hộp thoại
 *   riêng). <Sheet> tại chỗ chỉ gửi props sang host.
 * - Tờ trượt bằng `top` (thuộc tính layout). Reanimated commit thuộc tính layout vào shadow tree
 *   mỗi khung hình, nên vùng chạm luôn khớp vị trí trên màn hình.
 * - Bàn phím: Activity dùng adjustResize (app.json) nên cửa sổ tự co lại, tờ neo đáy tự nổi lên.
 *   Tờ không bao giờ cao hơn phần màn hình còn lại (chừa vùng tai thỏ): phần thân cuộn co lại
 *   thay vì đẩy tiêu đề + ô đang gõ ra khỏi màn hình. Khi bàn phím hiện, ô đang gõ được cuộn vào tầm nhìn.
 * - Nút Back Android đóng tờ trên cùng.
 */

export type SheetProps = {
  visible: boolean;
  onClose: () => void;
  onClosed?: () => void;
  title?: string;
  subtitle?: string;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
};

// ---- Kho các tờ đang được khai báo (cấp module, chỉ một host) ----
type Entry = { id: number; props: SheetProps; order: number };
let entries: readonly Entry[] = [];
let nextId = 1;
let nextOrder = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const getSnapshot = () => entries;

function upsertEntry(id: number, props: SheetProps) {
  const prev = entries.find((e) => e.id === id);
  // Tờ vừa mở thì nằm trên cùng.
  const order = props.visible && !prev?.props.visible ? nextOrder++ : prev?.order ?? 0;
  const entry: Entry = { id, props, order };
  entries = prev ? entries.map((e) => (e.id === id ? entry : e)) : [...entries, entry];
  emit();
}

function removeEntry(id: number) {
  if (!entries.some((e) => e.id === id)) return;
  entries = entries.filter((e) => e.id !== id);
  emit();
}

/** Khai báo một tờ. Không vẽ gì tại chỗ; <SheetHost/> ở gốc app vẽ nó. */
export function Sheet(props: SheetProps) {
  const id = useRef(0);
  if (id.current === 0) id.current = nextId++;
  useLayoutEffect(() => {
    upsertEntry(id.current, props);
  });
  useLayoutEffect(() => () => removeEntry(id.current), []);
  return null;
}

/** Đặt một lần ở layout gốc, SAU <Stack/>, để tờ nằm trên mọi màn hình. */
export function SheetHost() {
  const list = useSyncExternalStore(subscribe, getSnapshot);
  const sorted = [...list].sort((a, b) => a.order - b.order);
  const top = [...sorted].reverse().find((e) => e.props.visible);
  const topRef = useRef(top);
  topRef.current = top;
  const anyVisible = !!top;

  useEffect(() => {
    if (!anyVisible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      const t = topRef.current;
      if (!t) return false;
      t.props.onClose();
      return true;
    });
    return () => sub.remove();
  }, [anyVisible]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {sorted.map((e) => (
        <SheetView key={e.id} {...e.props} />
      ))}
    </View>
  );
}

const LIFT: ViewStyle = { flex: 1, justifyContent: 'flex-end' };
const BODY_MAX = 560;

/** Phần nhìn thấy của một tờ: nền mờ + tờ trượt. Đóng: trượt xuống rồi mới gỡ. */
function SheetView({ visible, onClose, onClosed, title, subtitle, children, footer, scroll, contentStyle }: SheetProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height: winH } = useWindowDimensions();
  const reduce = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  const desired = useRef(visible);
  const closed = useRef(!visible);
  const laidOut = useRef(false);
  const lastH = useRef(0);
  const p = useSharedValue(0);
  // Quãng trượt = chiều cao thật của tờ (đo ở onLayout); trước khi đo thì đẩy hẳn khỏi màn hình.
  const travel = useSharedValue(winH);
  const scrollRef = useRef<ScrollView>(null);
  const scrollY = useRef(0);
  const viewH = useRef(0);

  // Bàn phím vừa hiện => cuộn ô đang gõ vào phần nhìn thấy của thân tờ.
  useEffect(() => {
    if (!mounted || !scroll) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const reveal = () => {
      const input = TextInput.State.currentlyFocusedInput?.() as unknown as
        | { measureLayout?: (rel: unknown, ok: (x: number, y: number, w: number, h: number) => void, fail: () => void) => void }
        | null;
      const sv = scrollRef.current as (ScrollView & { getInnerViewRef?: () => unknown }) | null;
      const inner = sv?.getInnerViewRef?.();
      if (!input?.measureLayout || !sv || !inner) return;
      try {
        input.measureLayout(
          inner,
          (_x, y, _w, h) => {
            const top = scrollY.current;
            const bottom = top + viewH.current;
            if (y < top + 8) sv.scrollTo({ y: Math.max(0, y - 16), animated: true });
            else if (y + h > bottom - 8) sv.scrollTo({ y: y + h - viewH.current + 16, animated: true });
          },
          () => {},
        );
      } catch {
        // ô đang gõ không nằm trong tờ này
      }
    };
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      clearTimeout(t);
      t = setTimeout(reveal, 80);
    });
    return () => {
      clearTimeout(t);
      sub.remove();
    };
  }, [mounted, scroll]);

  const open = () => {
    p.value = withTiming(1, { duration: reduce ? 120 : motion.base, easing: easeOut });
  };

  const finishClose = () => {
    if (desired.current || closed.current) return;
    closed.current = true;
    laidOut.current = false;
    setMounted(false);
    onClosed?.();
  };

  useEffect(() => {
    desired.current = visible;
    if (visible) {
      closed.current = false;
      setMounted(true);
      // Mở lại khi đang đóng dở: tờ đã có kích thước, trượt lên luôn.
      if (laidOut.current) open();
      return;
    }
    if (!mounted) return;
    p.value = withTiming(0, { duration: reduce ? 100 : 220, easing: easeOut }, (done) => {
      if (done) runOnJS(finishClose)();
    });
    const fallback = setTimeout(finishClose, reduce ? 200 : 380);
    return () => clearTimeout(fallback);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, mounted]);

  const onSheetLayout = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    if (h > 0 && Math.abs(lastH.current - h) > 0.5) {
      lastH.current = h;
      travel.value = h + 24;
    }
    if (!laidOut.current && h > 0) {
      laidOut.current = true;
      if (desired.current) open();
    }
  };

  const back = useAnimatedStyle(() => ({ opacity: p.value }));
  const slide = useAnimatedStyle(() => ({
    opacity: reduce ? p.value : 1,
    top: reduce ? 0 : (1 - p.value) * travel.value,
  }));

  if (!mounted) return null;

  const body = scroll ? (
    <ScrollView
      ref={scrollRef}
      style={{ maxHeight: BODY_MAX, flexGrow: 0, flexShrink: 1 }}
      contentContainerStyle={[{ paddingBottom: 4 }, contentStyle]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="none"
      onLayout={(e) => { viewH.current = e.nativeEvent.layout.height; }}
      onScroll={(e) => { scrollY.current = e.nativeEvent.contentOffset.y; }}
      scrollEventThrottle={32}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={contentStyle}>{children}</View>
  );

  const sheet = (
    <Animated.View style={[{ flexShrink: 1 }, slide]}>
      <View
        onLayout={onSheetLayout}
        style={{
          flexShrink: 1,
          backgroundColor: colors.bgRaised,
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          borderTopWidth: 1,
          borderColor: colors.line2,
          paddingHorizontal: 20,
          paddingTop: 10,
          paddingBottom: 16 + insets.bottom,
        }}
      >
        <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 4, backgroundColor: colors.surface3, marginBottom: 14 }} />
        {title ? (
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 16, gap: 12 }}>
            <View style={{ flex: 1 }}>
              <T v="h2">{title}</T>
              {subtitle ? (
                <T v="small" style={{ marginTop: 4 }}>
                  {subtitle}
                </T>
              ) : null}
            </View>
            <IconButton name="close" label="Đóng" onPress={onClose} size={36} />
          </View>
        ) : null}
        {body}
        {footer ? <View style={{ marginTop: 16 }}>{footer}</View> : null}
      </View>
    </Animated.View>
  );

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.backdrop }, back]}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Đóng" />
      </Animated.View>
      {Platform.OS === 'ios' ? (
        <KeyboardAvoidingView behavior="padding" style={[LIFT, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
          {sheet}
        </KeyboardAvoidingView>
      ) : (
        <View style={[LIFT, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
          {sheet}
        </View>
      )}
    </View>
  );
}

/** Một dòng lựa chọn trong tờ menu. */
export function SheetAction({
  label,
  onPress,
  danger,
  icon,
}: {
  label: string;
  onPress: () => void;
  danger?: boolean;
  icon?: React.ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 15,
        paddingHorizontal: 4,
        borderTopWidth: 1,
        borderTopColor: colors.line,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      {icon}
      <T v="label" color={danger ? colors.danger : colors.text} style={{ fontSize: 15 }}>
        {label}
      </T>
    </Pressable>
  );
}
