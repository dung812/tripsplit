import React, { useEffect, useRef, useState } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { groupDigits } from '../domain/money';
import { motion } from '../theme/theme';

export const easeOut = Easing.bezier(0.22, 1, 0.36, 1);
export const easeCount = Easing.bezier(0.16, 1, 0.3, 1);
export const easeTap = Easing.bezier(0.4, 0, 0.2, 1);

/**
 * Trồi lên khi xuất hiện: mờ → rõ, nhích lên `rise` px. `index` để lệch nhịp (70 ms/thẻ).
 * Máy bật "Xóa hiệu ứng" thì chỉ còn mờ dần ngắn.
 *
 * Dịch bằng `top` (thuộc tính layout) chứ không bằng translateY: Reanimated 3 trên kiến trúc mới
 * không ghi transform vào shadow tree, mà Pressable đo vùng chạm bằng shadow tree => nút bên trong
 * bị đo lệch `rise` px. `top` được commit vào shadow tree mỗi khung hình nên vùng chạm luôn đúng.
 */
export function Appear({
  index = 0,
  delay = 0,
  rise = motion.rise,
  style,
  children,
}: {
  index?: number;
  delay?: number;
  rise?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    const d = reduce ? 0 : delay + Math.min(index, 8) * motion.stagger;
    p.value = withDelay(d, withTiming(1, { duration: reduce ? 120 : motion.base + 80, easing: easeOut }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const a = useAnimatedStyle(() => ({
    opacity: p.value,
    top: reduce ? 0 : (1 - p.value) * rise,
  }));
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}

/**
 * Số đếm: chạy từ giá trị cũ tới giá trị mới (lần đầu từ 0) trong 600 ms.
 * Trả về chuỗi đã định dạng "1.769.000".
 */
export function useCountUp(target: number, opts: { fromZero?: boolean; fromValue?: number; duration?: number; delay?: number } = {}) {
  const reduce = useReducedMotion();
  const { fromZero = true, fromValue, duration = motion.count, delay = 0 } = opts;
  const [shown, setShown] = useState(reduce ? target : fromValue ?? (fromZero ? 0 : target));
  const from = useRef(shown);
  const raf = useRef<number | null>(null);

  useEffect(() => {
    if (reduce) {
      setShown(target);
      from.current = target;
      return;
    }
    const start = from.current;
    if (start === target) return;
    let t0 = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const ease = (x: number) => 1 - Math.pow(1 - x, 4);
    const step = (t: number) => {
      if (!t0) t0 = t;
      const k = Math.min(1, (t - t0) / duration);
      const v = Math.round(start + (target - start) * ease(k));
      setShown(v);
      from.current = v;
      if (k < 1) raf.current = requestAnimationFrame(step);
    };
    timer = setTimeout(() => {
      raf.current = requestAnimationFrame(step);
    }, delay);
    return () => {
      if (timer) clearTimeout(timer);
      if (raf.current !== null) cancelAnimationFrame(raf.current);
    };
  }, [target, duration, delay, reduce]);

  return { value: shown, text: groupDigits(shown) };
}

/** Thanh tiến độ có hiệu ứng dài ra (0..1). */
export function Bar({
  value,
  color,
  track,
  height = 6,
  delay = 0,
  style,
}: {
  value: number;
  color: string;
  track: string;
  height?: number;
  delay?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reduce = useReducedMotion();
  const w = useSharedValue(0);
  const clamped = Math.max(0, Math.min(1, value || 0));
  useEffect(() => {
    w.value = reduce ? clamped : withDelay(delay, withTiming(clamped, { duration: motion.count, easing: easeCount }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clamped]);
  const a = useAnimatedStyle(() => ({ width: `${w.value * 100}%` }));
  return (
    <Animated.View style={[{ height, borderRadius: height, backgroundColor: track, overflow: 'hidden' }, style]}>
      <Animated.View style={[{ height, borderRadius: height, backgroundColor: color }, a]} />
    </Animated.View>
  );
}
