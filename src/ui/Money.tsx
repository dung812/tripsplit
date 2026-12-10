import React from 'react';
import { View, type ViewStyle } from 'react-native';

import { groupDigits } from '../domain/money';
import { useTheme } from '../theme/theme';
import { T } from './Text';

/** Số tiền kiểu sổ cái: chữ số serif lớn, ký hiệu ₫ nhỏ và mờ. */
export function Money({
  value,
  size = 20,
  color,
  sign,
  symbol = true,
  style,
  text,
}: {
  value: number;
  size?: number;
  color?: string;
  /** '+' | '-' hiển thị trước số */
  sign?: '+' | '-' | '';
  symbol?: boolean;
  style?: ViewStyle;
  /** Ghi đè phần chữ số (dùng cho số đang đếm). */
  text?: string;
}) {
  const { colors } = useTheme();
  const neg = value < 0 && !sign;
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'baseline' }, style]}>
      <T v="num" size={size} color={color} numberOfLines={1}>
        {sign ? `${sign} ` : neg ? '-' : ''}
        {text ?? groupDigits(value)}
      </T>
      {symbol ? (
        <T v="num" size={Math.max(11, Math.round(size * 0.48))} color={colors.mist} style={{ marginLeft: size * 0.12 }}>
          ₫
        </T>
      ) : null}
    </View>
  );
}
