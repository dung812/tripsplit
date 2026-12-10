import React from 'react';
import { View, type ViewStyle } from 'react-native';

import { font, memberHue, useTheme } from '../theme/theme';
import { T } from './Text';

export interface AvatarMember {
  id: number;
  name: string;
  isTreasurer: boolean;
}

export function initialOf(name: string): string {
  const t = name.trim();
  return t ? t.charAt(0).toUpperCase() : '?';
}

/** index = vị trí trong chuyến (0 = người cầm quỹ). */
export function Avatar({
  name,
  index,
  isTreasurer,
  size = 32,
  off,
  ring,
  dot: showDot = true,
  style,
}: {
  name: string;
  index: number;
  isTreasurer: boolean;
  size?: number;
  off?: boolean;
  /** viền tách khi xếp chồng */
  ring?: boolean;
  /** chấm vàng của người cầm quỹ */
  dot?: boolean;
  style?: ViewStyle;
}) {
  const { colors } = useTheme();
  const bg = memberHue(colors, index, isTreasurer);
  const dot = Math.max(7, Math.round(size * 0.26));
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: off ? 0.28 : 1,
        },
        ring && { borderWidth: 2, borderColor: colors.surface },
        style,
      ]}
    >
      <T
        style={{ fontFamily: font.bold, fontSize: Math.round(size * 0.4), lineHeight: Math.round(size * 0.5), color: colors.avatarInk }}
      >
        {initialOf(name)}
      </T>
      {isTreasurer && !off && showDot ? (
        <View
          style={{
            position: 'absolute',
            right: -1,
            top: -1,
            width: dot,
            height: dot,
            borderRadius: dot / 2,
            backgroundColor: colors.accent,
            borderWidth: 2,
            borderColor: colors.surface,
          }}
        />
      ) : null}
    </View>
  );
}

/** Avatar xếp chồng. `all` = toàn bộ thành viên chuyến (để lấy màu đúng thứ tự). */
export function AvatarStack({
  ids,
  all,
  size = 22,
  max = 5,
}: {
  ids: number[];
  all: AvatarMember[];
  size?: number;
  max?: number;
}) {
  const { colors } = useTheme();
  const list = all.map((m, i) => ({ ...m, i })).filter((m) => ids.includes(m.id));
  const shown = list.slice(0, max);
  const extra = list.length - shown.length;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      {shown.map((m, k) => (
        <Avatar
          key={m.id}
          name={m.name}
          index={m.i}
          isTreasurer={m.isTreasurer}
          dot={false}
          size={size}
          ring
          style={{ marginLeft: k === 0 ? 0 : -size * 0.3 }}
        />
      ))}
      {extra > 0 ? (
        <View
          style={{
            marginLeft: -size * 0.3,
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: colors.surface3,
            borderWidth: 2,
            borderColor: colors.surface,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <T style={{ fontFamily: font.bold, fontSize: size * 0.36, color: colors.text }}>+{extra}</T>
        </View>
      ) : null}
    </View>
  );
}
