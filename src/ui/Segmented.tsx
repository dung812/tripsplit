import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { font, motion, useTheme } from '../theme/theme';
import { haptic } from './haptics';
import { T } from './Text';

/** Tab dạng viên ngọc trượt kiểu lò xo. */
export function Segmented<V extends string>({
  value,
  options,
  onChange,
}: {
  value: V;
  options: { value: V; label: string }[];
  onChange: (v: V) => void;
}) {
  const { colors } = useTheme();
  const reduce = useReducedMotion();
  const [w, setW] = useState(0);
  const idx = Math.max(0, options.findIndex((o) => o.value === value));
  const seg = w > 0 ? (w - 8) / options.length : 0;
  const x = useSharedValue(0);
  const first = React.useRef(true);

  useEffect(() => {
    if (!seg) return;
    if (first.current) {
      x.value = idx * seg;
      first.current = false;
    } else {
      x.value = reduce ? idx * seg : withSpring(idx * seg, motion.spring);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, seg, reduce]);

  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={{
        flexDirection: 'row',
        height: 46,
        padding: 4,
        borderRadius: 17,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.line,
      }}
      accessibilityRole="tablist"
    >
      {seg > 0 ? (
        <Animated.View
          style={[
            {
              position: 'absolute',
              left: 4,
              top: 4,
              bottom: 4,
              width: seg,
              borderRadius: 13,
              backgroundColor: colors.surface3,
              borderWidth: 1,
              borderColor: colors.line2,
            },
            pill,
          ]}
        />
      ) : null}
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => {
              if (!on) {
                haptic.select();
                onChange(o.value);
              }
            }}
            accessibilityRole="tab"
            accessibilityLabel={o.label}
            accessibilityState={{ selected: on }}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
          >
            <T style={{ fontFamily: font.semibold, fontSize: 13.5, color: on ? colors.text : colors.mist }}>{o.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}
