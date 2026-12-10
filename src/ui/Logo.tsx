import React from 'react';
import { View } from 'react-native';

import { useTheme } from '../theme/theme';

/** Logo: hai nửa đồng xu – một nửa vàng nghệ, một nửa màu ngà. */
export function Logo({ size = 22, gap = 2 }: { size?: number; gap?: number }) {
  const { colors } = useTheme();
  const w = size / 2;
  return (
    <View style={{ flexDirection: 'row', gap }}>
      <View style={{ width: w, height: size, backgroundColor: colors.accent, borderTopLeftRadius: size, borderBottomLeftRadius: size }} />
      <View style={{ width: w, height: size, backgroundColor: colors.text, borderTopRightRadius: size, borderBottomRightRadius: size }} />
    </View>
  );
}
