import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeIn, Layout, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { GUIDE_SECTIONS } from '../features/guide/content';
import { useTheme } from '../theme/theme';
import { Avatar } from '../ui/Avatar';
import { Chip, IconButton } from '../ui/controls';
import { Header } from '../ui/Header';
import { Icon } from '../ui/Icon';
import { T } from '../ui/Text';

function GuideSection({ title, lines, index }: { title: string; lines: readonly string[]; index: number }) {
  const { colors } = useTheme();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(index === 0);
  const turn = useSharedValue(index === 0 ? 1 : 0);
  useEffect(() => { turn.value = reduce ? withTiming(open ? 1 : 0, { duration: 120 }) : withSpring(open ? 1 : 0, { damping: 20, stiffness: 260 }); }, [open, reduce, turn]);
  const a = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 90}deg` }] }));
  return <Animated.View layout={reduce ? undefined : Layout.springify().damping(20).stiffness(260)} style={{ borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, marginBottom: 10, overflow: 'hidden' }}>
    <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={title} style={{ minHeight: 58, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 12 }}>
      <T v="label" style={{ flex: 1 }} numberOfLines={2}>{title}</T>
      <Animated.View style={a}><Icon name="chev" size={18} color={colors.accent} /></Animated.View>
    </Pressable>
    {open ? <Animated.View entering={FadeIn.duration(120)} style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 10 }}>
      {lines.map((line) => <T key={line} v="body" color={colors.mist}>{line}</T>)}
      {index === 0 ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Avatar name="An" index={1} isTreasurer={false} size={30}/><Avatar name="Bình" index={2} isTreasurer={false} size={30}/><Chip label="Thêm bạn" icon="plus" /></View> : null}
    </Animated.View> : null}
  </Animated.View>;
}

export default function GuideScreen() {
  const { colors } = useTheme();
  return <View style={{ flex: 1, backgroundColor: colors.bg }}>
    <Header left={<IconButton name="back" label="Quay lại" onPress={() => router.back()} />} title="Hướng dẫn sử dụng" />
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }}>
      <T v="h1">Ghi nhanh, chia rõ.</T>
      <T v="body" color={colors.mist} style={{ marginTop: 8, marginBottom: 22 }}>Một vài bước để theo dõi quỹ và quyết toán sòng phẳng sau chuyến đi.</T>
      {GUIDE_SECTIONS.map((section, index) => <GuideSection key={section.title} {...section} index={index} />)}
    </ScrollView>
  </View>;
}
