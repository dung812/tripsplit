import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../theme/theme';
import { T } from './Text';

/** Thanh tiêu đề tự vẽ: nút trái · tiêu đề giữa · nút phải. */
export function Header({ left, title, right }: { left?: React.ReactNode; title?: string; right?: React.ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        paddingTop: insets.top + 8,
        paddingHorizontal: 16,
        paddingBottom: 10,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.bg,
      }}
    >
      <View style={{ width: 44 }}>{left}</View>
      <T v="title" align="center" numberOfLines={1} style={{ flex: 1, paddingHorizontal: 8 }}>
        {title ?? ''}
      </T>
      <View style={{ width: 44, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}
