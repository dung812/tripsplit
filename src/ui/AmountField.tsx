import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { digitsToAmount, groupDigits, sanitizeDigits } from '../domain/money';
import { font, radius, useTheme } from '../theme/theme';
import { easeOut } from './motion';
import { T } from './Text';

export interface AmountFieldHandle {
  focus: () => void;
}

/**
 * Ô nhập tiền: hiện số đã định dạng (238.000 ₫) ngay khi gõ, con trỏ vàng nhấp nháy.
 * Bên trên là TextInput trong suốt (bàn phím số hệ thống) nên xóa / dán / gõ nhanh đều chuẩn.
 * Mặc định "nghìn": gõ 238 = 238.000 ₫.
 */
export const AmountField = forwardRef<
  AmountFieldHandle,
  {
    digits: string;
    onChangeDigits: (d: string) => void;
    thousands: boolean;
    onChangeThousands: (t: boolean) => void;
    autoFocus?: boolean;
    size?: 'lg' | 'md';
    label?: string;
    onSubmit?: () => void;
  }
>(function AmountField({ digits, onChangeDigits, thousands, onChangeThousands, autoFocus, size = 'lg', label = 'Số tiền', onSubmit }, ref) {
  const { colors } = useTheme();
  const reduce = useReducedMotion();
  const input = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);
  useImperativeHandle(ref, () => ({ focus: () => input.current?.focus() }));

  const amount = digitsToAmount(digits, thousands);
  const empty = amount === 0;
  const fs = size === 'lg' ? 50 : 34;

  // Chữ số trượt lên nhẹ mỗi lần đổi
  const bump = useSharedValue(1);
  const prev = useRef(digits);
  useEffect(() => {
    if (prev.current !== digits && !reduce) {
      bump.value = 0;
      bump.value = withTiming(1, { duration: 160, easing: easeOut });
    }
    prev.current = digits;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [digits]);
  const numStyle = useAnimatedStyle(() => ({
    opacity: 0.55 + 0.45 * bump.value,
    transform: [{ translateY: (1 - bump.value) * 6 }],
  }));

  // Con trỏ nhấp nháy khi đang nhập
  const caret = useSharedValue(0);
  useEffect(() => {
    if (focused) {
      caret.value = withRepeat(withSequence(withTiming(1, { duration: 80 }), withTiming(1, { duration: 450 }), withTiming(0, { duration: 80 }), withTiming(0, { duration: 390 })), -1);
    } else {
      cancelAnimation(caret);
      caret.value = 0;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focused]);
  const caretStyle = useAnimatedStyle(() => ({ opacity: caret.value }));

  const shown = empty ? '0' : groupDigits(amount);

  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: size === 'lg' ? radius.xxl : radius.lg,
        borderWidth: 1.5,
        borderColor: focused ? colors.accent : colors.line2,
        paddingHorizontal: 18,
        paddingTop: 14,
        paddingBottom: 12,
      }}
    >
      <T v="cap" style={{ fontSize: 10 }}>
        {label}
      </T>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4, minHeight: fs * 1.25 }}>
        <Animated.View style={[{ flexShrink: 1 }, numStyle]}>
          <T v="num" size={fs} color={empty ? colors.dim : colors.text} numberOfLines={1} adjustsFontSizeToFit>
            {shown}
          </T>
        </Animated.View>
        <Animated.View
          style={[{ width: 2.5, height: fs * 0.78, borderRadius: 2, backgroundColor: colors.accent, marginLeft: 5 }, caretStyle]}
        />
        <T v="num" size={Math.round(fs * 0.42)} color={colors.mist} style={{ marginLeft: 8, alignSelf: 'flex-end', marginBottom: fs * 0.18 }}>
          ₫
        </T>
        <TextInput
          ref={input}
          value={digits}
          onChangeText={(t) => onChangeDigits(sanitizeDigits(t))}
          keyboardType="number-pad"
          autoFocus={autoFocus}
          caretHidden
          contextMenuHidden
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={onSubmit}
          returnKeyType="next"
          accessibilityLabel={label}
          style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: 0, color: 'transparent' }}
        />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
        <T v="small" color={colors.dim}>
          {thousands ? 'Gõ 238 → 238.000 ₫' : 'Gõ đủ số đồng'}
        </T>
        <Pressable
          onPress={() => {
            onChangeThousands(!thousands);
            input.current?.focus();
          }}
          hitSlop={10}
          accessibilityRole="switch"
          accessibilityState={{ checked: thousands }}
        >
          <T style={{ fontFamily: font.semibold, fontSize: 12.5, color: colors.accent }}>
            {thousands ? 'Nhập theo nghìn · Đổi' : 'Nhập đủ đồng · Đổi'}
          </T>
        </Pressable>
      </View>
    </View>
  );
});
