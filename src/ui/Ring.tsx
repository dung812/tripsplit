import React, { useEffect } from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import Animated, { useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { useTheme } from '../theme/theme';
import { T } from './Text';

/** Vòng % đã chi. */
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
export function Ring({ pct, size = 78, stroke = 7, empty = false }: { pct: number; size?: number; stroke?: number; empty?: boolean }) {
  const { colors } = useTheme();
  const reduce = useReducedMotion();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, pct));
  const progress = useSharedValue(0);
  useEffect(() => { progress.value = reduce ? p : withTiming(p, { duration: 600 }); }, [p, progress, reduce]);
  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: c * (1 - progress.value) }));
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.line2} strokeWidth={stroke} fill="none" />
        {p > 0 ? (
          <AnimatedCircle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={colors.accent}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${c} ${c}`}
            animatedProps={animatedProps}
          />
        ) : null}
      </Svg>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
        <T v="num" size={17}>
          {empty ? '—' : `${Math.round(p * 100)}%`}
        </T>
        <T v="cap" style={{ fontSize: 8.5, marginTop: 1 }}>
          {empty ? 'chưa cọc' : 'đã chi'}
        </T>
      </View>
    </View>
  );
}
