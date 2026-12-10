import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { font, motion, useTheme } from '../theme/theme';
import { Pressy } from './controls';
import { haptic } from './haptics';
import { Icon } from './Icon';
import { T } from './Text';

/**
 * Nút nổi góc phải dưới, bật vào bằng lò xo.
 * Hiệu ứng phóng to nằm BÊN TRONG vùng bấm: Pressable không bị transform nên vùng chạm
 * (đo bằng shadow tree) luôn đủ kích thước ngay từ khung hình đầu.
 */
export function Fab({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const s = useSharedValue(reduce ? 1 : 0.6);
  const o = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    s.value = withDelay(180, withSpring(1, motion.spring));
    o.value = withDelay(180, withSpring(1, motion.spring));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const a = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ scale: s.value }] }));
  return (
    <View style={{ position: 'absolute', right: 20, bottom: 22 + insets.bottom }} pointerEvents="box-none">
      <Pressy
        onPress={() => {
          haptic.light();
          onPress();
        }}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={{ borderRadius: 22 }}
      >
        <Animated.View
          style={[
            {
              borderRadius: 22,
              shadowColor: colors.accent,
              shadowOpacity: 0.35,
              shadowRadius: 16,
              shadowOffset: { width: 0, height: 8 },
              elevation: 10,
              backgroundColor: colors.accent,
            },
            a,
          ]}
        >
          <LinearGradient colors={colors.accentGrad} style={{ borderRadius: 22 }}>
            <View style={{ height: 56, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name="plus" size={20} color={colors.accentInk} strokeWidth={2.5} />
              <T style={{ fontFamily: font.bold, fontSize: 15.5, color: colors.accentInk }}>{label}</T>
            </View>
          </LinearGradient>
        </Animated.View>
      </Pressy>
    </View>
  );
}
