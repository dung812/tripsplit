import React from 'react';
import { Text, type TextProps, type TextStyle } from 'react-native';

import { font, useTheme } from '../theme/theme';

export type Variant = 'display' | 'h1' | 'h2' | 'title' | 'body' | 'label' | 'small' | 'cap' | 'num' | 'mono';

const base: Record<Variant, TextStyle> = {
  display: { fontFamily: font.serifMedium, fontSize: 30, lineHeight: 36, letterSpacing: -0.3 },
  h1: { fontFamily: font.serif, fontSize: 26, lineHeight: 32, letterSpacing: -0.3 },
  h2: { fontFamily: font.serifMedium, fontSize: 21, lineHeight: 27 },
  title: { fontFamily: font.semibold, fontSize: 16.5, lineHeight: 22 },
  body: { fontFamily: font.regular, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: font.semibold, fontSize: 14, lineHeight: 19 },
  small: { fontFamily: font.regular, fontSize: 12.5, lineHeight: 17 },
  cap: { fontFamily: font.semibold, fontSize: 11, lineHeight: 14, letterSpacing: 1.3, textTransform: 'uppercase' },
  num: { fontFamily: font.serifMedium, fontVariant: ['tabular-nums', 'lining-nums'], letterSpacing: -0.2 },
  mono: { fontFamily: font.medium, fontSize: 11.5, letterSpacing: 0.4, fontVariant: ['tabular-nums'] },
};

interface Props extends TextProps {
  v?: Variant;
  color?: string;
  size?: number;
  weight?: 'regular' | 'medium' | 'semibold' | 'bold';
  align?: TextStyle['textAlign'];
}

export function T({ v = 'body', color, size, weight, align, style, ...rest }: Props) {
  const { colors } = useTheme();
  const muted = v === 'small' || v === 'cap' || v === 'mono';
  const s: TextStyle = {
    ...base[v],
    color: color ?? (muted ? colors.mist : colors.text),
    ...(size ? { fontSize: size, lineHeight: Math.round(size * (v === 'num' || v === 'display' ? 1.2 : 1.4)) } : null),
    ...(weight ? { fontFamily: font[weight] } : null),
    ...(align ? { textAlign: align } : null),
  };
  return <Text {...rest} style={[s, style]} />;
}
