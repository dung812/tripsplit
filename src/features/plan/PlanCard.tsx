import { LinearGradient } from 'expo-linear-gradient';
import React, { forwardRef } from 'react';
import { View } from 'react-native';

import { PLACE_STATUS_LABEL, type PlanDoc } from '../../domain/plan';
import { font, useTheme } from '../../theme/theme';
import { Icon } from '../../ui/Icon';
import { BrandFooter } from '../BrandFooter';
import { Logo } from '../../ui/Logo';
import { T } from '../../ui/Text';

/** Ảnh lịch trình để gửi nhóm chat (chụp bằng react-native-view-shot). Không có số liệu chia tiền. */
export const PlanCard = forwardRef<View, { doc: PlanDoc }>(function PlanCard({ doc }, ref) {
  const { colors } = useTheme();
  return (
    <View ref={ref} collapsable={false} style={{ width: 400, backgroundColor: colors.bg, padding: 14 }}>
      <LinearGradient colors={colors.heroGrad} style={{ borderRadius: 26, borderWidth: 1, borderColor: colors.line2, padding: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Logo size={18} />
          <T style={{ fontFamily: font.semibold, fontSize: 12.5, color: colors.mist, flex: 1 }}>Chia tiền nhóm</T>
          <View style={{ backgroundColor: colors.accentSoft, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
            <T style={{ fontFamily: font.bold, fontSize: 10.5, color: colors.accent }}>Lịch trình</T>
          </View>
        </View>
        <T v="display" style={{ marginTop: 14, fontSize: 28 }} numberOfLines={2}>
          {doc.tripName}
        </T>
        <T v="small" style={{ marginTop: 2 }}>
          {doc.rangeLabel}
          {doc.days.length > 1 ? ` · ${doc.days.length} ngày` : ''}
        </T>

        {doc.days.map((d) => (
          <View key={d.day} style={{ marginTop: 16 }}>
            <T v="cap" color={colors.accent} style={{ fontSize: 10 }}>
              {d.label}
            </T>
            <View style={{ marginTop: 8, borderRadius: 16, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' }}>
              {d.items.length === 0 ? (
                <T v="small" style={{ padding: 12 }}>
                  Chưa có hoạt động
                </T>
              ) : (
                d.items.map((it, i) => (
                  <View key={it.id} style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 12, paddingVertical: 9, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
                    <T v="mono" style={{ width: 76, fontSize: 10.5, paddingTop: 2 }} color={it.time ? colors.text : colors.dim}>
                      {it.time || '—'}
                    </T>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <T v="label" style={{ fontSize: 13.5 }} color={it.done ? colors.mist : colors.text}>
                        {it.title}
                      </T>
                      {it.place ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2 }}>
                          <Icon name="pin" size={11} color={colors.mist} />
                          <T v="small" style={{ fontSize: 11, flexShrink: 1 }}>
                            {[it.place.name, it.place.address].filter(Boolean).join(', ')}
                          </T>
                        </View>
                      ) : null}
                      {it.note ? (
                        <T v="small" style={{ fontSize: 11, marginTop: 2 }}>
                          {it.note}
                        </T>
                      ) : null}
                      {it.estimate ? (
                        <T v="small" style={{ fontSize: 10.5, marginTop: 2 }} color={colors.dim}>
                          Dự kiến {it.estimate}
                        </T>
                      ) : null}
                    </View>
                  </View>
                ))
              )}
            </View>
          </View>
        ))}

        {doc.groups.length > 0 ? (
          <View style={{ marginTop: 18 }}>
            <T v="cap" style={{ fontSize: 10 }}>
              Địa điểm gợi ý
            </T>
            {doc.groups.map((g) => (
              <View key={g.kind} style={{ marginTop: 8 }}>
                <T style={{ fontFamily: font.semibold, fontSize: 12, color: colors.text }}>{g.label}</T>
                {g.places.map((p) => (
                  <T key={p.id} v="small" style={{ fontSize: 11, marginTop: 2 }}>
                    • {p.name}
                    {p.address ? ` – ${p.address}` : ''}
                    {p.status === 'visited' ? ` (${PLACE_STATUS_LABEL.visited.toLowerCase()})` : ''}
                  </T>
                ))}
              </View>
            ))}
          </View>
        ) : null}

        {doc.withEstimates && doc.days.some((d) => d.items.some((i) => i.estimate)) ? (
          <T v="small" style={{ marginTop: 14, fontSize: 10 }} color={colors.dim}>
            Chi phí dự kiến chỉ để tham khảo.
          </T>
        ) : null}
        <BrandFooter />
      </LinearGradient>
    </View>
  );
});
