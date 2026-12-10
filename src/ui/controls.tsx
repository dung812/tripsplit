import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { font, motion, radius, useTheme } from '../theme/theme';
import { haptic } from './haptics';
import { Icon, type IconName } from './Icon';
import { easeTap } from './motion';
import { T } from './Text';

/** Pressable co lại 0.96 khi chạm (90 ms), nhả ra bật về. */
export function Pressy({
  style,
  scaleTo = 0.96,
  hapticOnPress,
  dimWhenDisabled = true,
  onPress,
  onLongPress,
  disabled,
  children,
  ...rest
}: Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  hapticOnPress?: boolean;
  dimWhenDisabled?: boolean;
  children?: React.ReactNode;
}) {
  const s = useSharedValue(1);
  const reduce = useReducedMotion();
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  const layout = StyleSheet.flatten(style) ?? {};
  return (
    <Pressable
      {...rest}
      onLongPress={onLongPress}
      disabled={disabled}
      onPressIn={(e) => {
        if (!reduce) s.value = withTiming(scaleTo, { duration: motion.press, easing: easeTap });
        rest.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        if (!reduce) s.value = withSpring(1, motion.spring);
        rest.onPressOut?.(e);
      }}
      onPress={(e) => {
        if (hapticOnPress) haptic.select();
        onPress?.(e);
      }}
      style={[style, disabled && dimWhenDisabled ? { opacity: 0.45 } : null]}
    >
      {/* Lớp nhún phải giãn đầy Pressable (flexGrow): nếu chỉ ôm nội dung, con `flex: 1` trong dòng
          ngang bị co về 0 (mất tiêu đề khoản chi, tên trong lịch sử cọc…). */}
      <Animated.View pointerEvents="none" style={[{ alignSelf: 'stretch', flexGrow: 1, flexShrink: 1, flexDirection: layout.flexDirection, alignItems: layout.alignItems, justifyContent: layout.justifyContent, gap: layout.gap }, a]}>{children}</Animated.View>
    </Pressable>
  );
}

type BtnVariant = 'primary' | 'ghost' | 'danger' | 'positive';

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  loading,
  loadingIndicator,
  small,
  style,
}: {
  title: string;
  onPress?: () => void;
  variant?: BtnVariant;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  loadingIndicator?: React.ReactNode;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const h = small ? 42 : 54;
  const fg =
    variant === 'primary' || variant === 'positive' ? colors.accentInk : variant === 'danger' ? colors.danger : colors.text;
  const inner = (
    <View style={{ height: h, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16 }}>
      {loading ? loadingIndicator ?? <ActivityIndicator color={fg} size="small" /> : icon ? <Icon name={icon} size={small ? 17 : 19} color={fg} strokeWidth={2.2} /> : null}
      <T style={{ fontFamily: font.bold, fontSize: small ? 14 : 15.5, color: fg }} numberOfLines={1}>
        {title}
      </T>
    </View>
  );
  const shape: ViewStyle = { borderRadius: small ? 14 : 18, overflow: 'hidden' };
  return (
    <Pressy onPress={onPress} disabled={disabled || loading} dimWhenDisabled={!loading} style={[shape, style]} accessibilityRole="button" accessibilityLabel={title}>
      {variant === 'primary' || variant === 'positive' ? (
        <LinearGradient colors={variant === 'primary' ? colors.accentGrad : colors.positiveGrad} style={shape}>
          {inner}
        </LinearGradient>
      ) : (
        <View
          style={[
            shape,
            {
              backgroundColor: variant === 'danger' ? 'transparent' : colors.surface2,
              borderWidth: 1,
              borderColor: variant === 'danger' ? colors.danger : colors.line2,
            },
          ]}
        >
          {inner}
        </View>
      )}
    </Pressy>
  );
}

/** Nút tròn 40 px trên thanh tiêu đề. */
export function IconButton({
  name,
  onPress,
  color,
  label,
  size = 40,
}: {
  name: IconName;
  onPress?: () => void;
  color?: string;
  label: string;
  size?: number;
}) {
  const { colors } = useTheme();
  return (
    <Pressy
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2.6,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.line,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={name} size={20} color={color ?? colors.text} strokeWidth={1.9} />
    </Pressy>
  );
}

/** Viên chọn (pill). */
export function Chip({
  label,
  selected,
  onPress,
  onLongPress,
  icon,
  iconColor,
  tone = 'accent',
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  icon?: IconName;
  iconColor?: string;
  tone?: 'accent' | 'positive';
}) {
  const { colors } = useTheme();
  const on = tone === 'accent' ? colors.accent : colors.positive;
  const soft = tone === 'accent' ? colors.accentSoft : colors.positiveSoft;
  return (
    <Pressy
      onPress={onPress}
      onLongPress={onLongPress}
      hapticOnPress
      hitSlop={3}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        height: 38,
        paddingHorizontal: 14,
        borderRadius: radius.pill,
        backgroundColor: selected ? soft : colors.surface,
        borderWidth: 1,
        borderColor: selected ? on : colors.line2,
      }}
    >
      {icon ? <Icon name={icon} size={15} color={iconColor ?? (selected ? on : colors.mist)} strokeWidth={1.9} /> : null}
      <T style={{ fontFamily: font.semibold, fontSize: 13.5, color: selected ? on : colors.text }}>{label}</T>
    </Pressy>
  );
}

/** Công tắc bật/tắt có viên trượt lò xo. */
export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const { colors } = useTheme();
  const reduce = useReducedMotion();
  const x = useSharedValue(value ? 1 : 0);
  useEffect(() => {
    x.value = reduce ? (value ? 1 : 0) : withSpring(value ? 1 : 0, motion.spring);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, reduce]);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * 20 }] }));
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        onChange(!value);
      }}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12 }}
    >
      <T v="body" style={{ flex: 1 }}>
        {label}
      </T>
      <View
        style={{
          width: 48,
          height: 28,
          borderRadius: 14,
          padding: 3,
          backgroundColor: value ? colors.accent : colors.surface3,
        }}
      >
        <Animated.View style={[{ width: 22, height: 22, borderRadius: 11, backgroundColor: value ? colors.text : colors.mist }, knob]} />
      </View>
    </Pressable>
  );
}

/** Thẻ nền. */
export function Card({ style, children }: { style?: StyleProp<ViewStyle>; children?: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[{ backgroundColor: colors.surface, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line }, style]}>
      {children}
    </View>
  );
}

/** Nhãn nhỏ viết hoa + đường kẻ, mở đầu một nhóm. */
export function Section({ title, right, style }: { title: string; right?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }, style]}>
      <T v="cap">{title}</T>
      {right}
    </View>
  );
}
