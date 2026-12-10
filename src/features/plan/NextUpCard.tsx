import React from 'react';
import { View } from 'react-native';

import type { Place, PlanItem } from '../../db/types';
import { timeLabel, type NextUp } from '../../domain/plan';
import { font, radius, useTheme } from '../../theme/theme';
import { Pressy } from '../../ui/controls';
import { Icon } from '../../ui/Icon';
import { T } from '../../ui/Text';

const WHEN: Record<NextUp['when'], string> = { now: 'Đang diễn ra', next: 'Tiếp theo', tomorrow: 'Ngày mai' };

/** Dải "Tiếp theo: …" khi hôm nay nằm trong chuyến. Chạm để mở thẻ Kế hoạch. */
export function NextUpCard({ next, place, onPress }: { next: NextUp<PlanItem>; place?: Place; onPress: () => void }) {
  const { colors } = useTheme();
  const time = timeLabel(next.item);
  return (
    <Pressy
      onPress={onPress}
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityLabel={`${WHEN[next.when]}: ${next.item.title}. Mở lịch trình`}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginTop: 12,
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: radius.lg,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.line2,
        borderLeftWidth: 3,
        borderLeftColor: colors.accent,
      }}
    >
      <Icon name={next.when === 'now' ? 'sparkle' : 'clock'} size={20} color={colors.accent} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T v="cap" color={colors.accent} style={{ fontSize: 9.5 }}>
          {WHEN[next.when]}
          {time ? ` · ${time}` : ''}
        </T>
        <T v="label" numberOfLines={1} style={{ marginTop: 3, fontSize: 14.5 }}>
          {next.item.title}
        </T>
        {place ? (
          <T v="small" numberOfLines={1} style={{ marginTop: 1 }}>
            {place.name}
          </T>
        ) : null}
      </View>
      <T style={{ fontFamily: font.semibold, fontSize: 12, color: colors.mist }}>Lịch trình</T>
      <Icon name="chev" size={16} color={colors.mist} />
    </Pressy>
  );
}
