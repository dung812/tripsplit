import React from 'react';
import { Image, View } from 'react-native';

import { BRAND_NAME, BRAND_TAGLINE } from '../export/brand';
import { font, useTheme } from '../theme/theme';
import { T } from '../ui/Text';

/** Dải thương hiệu ở chân ảnh chia sẻ: icon app + tên + một dòng giới thiệu. */
export function BrandFooter() {
  const { colors } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginTop: 16,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: colors.line,
      }}
    >
      <Image source={require('../../assets/icon.png')} style={{ width: 34, height: 34, borderRadius: 8 }} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T style={{ fontFamily: font.semibold, fontSize: 12, color: colors.text }}>Tạo bằng ứng dụng {BRAND_NAME}</T>
        <T v="small" style={{ fontSize: 10, marginTop: 1 }} color={colors.dim} numberOfLines={2}>
          {BRAND_TAGLINE}
        </T>
      </View>
    </View>
  );
}
